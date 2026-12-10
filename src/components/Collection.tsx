import { useState } from 'react';
import { NATIONS, RARITY_STYLE } from '../game/data';
import { useStore } from '../game/store';
import type { Rarity } from '../game/types';
import { NationCard, ScreenShell } from './ui';

const ORDER: Rarity[] = ['legendary', 'epic', 'rare', 'common'];

export default function Collection() {
  const { meta, go } = useStore();
  const [filter, setFilter] = useState<Rarity | 'all'>('all');
  const owned = NATIONS.filter(x => meta.collection[x.id]).length;
  const pct = Math.round((owned / NATIONS.length) * 100);

  const list = [...NATIONS]
    .filter(x => filter === 'all' || x.rarity === filter)
    .sort((a, b) => ORDER.indexOf(a.rarity) - ORDER.indexOf(b.rarity) || a.name.localeCompare(b.name));

  return (
    <ScreenShell title="📚 Collection" onBack={() => go('home')}>
      <div className="panel mb-5 p-4">
        <div className="flex items-baseline justify-between">
          <span className="font-bold">{owned} / {NATIONS.length} nations</span>
          <span className="text-sm text-white/60">{pct}%</span>
        </div>
        <div className="mt-2 h-3 overflow-hidden rounded-full bg-white/10">
          <div className="h-full rounded-full bg-gradient-to-r from-rose-500 via-amber-400 to-emerald-400 transition-all" style={{ width: `${pct}%` }} />
        </div>
        <div className="mt-4 flex flex-wrap gap-2">
          {(['all', ...ORDER] as const).map(r => (
            <button
              key={r}
              onClick={() => setFilter(r)}
              className={`rounded-full border px-3 py-1 text-sm transition ${
                filter === r ? 'border-white bg-white/15' : 'border-white/15 bg-white/5 hover:bg-white/10'
              } ${r !== 'all' ? RARITY_STYLE[r].text : ''}`}
            >
              {r === 'all' ? 'All' : RARITY_STYLE[r].label}
            </button>
          ))}
        </div>
      </div>

      <div className="grid grid-cols-3 gap-3 sm:grid-cols-5 lg:grid-cols-7">
        {list.map(x => (
          <NationCard key={x.id} nation={x} small hidden={!meta.collection[x.id]} count={meta.collection[x.id]} className="w-full" />
        ))}
      </div>
      <p className="mt-6 text-center text-sm text-white/50">
        Nations you draft in matches and summon at the Shrine are added here.
      </p>
    </ScreenShell>
  );
}
