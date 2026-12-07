import React from 'react';

export function CraftyLogo({ size = 40, showText = true, subtitle = 'ODOP & GI Guide' }) {
  return (
    <div className="inline-flex items-center gap-3 select-none">
      <img
        src="/logo.svg"
        alt="Crafty logo"
        width={size}
        height={size}
        style={{ width: size, height: size }}
        className="shrink-0 rounded-xl shadow-lg shadow-black/30"
      />
      {showText && (
        <div className="min-w-0 leading-tight">
          <div className="flex items-center gap-2">
            <span className="font-serif text-xl font-bold tracking-tight text-[#f0f9fa]">
              Crafty<span className="text-[#38bdf8]">.</span>
            </span>
            <span className="rounded-full border border-teal-400/35 bg-gradient-to-r from-sky-500/20 to-emerald-500/20 px-2 py-0.5 text-[10px] font-semibold uppercase tracking-wider text-teal-200">
              ODOP
            </span>
          </div>
          {subtitle && (
            <p className="truncate text-[11px] font-medium text-[#8ab4bd]">
              {subtitle}
            </p>
          )}
        </div>
      )}
    </div>
  );
}
