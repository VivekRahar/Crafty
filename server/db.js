import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import { fileURLToPath } from 'node:url';
import { DatabaseSync } from 'node:sqlite';
import pg from 'pg';
import mongoose from 'mongoose';
import { ArtisanModel, CraftModel, ScanModel, UserModel } from './models.js';
import { SEED_ARTISANS } from './seedArtisans.js';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const rootDir = path.resolve(__dirname, '..');

const globalCache = globalThis.__craftyDbCache || (globalThis.__craftyDbCache = {
  pgPool: null,
  sqliteDb: null,
  dbMode: 'sqlite',
  initPromise: null,
});

let pgPool = globalCache.pgPool;
let sqliteDb = globalCache.sqliteDb;
let dbMode = globalCache.dbMode;
let initPromise = globalCache.initPromise;

function toSqliteSql(sql) {
  return sql.replace(/\$(\d+)/g, '?');
}

function loadSeedCrafts() {
  const candidates = [
    path.join(rootDir, 'src', 'data', 'crafts.json'),
    path.join(process.cwd(), 'src', 'data', 'crafts.json'),
  ];
  const craftsPath = candidates.find((p) => fs.existsSync(p)) || candidates[0];
  return JSON.parse(fs.readFileSync(craftsPath, 'utf8'));
}

export function normalizeCraft(row) {
  if (!row) return null;
  const rawFeatures = row.keyFeatures ?? row.key_features ?? [];
  const keyFeatures = typeof rawFeatures === 'string' ? JSON.parse(rawFeatures) : rawFeatures;
  const giYear = row.giYear ?? row.gi_year;
  const type = row.type;
  const imageUrl = row.imageUrl ?? row.image_url;

  return {
    id: row.id,
    name: row.name,
    state: row.state,
    district: row.district,
    giStatus: row.giStatus ?? row.gi_status ?? 'Registered',
    giYear,
    registeredYear: giYear,
    giNumber: row.giNumber ?? row.gi_number,
    type,
    category: type,
    description: row.description,
    keyFeatures,
    keyIndicators: keyFeatures,
    imageUrl,
    heroImage: imageUrl,
    registrySource: row.registrySource ?? row.registry_source,
  };
}

function normalizeArtisan(doc) {
  if (!doc) return null;
  const rawSpec = doc.specialties ?? [];
  const specialties = typeof rawSpec === 'string' ? JSON.parse(rawSpec) : rawSpec;
  return {
    id: String(doc._id || doc.id),
    guildName: doc.guildName ?? doc.guild_name,
    craftId: doc.craftId ?? doc.craft_id,
    craftName: doc.craftName ?? doc.craft_name,
    state: doc.state,
    district: doc.district,
    giAuthorizedNo: doc.giAuthorizedNo ?? doc.gi_authorized_no,
    workshopAddress: doc.workshopAddress ?? doc.workshop_address,
    contactEmail: doc.contactEmail ?? doc.contact_email ?? '',
    specialties,
    productImageUrl: doc.productImageUrl ?? doc.product_image_url ?? '',
    verificationStatus: doc.verificationStatus ?? doc.verification_status ?? 'pending',
    reviewNotes: doc.reviewNotes ?? doc.review_notes ?? '',
    createdAt: doc.createdAt ?? doc.created_at,
  };
}

function formatMongoScan(d) {
  return {
    id: String(d._id),
    certificateCode: d.certificateCode,
    craftId: d.craftId,
    craftName: d.craftName,
    giNumber: d.giNumber,
    registeredYear: d.registeredYear,
    district: d.district,
    state: d.state,
    verdict: d.verdict,
    confidence: d.overallScore,
    weaveScore: d.weaveScore ?? d.report?.scores?.weaveTexture ?? d.overallScore,
    motifScore: d.motifScore ?? d.report?.scores?.motifGeometry ?? d.overallScore,
    colorScore: d.colorScore,
    giScore: d.giScore,
    analysisEngine: d.analysisEngine || d.report?.analysisEngine || 'Crafty Visual Check',
    palette: d.paletteLabel,
    uploadedImageUrl: d.uploadedImageUrl,
    macroImageUrl: d.macroImageUrl,
    giTagImageUrl: d.giTagImageUrl,
    reviewStatus: d.reviewStatus || 'none',
    escalationNotes: d.escalationNotes || '',
    sellerReference: d.sellerReference || '',
    expertNotes: d.expertNotes || '',
    reviewedBy: d.reviewedBy || '',
    reviewedAt: d.reviewedAt || null,
    createdAt: d.createdAt,
    report: d.report,
  };
}

async function queryAllSql(sql, params = []) {
  if (dbMode === 'postgresql') {
    const result = await pgPool.query(sql, params);
    return result.rows;
  }
  const stmt = sqliteDb.prepare(toSqliteSql(sql));
  return stmt.all(...params);
}

async function queryOneSql(sql, params = []) {
  const rows = await queryAllSql(sql, params);
  return rows[0] || null;
}

async function executeSql(sql, params = []) {
  if (dbMode === 'postgresql') {
    return pgPool.query(sql, params);
  }
  const stmt = sqliteDb.prepare(toSqliteSql(sql));
  return stmt.run(...params);
}

export async function ensureDatabase() {
  if (!globalCache.initPromise || (dbMode === 'mongodb' && mongoose.connection.readyState !== 1)) {
    initPromise = initDatabase().catch((err) => {
      initPromise = null;
      globalCache.initPromise = null;
      throw err;
    });
    globalCache.initPromise = initPromise;
  }
  await globalCache.initPromise;
  dbMode = globalCache.dbMode;
  pgPool = globalCache.pgPool;
  sqliteDb = globalCache.sqliteDb;
  return globalCache.initPromise;
}

export async function initDatabase() {
  const mongoUri = process.env.MONGODB_URI?.trim();
  const databaseUrl = process.env.DATABASE_URL?.trim();

  if (mongoUri) {
    if (mongoose.connection.readyState !== 1) {
      await mongoose.connect(mongoUri);
    }
    dbMode = 'mongodb';
    globalCache.dbMode = 'mongodb';
    const seedCrafts = loadSeedCrafts();
    if ((await CraftModel.countDocuments()) < seedCrafts.length) {
      await CraftModel.bulkWrite(
        seedCrafts.map((craft) => ({
          updateOne: {
            filter: { id: craft.id },
            update: { $set: craft },
            upsert: true,
          },
        }))
      );
    }
    if ((await ArtisanModel.countDocuments()) === 0) {
      await ArtisanModel.insertMany(SEED_ARTISANS);
    }
    return;
  }

  if (databaseUrl) {
    const useSsl =
      process.env.PGSSL === 'true' ||
      (!databaseUrl.includes('localhost') && !databaseUrl.includes('127.0.0.1'));

    pgPool = new pg.Pool({
      connectionString: databaseUrl,
      ssl: useSsl ? { rejectUnauthorized: false } : false,
    });
    await pgPool.query('SELECT 1');
    dbMode = 'postgresql';
    globalCache.pgPool = pgPool;
    globalCache.dbMode = 'postgresql';

    const schemaSql = fs.readFileSync(path.join(__dirname, 'schema.sql'), 'utf8');
    await pgPool.query(schemaSql);
  } else {
    const dataDir = path.join(__dirname, 'data');
    fs.mkdirSync(dataDir, { recursive: true });
    const dbPath = path.join(dataDir, 'crafty.db');
    sqliteDb = new DatabaseSync(dbPath);
    sqliteDb.exec('PRAGMA foreign_keys = ON;');
    dbMode = 'sqlite';
    globalCache.sqliteDb = sqliteDb;
    globalCache.dbMode = 'sqlite';

    sqliteDb.exec(`
      CREATE TABLE IF NOT EXISTS users (
        id TEXT PRIMARY KEY,
        name TEXT NOT NULL,
        email TEXT UNIQUE NOT NULL,
        password_hash TEXT NOT NULL,
        role TEXT NOT NULL DEFAULT 'buyer',
        created_at TEXT NOT NULL DEFAULT (datetime('now'))
      );

      CREATE TABLE IF NOT EXISTS crafts (
        id TEXT PRIMARY KEY,
        name TEXT NOT NULL,
        state TEXT NOT NULL,
        district TEXT NOT NULL,
        gi_status TEXT NOT NULL DEFAULT 'Registered',
        gi_year INTEGER NOT NULL,
        gi_number TEXT NOT NULL,
        type TEXT NOT NULL,
        description TEXT NOT NULL,
        key_features TEXT NOT NULL DEFAULT '[]',
        image_url TEXT NOT NULL,
        registry_source TEXT NOT NULL
      );

      CREATE TABLE IF NOT EXISTS favorites (
        user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
        craft_id TEXT NOT NULL REFERENCES crafts(id) ON DELETE CASCADE,
        created_at TEXT NOT NULL DEFAULT (datetime('now')),
        PRIMARY KEY (user_id, craft_id)
      );

      CREATE TABLE IF NOT EXISTS scans (
        id TEXT PRIMARY KEY,
        certificate_code TEXT UNIQUE NOT NULL,
        user_id TEXT REFERENCES users(id) ON DELETE SET NULL,
        craft_id TEXT NOT NULL REFERENCES crafts(id) ON DELETE CASCADE,
        uploaded_image_url TEXT,
        uploaded_file_name TEXT,
        claimed_district TEXT,
        entered_gi_tag TEXT,
        overall_score INTEGER NOT NULL,
        color_score INTEGER NOT NULL,
        gi_score INTEGER NOT NULL,
        verdict TEXT NOT NULL,
        palette_label TEXT NOT NULL,
        report_json TEXT NOT NULL,
        review_status TEXT NOT NULL DEFAULT 'none',
        escalation_notes TEXT,
        seller_reference TEXT,
        expert_notes TEXT,
        reviewed_by TEXT,
        reviewed_at TEXT,
        created_at TEXT NOT NULL DEFAULT (datetime('now'))
      );

      CREATE TABLE IF NOT EXISTS artisans (
        id TEXT PRIMARY KEY,
        guild_name TEXT NOT NULL,
        craft_id TEXT NOT NULL REFERENCES crafts(id) ON DELETE CASCADE,
        craft_name TEXT NOT NULL,
        state TEXT NOT NULL,
        district TEXT NOT NULL,
        gi_authorized_no TEXT NOT NULL,
        workshop_address TEXT NOT NULL,
        contact_email TEXT,
        specialties TEXT NOT NULL DEFAULT '[]',
        product_image_url TEXT,
        verification_status TEXT NOT NULL DEFAULT 'pending',
        review_notes TEXT,
        submitted_by TEXT REFERENCES users(id) ON DELETE SET NULL,
        created_at TEXT NOT NULL DEFAULT (datetime('now'))
      );
    `);
  }

  await seedSqlCraftsIfEmpty();
  await seedSqlArtisansIfEmpty();
}

async function seedSqlCraftsIfEmpty() {
  for (const craft of loadSeedCrafts()) {
    await executeSql(
      `INSERT INTO crafts (
        id, name, state, district, gi_status, gi_year, gi_number,
        type, description, key_features, image_url, registry_source
      ) VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12)
      ON CONFLICT (id) DO UPDATE SET
        name = EXCLUDED.name,
        state = EXCLUDED.state,
        district = EXCLUDED.district,
        gi_status = EXCLUDED.gi_status,
        gi_year = EXCLUDED.gi_year,
        gi_number = EXCLUDED.gi_number,
        type = EXCLUDED.type,
        description = EXCLUDED.description,
        key_features = EXCLUDED.key_features,
        image_url = EXCLUDED.image_url,
        registry_source = EXCLUDED.registry_source`,
      [
        craft.id,
        craft.name,
        craft.state,
        craft.district,
        craft.giStatus || 'Registered',
        craft.giYear,
        craft.giNumber,
        craft.type,
        craft.description,
        JSON.stringify(craft.keyFeatures || []),
        craft.imageUrl,
        craft.registrySource,
      ]
    );
  }
}

async function seedSqlArtisansIfEmpty() {
  const countRow = await queryOneSql('SELECT COUNT(*) AS count FROM artisans');
  if (Number(countRow?.count || 0) > 0) return;

  for (const art of SEED_ARTISANS) {
    await executeSql(
      `INSERT INTO artisans (
        id, guild_name, craft_id, craft_name, state, district, gi_authorized_no,
        workshop_address, contact_email, specialties, verification_status
      ) VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11)
      ON CONFLICT (id) DO NOTHING`,
      [
        art.id,
        art.guildName,
        art.craftId,
        art.craftName,
        art.state,
        art.district,
        art.giAuthorizedNo,
        art.workshopAddress,
        art.contactEmail,
        JSON.stringify(art.specialties || []),
        art.verificationStatus,
      ]
    );
  }
}

export function getDbMode() {
  return dbMode;
}

export const dbStore = {
  async findUserByEmail(email) {
    if (dbMode === 'mongodb') {
      const doc = await UserModel.findOne({ email }).lean();
      return doc
        ? {
            id: String(doc._id),
            name: doc.name,
            email: doc.email,
            passwordHash: doc.passwordHash,
            role: doc.role,
          }
        : null;
    }
    const row = await queryOneSql(
      'SELECT id, name, email, password_hash, role FROM users WHERE email = $1',
      [email]
    );
    return row
      ? {
          id: row.id,
          name: row.name,
          email: row.email,
          passwordHash: row.password_hash,
          role: row.role,
        }
      : null;
  },

  async findUserById(id) {
    if (dbMode === 'mongodb') {
      if (!mongoose.Types.ObjectId.isValid(id)) return null;
      const doc = await UserModel.findById(id).lean();
      return doc
        ? {
            id: String(doc._id),
            name: doc.name,
            email: doc.email,
            role: doc.role,
            createdAt: doc.createdAt,
          }
        : null;
    }
    const row = await queryOneSql(
      'SELECT id, name, email, role, created_at FROM users WHERE id = $1',
      [id]
    );
    return row
      ? {
          id: row.id,
          name: row.name,
          email: row.email,
          role: row.role,
          createdAt: row.created_at,
        }
      : null;
  },

  async createUser({ name, email, passwordHash, role = 'buyer' }) {
    if (dbMode === 'mongodb') {
      const doc = await UserModel.create({ name, email, passwordHash, role, favorites: [] });
      return { id: String(doc._id), name: doc.name, email: doc.email, role: doc.role };
    }
    const id = crypto.randomUUID();
    await executeSql(
      'INSERT INTO users (id, name, email, password_hash, role) VALUES ($1, $2, $3, $4, $5)',
      [id, name, email, passwordHash, role]
    );
    return { id, name, email, role };
  },

  async updateUserRole(userId, role) {
    if (dbMode === 'mongodb') {
      if (!mongoose.Types.ObjectId.isValid(userId)) return null;
      const doc = await UserModel.findByIdAndUpdate(userId, { role }, { returnDocument: 'after' }).lean();
      return doc ? { id: String(doc._id), name: doc.name, email: doc.email, role: doc.role } : null;
    }
    await executeSql('UPDATE users SET role = $1 WHERE id = $2', [role, userId]);
    return this.findUserById(userId);
  },

  async listCrafts() {
    if (dbMode === 'mongodb') {
      const docs = await CraftModel.find({}).sort({ name: 1 }).lean();
      return docs.map(normalizeCraft);
    }
    const rows = await queryAllSql('SELECT * FROM crafts ORDER BY name ASC');
    return rows.map(normalizeCraft);
  },

  async findCraftById(id) {
    if (dbMode === 'mongodb') {
      const doc = await CraftModel.findOne({ id }).lean();
      return normalizeCraft(doc);
    }
    const row = await queryOneSql('SELECT * FROM crafts WHERE id = $1', [id]);
    return normalizeCraft(row);
  },

  async listFavoriteIds(userId) {
    if (dbMode === 'mongodb') {
      if (!mongoose.Types.ObjectId.isValid(userId)) return [];
      const doc = await UserModel.findById(userId).select('favorites').lean();
      return doc?.favorites || [];
    }
    const rows = await queryAllSql(
      'SELECT craft_id FROM favorites WHERE user_id = $1 ORDER BY created_at DESC',
      [userId]
    );
    return rows.map((r) => r.craft_id);
  },

  async toggleFavorite(userId, craftId) {
    if (dbMode === 'mongodb') {
      const user = await UserModel.findById(userId);
      if (!user) return { saved: false, favoriteIds: [] };
      const exists = user.favorites.includes(craftId);
      if (exists) {
        user.favorites = user.favorites.filter((id) => id !== craftId);
      } else {
        user.favorites.unshift(craftId);
      }
      await user.save();
      return { saved: !exists, favoriteIds: user.favorites };
    }

    const existing = await queryOneSql(
      'SELECT craft_id FROM favorites WHERE user_id = $1 AND craft_id = $2',
      [userId, craftId]
    );
    let saved;
    if (existing) {
      await executeSql('DELETE FROM favorites WHERE user_id = $1 AND craft_id = $2', [
        userId,
        craftId,
      ]);
      saved = false;
    } else {
      await executeSql('INSERT INTO favorites (user_id, craft_id) VALUES ($1, $2)', [
        userId,
        craftId,
      ]);
      saved = true;
    }
    const favoriteIds = await this.listFavoriteIds(userId);
    return { saved, favoriteIds };
  },

  async createScan(payload) {
    if (dbMode === 'mongodb') {
      const doc = await ScanModel.create({
        certificateCode: payload.certificateCode,
        userId:
          payload.userId && mongoose.Types.ObjectId.isValid(payload.userId)
            ? payload.userId
            : null,
        craftId: payload.craftId,
        craftName: payload.craftName,
        giNumber: payload.giNumber,
        registeredYear: payload.registeredYear,
        district: payload.district,
        state: payload.state,
        uploadedImageUrl: payload.uploadedImageUrl,
        macroImageUrl: payload.macroImageUrl || null,
        giTagImageUrl: payload.giTagImageUrl || null,
        uploadedFileName: payload.uploadedFileName,
        claimedDistrict: payload.claimedDistrict,
        enteredGiTag: payload.enteredGiTag,
        quotedPrice: payload.quotedPrice ?? null,
        analysisEngine: payload.analysisEngine || 'Crafty Visual Check',
        overallScore: payload.overallScore,
        weaveScore: payload.weaveScore ?? 0,
        motifScore: payload.motifScore ?? 0,
        colorScore: payload.colorScore,
        giScore: payload.giScore,
        verdict: payload.verdict,
        paletteLabel: payload.paletteLabel,
        report: payload.report,
        reviewStatus: 'none',
      });
      return String(doc._id);
    }

    const scanId = crypto.randomUUID();
    await executeSql(
      `INSERT INTO scans (
        id, certificate_code, user_id, craft_id, uploaded_image_url, uploaded_file_name,
        claimed_district, entered_gi_tag, overall_score, color_score, gi_score,
        verdict, palette_label, report_json, review_status
      ) VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12, $13, $14, 'none')`,
      [
        scanId,
        payload.certificateCode,
        payload.userId || null,
        payload.craftId,
        payload.uploadedImageUrl,
        payload.uploadedFileName,
        payload.claimedDistrict || null,
        payload.enteredGiTag || null,
        payload.overallScore,
        payload.colorScore,
        payload.giScore,
        payload.verdict,
        payload.paletteLabel,
        JSON.stringify(payload.report),
      ]
    );
    return scanId;
  },

  async listUserScans(userId) {
    if (dbMode === 'mongodb') {
      if (!mongoose.Types.ObjectId.isValid(userId)) return [];
      const docs = await ScanModel.find({ userId }).sort({ createdAt: -1 }).limit(30).lean();
      return docs.map(formatMongoScan);
    }

    const rows = await queryAllSql(
      `SELECT s.*, c.name AS craft_name, c.gi_number, c.gi_year, c.district, c.state
       FROM scans s
       JOIN crafts c ON c.id = s.craft_id
       WHERE s.user_id = $1
       ORDER BY s.created_at DESC
       LIMIT 30`,
      [userId]
    );
    return rows.map((r) => ({
      id: r.id,
      certificateCode: r.certificate_code,
      craftId: r.craft_id,
      craftName: r.craft_name,
      giNumber: r.gi_number,
      registeredYear: r.gi_year,
      district: r.district,
      state: r.state,
      verdict: r.verdict,
      confidence: r.overall_score,
      colorScore: r.color_score,
      giScore: r.gi_score,
      palette: r.palette_label,
      uploadedImageUrl: r.uploaded_image_url,
      reviewStatus: r.review_status || 'none',
      escalationNotes: r.escalation_notes || '',
      expertNotes: r.expert_notes || '',
      reviewedBy: r.reviewed_by || '',
      createdAt: r.created_at,
      report: typeof r.report_json === 'string' ? JSON.parse(r.report_json) : r.report_json,
    }));
  },

  async deleteScan(scanId, userId) {
    if (dbMode === 'mongodb') {
      if (!mongoose.Types.ObjectId.isValid(scanId)) return;
      await ScanModel.deleteOne({ _id: scanId, userId });
      return;
    }
    await executeSql('DELETE FROM scans WHERE id = $1 AND user_id = $2', [scanId, userId]);
  },

  async clearUserScans(userId) {
    if (dbMode === 'mongodb') {
      await ScanModel.deleteMany({ userId });
      return;
    }
    await executeSql('DELETE FROM scans WHERE user_id = $1', [userId]);
  },

  async findCertificateByCode(code) {
    if (dbMode === 'mongodb') {
      const doc = await ScanModel.findOne({ certificateCode: code }).lean();
      if (!doc) return null;
      return {
        certificateCode: doc.certificateCode,
        craftName: doc.craftName,
        district: doc.district,
        state: doc.state,
        giNumber: doc.giNumber,
        giYear: doc.registeredYear,
        overallScore: doc.overallScore,
        verdict: doc.verdict,
        reviewStatus: doc.reviewStatus || 'none',
        expertNotes: doc.expertNotes || '',
        uploadedImageUrl: doc.uploadedImageUrl,
        createdAt: doc.createdAt,
        report: doc.report,
      };
    }

    const row = await queryOneSql(
      `SELECT s.*, c.name AS craft_name, c.district, c.state, c.gi_number, c.gi_year
       FROM scans s
       JOIN crafts c ON c.id = s.craft_id
       WHERE s.certificate_code = $1`,
      [code]
    );
    if (!row) return null;
    const report =
      typeof row.report_json === 'string' ? JSON.parse(row.report_json) : row.report_json;
    return {
      certificateCode: row.certificate_code,
      craftName: row.craft_name,
      district: row.district,
      state: row.state,
      giNumber: row.gi_number,
      giYear: row.gi_year,
      overallScore: row.overall_score,
      verdict: row.verdict,
      reviewStatus: row.review_status || 'none',
      expertNotes: row.expert_notes || '',
      uploadedImageUrl: row.uploaded_image_url,
      createdAt: row.created_at,
      report,
    };
  },

  // -------------------- ARTISANS & EXPERT REVIEW --------------------

  async listArtisans({ craftId = '', state = '', status = 'approved' } = {}) {
    if (dbMode === 'mongodb') {
      const filter = {};
      if (craftId) filter.craftId = craftId;
      if (state && state !== 'All states') filter.state = state;
      if (status && status !== 'all') filter.verificationStatus = status;
      const docs = await ArtisanModel.find(filter).sort({ createdAt: -1 }).lean();
      return docs.map(normalizeArtisan);
    }

    const rows = await queryAllSql('SELECT * FROM artisans ORDER BY created_at DESC');
    return rows
      .map(normalizeArtisan)
      .filter((a) => (!craftId || a.craftId === craftId))
      .filter((a) => (!state || state === 'All states' || a.state === state))
      .filter((a) => (status === 'all' || !status ? true : a.verificationStatus === status));
  },

  async createArtisanApplication(payload) {
    if (dbMode === 'mongodb') {
      const doc = await ArtisanModel.create({
        guildName: payload.guildName,
        craftId: payload.craftId,
        craftName: payload.craftName,
        state: payload.state,
        district: payload.district,
        giAuthorizedNo: payload.giAuthorizedNo,
        workshopAddress: payload.workshopAddress,
        contactEmail: payload.contactEmail || '',
        specialties: payload.specialties || [],
        productImageUrl: payload.productImageUrl || '',
        verificationStatus: 'pending',
        submittedBy:
          payload.submittedBy && mongoose.Types.ObjectId.isValid(payload.submittedBy)
            ? payload.submittedBy
            : null,
      });
      return normalizeArtisan(doc.toObject());
    }

    const id = `art-${crypto.randomUUID().slice(0, 8)}`;
    await executeSql(
      `INSERT INTO artisans (
        id, guild_name, craft_id, craft_name, state, district, gi_authorized_no,
        workshop_address, contact_email, specialties, product_image_url, verification_status, submitted_by
      ) VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, 'pending', $12)`,
      [
        id,
        payload.guildName,
        payload.craftId,
        payload.craftName,
        payload.state,
        payload.district,
        payload.giAuthorizedNo,
        payload.workshopAddress,
        payload.contactEmail || '',
        JSON.stringify(payload.specialties || []),
        payload.productImageUrl || '',
        payload.submittedBy || null,
      ]
    );
    const row = await queryOneSql('SELECT * FROM artisans WHERE id = $1', [id]);
    return normalizeArtisan(row);
  },

  async updateArtisanStatus(id, verificationStatus, reviewNotes = '') {
    if (dbMode === 'mongodb') {
      const filter = mongoose.Types.ObjectId.isValid(id) ? { _id: id } : { id };
      const doc = await ArtisanModel.findOneAndUpdate(
        filter,
        { verificationStatus, reviewNotes },
        { returnDocument: 'after' }
      ).lean();
      return normalizeArtisan(doc);
    }
    await executeSql(
      'UPDATE artisans SET verification_status = $1, review_notes = $2 WHERE id = $3',
      [verificationStatus, reviewNotes, id]
    );
    const row = await queryOneSql('SELECT * FROM artisans WHERE id = $1', [id]);
    return normalizeArtisan(row);
  },

  async escalateScan(scanId, { escalationNotes = '', sellerReference = '' }) {
    if (dbMode === 'mongodb') {
      if (!mongoose.Types.ObjectId.isValid(scanId)) return null;
      const doc = await ScanModel.findByIdAndUpdate(
        scanId,
        {
          reviewStatus: 'escalated',
          escalationNotes,
          sellerReference,
        },
        { returnDocument: 'after' }
      ).lean();
      return doc ? formatMongoScan(doc) : null;
    }

    await executeSql(
      `UPDATE scans SET review_status = 'escalated', escalation_notes = $1, seller_reference = $2 WHERE id = $3`,
      [escalationNotes, sellerReference, scanId]
    );
    const row = await queryOneSql(
      `SELECT s.*, c.name AS craft_name, c.gi_number, c.gi_year, c.district, c.state
       FROM scans s JOIN crafts c ON c.id = s.craft_id WHERE s.id = $1`,
      [scanId]
    );
    return row
      ? {
          id: row.id,
          certificateCode: row.certificate_code,
          craftId: row.craft_id,
          craftName: row.craft_name,
          reviewStatus: row.review_status,
          escalationNotes: row.escalation_notes,
          sellerReference: row.seller_reference,
        }
      : null;
  },

  async reviewEscalatedScan(scanId, { reviewStatus, expertNotes = '', reviewedBy = '' }) {
    const now = new Date().toISOString();
    if (dbMode === 'mongodb') {
      if (!mongoose.Types.ObjectId.isValid(scanId)) return null;
      const doc = await ScanModel.findByIdAndUpdate(
        scanId,
        { reviewStatus, expertNotes, reviewedBy, reviewedAt: new Date() },
        { returnDocument: 'after' }
      ).lean();
      return doc ? formatMongoScan(doc) : null;
    }

    await executeSql(
      `UPDATE scans SET review_status = $1, expert_notes = $2, reviewed_by = $3, reviewed_at = $4 WHERE id = $5`,
      [reviewStatus, expertNotes, reviewedBy, now, scanId]
    );
    const row = await queryOneSql(
      `SELECT s.*, c.name AS craft_name, c.gi_number, c.gi_year, c.district, c.state
       FROM scans s JOIN crafts c ON c.id = s.craft_id WHERE s.id = $1`,
      [scanId]
    );
    return row
      ? {
          id: row.id,
          certificateCode: row.certificate_code,
          craftName: row.craft_name,
          reviewStatus: row.review_status,
          expertNotes: row.expert_notes,
          reviewedBy: row.reviewed_by,
        }
      : null;
  },

  async getAdminOverview() {
    if (dbMode === 'mongodb') {
      const [
        totalCrafts,
        totalScans,
        escalatedScansDocs,
        artisansDocs,
        topCraftsAgg,
      ] = await Promise.all([
        CraftModel.countDocuments(),
        ScanModel.countDocuments(),
        ScanModel.find({
          reviewStatus: { $in: ['escalated', 'expert_verified', 'expert_flagged'] },
        })
          .sort({ updatedAt: -1 })
          .limit(30)
          .lean(),
        ArtisanModel.find({}).sort({ createdAt: -1 }).lean(),
        ScanModel.aggregate([
          { $group: { _id: '$craftName', count: { $sum: 1 }, avgScore: { $avg: '$overallScore' } } },
          { $sort: { count: -1 } },
          { $limit: 5 },
        ]),
      ]);

      const artisans = artisansDocs.map(normalizeArtisan);
      const scansQueue = escalatedScansDocs.map(formatMongoScan);
      return {
        stats: {
          totalCrafts,
          totalScans,
          escalatedPending: scansQueue.filter((s) => s.reviewStatus === 'escalated').length,
          approvedArtisans: artisans.filter((a) => a.verificationStatus === 'approved').length,
          pendingArtisans: artisans.filter((a) => a.verificationStatus === 'pending').length,
        },
        topCrafts: topCraftsAgg.map((t) => ({
          craftName: t._id,
          count: t.count,
          avgScore: Math.round(t.avgScore || 0),
        })),
        scansQueue,
        artisansQueue: artisans,
      };
    }

    const [craftsRows, scansRows, artisansRows] = await Promise.all([
      queryAllSql('SELECT id FROM crafts'),
      queryAllSql(
        `SELECT s.*, c.name AS craft_name, c.gi_number, c.gi_year, c.district, c.state
         FROM scans s JOIN crafts c ON c.id = s.craft_id ORDER BY s.created_at DESC`
      ),
      queryAllSql('SELECT * FROM artisans ORDER BY created_at DESC'),
    ]);

    const artisans = artisansRows.map(normalizeArtisan);
    const scansQueue = scansRows
      .filter((r) => r.review_status && r.review_status !== 'none')
      .map((r) => ({
        id: r.id,
        certificateCode: r.certificate_code,
        craftId: r.craft_id,
        craftName: r.craft_name,
        giNumber: r.gi_number,
        district: r.district,
        state: r.state,
        verdict: r.verdict,
        confidence: r.overall_score,
        uploadedImageUrl: r.uploaded_image_url,
        reviewStatus: r.review_status,
        escalationNotes: r.escalation_notes || '',
        sellerReference: r.seller_reference || '',
        expertNotes: r.expert_notes || '',
        reviewedBy: r.reviewed_by || '',
        createdAt: r.created_at,
      }));

    return {
      stats: {
        totalCrafts: craftsRows.length,
        totalScans: scansRows.length,
        escalatedPending: scansQueue.filter((s) => s.reviewStatus === 'escalated').length,
        approvedArtisans: artisans.filter((a) => a.verificationStatus === 'approved').length,
        pendingArtisans: artisans.filter((a) => a.verificationStatus === 'pending').length,
      },
      topCrafts: [],
      scansQueue,
      artisansQueue: artisans,
    };
  },
};
