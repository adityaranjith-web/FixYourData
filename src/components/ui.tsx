import { useEffect, useState, type ReactNode } from 'react';
import { NARRATOR, RARITY_STYLE } from '../game/data';
import type { Nation, Resolved } from '../game/types';

/** Health as candles. Lit = alive, smoking stub = lost. */
export function Candles({ hp, max, size = 'md' }: { hp: number; max: number; size?: 'sm' | 'md' }) {
  const h = size === 'sm' ? 'h-4' : 'h-6';
  const w = size === 'sm' ? 'w-1.5' : 'w-2';
  return (
    <div className="flex items-end gap-1" aria-label={`${hp} of ${max} health`} title={`${hp} of ${max} health`}>
      {Array.from({ length: max }, (_, i) => {
        const lit = i < hp;
        return (
          <span key={i} className="flex flex-col items-center">
            <span className={`mb-[1px] block rounded-full ${lit ? 'animate-flicker' : 'opacity-0'}`}
              style={{ width: size === 'sm' ? 4 : 6, height: size === 'sm' ? 6 : 9, background: 'radial-gradient(circle at 50% 70%, #fff3c4, #f0a948 55%, #d06a2c)', boxShadow: '0 0 8px #f0a948', animationDelay: `${i * 0.37}s` }} />
            <span className={`block ${w} ${lit ? h : 'h-2'} rounded-[2px] ${lit ? 'bg-gradient-to-b from-[#f3ead2] to-[#c9b78f]' : 'bg-[#5a4a38]'}`} />
          </span>
        );
      })}
    </div>
  );
}

/** Kept for callers that still say Hearts. */
export const Hearts = ({ hp, max }: { hp: number; max: number; size?: string }) => <Candles hp={hp} max={max} size="sm" />;

export function ShellPip({ shell, size = 'h-7 w-3.5' }: { shell: Resolved | 'unknown'; size?: string }) {
  const body =
    shell === 'live'
      ? 'bg-gradient-to-b from-[#c9483a] to-[#6e1f18] shadow-[0_0_10px_rgba(201,72,58,0.6)]'
      : shell === 'blank'
        ? 'bg-gradient-to-b from-[#f1e6cb] to-[#b9a37a]'
        : 'bg-gradient-to-b from-[#4a3a2a] to-[#1e160f] border border-[#6a5038]';
  return (
    <span className={`relative inline-block rounded-t-full rounded-b-[3px] ${size} ${body}`} title={shell === 'unknown' ? 'unknown shell' : `${shell} shell`}>
      <span className="absolute bottom-0 left-0 right-0 h-1/4 rounded-b-[3px] bg-gradient-to-b from-[#d9a441] to-[#8a6420]" />
    </span>
  );
}

export function NationCard({
  nation, hidden = false, small = false, count, className = '',
}: { nation: Nation; hidden?: boolean; small?: boolean; count?: number; className?: string }) {
  const st = RARITY_STYLE[nation.rarity];
  return (
    <div className={`paper relative flex flex-col items-center border-2 text-center ${st.ring} ${hidden ? 'opacity-35 grayscale' : st.glow}
      ${small ? 'aspect-[3/4] p-2' : 'aspect-[3/4] w-44 p-3 sm:w-52'} ${className}`}>
      {/* Portrait window */}
      <div className={`flex w-full flex-1 items-center justify-center rounded-[4px] border border-[#8a6f48]/50 bg-[#2b2016]/10 shadow-[inset_0_0_14px_rgba(60,40,20,0.35)]`}>
        <span className={small ? 'text-4xl' : 'text-7xl sm:text-8xl'} style={{ filter: hidden ? 'none' : 'sepia(0.25) saturate(0.9)' }}>{hidden ? '❔' : nation.flag}</span>
      </div>
      <div className={`font-fell mt-2 leading-tight text-sepia ${small ? 'text-sm' : 'text-xl'}`}>{hidden ? '???' : nation.name}</div>
      <div className={`font-display ${small ? 'text-[10px]' : 'text-xs'} tracking-[0.2em] ${st.ink}`}>{st.label}</div>
      {nation.rarity !== 'common' && !hidden && (
        <span className="absolute -right-1 top-3 h-5 w-2 rounded-l-sm" style={{ background: st.ribbon }} />
      )}
      {count !== undefined && count > 1 && (
        <span className="absolute left-1.5 top-1.5 rounded-full bg-sepia px-1.5 text-[10px] font-bold text-bone">×{count}</span>
      )}
    </div>
  );
}

export function JadeBadge({ amount }: { amount: number }) {
  return (
    <span className="inline-flex items-center gap-1.5 rounded-full border border-moss/40 bg-moss/10 px-3 py-1 text-sm font-semibold text-[#c9d9a0]" title="Jade: pretend money, earned by playing. It can never be bought.">
      <span>💠</span>
      <span className="tabular-nums">{amount.toLocaleString()}</span>
    </span>
  );
}

export function ScreenShell({ title, subtitle, onBack, children, right }: {
  title: string; subtitle?: string; onBack?: () => void; children: ReactNode; right?: ReactNode;
}) {
  return (
    <div className="mx-auto w-full max-w-5xl px-4 pb-16 pt-5 sm:pt-8">
      <div className="mb-6 flex items-center gap-3">
        {onBack && <button className="btn-ghost px-3 py-2" onClick={onBack} aria-label="Back">←</button>}
        <div className="min-w-0">
          <h1 className="font-display candle-glow truncate text-3xl text-bone sm:text-4xl">{title}</h1>
          {subtitle && <p className="font-fell text-base italic text-bone/60">{subtitle}</p>}
        </div>
        <div className="ml-auto">{right}</div>
      </div>
      {children}
    </div>
  );
}

/** Types text out like Auntie is speaking. Re-types whenever `text` changes. */
export function Typewriter({ text, speed = 22, className = '' }: { text: string; speed?: number; className?: string }) {
  const [n, setN] = useState(0);
  useEffect(() => {
    setN(0);
    const reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    if (reduce) { setN(text.length); return; }
    const id = window.setInterval(() => setN(x => (x >= text.length ? (window.clearInterval(id), x) : x + 1)), speed);
    return () => window.clearInterval(id);
  }, [text, speed]);
  return <span className={`${className} ${n < text.length ? 'caret' : ''}`}>{text.slice(0, n)}</span>;
}

/** Auntie Fate: a swaying paper lantern with a speech scrap. */
export function Auntie({ text, compact = false }: { text: string; compact?: boolean }) {
  return (
    <div className="flex items-start gap-3">
      <div className={`animate-sway shrink-0 ${compact ? 'text-3xl' : 'text-5xl'}`} aria-hidden>
        <span className="animate-flicker inline-block drop-shadow-[0_0_18px_rgba(240,169,72,0.7)]">{NARRATOR.emoji}</span>
      </div>
      <div className="paper relative min-w-0 flex-1 px-4 py-3">
        <span className="absolute -left-2 top-4 h-0 w-0 border-y-[7px] border-r-[9px] border-y-transparent border-r-[#e3d3b0]" />
        <div className="label-ink mb-0.5 text-[11px]">{NARRATOR.name}</div>
        <p className={`font-type leading-snug text-sepia ${compact ? 'text-sm' : 'text-[15px]'}`}>
          <Typewriter text={text} />
        </p>
      </div>
    </div>
  );
}

export function Confetti({ count = 70 }: { count?: number }) {
  const colors = ['#f0a948', '#d06a2c', '#ece2c9', '#c9483a'];
  return (
    <>
      {Array.from({ length: count }, (_, i) => (
        <span key={i} className="confetti" style={{
          left: `${Math.random() * 100}vw`,
          background: colors[i % colors.length],
          color: colors[i % colors.length],
          animationDuration: `${3 + Math.random() * 3}s`,
          animationDelay: `${Math.random() * 1.2}s`,
        }} />
      ))}
    </>
  );
}

export function Modal({ children, onClose }: { children: ReactNode; onClose?: () => void }) {
  return (
    <div className="fixed inset-0 z-40 flex items-center justify-center bg-black/80 p-4 backdrop-blur-[2px]" onClick={onClose}>
      <div onClick={e => e.stopPropagation()} className="max-h-[92vh] w-full max-w-lg overflow-y-auto">{children}</div>
    </div>
  );
}
