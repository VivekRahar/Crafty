import React from 'react';
import { Award, Printer, ShieldCheck, MapPin, X, CheckCircle2, AlertTriangle } from 'lucide-react';
import { CraftyLogo } from '../common/CraftyLogo';

export function CraftyCertificateModal({ scan, onClose }) {
  if (!scan) return null;

  const report = scan.report || {};
  const craft = report.craft || {};
  const scores = report.scores || {
    overall: scan.confidence,
    weaveTexture: scan.weaveScore ?? scan.confidence,
    motifGeometry: scan.motifScore ?? scan.confidence,
    colorCue: scan.colorScore ?? scan.confidence,
    giRegistry: scan.giScore ?? 78,
  };
  const swatches = report.cvMetrics?.dominantSwatches || [];
  const formattedDate = new Date(scan.createdAt || Date.now()).toLocaleDateString('en-IN', {
    day: 'numeric',
    month: 'long',
    year: 'numeric',
  });

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/60 p-4 backdrop-blur-sm"
      role="dialog"
      aria-modal="true"
      aria-label="Crafty Verification Certificate"
    >
      <div className="max-h-[92vh] w-full max-w-2xl overflow-y-auto rounded-xl border border-sky-300 bg-white p-5 text-slate-900 shadow-xl sm:p-7">
        <div className="mb-4 flex items-center justify-between border-b border-sky-100 pb-3">
          <div className="flex items-center gap-2 text-sm font-semibold text-sky-700">
            <Award size={18} />
            <span>Crafty Verification Record</span>
          </div>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => window.print()}
              className="inline-flex items-center gap-1.5 rounded-lg border border-sky-300 bg-sky-50 px-3 py-1.5 text-xs font-semibold text-slate-800 hover:bg-sky-100"
            >
              <Printer size={14} />
              Print
            </button>
            <button
              type="button"
              onClick={onClose}
              className="rounded-lg p-1.5 text-slate-500 hover:bg-sky-50 hover:text-slate-900"
              aria-label="Close certificate"
            >
              <X size={18} />
            </button>
          </div>
        </div>

        <div
          id="printable-certificate"
          className="rounded-xl border border-sky-300 bg-sky-50/70 p-6 sm:p-8"
        >
          <div className="flex flex-col items-center text-center">
            <CraftyLogo size={46} tone="dark" />
            <p className="mt-3 text-[11px] font-semibold uppercase tracking-[0.2em] text-sky-700">
              Verification Summary
            </p>
            <h2 className="mt-1 font-serif text-2xl font-bold text-slate-900 sm:text-3xl">
              {scan.craftName || craft.name}
            </h2>
            <p className="mt-1 flex items-center gap-1.5 text-xs text-slate-600">
              <MapPin size={13} className="text-sky-600" />
              {craft.district || scan.district}, {craft.state || scan.state} · GI No.{' '}
              {scan.giNumber || craft.giNumber}
            </p>
          </div>

          <div className="mt-6 grid grid-cols-2 divide-y divide-sky-200 rounded-lg border border-sky-300 bg-white text-center sm:grid-cols-5 sm:divide-x sm:divide-y-0">
            <div className="p-3">
              <span className="block text-[10px] uppercase tracking-wider text-slate-500">Overall</span>
              <span className="mt-1 block text-lg font-bold text-sky-700">{scores.overall}%</span>
            </div>
            <div className="p-3">
              <span className="block text-[10px] uppercase tracking-wider text-slate-500">Weave</span>
              <span className="mt-1 block text-lg font-bold text-slate-900">
                {scores.weaveTexture ?? scores.overall}%
              </span>
            </div>
            <div className="p-3">
              <span className="block text-[10px] uppercase tracking-wider text-slate-500">Motif</span>
              <span className="mt-1 block text-lg font-bold text-slate-900">
                {scores.motifGeometry ?? scores.overall}%
              </span>
            </div>
            <div className="p-3">
              <span className="block text-[10px] uppercase tracking-wider text-slate-500">Dye/Hue</span>
              <span className="mt-1 block text-lg font-bold text-slate-900">{scores.colorCue}%</span>
            </div>
            <div className="col-span-2 p-3 sm:col-span-1">
              <span className="block text-[10px] uppercase tracking-wider text-slate-500">GI Match</span>
              <span className="mt-1 block text-lg font-bold text-amber-700">{scores.giRegistry}%</span>
            </div>
          </div>

          {swatches.length > 0 && (
            <div className="mt-4 flex flex-wrap items-center justify-center gap-2">
              {swatches.map((sw) => (
                <span
                  key={sw.hex}
                  className="inline-flex items-center gap-1.5 rounded border border-sky-300 bg-white px-2.5 py-1 font-mono text-[10px] text-slate-700"
                >
                  <span
                    className="h-2.5 w-2.5 rounded-sm border border-slate-300"
                    style={{ backgroundColor: sw.hex }}
                  />
                  {sw.hex} ({sw.sharePct}%)
                </span>
              ))}
            </div>
          )}

          <div className="mt-5 border-t border-sky-200 pt-4">
            <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
              <span className="inline-flex items-center gap-1.5 font-semibold text-sky-800">
                <ShieldCheck size={15} />
                {scan.verdict}
              </span>
              <span className="font-mono text-[11px] text-slate-600">{scan.certificateCode}</span>
            </div>
            {Array.isArray(report.findings) && report.findings.length > 0 && (
              <ul className="mt-3 space-y-1.5 text-xs text-slate-700">
                {report.findings.map((finding, idx) => (
                  <li key={idx} className="flex items-start gap-2">
                    <CheckCircle2 size={13} className="mt-0.5 shrink-0 text-sky-600" />
                    <span>{finding}</span>
                  </li>
                ))}
              </ul>
            )}
            {Array.isArray(report.whatCannotBeVerifiedFromPhoto) &&
              report.whatCannotBeVerifiedFromPhoto.length > 0 && (
                <div className="mt-3 border-t border-sky-200 pt-2.5 text-[11px] text-slate-600">
                  <span className="mb-1 inline-flex items-center gap-1 font-semibold text-amber-700">
                    <AlertTriangle size={12} /> Photo Limits:
                  </span>
                  <p>{report.whatCannotBeVerifiedFromPhoto[0]}</p>
                </div>
              )}
          </div>

          <div className="mt-5 flex flex-wrap items-center justify-between gap-2 border-t border-sky-200 pt-4 text-[11px] text-slate-500">
            <span>Issued on {formattedDate}</span>
            <span>Certificate ID: {scan.certificateCode}</span>
          </div>
        </div>
      </div>
    </div>
  );
}
