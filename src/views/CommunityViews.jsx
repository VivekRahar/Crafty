import React, { useEffect, useRef, useState } from 'react';
import {
  AlertTriangle,
  Building2,
  CheckCircle2,
  ImagePlus,
  Mail,
  MapPin,
  Plus,
  Search,
  ShieldAlert,
  ShieldCheck,
  Sparkles,
  Users,
  X,
  XCircle,
} from 'lucide-react';
import { craftyApi, resolveAssetUrl } from '../services/apiClient';
import { compressImageForUpload } from '../utils/imageCompress';

export function ArtisansDirectoryPage({ crafts, account }) {
  const [artisans, setArtisans] = useState([]);
  const [loading, setLoading] = useState(true);
  const [searchQuery, setSearchQuery] = useState('');
  const [stateFilter, setStateFilter] = useState('All states');
  const [categoryFilter, setCategoryFilter] = useState('All categories');
  const [craftFilter, setCraftFilter] = useState('All crafts');
  const [showForm, setShowForm] = useState(false);
  const [formMsg, setFormMsg] = useState('');
  const [formError, setFormError] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [productPhoto, setProductPhoto] = useState(null);
  const photoInputRef = useRef(null);

  const craftMap = new Map(crafts.map((c) => [c.id, c]));

  const loadArtisans = () => {
    setLoading(true);
    craftyApi
      .listArtisans({ status: 'approved' })
      .then((res) => setArtisans(res.artisans || []))
      .catch(() => setArtisans([]))
      .finally(() => setLoading(false));
  };

  useEffect(() => {
    loadArtisans();
  }, []);

  useEffect(() => {
    if (!productPhoto?.url) return undefined;
    const url = productPhoto.url;
    return () => URL.revokeObjectURL(url);
  }, [productPhoto?.url]);

  const states = [...new Set(artisans.map((a) => a.state))].sort();
  const categories = [
    ...new Set(artisans.map((a) => craftMap.get(a.craftId)?.type).filter(Boolean)),
  ].sort();
  const craftNames = [...new Set(artisans.map((a) => a.craftName))].sort();

  const filtered = artisans.filter((a) => {
    const craftType = craftMap.get(a.craftId)?.type || '';
    const matchesSearch =
      !searchQuery.trim() ||
      `${a.guildName} ${a.craftName} ${a.district} ${a.state} ${a.giAuthorizedNo} ${(a.specialties || []).join(' ')}`
        .toLowerCase()
        .includes(searchQuery.toLowerCase());
    const matchesState = stateFilter === 'All states' || a.state === stateFilter;
    const matchesCategory = categoryFilter === 'All categories' || craftType === categoryFilter;
    const matchesCraft = craftFilter === 'All crafts' || a.craftName === craftFilter;
    return matchesSearch && matchesState && matchesCategory && matchesCraft;
  });

  const handlePhotoSelect = (file) => {
    if (!file) return;
    setFormError('');
    if (!['image/jpeg', 'image/png', 'image/webp'].includes(file.type)) {
      setFormError('Please select a JPG, PNG, or WEBP product photo.');
      return;
    }
    if (file.size > 5 * 1024 * 1024) {
      setFormError('Product photo must be under 5 MB.');
      return;
    }
    setProductPhoto({ name: file.name, url: URL.createObjectURL(file), file });
  };

  const handleApply = async (e) => {
    e.preventDefault();
    const formEl = e.currentTarget;
    setSubmitting(true);
    setFormMsg('');
    setFormError('');
    const form = new FormData(formEl);

    try {
      const payload = new FormData();
      payload.append('guildName', String(form.get('guildName') || ''));
      payload.append('craftId', String(form.get('craftId') || ''));
      payload.append('state', String(form.get('state') || ''));
      payload.append('district', String(form.get('district') || ''));
      payload.append('giAuthorizedNo', String(form.get('giAuthorizedNo') || ''));
      payload.append('workshopAddress', String(form.get('workshopAddress') || ''));
      payload.append('contactEmail', String(form.get('contactEmail') || account?.email || ''));
      payload.append('specialties', String(form.get('specialties') || ''));
      if (productPhoto?.file) {
        const compressedPhoto = await compressImageForUpload(productPhoto.file, 1200, 0.82);
        payload.append('productImage', compressedPhoto);
      }

      await craftyApi.applyArtisan(payload);
      formEl.reset();
      setProductPhoto(null);
      if (photoInputRef.current) photoInputRef.current.value = '';
      setFormMsg('Guild application & product photo submitted for GI reviewer approval.');
      setShowForm(false);
    } catch (err) {
      setFormError(err.message || 'Could not submit application.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <section className="space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-4 border-b border-sky-300 pb-4">
        <div>
          <p className="text-xs font-semibold uppercase tracking-wider text-sky-700">
            GI-Authorized Cooperatives
          </p>
          <h1 className="mt-1 font-serif text-3xl font-bold text-slate-900">
            Verified Artisan Directory
          </h1>
          <p className="mt-1 text-xs text-slate-600">
            Search handloom societies, craft clusters, and GI-authorized artisan guilds across India.
          </p>
        </div>
        <button
          type="button"
          onClick={() => {
            setShowForm(!showForm);
            setFormMsg('');
            setFormError('');
          }}
          className="inline-flex items-center gap-1.5 rounded-lg bg-sky-600 px-4 py-2.5 text-xs font-semibold text-white hover:bg-sky-700"
        >
          <Plus size={15} />
          {showForm ? 'Close Application Form' : 'Register Your GI Guild'}
        </button>
      </div>

      {formMsg && (
        <div className="rounded-lg border border-sky-400 bg-sky-50 p-3.5 text-xs font-medium text-sky-900">
          {formMsg}
        </div>
      )}

      {showForm && (
        <form onSubmit={handleApply} className="crafty-card space-y-4 rounded-xl p-5 sm:p-6">
          <h2 className="font-serif text-xl font-bold text-slate-900">
            Apply for Crafty Verified Guild Listing
          </h2>
          <div className="grid gap-3 sm:grid-cols-2">
            <label className="block text-xs font-semibold text-slate-700">
              Guild / Cooperative Name
              <input
                required
                name="guildName"
                placeholder="e.g. Banaras Handloom Bunkar Samiti"
                className="mt-1.5 w-full rounded-lg border border-sky-300 bg-sky-50/40 px-3 py-2 text-sm text-slate-900"
              />
            </label>
            <label className="block text-xs font-semibold text-slate-700">
              Craft Category
              <select
                required
                name="craftId"
                defaultValue="paintings-art-gallery"
                className="mt-1.5 w-full rounded-lg border border-sky-300 bg-sky-50/40 px-3 py-2 text-sm text-slate-900"
              >
                <option value="paintings-art-gallery">
                  Paintings (Art / Anime / Series Photos)
                </option>
                {crafts
                  .filter((c) => c.id !== 'paintings-art-gallery')
                  .map((c) => (
                    <option key={c.id} value={c.id}>
                      {c.name} ({c.district}, {c.state})
                    </option>
                  ))}
              </select>
            </label>
            <label className="block text-xs font-semibold text-slate-700">
              GI Authorized User Number
              <input
                required
                name="giAuthorizedNo"
                placeholder="e.g. GI-AU-0099-401"
                className="mt-1.5 w-full rounded-lg border border-sky-300 bg-sky-50/40 px-3 py-2 text-sm text-slate-900"
              />
            </label>
            <label className="block text-xs font-semibold text-slate-700">
              Contact Email
              <input
                type="email"
                name="contactEmail"
                defaultValue={account?.email || ''}
                placeholder="guild@example.org"
                className="mt-1.5 w-full rounded-lg border border-sky-300 bg-sky-50/40 px-3 py-2 text-sm text-slate-900"
              />
            </label>
            <label className="block text-xs font-semibold text-slate-700">
              State (Optional)
              <input
                name="state"
                placeholder="Defaults to craft state"
                className="mt-1.5 w-full rounded-lg border border-sky-300 bg-sky-50/40 px-3 py-2 text-sm text-slate-900"
              />
            </label>
            <label className="block text-xs font-semibold text-slate-700">
              District / City (Optional)
              <input
                name="district"
                placeholder="Defaults to craft district"
                className="mt-1.5 w-full rounded-lg border border-sky-300 bg-sky-50/40 px-3 py-2 text-sm text-slate-900"
              />
            </label>
          </div>
          <label className="block text-xs font-semibold text-slate-700">
            Workshop / Cluster Address
            <input
              required
              name="workshopAddress"
              placeholder="Street, Cluster, District, State, PIN"
              className="mt-1.5 w-full rounded-lg border border-sky-300 bg-sky-50/40 px-3 py-2 text-sm text-slate-900"
            />
          </label>
          <label className="block text-xs font-semibold text-slate-700">
            Specialties (comma-separated)
            <input
              name="specialties"
              placeholder="e.g. Hand-spun warp, Natural indigo, Kadhua weave"
              className="mt-1.5 w-full rounded-lg border border-sky-300 bg-sky-50/40 px-3 py-2 text-sm text-slate-900"
            />
          </label>

          <div>
            <div className="mb-1.5 flex items-center justify-between">
              <span className="text-xs font-semibold text-slate-700">
                Sample Product Photo (Optional)
              </span>
              {productPhoto && (
                <button
                  type="button"
                  onClick={() => {
                    setProductPhoto(null);
                    if (photoInputRef.current) photoInputRef.current.value = '';
                  }}
                  className="text-xs font-medium text-sky-700 hover:underline"
                >
                  Remove photo
                </button>
              )}
            </div>
            <button
              type="button"
              onClick={() => photoInputRef.current?.click()}
              onDragOver={(e) => e.preventDefault()}
              onDrop={(e) => {
                e.preventDefault();
                handlePhotoSelect(e.dataTransfer.files?.[0]);
              }}
              className="flex w-full items-center gap-4 rounded-lg border-2 border-dashed border-sky-300 bg-sky-50/50 p-3.5 text-left transition hover:border-sky-500"
            >
              {productPhoto ? (
                <>
                  <img
                    src={productPhoto.url}
                    alt="Guild product preview"
                    className="h-16 w-20 shrink-0 rounded-md object-cover"
                  />
                  <div className="min-w-0">
                    <p className="truncate text-xs font-semibold text-slate-900">
                      {productPhoto.name}
                    </p>
                    <p className="text-[11px] text-sky-700">Ready to upload with application</p>
                  </div>
                </>
              ) : (
                <>
                  <ImagePlus size={20} className="shrink-0 text-sky-600" />
                  <div>
                    <p className="text-xs font-semibold text-slate-900">
                      Upload a photo of your craft or workshop product
                    </p>
                    <p className="text-[11px] text-slate-500">JPG, PNG, or WEBP · max 5 MB</p>
                  </div>
                </>
              )}
            </button>
            <input
              ref={photoInputRef}
              type="file"
              accept="image/jpeg,image/png,image/webp"
              className="hidden"
              onChange={(e) => handlePhotoSelect(e.target.files?.[0])}
            />
          </div>

          {formError && (
            <p className="rounded-lg border border-rose-300 bg-rose-50 p-3 text-xs text-rose-700">
              {formError}
            </p>
          )}

          <button
            type="submit"
            disabled={submitting}
            className="rounded-lg bg-sky-600 px-6 py-2.5 text-xs font-semibold text-white hover:bg-sky-700 disabled:opacity-60"
          >
            {submitting ? 'Submitting...' : 'Submit Application'}
          </button>
        </form>
      )}

      {/* Search & Filter Controls */}
      <div className="crafty-card space-y-3 rounded-xl p-4">
        <div className="flex items-center gap-2.5 rounded-lg border border-sky-300 bg-sky-50/40 px-3.5 py-2">
          <Search size={16} className="text-slate-500" />
          <input
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="Search by guild name, craft, district, state, or GI number..."
            className="w-full bg-transparent text-sm text-slate-900 outline-none placeholder:text-slate-400"
          />
          {searchQuery && (
            <button type="button" onClick={() => setSearchQuery('')} aria-label="Clear search">
              <X size={15} className="text-slate-500" />
            </button>
          )}
        </div>

        <div className="grid gap-2 sm:grid-cols-3">
          <select
            value={stateFilter}
            onChange={(e) => setStateFilter(e.target.value)}
            className="rounded-lg border border-sky-300 bg-white px-3 py-2 text-xs text-slate-800"
          >
            <option>All states</option>
            {states.map((st) => (
              <option key={st}>{st}</option>
            ))}
          </select>

          <select
            value={categoryFilter}
            onChange={(e) => setCategoryFilter(e.target.value)}
            className="rounded-lg border border-sky-300 bg-white px-3 py-2 text-xs text-slate-800"
          >
            <option>All categories</option>
            {categories.map((cat) => (
              <option key={cat}>{cat}</option>
            ))}
          </select>

          <select
            value={craftFilter}
            onChange={(e) => setCraftFilter(e.target.value)}
            className="rounded-lg border border-sky-300 bg-white px-3 py-2 text-xs text-slate-800"
          >
            <option>All crafts</option>
            {craftNames.map((name) => (
              <option key={name}>{name}</option>
            ))}
          </select>
        </div>
      </div>

      {loading ? (
        <div className="crafty-card rounded-xl p-8 text-center text-sm text-slate-600">
          Loading artisan guilds...
        </div>
      ) : filtered.length === 0 ? (
        <div className="crafty-card rounded-xl p-8 text-center text-sm text-slate-600">
          No verified guilds match your filters. Try clearing the search or choosing All states.
        </div>
      ) : (
        <div className="grid gap-4 md:grid-cols-2">
          {filtered.map((guild) => {
            const linkedCraft = craftMap.get(guild.craftId);
            const cardImage = guild.productImageUrl
              ? resolveAssetUrl(guild.productImageUrl)
              : linkedCraft?.imageUrl || linkedCraft?.heroImage || '';

            return (
              <article key={guild.id} className="crafty-card overflow-hidden rounded-xl">
                {cardImage && (
                  <div className="relative h-44 border-b border-sky-200">
                    <img
                      src={cardImage}
                      alt={`${guild.guildName} product`}
                      className="h-full w-full object-cover"
                    />
                    <span className="absolute left-3 top-3 inline-flex items-center gap-1 rounded-md bg-black/80 px-2.5 py-1 text-[10px] font-semibold text-white">
                      <ShieldCheck size={11} className="text-sky-400" /> {guild.giAuthorizedNo}
                    </span>
                    {linkedCraft?.type && (
                      <span className="absolute right-3 top-3 rounded-md bg-white/95 px-2.5 py-1 text-[10px] font-semibold text-slate-800">
                        {linkedCraft.type}
                      </span>
                    )}
                  </div>
                )}

                <div className="p-5">
                  <h3 className="font-serif text-xl font-bold text-slate-900">
                    {guild.guildName}
                  </h3>
                  <p className="text-xs font-semibold text-sky-700">{guild.craftName}</p>

                  <p className="mt-3 flex items-start gap-1.5 text-xs text-slate-600">
                    <MapPin size={14} className="mt-0.5 shrink-0 text-sky-600" />
                    <span>{guild.workshopAddress}</span>
                  </p>

                  {guild.contactEmail && (
                    <p className="mt-1.5 flex items-center gap-1.5 text-xs text-slate-600">
                      <Mail size={13} className="text-sky-600" />
                      <span>{guild.contactEmail}</span>
                    </p>
                  )}

                  {Array.isArray(guild.specialties) && guild.specialties.length > 0 && (
                    <p className="mt-3 border-t border-sky-100 pt-2.5 text-[11px] text-slate-600">
                      <strong className="text-slate-800">Specialties:</strong>{' '}
                      {guild.specialties.join(' · ')}
                    </p>
                  )}
                </div>
              </article>
            );
          })}
        </div>
      )}
    </section>
  );
}

export function AdminExpertPage({ account, onRoleUpdated, onOpenAuth }) {
  const [overview, setOverview] = useState(null);
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);
  const [noteInputs, setNoteInputs] = useState({});

  const isExpert = account && ['expert', 'admin'].includes(account.role);

  const loadOverview = () => {
    if (!isExpert) return;
    setLoading(true);
    setError('');
    craftyApi
      .getAdminOverview()
      .then((data) => setOverview(data))
      .catch((err) => setError(err.message || 'Could not load expert dashboard.'))
      .finally(() => setLoading(false));
  };

  useEffect(() => {
    loadOverview();
  }, [account?.role]);

  const handleEnableExpertDemo = async () => {
    try {
      const res = await craftyApi.switchRole('expert');
      onRoleUpdated(res.user, res.token);
    } catch (err) {
      setError(err.message || 'Failed to switch role.');
    }
  };

  const handleReviewScan = async (scanId, reviewStatus) => {
    try {
      await craftyApi.reviewScan(scanId, {
        reviewStatus,
        expertNotes:
          noteInputs[scanId] ||
          (reviewStatus === 'expert_verified'
            ? 'Reviewed against craft weave and motif reference standards.'
            : 'Flagged for suspected synthetic or powerloom mismatch.'),
      });
      loadOverview();
    } catch (err) {
      setError(err.message || 'Could not submit scan review.');
    }
  };

  const handleReviewArtisan = async (artisanId, status) => {
    try {
      await craftyApi.reviewArtisan(artisanId, {
        status,
        reviewNotes: `Reviewed by ${account?.name || 'Crafty Reviewer'}`,
      });
      loadOverview();
    } catch (err) {
      setError(err.message || 'Could not update guild status.');
    }
  };

  if (!account) {
    return (
      <section className="crafty-card mx-auto max-w-xl rounded-xl p-8 text-center">
        <ShieldAlert className="mx-auto text-sky-600" size={34} />
        <h1 className="mt-4 font-serif text-2xl font-bold text-slate-900">
          GI Review &amp; Admin Portal
        </h1>
        <p className="mt-2 text-sm text-slate-600">
          Sign in with a GI Reviewer account to check escalated craft reports and approve artisan
          guild applications.
        </p>
        <button
          type="button"
          onClick={onOpenAuth}
          className="mt-5 rounded-lg bg-sky-600 px-6 py-2.5 text-sm font-semibold text-white hover:bg-sky-700"
        >
          Sign in / Register
        </button>
      </section>
    );
  }

  if (!isExpert) {
    return (
      <section className="crafty-card mx-auto max-w-xl rounded-xl p-8 text-center">
        <Users className="mx-auto text-sky-600" size={34} />
        <h1 className="mt-4 font-serif text-2xl font-bold text-slate-900">
          Current Role: <span className="capitalize text-sky-700">{account.role}</span>
        </h1>
        <p className="mt-2 text-sm text-slate-600">
          The Review &amp; Admin Dashboard requires the <strong className="text-slate-900">expert</strong>{' '}
          role. Switch to Reviewer Mode to inspect escalated scans and manage guild listings.
        </p>
        {error && <p className="mt-3 text-xs text-rose-600">{error}</p>}
        <button
          type="button"
          onClick={handleEnableExpertDemo}
          className="mt-5 inline-flex items-center gap-2 rounded-lg bg-sky-600 px-6 py-2.5 text-sm font-semibold text-white hover:bg-sky-700"
        >
          <Sparkles size={15} />
          Switch to GI Reviewer Mode
        </button>
      </section>
    );
  }

  return (
    <section className="space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-4 border-b border-sky-300 pb-4">
        <div>
          <p className="text-xs font-semibold uppercase tracking-wider text-sky-700">
            GI Review &amp; Guild Moderation
          </p>
          <h1 className="mt-1 font-serif text-3xl font-bold text-slate-900">
            Crafty Expert &amp; Admin Dashboard
          </h1>
        </div>
        <span className="text-xs font-semibold text-sky-800">
          Signed in as Reviewer · {account.name}
        </span>
      </div>

      {error && (
        <p className="rounded-lg border border-rose-300 bg-rose-50 p-3 text-xs text-rose-700">
          {error}
        </p>
      )}

      {loading || !overview ? (
        <div className="crafty-card rounded-xl p-8 text-center text-sm text-slate-600">
          Loading dashboard data...
        </div>
      ) : (
        <>
          <div className="grid divide-y divide-sky-200 rounded-xl border border-sky-300 bg-white sm:grid-cols-2 lg:grid-cols-5 lg:divide-x lg:divide-y-0">
            {[
              ['Total Crafts', overview.stats.totalCrafts, 'text-slate-900'],
              ['Total Checks', overview.stats.totalScans, 'text-sky-700'],
              ['Escalated Queue', overview.stats.escalatedPending, 'text-amber-700'],
              ['Approved Guilds', overview.stats.approvedArtisans, 'text-emerald-700'],
              ['Pending Guilds', overview.stats.pendingArtisans, 'text-amber-700'],
            ].map(([label, val, cls]) => (
              <div key={label} className="p-4">
                <span className="block text-[11px] uppercase tracking-wider text-slate-500">
                  {label}
                </span>
                <strong className={`mt-1 block text-2xl font-bold ${cls}`}>{val}</strong>
              </div>
            ))}
          </div>

          <div className="crafty-card rounded-xl p-5 sm:p-6">
            <h2 className="flex items-center gap-2 font-serif text-xl font-bold text-slate-900">
              <AlertTriangle size={18} className="text-amber-600" />
              Escalated Verification Queue ({overview.scansQueue.length})
            </h2>
            {overview.scansQueue.length === 0 ? (
              <p className="mt-3 text-xs text-slate-600">
                No scans are waiting for review yet. Escalate any check from Verify Craft or
                History.
              </p>
            ) : (
              <div className="mt-4 divide-y divide-sky-100">
                {overview.scansQueue.map((item) => (
                  <div key={item.id} className="py-4 first:pt-0 last:pb-0">
                    <div className="flex flex-wrap items-center justify-between gap-3">
                      <div className="flex items-center gap-3">
                        {item.uploadedImageUrl && (
                          <img
                            src={resolveAssetUrl(item.uploadedImageUrl)}
                            alt={item.craftName}
                            className="h-14 w-14 rounded-lg object-cover"
                          />
                        )}
                        <div>
                          <p className="font-serif text-base font-bold text-slate-900">
                            {item.craftName} · {item.confidence}%
                          </p>
                          <p className="font-mono text-[11px] text-sky-700">
                            {item.certificateCode} · Status: {item.reviewStatus}
                          </p>
                          {item.escalationNotes && (
                            <p className="mt-1 text-xs text-slate-600">
                              Note: {item.escalationNotes}
                            </p>
                          )}
                        </div>
                      </div>

                      <div className="flex flex-wrap items-center gap-2">
                        <input
                          value={noteInputs[item.id] ?? item.expertNotes ?? ''}
                          onChange={(e) =>
                            setNoteInputs((prev) => ({ ...prev, [item.id]: e.target.value }))
                          }
                          placeholder="Reviewer note..."
                          className="rounded-lg border border-sky-300 bg-sky-50/40 px-3 py-1.5 text-xs text-slate-900"
                        />
                        <button
                          type="button"
                          onClick={() => handleReviewScan(item.id, 'expert_verified')}
                          className="inline-flex items-center gap-1 rounded-lg bg-sky-600 px-3 py-1.5 text-xs font-semibold text-white hover:bg-sky-700"
                        >
                          <CheckCircle2 size={13} /> Verify Authentic
                        </button>
                        <button
                          type="button"
                          onClick={() => handleReviewScan(item.id, 'expert_flagged')}
                          className="inline-flex items-center gap-1 rounded-lg border border-rose-300 bg-rose-50 px-3 py-1.5 text-xs font-semibold text-rose-700 hover:bg-rose-100"
                        >
                          <XCircle size={13} /> Flag Mismatch
                        </button>
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>

          <div className="crafty-card rounded-xl p-5 sm:p-6">
            <h2 className="flex items-center gap-2 font-serif text-xl font-bold text-slate-900">
              <Building2 size={18} className="text-sky-600" />
              Artisan Guild Applications &amp; Directory ({overview.artisansQueue.length})
            </h2>
            <div className="mt-4 divide-y divide-sky-100">
              {overview.artisansQueue.map((art) => (
                <div
                  key={art.id}
                  className="flex flex-wrap items-center justify-between gap-3 py-3.5 text-xs first:pt-0 last:pb-0"
                >
                  <div className="flex items-center gap-3">
                    {art.productImageUrl && (
                      <img
                        src={resolveAssetUrl(art.productImageUrl)}
                        alt={art.guildName}
                        className="h-12 w-14 rounded-lg object-cover"
                      />
                    )}
                    <div>
                      <strong className="text-sm text-slate-900">{art.guildName}</strong>
                      <p className="text-slate-600">
                        {art.craftName} · {art.district}, {art.state} · {art.giAuthorizedNo}
                      </p>
                    </div>
                  </div>
                  <div className="flex items-center gap-2">
                    <span
                      className={`rounded-md px-2 py-0.5 text-[10px] font-semibold uppercase ${
                        art.verificationStatus === 'approved'
                          ? 'bg-emerald-50 text-emerald-700 border border-emerald-200'
                          : art.verificationStatus === 'pending'
                          ? 'bg-amber-50 text-amber-700 border border-amber-200'
                          : 'bg-rose-50 text-rose-700 border border-rose-200'
                      }`}
                    >
                      {art.verificationStatus}
                    </span>
                    {art.verificationStatus !== 'approved' && (
                      <button
                        type="button"
                        onClick={() => handleReviewArtisan(art.id, 'approved')}
                        className="rounded-lg bg-sky-600 px-3 py-1 text-xs font-semibold text-white hover:bg-sky-700"
                      >
                        Approve
                      </button>
                    )}
                    {art.verificationStatus !== 'rejected' && (
                      <button
                        type="button"
                        onClick={() => handleReviewArtisan(art.id, 'rejected')}
                        className="rounded-lg border border-rose-300 bg-rose-50 px-3 py-1 text-xs font-semibold text-rose-700 hover:bg-rose-100"
                      >
                        Reject
                      </button>
                    )}
                  </div>
                </div>
              ))}
            </div>
          </div>
        </>
      )}
    </section>
  );
}
