import type { ReactNode } from 'react';
import { RARITY_STYLE } from '../game/data';
import type { Nation, Resolved } from '../game/types';

export function Hearts({ hp, max, size = 'text-lg' }: { hp: number; max: number; size?: string }) {
  return (
    <div className={`flex flex-wrap gap-0.5 ${size}`} aria-label={`${hp} of ${max} HP`}>
      {Array.from({ length: max }, (_, i) => (
        <span key={i} className={i < hp ? '' : 'opacity-20 grayscale'}>❤️</span>
      ))}
    </div>
  );
}

export function ShellPip({ shell, size = 'h-7 w-3.5' }: { shell: Resolved | 'unknown'; size?: string }) {
  const color =
    shell === 'live'
      ? 'bg-gradient-to-b from-rose-400 to-red-700 shadow-[0_0_10px_rgba(244,63,94,0.8)]'
      : shell === 'blank'
        ? 'bg-gradient-to-b from-slate-300 to-slate-600'
        : 'bg-gradient-to-b from-zinc-700 to-zinc-900 border border-white/15';
  return (
    <span className={`relative inline-block rounded-full ${size} ${color}`} title={shell}>
      <span className="absolute bottom-0 left-0 right-0 h-1/4 rounded-b-full bg-amber-400/90" />
    </span>
  );
}

export function NationCard({
  nation,
  hidden = false,
  small = false,
  count,
  className = '',
}: {
  nation: Nation;
  hidden?: boolean;
  small?: boolean;
  count?: number;
  className?: string;
}) {
  const st = RARITY_STYLE[nation.rarity];
  return (
    <div
      className={`relative flex flex-col items-center justify-center rounded-2xl border-2 bg-gradient-to-b text-center
        ${st.ring} ${st.bg} ${hidden ? 'opacity-40 grayscale' : st.glow}
        ${small ? 'aspect-[3/4] p-2' : 'aspect-[3/4] w-44 p-4 sm:w-52'} ${className}`}
    >
      <div className={small ? 'text-4xl' : 'text-7xl sm:text-8xl'}>{hidden ? '❔' : nation.flag}</div>
      <div className={`mt-2 font-bold leading-tight ${small ? 'text-xs' : 'text-lg'}`}>
        {hidden ? '???' : nation.name}
      </div>
      <div className={`mt-1 font-display uppercase ${st.text} ${small ? 'text-[10px]' : 'text-xs'}`}>{st.label}</div>
      {count !== undefined && count > 1 && (
        <span className="absolute right-1.5 top-1.5 rounded-full bg-black/60 px-1.5 text-[10px] font-bold">×{count}</span>
      )}
    </div>
  );
}

export function JadeBadge({ amount }: { amount: number }) {
  return (
    <span className="inline-flex items-center gap-1.5 rounded-full border border-emerald-400/40 bg-emerald-500/10 px-3 py-1 font-bold text-emerald-300 shadow-[0_0_16px_rgba(16,185,129,0.25)]">
      <span>💠</span>
      <span className="tabular-nums">{amount.toLocaleString()}</span>
      <span className="text-xs font-semibold text-emerald-400/70">Jade</span>
    </span>
  );
}

export function ScreenShell({ title, onBack, children, right }: { title: string; onBack?: () => void; children: ReactNode; right?: ReactNode }) {
  return (
    <div className="mx-auto w-full max-w-5xl px-4 pb-16 pt-4 sm:pt-8">
      <div className="mb-6 flex items-center gap-3">
        {onBack && (
          <button className="btn-ghost px-3 py-2" onClick={onBack} aria-label="Back">
            ←
          </button>
        )}
        <h1 className="font-display text-2xl text-white sm:text-3xl">{title}</h1>
        <div className="ml-auto">{right}</div>
      </div>
      {children}
    </div>
  );
}

export function Confetti({ count = 80 }: { count?: number }) {
  const colors = ['#f43f5e', '#facc15', '#38bdf8', '#a3e635', '#c084fc', '#fb923c'];
  return (
    <>
      {Array.from({ length: count }, (_, i) => (
        <span
          key={i}
          className="confetti"
          style={{
            left: `${Math.random() * 100}vw`,
            background: colors[i % colors.length],
            animationDuration: `${2.2 + Math.random() * 2.5}s`,
            animationDelay: `${Math.random() * 0.8}s`,
          }}
        />
      ))}
    </>
  );
}
