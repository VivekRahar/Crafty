import React from 'react';

export function CraftyLogo({ size = 38, showText = true, tone = 'light' }) {
  const textClass = tone === 'dark' ? 'text-slate-900' : 'text-white';

  return (
    <div className="inline-flex items-center gap-2.5 select-none">
      <img
        src="/logo.svg"
        alt="Crafty superhero emblem"
        width={size}
        height={size}
        style={{ width: size, height: size }}
        className="shrink-0"
      />
      {showText && (
        <span className={`font-serif text-xl font-bold tracking-tight ${textClass}`}>
          Crafty<span className="text-sky-400">.</span>
        </span>
      )}
    </div>
  );
}
