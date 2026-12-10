import { create } from 'zustand';
import { botDecide, createGame, dismissSecret, fire, useItem } from './engine';
import { setMuted } from './sfx';
import type { Game, SeatSetup } from './types';

export type Screen = 'home' | 'setup' | 'draft' | 'table' | 'results' | 'shrine' | 'collection' | 'rules';

export interface Seat {
  name: string;
  isBot: boolean;
}

export interface Meta {
  jade: number;
  collection: Record<string, number>;
  gamesPlayed: number;
  muted: boolean;
  lastSeats: Seat[];
}

export const STARTING_JADE = 500;
export const PLAY_REWARD = 60;
export const WIN_REWARD = 120;

const META_KEY = 'nation-roulette-meta-v1';

function loadMeta(): Meta {
  const fresh: Meta = { jade: STARTING_JADE, collection: {}, gamesPlayed: 0, muted: false, lastSeats: [] };
  try {
    const raw = localStorage.getItem(META_KEY);
    return raw ? { ...fresh, ...JSON.parse(raw) } : fresh;
  } catch {
    return fresh;
  }
}

function saveMeta(meta: Meta) {
  try {
    localStorage.setItem(META_KEY, JSON.stringify(meta));
  } catch {
    /* private mode etc. — game still works, just doesn't remember */
  }
}

interface Store {
  screen: Screen;
  meta: Meta;
  seats: Seat[];
  game: Game | null;
  rewarded: boolean;
  go: (s: Screen) => void;
  setSeats: (seats: Seat[]) => void;
  startGame: (seats: SeatSetup[]) => void;
  fire: (targetId: string) => void;
  useItem: (slot: number, targetId?: string) => void;
  botStep: () => void;
  dismissSecret: () => void;
  finishGame: () => void;
  spendJade: (amount: number) => boolean;
  addJade: (amount: number) => void;
  collect: (nationIds: string[]) => void;
  toggleMute: () => void;
}

export const useStore = create<Store>((set, get) => {
  const meta = loadMeta();
  setMuted(meta.muted);
  const updateMeta = (fn: (m: Meta) => Meta) => {
    const next = fn(get().meta);
    saveMeta(next);
    set({ meta: next });
  };

  return {
    screen: 'home',
    meta,
    seats: meta.lastSeats.length >= 2 ? meta.lastSeats : [
      { name: 'Player 1', isBot: false },
      { name: 'Player 2', isBot: false },
    ],
    game: null,
    rewarded: false,

    go: screen => set({ screen }),
    setSeats: seats => {
      set({ seats });
      updateMeta(m => ({ ...m, lastSeats: seats }));
    },
    startGame: seats => set({ game: createGame(seats), screen: 'table', rewarded: false }),
    fire: targetId => { const g = get().game; if (g) set({ game: fire(g, targetId) }); },
    useItem: (slot, targetId) => { const g = get().game; if (g) set({ game: useItem(g, slot, targetId) }); },
    botStep: () => {
      const g = get().game;
      if (!g || g.winnerId) return;
      const action = botDecide(g);
      set({ game: action.kind === 'fire' ? fire(g, action.targetId) : useItem(g, action.slot, action.targetId) });
    },
    dismissSecret: () => { const g = get().game; if (g) set({ game: dismissSecret(g) }); },
    finishGame: () => {
      const { game, rewarded } = get();
      if (!game?.winnerId || rewarded) { set({ screen: 'results' }); return; }
      const winner = game.players.find(p => p.id === game.winnerId);
      const bonus = winner && !winner.isBot ? WIN_REWARD : 0;
      updateMeta(m => ({ ...m, jade: m.jade + PLAY_REWARD + bonus, gamesPlayed: m.gamesPlayed + 1 }));
      set({ rewarded: true, screen: 'results' });
    },
    spendJade: amount => {
      if (get().meta.jade < amount) return false;
      updateMeta(m => ({ ...m, jade: m.jade - amount }));
      return true;
    },
    addJade: amount => updateMeta(m => ({ ...m, jade: m.jade + amount })),
    collect: ids => updateMeta(m => {
      const collection = { ...m.collection };
      ids.forEach(id => { collection[id] = (collection[id] ?? 0) + 1; });
      return { ...m, collection };
    }),
    toggleMute: () => updateMeta(m => { setMuted(!m.muted); return { ...m, muted: !m.muted }; }),
  };
});
