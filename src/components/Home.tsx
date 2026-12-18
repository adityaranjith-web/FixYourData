import { ENDINGS, NATIONS } from '../game/data';
import { useStore } from '../game/store';
import { Auntie, ShellPip } from './ui';

export default function Home() {
  const { go, meta, openTutorial } = useStore();
  const collected = Object.keys(meta.collection).length;
  const name = meta.onlineName;
  const greeting = meta.gamesPlayed === 0
    ? 'Oh, a new face. Come in out of the cold. Read the rules first, dear. I insist.'
    : `Back again${name ? `, ${name}` : ''}? ${meta.gamesPlayed} wars so far. The cannon is still warm.`;

  return (
    <div className="mx-auto w-full max-w-4xl px-4 pb-16 pt-6 sm:pt-12">
      <div className="grid items-center gap-10 md:grid-cols-[1.1fr_1fr]">
        <div>
          <div className="mb-5 flex items-end gap-1.5" aria-hidden>
            {(['live', 'blank', 'blank', 'live', 'blank'] as const).map((s, i) => (
              <span key={i} className="animate-deal" style={{ animationDelay: `${i * 90}ms` }}><ShellPip shell={s} size="h-10 w-5" /></span>
            ))}
          </div>
          <h1 className="font-display candle-glow text-6xl leading-[0.9] text-bone sm:text-7xl">
            Nation<br /><span className="text-candle">Roulette</span>
          </h1>
          <p className="font-fell mt-4 max-w-md text-xl italic text-bone/75">
            A candlelit gamble between nations. Load the cannon, read the table, and trust nobody, least of all Auntie.
          </p>
          <div className="mt-8"><Auntie text={greeting} /></div>
        </div>

        <nav className="flex flex-col gap-3" aria-label="Main menu">
          <button className="btn-primary py-4 text-xl" onClick={() => go('online')}>
            Play online with friends
          </button>
          <p className="-mt-1 text-center text-xs text-bone/50">2–4 players · each on their own phone or PC · share a 4-letter code</p>
          <button className="btn-paper py-3 text-base" onClick={() => go('setup')}>
            Pass &amp; play on one device
          </button>
          <button className="panel group flex items-center gap-3 px-4 py-3 text-left transition hover:border-candle/60" onClick={() => go('frontlines')}>
            <span className="text-3xl">🚩</span>
            <span className="flex-1">
              <span className="font-fell block text-xl text-bone">Frontlines <span className="ml-1 rounded bg-blood px-1.5 py-0.5 align-middle font-sans text-[10px] uppercase tracking-wider">new · prototype</span></span>
              <span className="block text-xs text-bone/55">A card war for the border: raise cities, sacrifice hamlets, beat Auntie.</span>
            </span>
          </button>
          <button className="btn-ghost py-3" onClick={openTutorial}>📜 How to play</button>
          <div className="mt-2 grid grid-cols-3 gap-2">
            <MenuTile icon="⛩️" label="Shrine" sub="spend Jade" onClick={() => go('shrine')} />
            <MenuTile icon="📚" label="Nations" sub={`${collected}/${NATIONS.length}`} onClick={() => go('collection')} />
            <MenuTile icon="🏮" label="Fates" sub={`${meta.endings.length}/${ENDINGS.length} endings`} onClick={() => go('hall')} />
          </div>
        </nav>
      </div>
      <p className="mt-14 text-center text-xs text-bone/35">
        💠 Jade is pretend money: free, earned by playing, and impossible to buy.
      </p>
    </div>
  );
}

function MenuTile({ icon, label, sub, onClick }: { icon: string; label: string; sub: string; onClick: () => void }) {
  return (
    <button onClick={onClick} className="panel flex flex-col items-center gap-0.5 px-2 py-3 transition hover:border-candle/50 hover:bg-candle/5">
      <span className="text-2xl">{icon}</span>
      <span className="font-fell text-base text-bone">{label}</span>
      <span className="text-[11px] text-bone/50">{sub}</span>
    </button>
  );
}
