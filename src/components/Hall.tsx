import { ENDINGS } from '../game/data';
import { useStore } from '../game/store';
import { ScreenShell } from './ui';

export default function Hall() {
  const { meta, go } = useStore();
  const shells = [...meta.shellHall].reverse();
  const counts = shells.reduce<Record<string, number>>((m, s) => ({ ...m, [s.name]: (m[s.name] ?? 0) + 1 }), {});

  return (
    <ScreenShell title="🏮 Hall of Fates" onBack={() => go('home')}>
      <div className="panel p-5">
        <div className="mb-3 flex items-baseline justify-between">
          <h2 className="font-display text-lg text-candle">Endings</h2>
          <span className="text-sm text-bone/60">{meta.endings.length} / {ENDINGS.length}</span>
        </div>
        <div className="grid gap-2 sm:grid-cols-3">
          {ENDINGS.map((e, i) => {
            const found = meta.endings.includes(e.id);
            return (
              <div key={e.id} className={`rounded-2xl border p-3 ${found ? 'border-candle/40 bg-candle/15' : 'border-[#4a3524]/70 bg-black/25'}`}>
                <div className="text-[10px] font-bold uppercase tracking-widest text-bone/40">Ending {i + 1}</div>
                <div className={`font-bold ${found ? 'text-bone' : 'text-bone/30'}`}>{found ? e.title : e.hidden ? '? ? ? ? ?' : '???'}</div>
                <div className="mt-1 text-xs text-bone/50">{found ? e.text : e.hidden ? 'Nobody knows how to reach this one.' : 'Not yet seen.'}</div>
              </div>
            );
          })}
        </div>
      </div>

      <div className="panel mt-4 p-5">
        <h2 className="font-display mb-1 text-lg text-[#f0b2a8]">Named shells</h2>
        <p className="mb-3 text-sm text-bone/50">Every shell that kills gets a name. When you host, they may come back as veterans: always live, +1 damage.</p>
        {shells.length === 0 ? (
          <p className="text-sm text-bone/40">No shell has tasted blood yet.</p>
        ) : (
          <ul className="divide-y divide-[#4a3524]/50">
            {shells.slice(0, 40).map((s, i) => (
              <li key={i} className="flex flex-wrap items-baseline gap-x-2 py-2 text-sm">
                <b className="text-[#f0b2a8]">“{s.name}”</b>
                {counts[s.name] > 1 && <span className="rounded-full bg-candle/15 px-2 text-xs text-[#f0b2a8]">×{counts[s.name]} kills</span>}
                <span className="text-bone/60">{s.killerFlag} {s.killer} → {s.victimFlag} {s.victim}{s.quantum ? ' · 🌀' : ''}</span>
                <span className="ml-auto text-xs text-bone/30">{new Date(s.at).toLocaleDateString()}</span>
              </li>
            ))}
          </ul>
        )}
      </div>
    </ScreenShell>
  );
}
