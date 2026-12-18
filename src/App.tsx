import { useCallback, useEffect, useRef } from 'react';
import Collection from './components/Collection';
import Draft from './components/Draft';
import Frontlines from './components/Frontlines';
import Hall from './components/Hall';
import Home from './components/Home';
import Online from './components/Online';
import Results from './components/Results';
import Room from './components/Room';
import Rules from './components/Rules';
import Setup from './components/Setup';
import Shrine from './components/Shrine';
import Table from './components/Table';
import Tutorial from './components/Tutorial';
import { JadeBadge } from './components/ui';
import { current, isCpuControlled } from './game/engine';
import { useStore } from './game/store';
import type { Action } from './game/types';

export default function App() {
  const { screen, meta, go, toggleMute, toggleCues, tutorialOpen, openTutorial, closeTutorial } = useStore();

  // Invite links (?room=ABCD) open the online screen with the code filled in.
  useEffect(() => {
    if (new URLSearchParams(window.location.search).get('room')) go('online');
  }, [go]);

  return (
    <div className="min-h-screen">
      <header className="sticky top-0 z-20 border-b border-[#4a3524]/50 bg-ink/80 backdrop-blur-md">
        <div className="mx-auto flex h-14 max-w-[1280px] items-center gap-2 px-4">
          <button
            className="font-display flex items-center gap-2 text-xl text-bone transition hover:text-candle"
            onClick={() => (screen === 'table' || screen === 'room' ? undefined : go('home'))}
            aria-label="Home"
          >
            <span className="animate-flicker">🏮</span> <span className="hidden sm:inline">Nation Roulette</span>
          </button>
          <div className="ml-auto flex items-center gap-1.5">
            <JadeBadge amount={meta.jade} />
            <button className="btn-ghost h-9 px-2.5 py-0" onClick={toggleCues} aria-pressed={meta.visualCues}
              title={meta.visualCues ? 'Visual sound cues: on' : 'Visual sound cues: off (shows the rack sound as bars)'}>
              {meta.visualCues ? '👁️' : '👂'}
            </button>
            <button className="btn-ghost h-9 px-2.5 py-0" onClick={toggleMute} aria-label={meta.muted ? 'Unmute' : 'Mute'}>
              {meta.muted ? '🔇' : '🔊'}
            </button>
            <button className="btn-ghost h-9 px-3 py-0 font-display" onClick={openTutorial} aria-label="How to play">?</button>
          </div>
        </div>
      </header>

      <main key={screen} className="animate-fade">
        {screen === 'home' && <Home />}
        {screen === 'setup' && <Setup />}
        {screen === 'draft' && <Draft />}
        {screen === 'table' && <LocalTable />}
        {screen === 'results' && <LocalResults />}
        {screen === 'shrine' && <Shrine />}
        {screen === 'collection' && <Collection />}
        {screen === 'rules' && <Rules />}
        {screen === 'online' && <Online />}
        {screen === 'room' && <Room />}
        {screen === 'hall' && <Hall />}
        {screen === 'frontlines' && <Frontlines />}
      </main>
      {tutorialOpen && <Tutorial onClose={closeTutorial} />}
    </div>
  );
}

/** Pass-and-play: the viewer is whichever human currently holds the device. */
function LocalTable() {
  const { game, dispatch, botStep, go, finishLocal } = useStore();
  const lastHuman = useRef<string | null>(null);
  const cur = game ? current(game) : null;
  if (cur && !isCpuControlled(cur)) lastHuman.current = cur.id;
  const viewerId = lastHuman.current ?? game?.players.find(p => !p.isBot)?.id ?? null;

  const busyUntil = useRef(0);
  useEffect(() => {
    if (!game || game.winnerId) return;
    const pending = game.treaties.some(t => t.status === 'pending' && game.players.find(p => p.id === t.b)?.isBot);
    if (!pending && !isCpuControlled(current(game))) return;
    const t = window.setTimeout(botStep, Math.max(1100, busyUntil.current - Date.now()));
    return () => window.clearTimeout(t);
  }, [game, botStep]);
  // Leave room for animations before CPUs act.
  useEffect(() => { busyUntil.current = Date.now() + 1500; }, [game?.lastShot?.seq]);
  useEffect(() => { busyUntil.current = Date.now() + 3200; }, [game?.round]);

  const onDispatch = useCallback((actor: string, a: Action) => dispatch(actor, a), [dispatch]);
  if (!game) return null;
  return <Table g={game} viewerId={viewerId} mode="local" dispatch={onDispatch} onQuit={() => go('home')} onDone={finishLocal} />;
}

function LocalResults() {
  const { game, lastReward, meta, go } = useStore();
  if (!game) return null;
  return (
    <Results game={game} reward={lastReward} discovered={meta.endings}>
      <button className="btn-primary py-4" onClick={() => go('draft')}>🔁 Rematch (grudges carry over)</button>
      <button className="btn-jade py-4" onClick={() => go('shrine')}>⛩️ Spend Jade</button>
      <button className="btn-ghost py-4" onClick={() => go('home')}>🏠 Home</button>
    </Results>
  );
}
