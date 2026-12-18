import { ENDINGS, PROPHECIES, endingById, nationById } from '../game/data';
import { playerById, prophecyTrue } from '../game/engine';
import type { Reward } from '../game/store';
import type { Game } from '../game/types';
import { ScreenShell } from './ui';

interface Props {
  game: Game;
  reward: Reward | null;
  discovered: string[];
  children: React.ReactNode;
}

export default function Results({ game, reward, discovered, children }: Props) {
  const ending = game.endingId ? endingById(game.endingId) : undefined;
  const winners = (game.sharedWin ?? (game.winnerId ? [game.winnerId] : [])).map(id => playerById(game, id)!).filter(Boolean);
  const fallen = game.players.filter(p => !winners.includes(p));
  const withProphecy = game.players.filter(p => p.prophecy);

  return (
    <ScreenShell title="Results">
      {ending && (
        <div className="paper mb-5 p-6 text-center shadow-[0_0_60px_rgba(240,169,72,0.2)]">
          <div className="label-ink">
            Ending {ENDINGS.findIndex(e => e.id === ending.id) + 1} of {ENDINGS.length}
            {reward?.newEnding && <span className="ml-2 rounded bg-blood px-2 py-0.5 font-sans text-[10px] tracking-wider text-bone">NEW</span>}
          </div>
          <div className="font-display mt-1 text-4xl text-sepia">{ending.title}</div>
          <p className="font-fell mx-auto mt-2 max-w-lg text-lg italic text-sepia/80">{ending.text}</p>
          <p className="mt-3 text-xs text-faded">Endings discovered on this device: {discovered.length} / {ENDINGS.length}</p>
        </div>
      )}

      <div className="grid gap-4 md:grid-cols-2">
        <div className="panel p-5">
          <div className="mb-3 text-xs font-bold uppercase tracking-wider text-candle">{winners.length > 1 ? '🍵 At peace' : '👑 Champion'}</div>
          {winners.map(w => (
            <div key={w.id} className="flex items-center gap-3 py-1">
              <span className="text-5xl">{nationById(w.nationId).flag}</span>
              <div>
                <div className="font-display text-2xl" style={{ color: w.color }}>{w.name}</div>
                <div className="text-sm text-bone/60">{nationById(w.nationId).name} · {w.stats.kills} kills · {w.hp} HP left</div>
              </div>
            </div>
          ))}
          {fallen.length > 0 && (
            <ul className="mt-4 divide-y divide-[#4a3524]/50 border-t border-[#4a3524]/70 pt-2">
              {fallen.map(p => (
                <li key={p.id} className="flex items-center gap-3 py-2">
                  <span className="text-2xl grayscale">{nationById(p.nationId).flag}</span>
                  <span className="font-semibold" style={{ color: p.color }}>{p.name}</span>
                  <span className="ml-auto text-xs text-bone/40">
                    {p.oathbreaker && '🗡️ '}{p.peeker && '👁️ '}☠️ {nationById(p.nationId).name}
                  </span>
                </li>
              ))}
            </ul>
          )}
        </div>

        <div className="panel p-5">
          <div className="mb-3 text-xs font-bold uppercase tracking-wider text-[#c4a0d4]">🔮 Prophecies revealed</div>
          {withProphecy.length === 0 ? (
            <p className="text-sm text-bone/40">No prophecies in this war.</p>
          ) : (
            <ul className="space-y-2">
              {withProphecy.map(p => {
                const def = PROPHECIES[p.prophecy!.kind];
                const ok = prophecyTrue(game, p);
                return (
                  <li key={p.id} className="flex items-start gap-2 text-sm">
                    <span className="text-lg">{ok ? '✅' : '❌'}</span>
                    <span>
                      <b style={{ color: p.color }}>{p.name}</b>: {def.emoji} {def.text(p.prophecy!.target ? playerById(game, p.prophecy!.target)?.name : undefined)}
                    </span>
                  </li>
                );
              })}
            </ul>
          )}
        </div>
      </div>

      {game.forged.length > 0 && (
        <div className="panel mt-4 p-5">
          <div className="mb-3 text-xs font-bold uppercase tracking-wider text-[#f0b2a8]">🎖️ Shells named tonight</div>
          <ul className="space-y-1.5 text-sm">
            {game.forged.map((s, i) => (
              <li key={i}>
                <b className="text-[#f0b2a8]">“{s.name}”</b>
                <span className="text-bone/60"> · {s.killerFlag} {s.killer} → {s.victimFlag} {s.victim}{s.quantum ? ' · 🌀 Schrödinger' : ''}</span>
              </li>
            ))}
          </ul>
          <p className="mt-2 text-xs text-bone/40">Named shells may return as veterans in future wars hosted on this device.</p>
        </div>
      )}

      {reward && (
        <div className="panel mt-4 p-4 text-center">
          <div className="font-bold text-[#c9d9a0]">+💠{reward.total} Jade</div>
          <div className="mt-1 text-xs text-bone/50">{reward.lines.join(' · ')}</div>
        </div>
      )}

      <div className="mt-6 grid gap-3 sm:grid-cols-3">{children}</div>
    </ScreenShell>
  );
}
