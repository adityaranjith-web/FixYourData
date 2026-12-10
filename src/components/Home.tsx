import { NATIONS } from '../game/data';
import { useStore } from '../game/store';
import { ShellPip } from './ui';

export default function Home() {
  const { go, meta } = useStore();
  const collected = Object.keys(meta.collection).length;

  return (
    <div className="mx-auto flex min-h-[calc(100vh-64px)] w-full max-w-3xl flex-col items-center justify-center px-4 pb-16 text-center">
      <div className="animate-float mb-6 flex items-end gap-2" aria-hidden>
        {(['live', 'blank', 'live', 'blank', 'blank', 'live'] as const).map((s, i) => (
          <ShellPip key={i} shell={s} size="h-12 w-6" />
        ))}
      </div>
      <h1 className="font-display neon-title text-5xl leading-none text-white sm:text-7xl">
        NATION
        <br />
        <span className="text-rose-400">ROULETTE</span>
      </h1>
      <p className="mt-5 max-w-md text-white/70">
        Pull a nation. Load the cannon. Pass the phone. A luck-based party game for <b>2–6 friends</b> on one device.
      </p>

      <div className="mt-10 grid w-full max-w-sm gap-3">
        <button className="btn-primary py-4 text-lg" onClick={() => go('setup')}>
          🎯 Play with friends
        </button>
        <div className="grid grid-cols-2 gap-3">
          <button className="btn-jade" onClick={() => go('shrine')}>⛩️ Shrine</button>
          <button className="btn-ghost" onClick={() => go('collection')}>
            📚 {collected}/{NATIONS.length}
          </button>
        </div>
        <button className="btn-ghost" onClick={() => go('rules')}>📜 How to play</button>
      </div>

      <p className="mt-10 max-w-sm text-xs text-white/40">
        💠 Jade is pretend money. It's free, you earn it by playing, and it can never be bought.
      </p>
    </div>
  );
}
