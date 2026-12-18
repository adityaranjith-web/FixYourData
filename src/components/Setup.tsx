import { useState } from 'react';
import { BOT_NAMES, PLAYER_COLORS } from '../game/data';
import { useStore, type Seat } from '../game/store';
import { ScreenShell } from './ui';

const MAX = 6;

export default function Setup() {
  const { seats: saved, setSeats, go } = useStore();
  const [seats, update] = useState<Seat[]>(saved);

  const add = (isBot: boolean) => {
    if (seats.length >= MAX) return;
    const name = isBot
      ? BOT_NAMES.find(n => !seats.some(s => s.name === n)) ?? `Bot ${seats.length + 1}`
      : `Player ${seats.filter(s => !s.isBot).length + 1}`;
    update([...seats, { name, isBot }]);
  };
  const patch = (i: number, p: Partial<Seat>) => update(seats.map((s, j) => (j === i ? { ...s, ...p } : s)));
  const remove = (i: number) => update(seats.filter((_, j) => j !== i));

  const humans = seats.filter(s => !s.isBot).length;
  const names = seats.map(s => s.name.trim().toLowerCase());
  const dupes = names.some((n, i) => names.indexOf(n) !== i);
  const blank = names.some(n => !n);
  const error =
    seats.length < 2 ? 'Need at least 2 players.' :
    humans < 1 ? 'Need at least 1 human.' :
    blank ? 'Every player needs a name.' :
    dupes ? 'Names must be different.' : null;

  const start = () => {
    if (error) return;
    setSeats(seats.map(s => ({ ...s, name: s.name.trim() })));
    go('draft');
  };

  return (
    <ScreenShell title="Lobby" onBack={() => go('home')}>
      <div className="panel p-4 sm:p-6">
        <ul className="space-y-3">
          {seats.map((s, i) => (
            <li key={i} className="animate-rise flex items-center gap-3 rounded-2xl border border-[#4a3524]/70 bg-black/25 p-2 pr-3">
              <span className="h-10 w-2 shrink-0 rounded-full" style={{ background: PLAYER_COLORS[i], boxShadow: `0 0 12px ${PLAYER_COLORS[i]}` }} />
              <span className="text-2xl">{s.isBot ? '🤖' : '🙂'}</span>
              <input
                value={s.name}
                maxLength={16}
                onChange={e => patch(i, { name: e.target.value })}
                className="min-w-0 flex-1 rounded-xl border border-[#4a3524]/70 bg-black/25 px-3 py-2 font-semibold outline-none focus:border-candle/70 focus:ring-2 focus:ring-candle/30"
                aria-label={`Seat ${i + 1} name`}
              />
              <button
                className="btn-ghost shrink-0 px-3 py-2 text-sm"
                onClick={() => patch(i, { isBot: !s.isBot })}
                title="Toggle human / CPU"
              >
                {s.isBot ? 'CPU' : 'Human'}
              </button>
              <button
                className="btn-ghost shrink-0 px-3 py-2 text-sm"
                onClick={() => remove(i)}
                disabled={seats.length <= 2}
                aria-label={`Remove ${s.name}`}
              >
                ✕
              </button>
            </li>
          ))}
        </ul>

        <div className="mt-4 grid grid-cols-2 gap-3">
          <button className="btn-ghost" onClick={() => add(false)} disabled={seats.length >= MAX}>+ Friend</button>
          <button className="btn-ghost" onClick={() => add(true)} disabled={seats.length >= MAX}>+ CPU</button>
        </div>
      </div>

      <div className="mt-6 flex flex-col items-center gap-2">
        <button className="btn-primary w-full max-w-sm py-4 text-lg" onClick={start} disabled={!!error}>
          🎰 Draft nations
        </button>
        <p className="h-5 text-sm text-[#f0b2a8]">{error}</p>
        <p className="max-w-sm text-center text-xs text-bone/40">
          Everyone plays on this device. Pass it around when it's your turn.
        </p>
      </div>
    </ScreenShell>
  );
}
