import { useState } from 'react';
import { RARITY_RATES, RARITY_STYLE } from '../game/data';
import { pullNation } from '../game/engine';
import { sfx } from '../game/sfx';
import { useStore } from '../game/store';
import type { Nation, Rarity } from '../game/types';
import { NationCard, ScreenShell } from './ui';

const SINGLE = 100;
const TEN = 900;
const DUPE_REFUND = 25;
const ALMS = 150;

interface Pull { nation: Nation; dupe: boolean }

export default function Shrine() {
  const { meta, go, spendJade, addJade, collect } = useStore();
  const [pulls, setPulls] = useState<Pull[]>([]);
  const [rolling, setRolling] = useState(false);

  const roll = (count: number, cost: number) => {
    if (rolling || !spendJade(cost)) return;
    const owned = new Set(Object.keys(meta.collection));
    const nations = Array.from({ length: count }, () => pullNation());
    // 10-pull pity: guarantee at least one Epic or better.
    if (count >= 10 && !nations.some(x => x.rarity === 'epic' || x.rarity === 'legendary')) {
      nations[count - 1] = pullNation('epic');
    }
    const result = nations.map(nation => {
      const dupe = owned.has(nation.id);
      owned.add(nation.id);
      return { nation, dupe };
    });
    setRolling(true);
    setPulls([]);
    sfx.pull();
    window.setTimeout(() => {
      setPulls(result);
      setRolling(false);
      collect(result.map(r => r.nation.id));
      const refund = result.filter(r => r.dupe).length * DUPE_REFUND;
      if (refund) addJade(refund);
      const best = result.map(r => r.nation.rarity);
      if (best.includes('legendary')) sfx.legendary();
      else if (best.includes('epic') || best.includes('rare')) sfx.rare();
    }, 1100);
  };

  const refunds = pulls.filter(p => p.dupe).length * DUPE_REFUND;

  return (
    <ScreenShell title="⛩️ Shrine" onBack={() => go('home')}>
      <div className="panel p-5 text-center">
        <p className="text-white/70">Spend Jade to summon nation cards for your collection.</p>
        <div className="mt-3 flex flex-wrap justify-center gap-2 text-xs">
          {(Object.keys(RARITY_RATES) as Rarity[]).map(r => (
            <span key={r} className={`rounded-full border px-2.5 py-1 ${RARITY_STYLE[r].ring} ${RARITY_STYLE[r].text}`}>
              {RARITY_STYLE[r].label} {RARITY_RATES[r]}%
            </span>
          ))}
        </div>
        <div className="mt-5 flex flex-wrap justify-center gap-3">
          <button className="btn-jade" disabled={rolling || meta.jade < SINGLE} onClick={() => roll(1, SINGLE)}>
            Summon ×1 · 💠{SINGLE}
          </button>
          <button className="btn-primary" disabled={rolling || meta.jade < TEN} onClick={() => roll(10, TEN)}>
            Summon ×10 · 💠{TEN}
          </button>
        </div>
        <p className="mt-3 text-xs text-white/50">×10 always includes an Epic or better. Duplicates melt into 💠{DUPE_REFUND}.</p>
        {meta.jade < SINGLE && !rolling && (
          <button className="btn-ghost mt-4" onClick={() => addJade(ALMS)}>🙏 Beg the Emperor for alms (+{ALMS})</button>
        )}
      </div>

      <div className="mt-6 flex min-h-[220px] flex-wrap justify-center gap-3">
        {rolling && (
          <div className="animate-wobble flex aspect-[3/4] w-40 items-center justify-center rounded-2xl border-2 border-amber-300/60 bg-gradient-to-br from-zinc-800 to-black text-6xl shadow-[0_0_50px_rgba(252,211,77,0.6)]">
            ⛩️
          </div>
        )}
        {pulls.map((p, i) => (
          <div key={i} className="animate-flip relative w-[30%] sm:w-36" style={{ animationDelay: `${i * 90}ms` }}>
            <NationCard nation={p.nation} small className="w-full" />
            <span className={`absolute -top-2 left-1/2 -translate-x-1/2 rounded-full px-2 py-0.5 text-[10px] font-bold ${
              p.dupe ? 'bg-zinc-700 text-white/70' : 'bg-emerald-500 text-black'
            }`}>
              {p.dupe ? `+💠${DUPE_REFUND}` : 'NEW'}
            </span>
          </div>
        ))}
      </div>
      {refunds > 0 && <p className="mt-4 text-center text-sm text-emerald-300">Duplicates refunded 💠{refunds}</p>}

      <p className="mx-auto mt-10 max-w-md text-center text-xs text-white/40">
        Jade is pretend money with no real value. It's earned by playing and can never be bought.
      </p>
    </ScreenShell>
  );
}
