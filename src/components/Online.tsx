import { useState } from 'react';
import { netMode } from '../net/transport';
import { newRoomCode, normalizeCode, useRoom } from '../net/room';
import { useStore } from '../game/store';
import { ScreenShell } from './ui';

export default function Online() {
  const { meta, go, setOnlineName } = useStore();
  const { join, status, error } = useRoom();
  const [name, setName] = useState(meta.onlineName);
  const [code, setCode] = useState(() => normalizeCode(new URLSearchParams(window.location.search).get('room') ?? ''));
  const mode = netMode();
  const cleanName = name.trim().slice(0, 16);
  const invited = code.length === 4;

  const enter = async (roomCode: string) => {
    if (!cleanName) return;
    setOnlineName(cleanName);
    await join(roomCode, cleanName);
    if (useRoom.getState().status === 'open') go('room');
  };

  if (mode === 'none') {
    return (
      <ScreenShell title="Play online" onBack={() => go('home')}>
        <div className="panel mx-auto max-w-lg p-6 text-center">
          <div className="text-5xl">🕯️</div>
          <p className="font-fell mt-3 text-2xl">The candles aren’t lit yet.</p>
          <p className="mt-2 text-sm text-bone/60">
            Online play needs a Supabase project connected to this site (the variables{' '}
            <code className="text-candle">VITE_SUPABASE_URL</code> and <code className="text-candle">VITE_SUPABASE_PUBLISHABLE_KEY</code>).
            Until then, try <button className="text-candle underline" onClick={() => go('setup')}>pass &amp; play</button> on one device.
          </p>
        </div>
      </ScreenShell>
    );
  }

  return (
    <ScreenShell title="Play online" subtitle="Everyone joins from their own phone or computer." onBack={() => go('home')}>
      {mode === 'local' && (
        <p className="mx-auto mb-4 max-w-3xl rounded-xl border border-candle/40 bg-candle/10 p-3 text-sm text-candle">
          Test mode: rooms only connect tabs in this browser.
        </p>
      )}

      <div className="mx-auto max-w-3xl">
        <div className="panel mb-4 p-5">
          <label className="label mb-2 block" htmlFor="nm">1 · Your name at the table</label>
          <input id="nm" value={name} maxLength={16} onChange={e => setName(e.target.value)} placeholder="e.g. Khan of Tea" autoFocus={!cleanName}
            className="font-fell w-full rounded-xl border border-[#4a3524]/70 bg-black/30 px-4 py-3 text-2xl text-bone outline-none placeholder:text-bone/25 focus:border-candle/70 focus:ring-2 focus:ring-candle/30" />
          <p className="mt-2 text-xs text-bone/40">Auntie remembers players by name, and she will bring up your history.</p>
        </div>

        <div className="label mb-2">2 · Start or join</div>
        <div className="grid gap-4 md:grid-cols-2">
          <div className={`panel flex flex-col p-5 ${invited ? 'opacity-70' : ''}`}>
            <div className="font-fell text-2xl text-bone">Host a new table</div>
            <p className="mt-1 flex-1 text-sm text-bone/60">You’ll get a 4-letter code and an invite link to send your friends. Empty seats can be CPUs.</p>
            <button className="btn-primary mt-4 w-full py-3.5" disabled={!cleanName || status === 'connecting'} onClick={() => enter(newRoomCode())}>
              Create a room
            </button>
          </div>
          <div className={`panel flex flex-col p-5 ${invited ? 'border-candle/60 shadow-[0_0_30px_rgba(240,169,72,0.15)]' : ''}`}>
            <div className="font-fell text-2xl text-bone">{invited ? 'You’ve been invited' : 'Join a friend'}</div>
            <p className="mt-1 text-sm text-bone/60">Enter the code they sent you.</p>
            <div className="mt-4 flex gap-2">
              <input aria-label="Room code" value={code} onChange={e => setCode(normalizeCode(e.target.value))} placeholder="ABCD"
                className="font-display w-full min-w-0 rounded-xl border border-[#4a3524]/70 bg-black/30 px-4 py-2.5 text-center text-3xl uppercase tracking-[0.4em] text-candle outline-none placeholder:text-bone/20 focus:border-candle/70 focus:ring-2 focus:ring-candle/30" />
              <button className={invited ? 'btn-primary shrink-0' : 'btn-paper shrink-0'} disabled={!cleanName || !invited || status === 'connecting'} onClick={() => enter(code)}>
                Join
              </button>
            </div>
          </div>
        </div>

        {status === 'connecting' && <p className="mt-4 text-center text-bone/60"><span className="animate-pulse">Lighting the candles…</span></p>}
        {error && <p className="mt-4 text-center text-[#f0b2a8]">{error}</p>}
        {!cleanName && <p className="mt-4 text-center text-sm text-bone/45">Write your name first.</p>}

        <ol className="mt-8 grid gap-3 text-sm text-bone/70 sm:grid-cols-4">
          {[
            ['🔗', 'Share', 'Send the code or link to up to 3 friends.'],
            ['⛩️', 'Pull', 'Everyone pulls a nation card.'],
            ['🔮', 'Foretell', 'Each picks a secret prophecy.'],
            ['🕯️', 'Play', 'Take turns at the cannon until one stands.'],
          ].map(([icon, t, d], i) => (
            <li key={t} className="rounded-xl border border-[#4a3524]/60 bg-black/20 p-3">
              <div className="text-xl">{icon}</div>
              <div className="font-fell text-lg text-bone">{i + 1}. {t}</div>
              <div className="text-xs text-bone/55">{d}</div>
            </li>
          ))}
        </ol>
      </div>
    </ScreenShell>
  );
}
