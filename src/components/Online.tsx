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

  const enter = async (roomCode: string) => {
    if (!cleanName) return;
    setOnlineName(cleanName);
    await join(roomCode, cleanName);
    if (useRoom.getState().status === 'open') go('room');
  };

  return (
    <ScreenShell title="Play online" onBack={() => go('home')}>
      {mode === 'none' ? (
        <div className="panel p-6 text-center">
          <div className="text-5xl">🔌</div>
          <p className="mt-3 text-lg">Online play isn't switched on for this site yet.</p>
          <p className="mt-2 text-sm text-white/60">
            The owner needs to add the Supabase settings <code className="text-orange-300">VITE_SUPABASE_URL</code> and{' '}
            <code className="text-orange-300">VITE_SUPABASE_PUBLISHABLE_KEY</code>.
          </p>
        </div>
      ) : (
        <div className="mx-auto max-w-md space-y-4">
          {mode === 'local' && (
            <p className="rounded-2xl border border-amber-400/30 bg-amber-500/10 p-3 text-sm text-amber-200">
              Test mode: rooms only connect tabs in this browser.
            </p>
          )}
          <div className="panel p-5">
            <label className="mb-2 block text-sm font-bold text-white/70" htmlFor="nm">Your name</label>
            <input id="nm" value={name} maxLength={16} onChange={e => setName(e.target.value)} placeholder="e.g. Khan of Tea"
              className="w-full rounded-xl border border-white/10 bg-white/5 px-4 py-3 text-lg font-semibold outline-none focus:border-rose-400/70 focus:ring-2 focus:ring-rose-400/30" />
            <p className="mt-2 text-xs text-white/40">Auntie remembers players by name on this device.</p>
          </div>

          <button className="btn-primary w-full py-4 text-lg" disabled={!cleanName || status === 'connecting'} onClick={() => enter(newRoomCode())}>
            ✨ Create a room
          </button>

          <div className="panel p-5">
            <label className="mb-2 block text-sm font-bold text-white/70" htmlFor="code">Or join with a code</label>
            <div className="flex gap-2">
              <input id="code" value={code} onChange={e => setCode(normalizeCode(e.target.value))} placeholder="ABCD"
                className="font-display w-full min-w-0 rounded-xl border border-white/10 bg-white/5 px-4 py-3 text-center text-2xl uppercase tracking-[0.4em] outline-none focus:border-sky-400/70 focus:ring-2 focus:ring-sky-400/30" />
              <button className="btn-ghost shrink-0" disabled={!cleanName || code.length !== 4 || status === 'connecting'} onClick={() => enter(code)}>
                Join
              </button>
            </div>
          </div>

          {status === 'connecting' && <p className="text-center text-white/60">Connecting…</p>}
          {error && <p className="text-center text-rose-300">{error}</p>}
          <p className="text-center text-xs text-white/40">Up to 4 players. Empty seats can be filled with CPUs. Each player uses their own phone or PC.</p>
        </div>
      )}
    </ScreenShell>
  );
}
