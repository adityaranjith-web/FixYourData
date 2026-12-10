import { useEffect, useRef, useState } from 'react';
import { PLAYER_COLORS, RARITY_PERK, RARITY_STYLE, nationById } from '../game/data';
import { pullNation } from '../game/engine';
import { sfx } from '../game/sfx';
import { useStore } from '../game/store';
import type { Nation } from '../game/types';
import { NationCard, ScreenShell } from './ui';

type Phase = 'ready' | 'rolling' | 'revealed';

const GLOW: Record<string, string> = {
  common: 'shadow-[0_0_40px_rgba(148,163,184,0.5)]',
  rare: 'shadow-[0_0_60px_rgba(56,189,248,0.8)]',
  epic: 'shadow-[0_0_70px_rgba(232,121,249,0.9)]',
  legendary: 'shadow-[0_0_90px_rgba(252,211,77,1)]',
};

export default function Draft() {
  const { seats, go, startGame, collect } = useStore();
  const [picks, setPicks] = useState<string[]>([]);
  const [current, setCurrent] = useState<Nation | null>(null);
  const [phase, setPhase] = useState<Phase>('ready');
  const [rerolled, setRerolled] = useState(false);
  const timer = useRef<number>();
  const botTimer = useRef<number>();

  const idx = picks.length;
  const seat = seats[idx];
  const done = idx >= seats.length;

  useEffect(() => () => { window.clearTimeout(timer.current); window.clearTimeout(botTimer.current); }, []);

  const pull = () => {
    let nation = pullNation();
    for (let tries = 0; tries < 30 && picks.includes(nation.id); tries++) nation = pullNation();
    setCurrent(nation);
    setPhase('rolling');
    sfx.pull();
    timer.current = window.setTimeout(() => {
      setPhase('revealed');
      if (nation.rarity === 'legendary') sfx.legendary();
      else if (nation.rarity !== 'common') sfx.rare();
    }, seat?.isBot ? 700 : 1400);
  };

  const accept = () => {
    if (!current) return;
    setPicks(p => [...p, current.id]);
    setCurrent(null);
    setPhase('ready');
    setRerolled(false);
  };

  const reroll = () => {
    setRerolled(true);
    pull();
  };

  // CPU seats draft themselves.
  useEffect(() => {
    if (done || !seat?.isBot) return;
    if (phase === 'ready') botTimer.current = window.setTimeout(pull, 500);
    if (phase === 'revealed') botTimer.current = window.setTimeout(accept, 900);
    return () => window.clearTimeout(botTimer.current);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [phase, idx, done]);

  const begin = () => {
    collect(picks.filter((_, i) => !seats[i].isBot));
    startGame(seats.map((s, i) => ({ ...s, nationId: picks[i] })));
  };

  return (
    <ScreenShell title="Nation Draft" onBack={() => go('setup')}>
      {/* Draft progress */}
      <div className="mb-6 flex flex-wrap justify-center gap-2">
        {seats.map((s, i) => {
          const picked = picks[i] ? nationById(picks[i]) : null;
          return (
            <div
              key={i}
              className={`flex items-center gap-2 rounded-full border px-3 py-1.5 text-sm transition-all ${
                i === idx ? 'border-white/60 bg-white/10' : 'border-white/10 bg-black/20'
              }`}
              style={i === idx ? { boxShadow: `0 0 18px ${PLAYER_COLORS[i]}` } : undefined}
            >
              <span className="h-2.5 w-2.5 rounded-full" style={{ background: PLAYER_COLORS[i] }} />
              <span className="font-semibold">{s.name}</span>
              <span>{picked ? picked.flag : '…'}</span>
            </div>
          );
        })}
      </div>

      {!done && seat && (
        <div className="flex flex-col items-center">
          <p className="mb-4 text-center text-lg">
            <span className="font-bold" style={{ color: PLAYER_COLORS[idx] }}>{seat.name}</span>
            {seat.isBot ? ' is pulling…' : ', pull your nation!'}
          </p>

          <div className="relative flex h-80 items-center justify-center sm:h-96">
            {phase === 'revealed' && current ? (
              <NationCard nation={current} className="animate-flip" />
            ) : (
              <div
                className={`flex aspect-[3/4] w-44 items-center justify-center rounded-2xl border-2 border-white/20 bg-gradient-to-br from-zinc-800 via-zinc-900 to-black text-6xl sm:w-52 ${
                  phase === 'rolling' && current ? `animate-wobble ${GLOW[current.rarity]}` : ''
                }`}
              >
                ⛩️
              </div>
            )}
          </div>

          {phase === 'revealed' && current && (
            <p className={`animate-rise mt-2 text-center text-sm ${RARITY_STYLE[current.rarity].text}`}>
              {RARITY_PERK[current.rarity]}
            </p>
          )}

          {!seat.isBot && (
            <div className="mt-6 flex gap-3">
              {phase === 'ready' && (
                <button className="btn-primary px-10 py-4 text-lg" onClick={pull}>🎰 PULL</button>
              )}
              {phase === 'revealed' && (
                <>
                  <button className="btn-ghost" onClick={reroll} disabled={rerolled} title="One free reroll per player">
                    🔄 {rerolled ? 'No rerolls left' : 'Reroll (1 free)'}
                  </button>
                  <button className="btn-primary" onClick={accept}>✅ Keep</button>
                </>
              )}
            </div>
          )}
        </div>
      )}

      {done && (
        <div className="flex flex-col items-center">
          <div className="grid w-full grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-6">
            {seats.map((s, i) => (
              <div key={i} className="animate-pop flex flex-col items-center gap-2" style={{ animationDelay: `${i * 80}ms` }}>
                <NationCard nation={nationById(picks[i])} small className="w-full" />
                <span className="text-sm font-bold" style={{ color: PLAYER_COLORS[i] }}>{s.name}</span>
              </div>
            ))}
          </div>
          <button className="btn-primary mt-8 w-full max-w-sm py-4 text-lg" onClick={begin}>
            ⚔️ To the table!
          </button>
        </div>
      )}
    </ScreenShell>
  );
}
