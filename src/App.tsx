import Collection from './components/Collection';
import Draft from './components/Draft';
import Home from './components/Home';
import Results from './components/Results';
import Rules from './components/Rules';
import Setup from './components/Setup';
import Shrine from './components/Shrine';
import Table from './components/Table';
import { JadeBadge } from './components/ui';
import { useStore } from './game/store';

export default function App() {
  const { screen, meta, game, go, toggleMute } = useStore();

  return (
    <div className="min-h-screen">
      <header className="sticky top-0 z-20 border-b border-white/5 bg-[#07060d]/70 backdrop-blur-md">
        <div className="mx-auto flex h-16 max-w-6xl items-center gap-3 px-4">
          <button
            className="font-display text-lg text-white transition hover:text-rose-300"
            onClick={() => (screen === 'table' ? undefined : go('home'))}
            aria-label="Home"
          >
            🎯 <span className="hidden sm:inline">Nation Roulette</span>
          </button>
          <div className="ml-auto flex items-center gap-2">
            <JadeBadge amount={meta.jade} />
            <button className="btn-ghost px-3 py-1.5" onClick={toggleMute} aria-label={meta.muted ? 'Unmute' : 'Mute'}>
              {meta.muted ? '🔇' : '🔊'}
            </button>
          </div>
        </div>
      </header>

      <main key={screen} className="animate-fade">
        {screen === 'home' && <Home />}
        {screen === 'setup' && <Setup />}
        {screen === 'draft' && <Draft />}
        {screen === 'table' && game && <Table />}
        {screen === 'results' && <Results />}
        {screen === 'shrine' && <Shrine />}
        {screen === 'collection' && <Collection />}
        {screen === 'rules' && <Rules />}
      </main>
    </div>
  );
}
