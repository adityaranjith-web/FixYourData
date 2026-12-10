import { nationById } from '../game/data';
import { PLAY_REWARD, WIN_REWARD, useStore } from '../game/store';
import { ScreenShell } from './ui';

export default function Results() {
  const { game, go } = useStore();
  if (!game) return null;
  const winner = game.players.find(p => p.id === game.winnerId);
  const others = game.players.filter(p => p.id !== game.winnerId);
  const earned = PLAY_REWARD + (winner && !winner.isBot ? WIN_REWARD : 0);

  return (
    <ScreenShell title="Results">
      {winner && (
        <div className="panel flex flex-col items-center p-6 text-center" style={{ boxShadow: `0 0 50px ${winner.color}55` }}>
          <div className="text-xs font-bold uppercase tracking-widest text-amber-300">👑 Champion</div>
          <div className="mt-2 text-7xl">{nationById(winner.nationId).flag}</div>
          <div className="font-display mt-2 text-3xl" style={{ color: winner.color }}>{winner.name}</div>
          <div className="text-white/60">{nationById(winner.nationId).name} · survived {game.round} rounds</div>
        </div>
      )}

      <div className="panel mt-4 p-4">
        <div className="mb-2 text-xs font-bold uppercase tracking-wider text-white/50">Fallen nations</div>
        <ul className="divide-y divide-white/5">
          {others.map(p => (
            <li key={p.id} className="flex items-center gap-3 py-2">
              <span className="text-2xl grayscale">{nationById(p.nationId).flag}</span>
              <span className="font-semibold" style={{ color: p.color }}>{p.name}</span>
              <span className="ml-auto text-sm text-white/40">☠️ {nationById(p.nationId).name}</span>
            </li>
          ))}
        </ul>
      </div>

      <div className="panel mt-4 p-4 text-center">
        <span className="text-emerald-300">+💠{earned} Jade earned</span>
        <span className="text-white/50"> ({PLAY_REWARD} for playing{earned > PLAY_REWARD ? `, ${WIN_REWARD} for a human win` : ''})</span>
      </div>

      <div className="mt-6 grid gap-3 sm:grid-cols-3">
        <button className="btn-primary py-4" onClick={() => go('draft')}>🔁 Rematch</button>
        <button className="btn-jade py-4" onClick={() => go('shrine')}>⛩️ Spend Jade</button>
        <button className="btn-ghost py-4" onClick={() => go('home')}>🏠 Home</button>
      </div>
    </ScreenShell>
  );
}
