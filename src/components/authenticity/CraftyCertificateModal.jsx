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
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-4 backdrop-blur-sm"
      role="dialog"
      aria-modal="true"
      aria-label="Crafty Verification Certificate"
    >
      <div className="max-h-[92vh] w-full max-w-2xl overflow-y-auto rounded-2xl border border-[#1f5963] bg-[#071b22] p-5 text-[#eaf7f9] shadow-2xl sm:p-7">
        <div className="mb-4 flex items-center justify-between">
          <div className="flex items-center gap-2 text-sm font-semibold text-sky-300">
            <Award size={18} className="text-teal-300" />
            <span>Crafty Verification Record</span>
          </div>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => window.print()}
              className="inline-flex items-center gap-1.5 rounded-lg border border-[#225d68] bg-[#0c2d36] px-3 py-1.5 text-xs font-semibold text-[#d5f0f2] hover:bg-[#12404a]"
            >
              <Printer size={14} />
              Print
            </button>
            <button
              type="button"
              onClick={onClose}
              className="rounded-lg p-1.5 text-[#88b2ba] hover:bg-[#103640] hover:text-white"
              aria-label="Close certificate"
            >
              <X size={18} />
            </button>
          </div>
        </div>

        <div
          id="printable-certificate"
          className="rounded-2xl border-2 border-teal-400/45 bg-gradient-to-br from-[#0c2e38] via-[#082026] to-[#0c312e] p-6 sm:p-8"
        >
          <div className="flex flex-col items-center text-center">
            <CraftyLogo size={48} subtitle="ODOP Visual & GI Record" />
            <p className="mt-4 text-[11px] font-semibold uppercase tracking-[0.22em] text-sky-300">
              Crafty Verification Summary
            </p>
            <h2 className="mt-1 font-serif text-2xl font-bold text-white sm:text-3xl">
              {scan.craftName || craft.name}
            </h2>
            <p className="mt-1 flex items-center gap-1.5 text-xs text-[#9dc4ca]">
              <MapPin size={13} className="text-teal-300" />
              {craft.district || scan.district}, {craft.state || scan.state} · GI No.{' '}
              {scan.giNumber || craft.giNumber}
            </p>
          </div>

          <div className="mt-6 grid grid-cols-2 gap-2.5 text-center sm:grid-cols-5">
            <div className="rounded-xl border border-sky-400/40 bg-[#06181e] p-3">
              <span className="block text-[10px] uppercase tracking-wider text-[#7ca6ae]">Overall</span>
              <span className="mt-1 block text-lg font-bold text-sky-300">{scores.overall}%</span>
            </div>
            <div className="rounded-xl border border-[#1d5159] bg-[#06181e] p-3">
              <span className="block text-[10px] uppercase tracking-wider text-[#7ca6ae]">Weave</span>
              <span className="mt-1 block text-lg font-bold text-teal-300">
                {scores.weaveTexture ?? scores.overall}%
              </span>
            </div>
            <div className="rounded-xl border border-[#1d5159] bg-[#06181e] p-3">
              <span className="block text-[10px] uppercase tracking-wider text-[#7ca6ae]">Motif</span>
              <span className="mt-1 block text-lg font-bold text-teal-300">
                {scores.motifGeometry ?? scores.overall}%
              </span>
            </div>
            <div className="rounded-xl border border-[#1d5159] bg-[#06181e] p-3">
              <span className="block text-[10px] uppercase tracking-wider text-[#7ca6ae]">Dye/Hue</span>
              <span className="mt-1 block text-lg font-bold text-teal-300">{scores.colorCue}%</span>
            </div>
            <div className="col-span-2 rounded-xl border border-[#1d5159] bg-[#06181e] p-3 sm:col-span-1">
              <span className="block text-[10px] uppercase tracking-wider text-[#7ca6ae]">GI Match</span>
              <span className="mt-1 block text-lg font-bold text-[#f2be66]">{scores.giRegistry}%</span>
            </div>
          </div>

          {swatches.length > 0 && (
            <div className="mt-4 flex flex-wrap items-center justify-center gap-2">
              {swatches.map((sw) => (
                <span
                  key={sw.hex}
                  className="inline-flex items-center gap-1.5 rounded-full border border-[#1f535c] bg-[#06181e] px-2.5 py-1 font-mono text-[10px] text-[#c5e5e8]"
                >
                  <span
                    className="h-3 w-3 rounded-full border border-white/20"
                    style={{ backgroundColor: sw.hex }}
                  />
                  {sw.hex} ({sw.sharePct}%)
                </span>
              ))}
            </div>
          )}

          <div className="mt-5 rounded-xl border border-[#1c4e57] bg-[#06181e]/85 p-4">
            <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
              <span className="inline-flex items-center gap-1.5 font-semibold text-teal-300">
                <ShieldCheck size={15} />
                {scan.verdict}
              </span>
              <span className="font-mono text-[11px] text-sky-300">{scan.certificateCode}</span>
            </div>
            {Array.isArray(report.findings) && report.findings.length > 0 && (
              <ul className="mt-3 space-y-1.5 text-xs text-[#b5dce0]">
                {report.findings.map((finding, idx) => (
                  <li key={idx} className="flex items-start gap-2">
                    <CheckCircle2 size={13} className="mt-0.5 shrink-0 text-teal-400" />
                    <span>{finding}</span>
                  </li>
                ))}
              </ul>
            )}
            {Array.isArray(report.whatCannotBeVerifiedFromPhoto) &&
              report.whatCannotBeVerifiedFromPhoto.length > 0 && (
                <div className="mt-3 border-t border-[#164048] pt-2.5 text-[11px] text-[#8ab4bc]">
                  <span className="mb-1 inline-flex items-center gap-1 font-semibold text-[#f2be66]">
                    <AlertTriangle size={12} /> Photo Limits:
                  </span>
                  <p>{report.whatCannotBeVerifiedFromPhoto[0]}</p>
                </div>
              )}
          </div>

          <div className="mt-5 flex flex-wrap items-center justify-between gap-2 border-t border-[#1b4b54] pt-4 text-[11px] text-[#7ea6ae]">
            <span>Issued on {formattedDate}</span>
            <span>Certificate ID: {scan.certificateCode}</span>
          </div>
        </div>
      </div>
    </div>
  );
}
