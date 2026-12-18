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
          <h2 className="font-display text-lg text-orange-300">Endings</h2>
          <span className="text-sm text-white/60">{meta.endings.length} / {ENDINGS.length}</span>
        </div>
        <div className="grid gap-2 sm:grid-cols-3">
          {ENDINGS.map((e, i) => {
            const found = meta.endings.includes(e.id);
            return (
              <div key={e.id} className={`rounded-2xl border p-3 ${found ? 'border-orange-400/40 bg-orange-500/10' : 'border-white/10 bg-black/30'}`}>
                <div className="text-[10px] font-bold uppercase tracking-widest text-white/40">Ending {i + 1}</div>
                <div className={`font-bold ${found ? 'text-white' : 'text-white/30'}`}>{found ? e.title : e.hidden ? '? ? ? ? ?' : '???'}</div>
                <div className="mt-1 text-xs text-white/50">{found ? e.text : e.hidden ? 'Nobody knows how to reach this one.' : 'Not yet seen.'}</div>
              </div>
            );
          })}
        </div>
      </div>

      <div className="panel mt-4 p-5">
        <h2 className="font-display mb-1 text-lg text-red-300">Named shells</h2>
        <p className="mb-3 text-sm text-white/50">Every shell that kills gets a name. When you host, they may come back as veterans: always live, +1 damage.</p>
        {shells.length === 0 ? (
          <p className="text-sm text-white/40">No shell has tasted blood yet.</p>
        ) : (
          <ul className="divide-y divide-white/5">
            {shells.slice(0, 40).map((s, i) => (
              <li key={i} className="flex flex-wrap items-baseline gap-x-2 py-2 text-sm">
                <b className="text-red-200">“{s.name}”</b>
                {counts[s.name] > 1 && <span className="rounded-full bg-red-500/20 px-2 text-xs text-red-200">×{counts[s.name]} kills</span>}
                <span className="text-white/60">{s.killerFlag} {s.killer} → {s.victimFlag} {s.victim}{s.quantum ? ' · 🌀' : ''}</span>
                <span className="ml-auto text-xs text-white/30">{new Date(s.at).toLocaleDateString()}</span>
              </li>
            ))}
          </ul>
        )}
      </div>
    </ScreenShell>
  );
}
