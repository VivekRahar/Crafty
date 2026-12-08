import { useEffect, useRef, useState } from 'react';
import {
  AlertTriangle,
  ArrowRight,
  Award,
  Check,
  CircleHelp,
  Clock3,
  ExternalLink,
  Heart,
  ImagePlus,
  IndianRupee,
  Layers,
  MapPin,
  RotateCcw,
  Search,
  ShieldCheck,
  Sparkles,
  Tag,
  Trash2,
  X,
} from 'lucide-react';
import { Route, Routes, useNavigate, useParams } from 'react-router-dom';
import localCraftRecords from './data/crafts.json';
import { useCraftScan } from './hooks/useCraftScan';
import { useLocalStorage } from './hooks/useLocalStorage';
import { craftyApi, getAuthToken, resolveAssetUrl, setAuthToken } from './services/apiClient';
import { SidebarLayout } from './components/layout/SidebarLayout';
import { CraftyLogo } from './components/common/CraftyLogo';
import { CraftyCertificateModal } from './components/authenticity/CraftyCertificateModal';
import { ArtisansDirectoryPage, AdminExpertPage } from './views/CommunityViews';

const normalizeFallbackCrafts = (records) =>
  records.map((record) => ({
    ...record,
    category: record.type,
    registeredYear: record.giYear,
    heroImage: record.imageUrl,
    keyIndicators: record.keyFeatures || [],
  }));

const FALLBACK_CRAFTS = normalizeFallbackCrafts(localCraftRecords);
const FEATURED_IDS = ['pashmina-kashmir', 'banarasi-brocade', 'jaipur-blue-pottery', 'madhubani-painting'];

function ScoreBar({ label, value }) {
  const barColor =
    value >= 75 ? 'bg-sky-600' : value >= 52 ? 'bg-amber-500' : 'bg-rose-500';

  return (
    <div className="py-1.5">
      <div className="flex items-center justify-between text-xs">
        <span className="text-slate-600">{label}</span>
        <strong className="text-slate-900">{value}%</strong>
      </div>
      <div className="mt-1.5 h-1.5 w-full overflow-hidden rounded-sm bg-sky-100">
        <div
          className={`h-full rounded-sm ${barColor}`}
          style={{ width: `${Math.min(100, Math.max(0, value))}%` }}
        />
      </div>
    </div>
  );
}

function CraftyApp({ page }) {
  const routerNavigate = useNavigate();
  const { id: routeCraftId, code: routeCertCode } = useParams();

  const [crafts, setCrafts] = useState(FALLBACK_CRAFTS);
  const [apiHealth, setApiHealth] = useState({ online: false, database: 'local' });

  const [craftId, setCraftId] = useLocalStorage('crafty-selected-craft', 'auto');
  const [image, setImage] = useState(null);
  const [macroImage, setMacroImage] = useState(null);
  const [giTagImage, setGiTagImage] = useState(null);
  const [claimedDistrict, setClaimedDistrict] = useState('');
  const [giTagInput, setGiTagInput] = useState('');
  const [quotedPrice, setQuotedPrice] = useState('');
  const { scan, setScan, error: uploadError, setError: setUploadError, loading, analyze } = useCraftScan();
  const [certificateModalScan, setCertificateModalScan] = useState(null);

  const [query, setQuery] = useState('');
  const [showAll, setShowAll] = useState(true);
  const [stateFilter, setStateFilter] = useState('All states');
  const [districtFilter, setDistrictFilter] = useState('All districts');
  const [typeFilter, setTypeFilter] = useState('All types');
  const [giOnly, setGiOnly] = useState(false);

  const [favorites, setFavorites] = useLocalStorage('crafty-favorites', []);
  const [history, setHistory] = useLocalStorage('crafty-scan-history', []);

  const [account, setAccount] = useState(null);
  const [authMode, setAuthMode] = useState('login');
  const [authMessage, setAuthMessage] = useState('');
  const [authBusy, setAuthBusy] = useState(false);

  const [certQuery, setCertQuery] = useState(routeCertCode || '');
  const [certResult, setCertResult] = useState(null);
  const [certError, setCertError] = useState('');
  const [certLoading, setCertLoading] = useState(false);

  const [detailArtisans, setDetailArtisans] = useState([]);
  const [escalatingId, setEscalatingId] = useState('');
  const [escalationMsg, setEscalationMsg] = useState('');

  const inputRef = useRef(null);
  const macroRef = useRef(null);
  const giTagRef = useRef(null);

  useEffect(() => {
    let active = true;
    async function bootstrap() {
      try {
        const health = await craftyApi.health();
        if (active) {
          setApiHealth({
            online: true,
            database: health.database || 'mongodb',
          });
        }
      } catch {
        if (active) setApiHealth({ online: false, database: 'json' });
      }

      try {
        const data = await craftyApi.listCrafts();
        if (active && Array.isArray(data?.crafts) && data.crafts.length > 0) {
          setCrafts(data.crafts);
        }
      } catch {
        // Keep bundled fallback crafts when offline
      }

      if (getAuthToken()) {
        try {
          const [{ user }, favData, scanData] = await Promise.all([
            craftyApi.me(),
            craftyApi.listFavorites(),
            craftyApi.listScans(),
          ]);
          if (active) {
            setAccount(user);
            if (Array.isArray(favData?.favoriteIds)) setFavorites(favData.favoriteIds);
            if (Array.isArray(scanData?.scans)) setHistory(scanData.scans);
          }
        } catch {
          setAuthToken('');
          if (active) setAccount(null);
        }
      }
    }
    bootstrap();
    return () => {
      active = false;
    };
  }, []);

  useEffect(() => {
    if (!image?.url) return undefined;
    const objectUrl = image.url;
    return () => URL.revokeObjectURL(objectUrl);
  }, [image?.url]);

  useEffect(() => {
    if (!macroImage?.url) return undefined;
    const objectUrl = macroImage.url;
    return () => URL.revokeObjectURL(objectUrl);
  }, [macroImage?.url]);

  useEffect(() => {
    if (!giTagImage?.url) return undefined;
    const objectUrl = giTagImage.url;
    return () => URL.revokeObjectURL(objectUrl);
  }, [giTagImage?.url]);

  useEffect(() => {
    if (page === 'certificate' && routeCertCode) {
      handleLookupCertificate(routeCertCode);
    }
  }, [page, routeCertCode]);

  useEffect(() => {
    if (page === 'detail' && routeCraftId) {
      craftyApi
        .getCraft(routeCraftId)
        .then((res) => setDetailArtisans(res.artisans || []))
        .catch(() => setDetailArtisans([]));
    }
  }, [page, routeCraftId]);

  const isAutoDetect = craftId === 'auto';
  const samples = FEATURED_IDS.map((id) => crafts.find((c) => c.id === id)).filter(Boolean);
  const craft =
    page === 'detail'
      ? crafts.find(({ id }) => id === routeCraftId) ?? crafts[0]
      : scan?.craftId
      ? crafts.find(({ id }) => id === scan.craftId) ?? crafts[0]
      : isAutoDetect
      ? crafts[0]
      : crafts.find(({ id }) => id === craftId) ?? crafts[0];

  const states = [...new Set(crafts.map((item) => item.state))].sort();
  const districts = [
    ...new Set(
      crafts
        .filter((item) => stateFilter === 'All states' || item.state === stateFilter)
        .map((item) => item.district)
    ),
  ].sort();
  const categories = [...new Set(crafts.map((item) => item.category || item.type))].sort();

  const filtered = crafts.filter(
    (item) =>
      `${item.name} ${item.state} ${item.district} ${item.giNumber}`
        .toLowerCase()
        .includes(query.toLowerCase()) &&
      (stateFilter === 'All states' || item.state === stateFilter) &&
      (districtFilter === 'All districts' || item.district === districtFilter) &&
      (typeFilter === 'All types' || (item.category || item.type) === typeFilter) &&
      (!giOnly || Boolean(item.giNumber))
  );

  const navigate = (nextPage) => {
    const paths = {
      home: '/',
      library: '/library',
      artisans: '/artisans',
      history: '/history',
      certificate: '/certificate',
      admin: '/admin',
      auth: '/account',
    };
    routerNavigate(paths[nextPage] || '/');
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const chooseImage = (file, setter) => {
    if (!file) return;
    setter({ name: file.name, url: URL.createObjectURL(file), file });
    setScan(null);
    setUploadError('');
  };

  const resetUpload = () => {
    setImage(null);
    setMacroImage(null);
    setGiTagImage(null);
    setScan(null);
    setUploadError('');
    setClaimedDistrict('');
    setGiTagInput('');
    setQuotedPrice('');
    if (inputRef.current) inputRef.current.value = '';
    if (macroRef.current) macroRef.current.value = '';
    if (giTagRef.current) giTagRef.current.value = '';
  };

  const handleAnalyze = async () => {
    const result = await analyze(image?.file, craft, {
      autoDetect: isAutoDetect,
      macroFile: macroImage?.file || null,
      giTagFile: giTagImage?.file || null,
      claimedDistrict,
      giTagInput,
      quotedPrice,
    });
    if (result) {
      setHistory((prev) => [result, ...prev.filter((item) => item.id !== result.id)].slice(0, 20));
    }
  };

  const handleToggleFavorite = async (targetCraftId) => {
    if (account && apiHealth.online) {
      try {
        const res = await craftyApi.toggleFavorite(targetCraftId);
        if (Array.isArray(res.favoriteIds)) {
          setFavorites(res.favoriteIds);
          return;
        }
      } catch {
        // Fallback to local update
      }
    }
    setFavorites((prev) =>
      prev.includes(targetCraftId) ? prev.filter((id) => id !== targetCraftId) : [...prev, targetCraftId]
    );
  };

  const handleClearHistory = async () => {
    if (account && apiHealth.online) {
      try {
        await craftyApi.clearScans();
      } catch {
        // Ignore if offline
      }
    }
    setHistory([]);
  };

  const handleDeleteScan = async (scanId) => {
    if (account && apiHealth.online) {
      try {
        await craftyApi.deleteScan(scanId);
      } catch {
        // Ignore if offline
      }
    }
    setHistory((prev) => prev.filter((item) => item.id !== scanId));
  };

  const handleAuth = async (event) => {
    event.preventDefault();
    setAuthMessage('');
    setAuthBusy(true);
    const form = new FormData(event.currentTarget);
    const name = String(form.get('name') || '').trim();
    const email = String(form.get('email') || '').trim().toLowerCase();
    const password = String(form.get('password') || '');
    const role = String(form.get('role') || 'buyer').trim();

    try {
      const response =
        authMode === 'register'
          ? await craftyApi.register({ name, email, password, role })
          : await craftyApi.login({ email, password });

      setAuthToken(response.token);
      setAccount(response.user);

      try {
        const [favData, scanData] = await Promise.all([
          craftyApi.listFavorites(),
          craftyApi.listScans(),
        ]);
        if (Array.isArray(favData?.favoriteIds)) setFavorites(favData.favoriteIds);
        if (Array.isArray(scanData?.scans)) setHistory(scanData.scans);
      } catch {
        // Optional sync
      }

      navigate('home');
    } catch (err) {
      setAuthMessage(err.message || 'Authentication failed. Ensure Crafty server is running.');
    } finally {
      setAuthBusy(false);
    }
  };

  const handleSignOut = () => {
    setAuthToken('');
    setAccount(null);
    navigate('home');
  };

  const handleEscalateScan = async (targetScan) => {
    if (!targetScan?.id || String(targetScan.id).startsWith('local-')) {
      setEscalationMsg('Connect to the Crafty server to send a scan for specialist review.');
      return;
    }
    setEscalatingId(targetScan.id);
    setEscalationMsg('');
    try {
      const res = await craftyApi.escalateScan(targetScan.id, {
        escalationNotes: `Requested GI specialist check for ${targetScan.craftName}.`,
      });
      const updated = { ...targetScan, reviewStatus: res.scan?.reviewStatus || 'escalated' };
      if (scan?.id === targetScan.id) setScan(updated);
      setHistory((prev) => prev.map((item) => (item.id === targetScan.id ? updated : item)));
      setEscalationMsg(`Sent ${targetScan.certificateCode} to the GI review queue.`);
    } catch (err) {
      setEscalationMsg(err.message || 'Could not escalate scan.');
    } finally {
      setEscalatingId('');
    }
  };

  const handleLookupCertificate = async (codeOverride) => {
    const code = (codeOverride ?? certQuery).trim();
    if (!code) {
      setCertError('Enter a Crafty certificate ID (e.g., CRFT-PAS-2026-12345).');
      return;
    }
    setCertLoading(true);
    setCertError('');
    setCertResult(null);
    try {
      const data = await craftyApi.lookupCertificate(code);
      setCertResult(data.certificate);
    } catch (err) {
      setCertError(err.message || 'Certificate not found in Crafty database.');
    } finally {
      setCertLoading(false);
    }
  };

  const report = scan?.report || null;
  const cvMetrics = report?.cvMetrics || null;
  const scores =
    report?.scores ||
    (scan
      ? {
          overall: scan.confidence,
          weaveTexture: scan.weaveScore ?? scan.confidence,
          motifGeometry: scan.motifScore ?? scan.confidence,
          colorCue: scan.colorScore ?? scan.confidence,
          giRegistry: scan.giScore ?? 78,
        }
      : null);

  return (
    <SidebarLayout
      activePage={page}
      onNavigate={navigate}
      account={account}
      onSignOut={handleSignOut}
      craftsCount={crafts.length}
      favoritesCount={favorites.length}
      historyCount={history.length}
    >
      {/* HOME: HERO + CRAFT VERIFICATION WORKBENCH */}
      {page === 'home' && (
        <div className="space-y-8">
          <section className="rounded-xl border border-sky-300 bg-white p-6 shadow-sm sm:p-8">
            <div className="grid items-center gap-8 lg:grid-cols-[1.2fr_0.8fr]">
              <div>
                <h1 className="font-serif text-3xl font-bold leading-tight text-slate-900 sm:text-5xl">
                  Check Indian crafts with{' '}
                  <span className="text-sky-600">GI confidence.</span>
                </h1>
                <p className="mt-3.5 max-w-xl text-sm leading-6 text-slate-600 sm:text-base">
                  Upload photos of Pashmina, Banarasi silk, Blue Pottery, Madhubani paintings, or
                  regional GI crafts. Crafty compares colour palettes, surface details, and
                  official Geographical Indication records side by side.
                </p>
                <div className="mt-6 flex flex-wrap gap-3">
                  <a
                    href="#verify-studio"
                    className="inline-flex items-center gap-2 rounded-lg bg-sky-600 px-5 py-2.5 text-sm font-semibold text-white transition hover:bg-sky-700"
                  >
                    Start Craft Check
                    <ArrowRight size={16} />
                  </a>
                  <button
                    type="button"
                    onClick={() => {
                      setShowAll(true);
                      navigate('library');
                    }}
                    className="inline-flex items-center gap-2 rounded-lg border border-sky-300 bg-sky-50 px-5 py-2.5 text-sm font-semibold text-slate-800 transition hover:bg-sky-100"
                  >
                    Explore {crafts.length} Crafts
                  </button>
                </div>
              </div>

              <div className="mx-auto w-full max-w-md">
                <img
                  src="/crafts/pashmina-kashmir.jpg"
                  alt="Kashmiri Pashmina handicraft featured in Crafty"
                  className="h-56 w-full rounded-lg border border-sky-200 object-cover sm:h-64"
                />
                <div className="mt-2.5 flex items-center justify-between text-xs text-slate-600">
                  <span className="font-serif text-sm font-bold text-slate-900">
                    Kashmiri Pashmina
                  </span>
                  <span className="inline-flex items-center gap-1 font-medium text-sky-700">
                    <MapPin size={12} /> Srinagar · GI #0046
                  </span>
                </div>
              </div>
            </div>
          </section>

          {/* Main Verification Workbench */}
          <section id="verify-studio" className="scroll-mt-20">
            <div className="mb-5 border-b border-sky-300 pb-3">
              <p className="text-xs font-semibold uppercase tracking-wider text-sky-700">
                Crafty Inspection Desk
              </p>
              <h2 className="mt-1 font-serif text-2xl font-bold text-slate-900 sm:text-3xl">
                Inspect craft texture, colour &amp; GI tag
              </h2>
            </div>

            <div className="grid gap-6 lg:grid-cols-[1.06fr_0.94fr]">
              {/* Left Upload & Metadata Card */}
              <div className="crafty-card rounded-xl p-5 sm:p-6">
                <div className="mb-4 flex items-center justify-between">
                  <span className="text-xs font-semibold uppercase tracking-wider text-slate-500">
                    01 / Primary Craft Photo (Required)
                  </span>
                  {(image || macroImage || giTagImage) && (
                    <button
                      type="button"
                      onClick={resetUpload}
                      className="inline-flex items-center gap-1 text-xs font-medium text-sky-700 hover:underline"
                    >
                      <RotateCcw size={13} /> Clear all
                    </button>
                  )}
                </div>

                <button
                  type="button"
                  onClick={() => inputRef.current?.click()}
                  onDragOver={(e) => e.preventDefault()}
                  onDrop={(e) => {
                    e.preventDefault();
                    chooseImage(e.dataTransfer.files?.[0], setImage);
                  }}
                  className={`group relative flex min-h-[200px] w-full flex-col items-center justify-center overflow-hidden rounded-lg border-2 border-dashed transition ${
                    image
                      ? 'border-sky-500 bg-sky-50'
                      : 'border-sky-300 bg-sky-50/60 hover:border-sky-500 hover:bg-sky-50'
                  }`}
                >
                  {image ? (
                    <>
                      <img
                        src={image.url}
                        alt="Uploaded primary craft preview"
                        className="absolute inset-0 h-full w-full bg-slate-950 object-contain"
                      />
                      <span className="absolute bottom-2.5 left-2.5 rounded-md bg-black/80 px-2.5 py-1 text-xs font-medium text-white">
                        {image.name}
                      </span>
                    </>
                  ) : (
                    <div className="px-4 text-center">
                      <ImagePlus size={26} className="mx-auto mb-2.5 text-sky-600" />
                      <p className="text-sm font-semibold text-slate-900">
                        Drop primary craft photo here or <span className="text-sky-600">browse</span>
                      </p>
                      <p className="mt-1 text-xs text-slate-500">JPG, PNG, or WEBP · max 5 MB</p>
                    </div>
                  )}
                </button>
                <input
                  ref={inputRef}
                  className="hidden"
                  type="file"
                  accept="image/jpeg,image/png,image/webp"
                  onChange={(e) => chooseImage(e.target.files?.[0], setImage)}
                />

                {/* Optional Multi-Angle Uploads */}
                <div className="mt-4 grid gap-3 sm:grid-cols-2">
                  <button
                    type="button"
                    onClick={() => macroRef.current?.click()}
                    className={`flex items-center gap-3 rounded-lg border p-3 text-left transition ${
                      macroImage
                        ? 'border-sky-500 bg-sky-50'
                        : 'border-sky-200 bg-sky-50/40 hover:border-sky-400'
                    }`}
                  >
                    <Layers size={18} className="shrink-0 text-sky-600" />
                    <div className="min-w-0">
                      <p className="truncate text-xs font-semibold text-slate-900">
                        {macroImage ? macroImage.name : 'Close-up / Reverse Weave (Optional)'}
                      </p>
                      <p className="text-[11px] text-slate-500">Helps inspect weave &amp; grain</p>
                    </div>
                  </button>
                  <input
                    ref={macroRef}
                    className="hidden"
                    type="file"
                    accept="image/jpeg,image/png,image/webp"
                    onChange={(e) => chooseImage(e.target.files?.[0], setMacroImage)}
                  />

                  <button
                    type="button"
                    onClick={() => giTagRef.current?.click()}
                    className={`flex items-center gap-3 rounded-lg border p-3 text-left transition ${
                      giTagImage
                        ? 'border-sky-500 bg-sky-50'
                        : 'border-sky-200 bg-sky-50/40 hover:border-sky-400'
                    }`}
                  >
                    <Tag size={18} className="shrink-0 text-sky-600" />
                    <div className="min-w-0">
                      <p className="truncate text-xs font-semibold text-slate-900">
                        {giTagImage ? giTagImage.name : 'GI Tag / Hologram (Optional)'}
                      </p>
                      <p className="text-[11px] text-slate-500">Label &amp; tag cross-check</p>
                    </div>
                  </button>
                  <input
                    ref={giTagRef}
                    className="hidden"
                    type="file"
                    accept="image/jpeg,image/png,image/webp"
                    onChange={(e) => chooseImage(e.target.files?.[0], setGiTagImage)}
                  />
                </div>

                {/* Craft Selection + Auto-Detect */}
                <div className="mt-6">
                  <div className="flex items-center justify-between">
                    <label
                      htmlFor="scan-craft"
                      className="block text-xs font-semibold uppercase tracking-wider text-slate-500"
                    >
                      02 / Craft Reference
                    </label>
                    <button
                      type="button"
                      onClick={() => {
                        setCraftId('auto');
                        setScan(null);
                      }}
                      className={`text-xs font-semibold transition ${
                        isAutoDetect ? 'text-sky-700 underline' : 'text-slate-500 hover:text-slate-900'
                      }`}
                    >
                      Auto-Match Craft
                    </button>
                  </div>

                  <select
                    id="scan-craft"
                    value={craftId}
                    onChange={(event) => {
                      setCraftId(event.target.value);
                      setScan(null);
                    }}
                    className="mt-2 w-full rounded-lg border border-sky-300 bg-white px-3.5 py-2.5 text-sm text-slate-900"
                  >
                    <option value="auto">Auto-Match Craft from Uploaded Photo</option>
                    {crafts.map((item) => (
                      <option key={item.id} value={item.id}>
                        {item.name} · {item.district}, {item.state}
                      </option>
                    ))}
                  </select>

                  <div className="mt-3 grid grid-cols-2 gap-2 sm:grid-cols-4">
                    {samples.map((item) => (
                      <button
                        key={item.id}
                        type="button"
                        onClick={() => {
                          setCraftId(item.id);
                          setScan(null);
                        }}
                        className={`rounded-lg border px-3 py-2 text-left transition ${
                          craftId === item.id
                            ? 'border-sky-600 bg-sky-50 text-slate-900'
                            : 'border-sky-200 bg-white text-slate-700 hover:border-sky-400'
                        }`}
                      >
                        <span className="block truncate text-xs font-semibold">{item.name}</span>
                        <span className="mt-0.5 block truncate text-[10px] text-slate-500">
                          {item.state}
                        </span>
                      </button>
                    ))}
                  </div>
                </div>

                {/* Metadata + Price Check */}
                <div className="mt-5 grid gap-3 sm:grid-cols-3">
                  <div>
                    <label className="block text-[11px] font-semibold text-slate-700">
                      Claimed District
                    </label>
                    <input
                      value={claimedDistrict}
                      onChange={(e) => setClaimedDistrict(e.target.value)}
                      placeholder={isAutoDetect ? 'e.g. Srinagar' : craft.district}
                      className="mt-1.5 w-full rounded-lg border border-sky-300 bg-white px-3 py-2 text-xs text-slate-900 placeholder:text-slate-400"
                    />
                  </div>
                  <div>
                    <label className="block text-[11px] font-semibold text-slate-700">
                      Seller GI Number
                    </label>
                    <input
                      value={giTagInput}
                      onChange={(e) => setGiTagInput(e.target.value)}
                      placeholder={isAutoDetect ? 'e.g. 0046' : craft.giNumber}
                      className="mt-1.5 w-full rounded-lg border border-sky-300 bg-white px-3 py-2 text-xs text-slate-900 placeholder:text-slate-400"
                    />
                  </div>
                  <div>
                    <label className="block text-[11px] font-semibold text-slate-700">
                      Quoted Price (₹ INR)
                    </label>
                    <div className="relative mt-1.5">
                      <IndianRupee
                        size={12}
                        className="absolute left-2.5 top-1/2 -translate-y-1/2 text-slate-400"
                      />
                      <input
                        type="number"
                        min="0"
                        value={quotedPrice}
                        onChange={(e) => setQuotedPrice(e.target.value)}
                        placeholder="e.g. 8500"
                        className="w-full rounded-lg border border-sky-300 bg-white py-2 pl-7 pr-3 text-xs text-slate-900 placeholder:text-slate-400"
                      />
                    </div>
                  </div>
                </div>

                <button
                  type="button"
                  disabled={!image || loading}
                  onClick={handleAnalyze}
                  className="mt-6 flex w-full items-center justify-center gap-2 rounded-lg bg-sky-600 py-3 text-sm font-semibold text-white transition hover:bg-sky-700 disabled:cursor-not-allowed disabled:bg-slate-200 disabled:text-slate-400"
                >
                  <Sparkles size={16} />
                  {loading ? 'Checking craft details...' : 'Check Craft Authenticity'}
                  <ArrowRight size={15} />
                </button>

                {uploadError && (
                  <p
                    role="alert"
                    className="mt-3 rounded-lg border border-rose-300 bg-rose-50 px-3.5 py-2.5 text-xs text-rose-700"
                  >
                    {uploadError}
                  </p>
                )}
              </div>

              {/* Right Analysis & Side-by-Side Result Card */}
              <div className="crafty-card flex flex-col justify-between rounded-xl p-5 sm:p-6">
                <div>
                  <div className="mb-4 flex flex-wrap items-center justify-between gap-2 border-b border-sky-100 pb-3">
                    <span className="text-xs font-semibold uppercase tracking-wider text-slate-500">
                      {scan
                        ? 'Verification Report'
                        : isAutoDetect
                        ? 'Auto-Match Mode'
                        : 'Selected GI Reference'}
                    </span>
                    <span className="text-xs font-semibold text-sky-700">
                      {isAutoDetect && !scan
                        ? 'Auto-Match Active'
                        : `${scan?.autoDetected ? 'Auto-Matched · ' : ''}GI #${craft.giNumber} · ${
                            craft.registeredYear || craft.giYear
                          }`}
                    </span>
                  </div>

                  {image && scan ? (
                    <div className="grid grid-cols-2 gap-3 pb-4">
                      <div>
                        <span className="mb-1.5 block text-[10px] font-semibold uppercase tracking-wider text-slate-500">
                          Your Upload
                        </span>
                        <img
                          src={image.url}
                          alt="Uploaded craft"
                          className="h-32 w-full rounded-lg border border-sky-200 object-cover"
                        />
                      </div>
                      <div>
                        <span className="mb-1.5 block text-[10px] font-semibold uppercase tracking-wider text-sky-700">
                          GI Reference ({craft.name})
                        </span>
                        <img
                          src={craft.heroImage || craft.imageUrl}
                          alt={craft.name}
                          className="h-32 w-full rounded-lg border border-sky-200 object-cover"
                        />
                      </div>
                    </div>
                  ) : (
                    <div className="flex gap-4 pb-4">
                      <img
                        src={craft.heroImage || craft.imageUrl}
                        alt={craft.name}
                        className="h-24 w-24 shrink-0 rounded-lg border border-sky-200 object-cover"
                      />
                      <div className="min-w-0">
                        <h3 className="font-serif text-xl font-bold text-slate-900">
                          {isAutoDetect && !scan ? 'Automatic Craft Identification' : craft.name}
                        </h3>
                        <p className="mt-1 flex items-center gap-1 text-xs text-slate-600">
                          <MapPin size={13} className="text-sky-600" />
                          {isAutoDetect && !scan
                            ? 'Crafty will match your photo to the closest registered craft'
                            : `${craft.district}, ${craft.state}`}
                        </p>
                        <span className="mt-2 inline-block text-xs font-medium text-sky-700">
                          {craft.category || craft.type}
                        </span>
                      </div>
                    </div>
                  )}

                  {scan && scores ? (
                    <div className="space-y-4 border-t border-sky-200 pt-4">
                      <div className="flex items-start justify-between gap-3">
                        <div>
                          <span className="text-[10px] font-semibold uppercase tracking-wider text-slate-500">
                            Visual &amp; GI Indicator
                          </span>
                          <h4
                            className={`mt-0.5 text-lg font-bold ${
                              scan.confidence >= 75
                                ? 'text-sky-700'
                                : scan.confidence >= 52
                                ? 'text-amber-700'
                                : 'text-rose-700'
                            }`}
                          >
                            {scan.verdict}
                          </h4>
                        </div>
                        <span className="rounded-lg bg-sky-600 px-3 py-1.5 text-base font-bold text-white">
                          {scan.confidence}%
                        </span>
                      </div>

                      <div className="grid grid-cols-2 gap-x-5 gap-y-2 border-y border-sky-100 py-3">
                        <ScoreBar label="Weave & Texture" value={scores.weaveTexture ?? scan.confidence} />
                        <ScoreBar label="Motif & Pattern" value={scores.motifGeometry ?? scan.confidence} />
                        <ScoreBar label="Dye & Colour" value={scores.colorCue} />
                        <ScoreBar label="GI & Origin" value={scores.giRegistry} />
                      </div>

                      {cvMetrics && (
                        <div>
                          <div className="flex flex-wrap items-center justify-between gap-2 text-[11px] text-slate-600">
                            <span className="font-semibold text-slate-800">Colour Swatches</span>
                            <span>
                              Detail: <strong className="text-slate-900">{cvMetrics.meanEdgeMagnitude}</strong> ·
                              Saturation: <strong className="text-sky-700">{cvMetrics.meanSaturation}%</strong>
                            </span>
                          </div>
                          <div className="mt-2 flex flex-wrap gap-2">
                            {(cvMetrics.dominantSwatches || []).map((sw) => (
                              <span
                                key={sw.hex}
                                className="inline-flex items-center gap-1.5 rounded border border-sky-200 bg-sky-50/70 px-2 py-0.5 font-mono text-[10px] text-slate-700"
                              >
                                <span
                                  className="h-2.5 w-2.5 rounded-sm border border-slate-300"
                                  style={{ backgroundColor: sw.hex }}
                                />
                                {sw.hex} · {sw.sharePct}%
                              </span>
                            ))}
                          </div>
                        </div>
                      )}

                      {report?.priceAssessment && (
                        <div
                          className={`rounded-lg border p-3 text-xs ${
                            report.priceAssessment.status === 'high-risk'
                              ? 'border-rose-300 bg-rose-50 text-rose-800'
                              : report.priceAssessment.status === 'caution'
                              ? 'border-amber-300 bg-amber-50 text-amber-800'
                              : 'border-sky-200 bg-sky-50 text-sky-900'
                          }`}
                        >
                          <strong className="block">Price Check</strong>
                          <span>{report.priceAssessment.message}</span>
                        </div>
                      )}

                      {Array.isArray(report?.findings) && (
                        <ul className="space-y-1.5 text-xs text-slate-700">
                          {report.findings.map((line, i) => (
                            <li key={i} className="flex items-start gap-2">
                              <Check size={13} className="mt-0.5 shrink-0 text-sky-600" />
                              <span>{line}</span>
                            </li>
                          ))}
                        </ul>
                      )}

                      {Array.isArray(report?.redFlags) && report.redFlags.length > 0 && (
                        <div className="rounded-lg border border-rose-300 bg-rose-50 p-3 text-xs text-rose-800">
                          <span className="mb-1 inline-flex items-center gap-1 font-semibold">
                            <AlertTriangle size={13} /> Attention Flags
                          </span>
                          <ul className="space-y-1">
                            {report.redFlags.map((flag, idx) => (
                              <li key={idx}>• {flag}</li>
                            ))}
                          </ul>
                        </div>
                      )}

                      {Array.isArray(report?.whatCannotBeVerifiedFromPhoto) && (
                        <div className="border-t border-sky-100 pt-3 text-[11px] text-slate-600">
                          <strong className="block text-amber-700">
                            What cannot be verified from a photo alone:
                          </strong>
                          <ul className="mt-1 space-y-1">
                            {report.whatCannotBeVerifiedFromPhoto.map((lim, idx) => (
                              <li key={idx}>• {lim}</li>
                            ))}
                          </ul>
                        </div>
                      )}

                      {Array.isArray(scan.recommendedArtisans) &&
                        scan.recommendedArtisans.length > 0 && (
                          <div className="border-t border-sky-100 pt-3">
                            <div className="mb-2 flex items-center justify-between">
                              <strong className="text-xs text-slate-900">
                                Where to buy authentic ({craft.name})
                              </strong>
                              <button
                                type="button"
                                onClick={() => navigate('artisans')}
                                className="text-[11px] font-semibold text-sky-700 hover:underline"
                              >
                                Directory →
                              </button>
                            </div>
                            <div className="divide-y divide-sky-100 rounded-lg border border-sky-200 bg-sky-50/50">
                              {scan.recommendedArtisans.slice(0, 2).map((guild) => (
                                <div
                                  key={guild.id}
                                  className="flex items-center justify-between gap-2 px-3 py-2 text-[11px]"
                                >
                                  <div className="min-w-0">
                                    <p className="truncate font-semibold text-slate-900">
                                      {guild.guildName}
                                    </p>
                                    <p className="truncate text-slate-600">
                                      {guild.district}, {guild.state} · {guild.giAuthorizedNo}
                                    </p>
                                  </div>
                                  <span className="shrink-0 font-semibold text-sky-700">
                                    Verified
                                  </span>
                                </div>
                              ))}
                            </div>
                          </div>
                        )}

                      <div className="flex flex-wrap items-center justify-between gap-2 border-t border-sky-200 pt-3">
                        <div className="flex flex-wrap items-center gap-2">
                          <button
                            type="button"
                            onClick={() => setCertificateModalScan(scan)}
                            className="inline-flex items-center gap-1.5 rounded-lg bg-sky-600 px-3 py-1.5 text-xs font-semibold text-white hover:bg-sky-700"
                          >
                            <Award size={14} />
                            Certificate ({scan.certificateCode})
                          </button>
                          <button
                            type="button"
                            disabled={escalatingId === scan.id || scan.reviewStatus === 'escalated'}
                            onClick={() => handleEscalateScan(scan)}
                            className="inline-flex items-center gap-1 rounded-lg border border-sky-300 bg-white px-2.5 py-1.5 text-[11px] font-semibold text-sky-700 hover:bg-sky-50 disabled:opacity-60"
                          >
                            {scan.reviewStatus === 'escalated'
                              ? 'Sent for Review'
                              : escalatingId === scan.id
                              ? 'Sending...'
                              : 'Send to GI Reviewer'}
                          </button>
                        </div>
                        <button
                          type="button"
                          onClick={() => setScan(null)}
                          className="text-xs font-medium text-slate-500 hover:text-slate-900"
                        >
                          Clear
                        </button>
                      </div>
                      {escalationMsg && (
                        <p className="text-[11px] text-sky-700">{escalationMsg}</p>
                      )}
                    </div>
                  ) : (
                    <div className="border-t border-sky-100 pt-4">
                      <div className="flex gap-3">
                        <CircleHelp className="mt-0.5 shrink-0 text-sky-600" size={18} />
                        <div>
                          <p className="text-sm font-semibold text-slate-900">
                            {isAutoDetect ? 'Auto-Match Ready' : 'What to look for'}
                          </p>
                          <p className="mt-1 text-xs leading-5 text-slate-600">
                            {isAutoDetect
                              ? 'Upload a clear craft photo and optionally a close-up weave or GI tag image. Crafty will match it to the closest registered craft and show visual indicators.'
                              : craft.description}
                          </p>
                        </div>
                      </div>
                    </div>
                  )}
                </div>

                <div className="mt-5 flex items-center justify-between border-t border-sky-200 pt-4 text-xs">
                  {!isAutoDetect || scan ? (
                    <button
                      type="button"
                      onClick={() => routerNavigate(`/craft/${craft.id}`)}
                      className="inline-flex items-center gap-1.5 font-semibold text-sky-700 hover:underline"
                    >
                      Inspect full GI checklist
                      <ArrowRight size={13} />
                    </button>
                  ) : (
                    <span className="text-slate-500">Craft details appear after scan</span>
                  )}
                  <button
                    type="button"
                    onClick={() => navigate('library')}
                    className="font-medium text-slate-600 hover:text-slate-900"
                  >
                    All {crafts.length} crafts
                  </button>
                </div>
              </div>
            </div>
          </section>
        </div>
      )}

      {/* LIBRARY PAGE */}
      {page === 'library' && (
        <section className="space-y-6">
          <div className="flex flex-wrap items-end justify-between gap-4 border-b border-sky-300 pb-4">
            <div>
              <p className="text-xs font-semibold uppercase tracking-wider text-sky-700">
                Craft Catalog · {crafts.length} Crafts
              </p>
              <h1 className="mt-1 font-serif text-3xl font-bold text-slate-900">
                Registered Indian Handicrafts
              </h1>
            </div>
            <button
              type="button"
              onClick={() => setShowAll(!showAll)}
              className="text-xs font-semibold text-sky-700 hover:underline"
            >
              {showAll ? 'Show featured' : `Show all ${crafts.length} crafts`}
            </button>
          </div>

          <div className="crafty-card space-y-3 rounded-xl p-4">
            <div className="flex items-center gap-2.5 rounded-lg border border-sky-300 bg-sky-50/40 px-3.5 py-2">
              <Search size={16} className="text-slate-500" />
              <input
                value={query}
                onChange={(e) => {
                  setQuery(e.target.value);
                  setShowAll(true);
                }}
                placeholder="Search by craft name, state, district, or GI number..."
                className="w-full bg-transparent text-sm text-slate-900 outline-none placeholder:text-slate-400"
              />
              {query && (
                <button type="button" onClick={() => setQuery('')} aria-label="Clear search">
                  <X size={15} className="text-slate-500" />
                </button>
              )}
            </div>

            <div className="grid gap-2 sm:grid-cols-2 lg:grid-cols-4">
              <select
                value={stateFilter}
                onChange={(e) => {
                  setStateFilter(e.target.value);
                  setDistrictFilter('All districts');
                  setShowAll(true);
                }}
                className="rounded-lg border border-sky-300 bg-white px-3 py-2 text-xs text-slate-800"
              >
                <option>All states</option>
                {states.map((s) => (
                  <option key={s}>{s}</option>
                ))}
              </select>

              <select
                value={districtFilter}
                onChange={(e) => {
                  setDistrictFilter(e.target.value);
                  setShowAll(true);
                }}
                className="rounded-lg border border-sky-300 bg-white px-3 py-2 text-xs text-slate-800"
              >
                <option>All districts</option>
                {districts.map((d) => (
                  <option key={d}>{d}</option>
                ))}
              </select>

              <select
                value={typeFilter}
                onChange={(e) => {
                  setTypeFilter(e.target.value);
                  setShowAll(true);
                }}
                className="rounded-lg border border-sky-300 bg-white px-3 py-2 text-xs text-slate-800"
              >
                <option>All types</option>
                {categories.map((c) => (
                  <option key={c}>{c}</option>
                ))}
              </select>

              <button
                type="button"
                onClick={() => {
                  setGiOnly(!giOnly);
                  setShowAll(true);
                }}
                className={`rounded-lg border px-3 py-2 text-xs font-semibold transition ${
                  giOnly
                    ? 'border-sky-600 bg-sky-600 text-white'
                    : 'border-sky-300 bg-white text-slate-700 hover:bg-sky-50'
                }`}
              >
                {giOnly ? '✓ GI Registered Only' : `Showing ${filtered.length} crafts`}
              </button>
            </div>
          </div>

          <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
            {(showAll ||
            query ||
            stateFilter !== 'All states' ||
            districtFilter !== 'All districts' ||
            typeFilter !== 'All types' ||
            giOnly
              ? filtered
              : samples
            ).map((item) => {
              const saved = favorites.includes(item.id);
              return (
                <article
                  key={item.id}
                  className="crafty-card group overflow-hidden rounded-xl transition"
                >
                  <div className="relative h-44 overflow-hidden border-b border-sky-200">
                    <img
                      src={item.heroImage || item.imageUrl}
                      alt={item.name}
                      className="h-full w-full object-cover transition duration-300 group-hover:scale-105"
                    />
                    <span className="absolute left-2.5 top-2.5 rounded-md bg-black/80 px-2.5 py-1 text-[10px] font-semibold text-white">
                      {item.category || item.type}
                    </span>
                    <button
                      type="button"
                      onClick={() => handleToggleFavorite(item.id)}
                      aria-label={saved ? `Remove ${item.name} from saved` : `Save ${item.name}`}
                      className="absolute right-2.5 top-2.5 rounded-md bg-white/95 p-1.5 text-sky-600 shadow-sm transition hover:scale-105"
                    >
                      <Heart size={15} fill={saved ? 'currentColor' : 'none'} />
                    </button>
                  </div>

                  <div className="p-4">
                    <h3 className="font-serif text-xl font-bold text-slate-900">{item.name}</h3>
                    <p className="mt-1 flex items-center gap-1 text-xs text-slate-600">
                      <MapPin size={12} className="text-sky-600" />
                      {item.district}, {item.state}
                    </p>
                    <p className="mt-2 line-clamp-2 text-xs leading-5 text-slate-600">
                      {item.description}
                    </p>
                    <div className="mt-4 flex items-center justify-between border-t border-sky-100 pt-3 text-[11px] text-slate-500">
                      <span>
                        GI #{item.giNumber} · {item.registeredYear || item.giYear}
                      </span>
                      <button
                        type="button"
                        onClick={() => routerNavigate(`/craft/${item.id}`)}
                        className="font-semibold text-sky-700 hover:underline"
                      >
                        Details →
                      </button>
                    </div>
                  </div>
                </article>
              );
            })}
          </div>

          {filtered.length === 0 && (
            <div className="crafty-card rounded-xl p-8 text-center text-sm text-slate-600">
              No crafts match your current filters. Try clearing your search query.
            </div>
          )}
        </section>
      )}

      {/* CRAFT DETAIL PAGE */}
      {page === 'detail' && (
        <section className="space-y-6">
          <button
            type="button"
            onClick={() => navigate('library')}
            className="text-xs font-semibold text-sky-800 hover:underline"
          >
            ← Back to Crafty Library
          </button>

          <div className="crafty-card grid overflow-hidden rounded-xl lg:grid-cols-2">
            <img
              src={craft.heroImage || craft.imageUrl}
              alt={craft.name}
              className="h-72 w-full object-cover lg:h-full"
            />
            <div className="p-6 sm:p-8">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <span className="text-xs font-semibold text-sky-700">
                  GI Registration #{craft.giNumber}
                </span>
                <button
                  type="button"
                  onClick={() => handleToggleFavorite(craft.id)}
                  className="inline-flex items-center gap-1.5 rounded-lg border border-sky-300 bg-sky-50 px-3 py-1 text-xs font-semibold text-sky-700"
                >
                  <Heart size={14} fill={favorites.includes(craft.id) ? 'currentColor' : 'none'} />
                  {favorites.includes(craft.id) ? 'Saved' : 'Save craft'}
                </button>
              </div>

              <h1 className="mt-3 font-serif text-3xl font-bold text-slate-900 sm:text-4xl">
                {craft.name}
              </h1>
              <p className="mt-1.5 flex items-center gap-1.5 text-sm text-slate-600">
                <MapPin size={15} className="text-sky-600" />
                {craft.district}, {craft.state}
              </p>

              <p className="mt-4 text-sm leading-7 text-slate-700">{craft.description}</p>

              <div className="mt-5 grid grid-cols-2 divide-x divide-sky-200 rounded-lg border border-sky-200 bg-sky-50/60">
                <div className="p-3.5">
                  <span className="block text-[10px] uppercase tracking-wider text-slate-500">
                    GI Registration Year
                  </span>
                  <strong className="mt-1 block text-lg text-sky-700">
                    {craft.registeredYear || craft.giYear}
                  </strong>
                </div>
                <div className="p-3.5">
                  <span className="block text-[10px] uppercase tracking-wider text-slate-500">
                    Craft Category
                  </span>
                  <strong className="mt-1 block text-lg text-slate-900">
                    {craft.category || craft.type}
                  </strong>
                </div>
              </div>

              <h2 className="mt-6 font-serif text-xl font-bold text-slate-900">
                Authenticity Indicators
              </h2>
              <ul className="mt-2 divide-y divide-sky-100">
                {(craft.keyIndicators || craft.keyFeatures || []).map((feature) => (
                  <li
                    key={feature.name}
                    className="flex items-start gap-2.5 py-2.5 text-xs leading-5 text-slate-700"
                  >
                    <Check size={15} className="mt-0.5 shrink-0 text-sky-600" />
                    <div>
                      <strong className="text-slate-900">{feature.name}:</strong> {feature.expected}
                    </div>
                  </li>
                ))}
              </ul>

              <div className="mt-6 flex flex-wrap gap-3">
                <button
                  type="button"
                  onClick={() => {
                    setCraftId(craft.id);
                    navigate('home');
                  }}
                  className="inline-flex items-center gap-2 rounded-lg bg-sky-600 px-5 py-2.5 text-xs font-semibold text-white hover:bg-sky-700"
                >
                  Verify this craft
                  <ArrowRight size={14} />
                </button>
                <a
                  href={craft.registrySource}
                  target="_blank"
                  rel="noreferrer"
                  className="inline-flex items-center gap-1.5 rounded-lg border border-sky-300 bg-white px-4 py-2.5 text-xs font-semibold text-slate-800 hover:bg-sky-50"
                >
                  Official IP India GI PDF
                  <ExternalLink size={13} />
                </a>
              </div>
            </div>
          </div>

          <div className="crafty-card rounded-xl p-6">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h2 className="font-serif text-xl font-bold text-slate-900">
                Verified GI Artisan Guilds for {craft.name}
              </h2>
              <button
                type="button"
                onClick={() => navigate('artisans')}
                className="text-xs font-semibold text-sky-700 hover:underline"
              >
                Open full Artisan Directory →
              </button>
            </div>
            {detailArtisans.length === 0 ? (
              <p className="mt-2 text-xs text-slate-600">
                No guild listed specifically for this craft yet. Browse all approved guilds in the
                Artisan Directory.
              </p>
            ) : (
              <div className="mt-4 grid gap-3 sm:grid-cols-2">
                {detailArtisans.map((g) => (
                  <div
                    key={g.id}
                    className="rounded-lg border border-sky-200 bg-sky-50/50 p-4 text-xs"
                  >
                    <div className="flex items-center justify-between gap-2">
                      <strong className="text-sm text-slate-900">{g.guildName}</strong>
                      <span className="font-mono text-[11px] font-semibold text-sky-700">
                        {g.giAuthorizedNo}
                      </span>
                    </div>
                    <p className="mt-1 text-slate-600">{g.workshopAddress}</p>
                  </div>
                ))}
              </div>
            )}
          </div>
        </section>
      )}

      {/* ARTISAN DIRECTORY */}
      {page === 'artisans' && <ArtisansDirectoryPage crafts={crafts} account={account} />}

      {/* EXPERT & ADMIN DASHBOARD */}
      {page === 'admin' && (
        <AdminExpertPage
          account={account}
          onRoleUpdated={(user, token) => {
            setAuthToken(token);
            setAccount(user);
          }}
          onOpenAuth={() => navigate('auth')}
        />
      )}

      {/* SAVED & HISTORY PAGE */}
      {page === 'history' && (
        <section className="space-y-8">
          <div className="border-b border-sky-300 pb-4">
            <p className="text-xs font-semibold uppercase tracking-wider text-sky-700">
              Saved Workspace
            </p>
            <h1 className="mt-1 font-serif text-3xl font-bold text-slate-900">
              Saved Crafts &amp; Verification History
            </h1>
            {!account && (
              <p className="mt-1.5 text-xs text-slate-600">
                Sign in to sync your saved crafts and verification records across devices.
              </p>
            )}
          </div>

          <div className="crafty-card rounded-xl p-5 sm:p-6">
            <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
              <div className="flex items-center gap-2">
                <Clock3 size={18} className="text-sky-600" />
                <h2 className="font-serif text-xl font-bold text-slate-900">
                  Recent Verifications ({history.length})
                </h2>
              </div>
              {history.length > 0 && (
                <button
                  type="button"
                  onClick={handleClearHistory}
                  className="inline-flex items-center gap-1.5 rounded-lg border border-rose-300 bg-rose-50 px-3 py-1.5 text-xs font-semibold text-rose-700 hover:bg-rose-100"
                >
                  <Trash2 size={13} /> Clear all
                </button>
              )}
            </div>

            {history.length === 0 ? (
              <p className="rounded-lg border border-dashed border-sky-300 p-6 text-center text-xs text-slate-500">
                No scans recorded yet. Upload a craft photo on the Verify Craft page to create your
                first record.
              </p>
            ) : (
              <div className="divide-y divide-sky-100">
                {history.map((item) => (
                  <div
                    key={item.id}
                    className="flex flex-wrap items-center justify-between gap-3 py-3.5 first:pt-0 last:pb-0"
                  >
                    <div className="flex min-w-0 items-center gap-3">
                      {item.uploadedImageUrl && (
                        <img
                          src={resolveAssetUrl(item.uploadedImageUrl)}
                          alt={item.craftName}
                          className="h-12 w-12 shrink-0 rounded-lg object-cover"
                        />
                      )}
                      <div className="min-w-0">
                        <p className="truncate text-sm font-semibold text-slate-900">
                          {item.craftName}
                        </p>
                        <p className="truncate text-xs text-sky-700">
                          {item.verdict} · {item.confidence}%
                        </p>
                        <p className="truncate font-mono text-[10px] text-slate-500">
                          {item.certificateCode || 'Local check'}
                        </p>
                      </div>
                    </div>
                    <div className="flex shrink-0 flex-wrap items-center gap-1.5">
                      <button
                        type="button"
                        onClick={() => setCertificateModalScan(item)}
                        className="rounded-lg border border-sky-300 bg-sky-50 px-2.5 py-1.5 text-[11px] font-semibold text-sky-800 hover:bg-sky-100"
                      >
                        Certificate
                      </button>
                      <button
                        type="button"
                        disabled={escalatingId === item.id || item.reviewStatus === 'escalated'}
                        onClick={() => handleEscalateScan(item)}
                        className="rounded-lg border border-sky-200 bg-white px-2.5 py-1.5 text-[11px] font-semibold text-slate-700 hover:bg-sky-50 disabled:opacity-60"
                      >
                        {item.reviewStatus === 'escalated'
                          ? 'In Review'
                          : item.reviewStatus === 'expert_verified'
                          ? '✓ Verified'
                          : item.reviewStatus === 'expert_flagged'
                          ? 'Flagged'
                          : escalatingId === item.id
                          ? 'Sending...'
                          : 'Review'}
                      </button>
                      <button
                        type="button"
                        onClick={() => handleDeleteScan(item.id)}
                        aria-label="Delete scan"
                        className="rounded-lg p-1.5 text-slate-400 hover:text-rose-600"
                      >
                        <Trash2 size={14} />
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>

          <div className="crafty-card rounded-xl p-5 sm:p-6">
            <div className="mb-4 flex items-center gap-2">
              <Heart size={18} className="text-sky-600" />
              <h2 className="font-serif text-xl font-bold text-slate-900">
                Saved Crafts ({favorites.length})
              </h2>
            </div>

            {favorites.length === 0 ? (
              <p className="rounded-lg border border-dashed border-sky-300 p-6 text-center text-xs text-slate-500">
                You haven&apos;t saved any crafts yet. Tap the heart icon in the Craft Library.
              </p>
            ) : (
              <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
                {crafts
                  .filter((c) => favorites.includes(c.id))
                  .map((item) => (
                    <div
                      key={item.id}
                      className="flex items-center justify-between gap-3 rounded-lg border border-sky-200 bg-sky-50/50 p-3"
                    >
                      <div className="min-w-0">
                        <p className="truncate text-sm font-semibold text-slate-900">{item.name}</p>
                        <p className="truncate text-xs text-slate-500">
                          {item.district}, {item.state}
                        </p>
                      </div>
                      <button
                        type="button"
                        onClick={() => routerNavigate(`/craft/${item.id}`)}
                        className="shrink-0 rounded-md bg-sky-600 px-3 py-1.5 text-xs font-semibold text-white hover:bg-sky-700"
                      >
                        Open
                      </button>
                    </div>
                  ))}
              </div>
            )}
          </div>
        </section>
      )}

      {/* VERIFY CERTIFICATE PAGE */}
      {page === 'certificate' && (
        <section className="mx-auto max-w-2xl space-y-6">
          <div className="border-b border-sky-300 pb-4">
            <p className="text-xs font-semibold uppercase tracking-wider text-sky-700">
              Public Record Lookup
            </p>
            <h1 className="mt-1 font-serif text-3xl font-bold text-slate-900">
              Verify a Crafty Certificate
            </h1>
            <p className="mt-2 text-sm text-slate-600">
              Enter a Crafty certificate ID generated after a scan (for example,{' '}
              <code className="rounded bg-white px-1.5 py-0.5 font-mono text-sky-700">
                CRFT-PAS-2026-12345
              </code>
              ) to look up its stored GI report.
            </p>
          </div>

          <form
            onSubmit={(e) => {
              e.preventDefault();
              handleLookupCertificate();
            }}
            className="crafty-card flex flex-col gap-3 rounded-xl p-5 sm:flex-row"
          >
            <input
              value={certQuery}
              onChange={(e) => setCertQuery(e.target.value)}
              placeholder="Enter certificate ID (CRFT-...)"
              className="flex-1 rounded-lg border border-sky-300 bg-sky-50/40 px-4 py-2.5 text-sm text-slate-900 placeholder:text-slate-400"
            />
            <button
              type="submit"
              disabled={certLoading}
              className="rounded-lg bg-sky-600 px-6 py-2.5 text-sm font-semibold text-white hover:bg-sky-700 disabled:opacity-60"
            >
              {certLoading ? 'Checking...' : 'Verify ID'}
            </button>
          </form>

          {certError && (
            <p className="rounded-lg border border-rose-300 bg-rose-50 p-4 text-xs text-rose-700">
              {certError}
            </p>
          )}

          {certResult && (
            <div className="crafty-card rounded-xl p-6">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-sky-700">
                  <ShieldCheck size={16} />
                  Verified Crafty Record
                </span>
                <span className="font-mono text-xs text-slate-600">{certResult.certificateCode}</span>
              </div>
              <h2 className="mt-3 font-serif text-2xl font-bold text-slate-900">
                {certResult.craftName}
              </h2>
              <p className="mt-1 text-xs text-slate-600">
                {certResult.district}, {certResult.state} · GI #{certResult.giNumber} (
                {certResult.giYear})
              </p>
              <div className="mt-4 flex items-center justify-between border-y border-sky-100 py-3">
                <span className="text-sm font-semibold text-slate-900">{certResult.verdict}</span>
                <span className="text-xl font-bold text-sky-700">{certResult.overallScore}%</span>
              </div>
              <button
                type="button"
                onClick={() =>
                  setCertificateModalScan({
                    ...certResult,
                    confidence: certResult.overallScore,
                  })
                }
                className="mt-4 inline-flex items-center gap-1.5 rounded-lg bg-sky-600 px-4 py-2 text-xs font-semibold text-white hover:bg-sky-700"
              >
                <Award size={14} />
                Open Printable Certificate
              </button>
            </div>
          )}
        </section>
      )}

      {/* ACCOUNT / AUTH PAGE */}
      {page === 'auth' && (
        <section className="mx-auto max-w-3xl">
          <div className="crafty-card grid overflow-hidden rounded-xl md:grid-cols-[0.9fr_1.1fr]">
            <div className="flex flex-col justify-between bg-black p-7 text-white">
              <div>
                <CraftyLogo size={42} tone="light" />
                <h1 className="mt-8 font-serif text-3xl font-bold text-white">
                  Save your Crafty checks.
                </h1>
                <p className="mt-3 text-xs leading-6 text-neutral-300">
                  Create a Crafty account to save favorite crafts and keep your verification
                  certificates synced across devices.
                </p>
              </div>
              <p className="mt-6 text-[11px] text-neutral-400">
                Passwords are salted and hashed securely on the Crafty server.
              </p>
            </div>

            <div className="bg-white p-6 sm:p-8">
              <div className="mb-6 flex gap-2 border-b border-sky-200">
                <button
                  type="button"
                  onClick={() => {
                    setAuthMode('login');
                    setAuthMessage('');
                  }}
                  className={`flex-1 border-b-2 pb-2.5 text-sm font-semibold ${
                    authMode === 'login'
                      ? 'border-sky-600 text-sky-700'
                      : 'border-transparent text-slate-500'
                  }`}
                >
                  Sign in
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setAuthMode('register');
                    setAuthMessage('');
                  }}
                  className={`flex-1 border-b-2 pb-2.5 text-sm font-semibold ${
                    authMode === 'register'
                      ? 'border-sky-600 text-sky-700'
                      : 'border-transparent text-slate-500'
                  }`}
                >
                  Register
                </button>
              </div>

              <form onSubmit={handleAuth} className="space-y-4">
                {authMode === 'register' && (
                  <>
                    <label className="block text-xs font-semibold text-slate-700">
                      Full Name
                      <input
                        required
                        name="name"
                        placeholder="e.g. Aanya Sharma"
                        className="mt-1.5 w-full rounded-lg border border-sky-300 bg-sky-50/40 px-3.5 py-2.5 text-sm text-slate-900"
                      />
                    </label>
                    <label className="block text-xs font-semibold text-slate-700">
                      Account Role
                      <select
                        name="role"
                        defaultValue="buyer"
                        className="mt-1.5 w-full rounded-lg border border-sky-300 bg-sky-50/40 px-3.5 py-2.5 text-sm text-slate-900"
                      >
                        <option value="buyer">Buyer / Craft Explorer</option>
                        <option value="artisan">Artisan / Guild Representative</option>
                        <option value="expert">GI Reviewer</option>
                      </select>
                    </label>
                  </>
                )}
                <label className="block text-xs font-semibold text-slate-700">
                  Email Address
                  <input
                    required
                    type="email"
                    name="email"
                    placeholder="you@example.com"
                    className="mt-1.5 w-full rounded-lg border border-sky-300 bg-sky-50/40 px-3.5 py-2.5 text-sm text-slate-900"
                  />
                </label>
                <label className="block text-xs font-semibold text-slate-700">
                  Password
                  <input
                    required
                    minLength={6}
                    type="password"
                    name="password"
                    placeholder="At least 6 characters"
                    className="mt-1.5 w-full rounded-lg border border-sky-300 bg-sky-50/40 px-3.5 py-2.5 text-sm text-slate-900"
                  />
                </label>

                {authMessage && (
                  <p
                    role="alert"
                    className="rounded-lg border border-rose-300 bg-rose-50 p-3 text-xs text-rose-700"
                  >
                    {authMessage}
                  </p>
                )}

                <button
                  type="submit"
                  disabled={authBusy}
                  className="w-full rounded-lg bg-sky-600 py-3 text-sm font-semibold text-white transition hover:bg-sky-700 disabled:opacity-60"
                >
                  {authBusy
                    ? 'Please wait...'
                    : authMode === 'login'
                    ? 'Sign in to Crafty'
                    : 'Create Crafty Account'}
                </button>
              </form>
            </div>
          </div>
        </section>
      )}

      <CraftyCertificateModal
        scan={certificateModalScan}
        onClose={() => setCertificateModalScan(null)}
      />
    </SidebarLayout>
  );
}

function App() {
  return (
    <Routes>
      <Route path="/" element={<CraftyApp page="home" />} />
      <Route path="/library" element={<CraftyApp page="library" />} />
      <Route path="/artisans" element={<CraftyApp page="artisans" />} />
      <Route path="/history" element={<CraftyApp page="history" />} />
      <Route path="/certificate" element={<CraftyApp page="certificate" />} />
      <Route path="/certificate/:code" element={<CraftyApp page="certificate" />} />
      <Route path="/admin" element={<CraftyApp page="admin" />} />
      <Route path="/account" element={<CraftyApp page="auth" />} />
      <Route path="/craft/:id" element={<CraftyApp page="detail" />} />
      <Route path="*" element={<CraftyApp page="home" />} />
    </Routes>
  );
}

export default App;
