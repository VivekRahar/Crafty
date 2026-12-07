import 'dotenv/config';
import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import { fileURLToPath } from 'node:url';
import express from 'express';
import cors from 'cors';
import multer from 'multer';
import sharp from 'sharp';

import { ensureDatabase, dbStore, getDbMode } from './db.js';
import { hashPassword, verifyPassword, signToken, requireAuth, optionalAuth } from './auth.js';
import { buildPhase2VerificationReport } from './analyzer.js';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const isServerless = Boolean(process.env.VERCEL || process.env.AWS_LAMBDA_FUNCTION_NAME);
const uploadsDir = path.join(__dirname, 'uploads');

if (!isServerless) {
  fs.mkdirSync(uploadsDir, { recursive: true });
}

const app = express();

const allowedOrigins = (process.env.CORS_ORIGIN || 'http://localhost:5173')
  .split(',')
  .map((o) => o.trim())
  .filter(Boolean);

app.use(
  cors({
    origin: (origin, callback) => {
      if (!origin || allowedOrigins.includes('*') || allowedOrigins.includes(origin)) {
        return callback(null, true);
      }
      return callback(null, true);
    },
    credentials: true,
  })
);
app.use(express.json({ limit: '2mb' }));

if (!isServerless) {
  app.use('/uploads', express.static(uploadsDir));
}

app.use(async (_req, _res, next) => {
  try {
    await ensureDatabase();
    return next();
  } catch (err) {
    return next(err);
  }
});

const upload = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: 5 * 1024 * 1024 },
  fileFilter: (_req, file, cb) => {
    if (['image/jpeg', 'image/png', 'image/webp'].includes(file.mimetype)) {
      cb(null, true);
    } else {
      cb(new Error('Only JPG, PNG, or WEBP images up to 5 MB are supported.'));
    }
  },
});

async function saveUploadedFile(file) {
  if (!file) return null;

  if (!isServerless) {
    try {
      const ext =
        file.mimetype === 'image/png'
          ? '.png'
          : file.mimetype === 'image/webp'
          ? '.webp'
          : '.jpg';
      const storedName = `${Date.now()}-${crypto.randomUUID().slice(0, 8)}${ext}`;
      fs.writeFileSync(path.join(uploadsDir, storedName), file.buffer);
      return `/uploads/${storedName}`;
    } catch {
      // Fall through to inline thumbnail on read-only filesystems
    }
  }

  const thumb = await sharp(file.buffer, { failOn: 'none' })
    .resize(360, 360, { fit: 'inside', withoutEnlargement: true })
    .jpeg({ quality: 78 })
    .toBuffer();
  return `data:image/jpeg;base64,${thumb.toString('base64')}`;
}

function requireExpertOrAdmin(req, res, next) {
  if (!req.user || !['expert', 'admin'].includes(req.user.role)) {
    return res.status(403).json({
      error: 'GI Expert or Admin role required to access this review action.',
    });
  }
  return next();
}

app.get('/api/health', (_req, res) => {
  res.json({
    status: 'ok',
    app: 'Crafty',
    database: getDbMode(),
    timestamp: new Date().toISOString(),
  });
});

// -------------------- AUTH ROUTES --------------------

app.post('/api/auth/register', async (req, res) => {
  try {
    const name = String(req.body?.name || '').trim();
    const email = String(req.body?.email || '').trim().toLowerCase();
    const password = String(req.body?.password || '');
    const requestedRole = String(req.body?.role || 'buyer').trim();
    const role = ['buyer', 'artisan', 'expert'].includes(requestedRole) ? requestedRole : 'buyer';

    if (name.length < 2) {
      return res.status(400).json({ error: 'Please enter your full name (at least 2 characters).' });
    }
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
      return res.status(400).json({ error: 'Please enter a valid email address.' });
    }
    if (password.length < 6) {
      return res.status(400).json({ error: 'Password must be at least 6 characters.' });
    }

    const existing = await dbStore.findUserByEmail(email);
    if (existing) {
      return res.status(409).json({ error: 'An account with this email already exists in Crafty.' });
    }

    const passwordHash = hashPassword(password);
    const user = await dbStore.createUser({ name, email, passwordHash, role });
    const token = signToken(user);
    return res.status(201).json({ user, token });
  } catch (err) {
    console.error('Register error:', err);
    return res.status(500).json({ error: 'Failed to create Crafty account.' });
  }
});

app.post('/api/auth/login', async (req, res) => {
  try {
    const email = String(req.body?.email || '').trim().toLowerCase();
    const password = String(req.body?.password || '');

    if (!email || !password) {
      return res.status(400).json({ error: 'Email and password are required.' });
    }

    const row = await dbStore.findUserByEmail(email);
    if (!row || !verifyPassword(password, row.passwordHash)) {
      return res.status(401).json({ error: 'Invalid email or password.' });
    }

    const user = { id: row.id, name: row.name, email: row.email, role: row.role };
    const token = signToken(user);
    return res.json({ user, token });
  } catch (err) {
    console.error('Login error:', err);
    return res.status(500).json({ error: 'Failed to sign in to Crafty.' });
  }
});

app.get('/api/auth/me', requireAuth, async (req, res) => {
  const user = await dbStore.findUserById(req.user.id);
  if (!user) {
    return res.status(404).json({ error: 'Account not found.' });
  }
  return res.json({ user });
});

app.patch('/api/auth/role', requireAuth, async (req, res) => {
  try {
    const requestedRole = String(req.body?.role || '').trim();
    if (!['buyer', 'artisan', 'expert'].includes(requestedRole)) {
      return res.status(400).json({ error: 'Invalid role selected.' });
    }
    const updatedUser = await dbStore.updateUserRole(req.user.id, requestedRole);
    if (!updatedUser) {
      return res.status(404).json({ error: 'Account not found.' });
    }
    const token = signToken(updatedUser);
    return res.json({ user: updatedUser, token });
  } catch (err) {
    console.error('Role update error:', err);
    return res.status(500).json({ error: 'Could not update role.' });
  }
});

// -------------------- CRAFTS CATALOG ROUTES --------------------

app.get('/api/crafts', async (req, res) => {
  try {
    const { search = '', state = '', district = '', type = '', giOnly = '' } = req.query;
    let crafts = await dbStore.listCrafts();

    const q = String(search).trim().toLowerCase();
    if (q) {
      crafts = crafts.filter((c) =>
        `${c.name} ${c.state} ${c.district} ${c.type} ${c.giNumber}`.toLowerCase().includes(q)
      );
    }
    if (state && state !== 'All states') {
      crafts = crafts.filter((c) => c.state === state);
    }
    if (district && district !== 'All districts') {
      crafts = crafts.filter((c) => c.district === district);
    }
    if (type && type !== 'All types') {
      crafts = crafts.filter((c) => c.type === type);
    }
    if (giOnly === 'true') {
      crafts = crafts.filter((c) => Boolean(c.giNumber));
    }

    return res.json({ crafts, total: crafts.length });
  } catch (err) {
    console.error('Crafts list error:', err);
    return res.status(500).json({ error: 'Could not load ODOP craft catalog.' });
  }
});

app.get('/api/crafts/:id', async (req, res) => {
  try {
    const craft = await dbStore.findCraftById(req.params.id);
    if (!craft) {
      return res.status(404).json({ error: 'Craft not found in Crafty registry.' });
    }
    const artisans = await dbStore.listArtisans({ craftId: craft.id, status: 'approved' });
    return res.json({ craft, artisans });
  } catch (err) {
    console.error('Craft detail error:', err);
    return res.status(500).json({ error: 'Could not fetch craft details.' });
  }
});

// -------------------- FAVORITES ROUTES --------------------

app.get('/api/favorites', requireAuth, async (req, res) => {
  try {
    const favoriteIds = await dbStore.listFavoriteIds(req.user.id);
    return res.json({ favoriteIds });
  } catch (err) {
    console.error('Favorites fetch error:', err);
    return res.status(500).json({ error: 'Could not load saved crafts.' });
  }
});

app.post('/api/favorites/:craftId', requireAuth, async (req, res) => {
  try {
    const { craftId } = req.params;
    const craft = await dbStore.findCraftById(craftId);
    if (!craft) {
      return res.status(404).json({ error: 'Craft not found.' });
    }
    const result = await dbStore.toggleFavorite(req.user.id, craftId);
    return res.json(result);
  } catch (err) {
    console.error('Favorite toggle error:', err);
    return res.status(500).json({ error: 'Could not update saved craft.' });
  }
});

// -------------------- VERIFICATION & SCANS ROUTES --------------------

const verifyUpload = upload.fields([
  { name: 'image', maxCount: 1 },
  { name: 'macroImage', maxCount: 1 },
  { name: 'giTagImage', maxCount: 1 },
]);

app.post('/api/verify', optionalAuth, verifyUpload, async (req, res) => {
  try {
    const craftId = String(req.body?.craftId || 'auto').trim();
    const claimedDistrict = String(req.body?.claimedDistrict || '').trim();
    const giTagInput = String(req.body?.giTagInput || '').trim();
    const quotedPriceRaw = req.body?.quotedPrice ? Number(req.body.quotedPrice) : null;
    const quotedPrice = quotedPriceRaw && !Number.isNaN(quotedPriceRaw) ? quotedPriceRaw : null;

    const primaryFile = req.files?.image?.[0];
    const macroFile = req.files?.macroImage?.[0] || null;
    const giTagFile = req.files?.giTagImage?.[0] || null;

    if (!primaryFile) {
      return res.status(400).json({ error: 'Please upload a primary craft image (JPG, PNG, or WEBP).' });
    }

    const allCrafts = await dbStore.listCrafts();
    if (!allCrafts.length) {
      return res.status(500).json({ error: 'No crafts found in Crafty database.' });
    }

    const autoDetect = craftId === 'auto' || !craftId;
    const requestedCraft = autoDetect ? allCrafts[0] : allCrafts.find((c) => c.id === craftId);

    if (!requestedCraft) {
      return res.status(404).json({ error: 'Selected craft was not found in the Crafty database.' });
    }

    const primaryImageUrl = await saveUploadedFile(primaryFile);
    const macroImageUrl = await saveUploadedFile(macroFile);
    const giTagImageUrl = await saveUploadedFile(giTagFile);

    const report = await buildPhase2VerificationReport({
      requestedCraft,
      allCrafts,
      autoDetect,
      primaryFile,
      macroFile,
      giTagFile,
      primaryImageUrl,
      macroImageUrl,
      giTagImageUrl,
      claimedDistrict,
      giTagInput,
      quotedPrice,
    });

    const resolvedCraft = report.craft;

    let recommendedArtisans = await dbStore.listArtisans({
      craftId: resolvedCraft.id,
      status: 'approved',
    });
    if (recommendedArtisans.length === 0) {
      recommendedArtisans = await dbStore.listArtisans({
        state: resolvedCraft.state,
        status: 'approved',
      });
    }

    const scanId = await dbStore.createScan({
      certificateCode: report.certificateCode,
      userId: req.user?.id || null,
      craftId: resolvedCraft.id,
      craftName: resolvedCraft.name,
      giNumber: resolvedCraft.giNumber,
      registeredYear: resolvedCraft.giYear,
      district: resolvedCraft.district,
      state: resolvedCraft.state,
      uploadedImageUrl: primaryImageUrl,
      macroImageUrl,
      giTagImageUrl,
      uploadedFileName: primaryFile.originalname,
      claimedDistrict: claimedDistrict || null,
      enteredGiTag: giTagInput || null,
      quotedPrice,
      analysisEngine: report.analysisEngine,
      overallScore: report.scores.overall,
      weaveScore: report.scores.weaveTexture,
      motifScore: report.scores.motifGeometry,
      colorScore: report.scores.colorCue,
      giScore: report.scores.giRegistry,
      verdict: report.verdict,
      paletteLabel: report.paletteLabel,
      report,
    });

    return res.status(201).json({
      scan: {
        id: scanId,
        certificateCode: report.certificateCode,
        craftId: resolvedCraft.id,
        craftName: resolvedCraft.name,
        giNumber: resolvedCraft.giNumber,
        registeredYear: resolvedCraft.giYear,
        district: resolvedCraft.district,
        state: resolvedCraft.state,
        verdict: report.verdict,
        confidence: report.scores.overall,
        weaveScore: report.scores.weaveTexture,
        motifScore: report.scores.motifGeometry,
        colorScore: report.scores.colorCue,
        giScore: report.scores.giRegistry,
        analysisEngine: report.analysisEngine,
        autoDetected: report.autoDetected,
        palette: report.paletteLabel,
        uploadedImageUrl: primaryImageUrl,
        macroImageUrl,
        giTagImageUrl,
        recommendedArtisans,
        reviewStatus: 'none',
        createdAt: report.timestamp,
        report,
      },
    });
  } catch (err) {
    console.error('Verify error:', err);
    return res.status(500).json({ error: err.message || 'Verification failed on Crafty server.' });
  }
});

app.get('/api/scans', requireAuth, async (req, res) => {
  try {
    const scans = await dbStore.listUserScans(req.user.id);
    return res.json({ scans });
  } catch (err) {
    console.error('Scans fetch error:', err);
    return res.status(500).json({ error: 'Could not load scan history.' });
  }
});

app.post('/api/scans/:id/escalate', optionalAuth, async (req, res) => {
  try {
    const escalationNotes = String(req.body?.escalationNotes || '').trim();
    const sellerReference = String(req.body?.sellerReference || '').trim();
    const updated = await dbStore.escalateScan(req.params.id, {
      escalationNotes: escalationNotes || 'Requested manual GI specialist inspection.',
      sellerReference,
    });
    if (!updated) {
      return res.status(404).json({ error: 'Scan record not found for escalation.' });
    }
    return res.json({ scan: updated });
  } catch (err) {
    console.error('Escalate error:', err);
    return res.status(500).json({ error: 'Failed to escalate scan to GI Expert queue.' });
  }
});

app.delete('/api/scans/:id', requireAuth, async (req, res) => {
  try {
    await dbStore.deleteScan(req.params.id, req.user.id);
    return res.json({ deleted: true });
  } catch (err) {
    console.error('Delete scan error:', err);
    return res.status(500).json({ error: 'Could not delete scan record.' });
  }
});

app.delete('/api/scans', requireAuth, async (req, res) => {
  try {
    await dbStore.clearUserScans(req.user.id);
    return res.json({ cleared: true });
  } catch (err) {
    console.error('Clear scans error:', err);
    return res.status(500).json({ error: 'Could not clear scan history.' });
  }
});

app.get('/api/certificates/:code', async (req, res) => {
  try {
    const certificate = await dbStore.findCertificateByCode(req.params.code.trim());
    if (!certificate) {
      return res.status(404).json({ error: 'Crafty verification certificate not found.' });
    }
    return res.json({ certificate });
  } catch (err) {
    console.error('Certificate lookup error:', err);
    return res.status(500).json({ error: 'Failed to verify certificate code.' });
  }
});

// -------------------- ARTISANS & ADMIN / EXPERT ROUTES --------------------

app.get('/api/artisans', async (req, res) => {
  try {
    const { craftId = '', state = '', category = '', search = '', status = 'approved' } = req.query;
    let artisans = await dbStore.listArtisans({ craftId, state, status });

    if (category && category !== 'All categories') {
      const crafts = await dbStore.listCrafts();
      const craftTypeMap = new Map(crafts.map((c) => [c.id, c.type]));
      artisans = artisans.filter((a) => craftTypeMap.get(a.craftId) === category);
    }

    const q = String(search).trim().toLowerCase();
    if (q) {
      artisans = artisans.filter((a) =>
        `${a.guildName} ${a.craftName} ${a.district} ${a.state} ${a.giAuthorizedNo} ${(a.specialties || []).join(' ')}`
          .toLowerCase()
          .includes(q)
      );
    }

    return res.json({ artisans, total: artisans.length });
  } catch (err) {
    console.error('Artisans fetch error:', err);
    return res.status(500).json({ error: 'Could not load verified artisan guilds.' });
  }
});

app.post('/api/artisans/apply', optionalAuth, upload.single('productImage'), async (req, res) => {
  try {
    const guildName = String(req.body?.guildName || '').trim();
    const craftId = String(req.body?.craftId || '').trim();
    const giAuthorizedNo = String(req.body?.giAuthorizedNo || '').trim();
    const workshopAddress = String(req.body?.workshopAddress || '').trim();
    const contactEmail = String(req.body?.contactEmail || '').trim();
    const specialtiesRaw = String(req.body?.specialties || '').trim();

    if (guildName.length < 3 || !craftId || !giAuthorizedNo || !workshopAddress) {
      return res.status(400).json({
        error: 'Guild name, craft category, GI authorized number, and workshop address are required.',
      });
    }

    const craft = await dbStore.findCraftById(craftId);
    if (!craft) {
      return res.status(404).json({ error: 'Selected ODOP craft does not exist.' });
    }

    const specialties = specialtiesRaw
      ? specialtiesRaw
          .split(',')
          .map((s) => s.trim())
          .filter(Boolean)
      : [];

    const productImageUrl = await saveUploadedFile(req.file);

    const artisan = await dbStore.createArtisanApplication({
      guildName,
      craftId: craft.id,
      craftName: craft.name,
      state: String(req.body?.state || craft.state).trim(),
      district: String(req.body?.district || craft.district).trim(),
      giAuthorizedNo,
      workshopAddress,
      contactEmail,
      specialties,
      productImageUrl: productImageUrl || '',
      submittedBy: req.user?.id || null,
    });

    return res.status(201).json({ artisan });
  } catch (err) {
    console.error('Artisan apply error:', err);
    return res.status(500).json({ error: 'Failed to submit artisan guild application.' });
  }
});

app.get('/api/admin/overview', requireAuth, requireExpertOrAdmin, async (_req, res) => {
  try {
    const overview = await dbStore.getAdminOverview();
    return res.json(overview);
  } catch (err) {
    console.error('Admin overview error:', err);
    return res.status(500).json({ error: 'Could not load Crafty Expert & Admin dashboard.' });
  }
});

app.patch('/api/admin/scans/:id/review', requireAuth, requireExpertOrAdmin, async (req, res) => {
  try {
    const reviewStatus = String(req.body?.reviewStatus || '').trim();
    const expertNotes = String(req.body?.expertNotes || '').trim();
    if (!['expert_verified', 'expert_flagged'].includes(reviewStatus)) {
      return res.status(400).json({ error: 'Review status must be expert_verified or expert_flagged.' });
    }
    const scan = await dbStore.reviewEscalatedScan(req.params.id, {
      reviewStatus,
      expertNotes,
      reviewedBy: req.user.name || req.user.email,
    });
    if (!scan) {
      return res.status(404).json({ error: 'Scan record not found.' });
    }
    return res.json({ scan });
  } catch (err) {
    console.error('Review scan error:', err);
    return res.status(500).json({ error: 'Could not save expert review.' });
  }
});

app.patch('/api/admin/artisans/:id/status', requireAuth, requireExpertOrAdmin, async (req, res) => {
  try {
    const status = String(req.body?.status || '').trim();
    const reviewNotes = String(req.body?.reviewNotes || '').trim();
    if (!['approved', 'rejected'].includes(status)) {
      return res.status(400).json({ error: 'Status must be approved or rejected.' });
    }
    const artisan = await dbStore.updateArtisanStatus(req.params.id, status, reviewNotes);
    if (!artisan) {
      return res.status(404).json({ error: 'Artisan application not found.' });
    }
    return res.json({ artisan });
  } catch (err) {
    console.error('Artisan moderation error:', err);
    return res.status(500).json({ error: 'Could not update artisan application.' });
  }
});

app.use((err, _req, res, _next) => {
  if (err instanceof multer.MulterError || err?.message) {
    return res.status(400).json({ error: err.message });
  }
  return res.status(500).json({ error: 'Unexpected Crafty server error.' });
});

export default app;
