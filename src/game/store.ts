import { create } from 'zustand';
import { ENDINGS } from './data';
import { applyAction, botAnswers, botDecide, createGame, current, isCpuControlled, prophecyTrue } from './engine';
import { setMuted } from './sfx';
import type { Action, Game, NamedShell, ProfileStats, SeatSetup } from './types';

export type Screen = 'frontlines' | 'home' | 'setup' | 'draft' | 'table' | 'results' | 'shrine' | 'collection' | 'rules' | 'online' | 'room' | 'hall';

export interface Seat {
  name: string;
  isBot: boolean;
}

export interface Meta {
  jade: number;
  collection: Record<string, number>;
  gamesPlayed: number;
  muted: boolean;
  visualCues: boolean;
  lastSeats: Seat[];
  onlineName: string;
  /** Per player name: what this device remembers. The narrator quotes it. */
  stats: Record<string, ProfileStats>;
  shellHall: NamedShell[];
  endings: string[];
  rewardedGames: string[];
  tutorialSeen: boolean;
  frontlinesSeen: boolean;
}

export const STARTING_JADE = 500;
export const PLAY_REWARD = 60;
export const WIN_REWARD = 120;
export const PROPHECY_REWARD = 100;
export const NEW_ENDING_REWARD = 150;

const META_KEY = 'nation-roulette-meta-v1';
const EMPTY_STATS: ProfileStats = { games: 0, wins: 0, selfShots: 0, deaths: 0, oathsBroken: 0, peeks: 0 };

function loadMeta(): Meta {
  const fresh: Meta = {
    jade: STARTING_JADE, collection: {}, gamesPlayed: 0, muted: false, visualCues: false, lastSeats: [],
    onlineName: '', stats: {}, shellHall: [], endings: [], rewardedGames: [], tutorialSeen: false, frontlinesSeen: false,
  };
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

export interface Reward {
  total: number;
  lines: string[];
  newEnding: boolean;
}

interface Store {
  screen: Screen;
  meta: Meta;
  seats: Seat[];
  game: Game | null;
  lastReward: Reward | null;
  tutorialOpen: boolean;
  frontlinesSeen: boolean;
  markFrontlinesSeen: () => void;
  openTutorial: () => void;
  closeTutorial: () => void;
  go: (s: Screen) => void;
  setSeats: (seats: Seat[]) => void;
  startGame: (seats: SeatSetup[]) => void;
  dispatch: (actorId: string, action: Action) => void;
  botStep: () => void;
  /** Award Jade, stats, named shells and endings for a finished game. `mine` = ids of humans on this device. */
  settle: (game: Game, mine: string[]) => Reward;
  finishLocal: () => void;
  spendJade: (amount: number) => boolean;
  addJade: (amount: number) => void;
  collect: (nationIds: string[]) => void;
  toggleMute: () => void;
  toggleCues: () => void;
  setOnlineName: (name: string) => void;
  profileFor: (name: string) => ProfileStats;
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
    lastReward: null,
    tutorialOpen: !meta.tutorialSeen,
    frontlinesSeen: meta.frontlinesSeen,
    markFrontlinesSeen: () => { set({ frontlinesSeen: true }); if (!get().meta.frontlinesSeen) updateMeta(m => ({ ...m, frontlinesSeen: true })); },
    openTutorial: () => set({ tutorialOpen: true }),
    closeTutorial: () => { set({ tutorialOpen: false }); if (!get().meta.tutorialSeen) updateMeta(m => ({ ...m, tutorialSeen: true })); },

    go: screen => set({ screen }),
    setSeats: seats => {
      set({ seats });
      updateMeta(m => ({ ...m, lastSeats: seats }));
    },
    startGame: seats => {
      const { meta: m } = get();
      const grudges = get().game?.winnerId ? get().game!.nemesis : {};
      const withProfiles = seats.map(s => ({ ...s, profile: s.isBot ? undefined : m.stats[s.name] ?? EMPTY_STATS }));
      // Grudges only carry over when the same names play again.
      const ids = withProfiles.map((_, i) => `p${i}`);
      const carried = Object.fromEntries(Object.entries(grudges).filter(([v, k]) => ids.includes(v) && ids.includes(k)));
      set({ game: createGame(withProfiles, { grudges: carried, veterans: m.shellHall.map(s => s.name).slice(-30) }), screen: 'table', lastReward: null });
    },
    dispatch: (actorId, action) => { const g = get().game; if (g) set({ game: applyAction(g, actorId, action) }); },
    botStep: () => {
      let g = get().game;
      if (!g || g.winnerId) return;
      for (const { actor, action } of botAnswers(g)) g = applyAction(g, actor, action);
      const me = current(g);
      if (isCpuControlled(me)) g = applyAction(g, me.id, botDecide(g));
      set({ game: g });
    },
    settle: (game, mine) => {
      const m = get().meta;
      if (m.rewardedGames.includes(game.gameId)) return get().lastReward ?? { total: 0, lines: [], newEnding: false };
      const lines: string[] = [];
      let total = 0;
      const add = (n: number, why: string) => { total += n; lines.push(`+💠${n} ${why}`); };
      add(PLAY_REWARD, 'for playing');
      const humanWinners = game.players.filter(p => mine.includes(p.id) && (game.winnerId === p.id || game.sharedWin?.includes(p.id)));
      if (humanWinners.length) add(WIN_REWARD, game.sharedWin ? 'for the peace' : `for ${humanWinners[0].name}'s win`);
      for (const p of game.players) {
        if (mine.includes(p.id) && p.prophecy && prophecyTrue(game, p)) add(PROPHECY_REWARD, `${p.name}'s prophecy came true`);
      }
      const newEnding = !!game.endingId && !m.endings.includes(game.endingId);
      if (newEnding) add(NEW_ENDING_REWARD, `new ending: ${ENDINGS.find(e => e.id === game.endingId)?.title}`);

      const stats = { ...m.stats };
      for (const p of game.players) {
        if (!mine.includes(p.id)) continue;
        const s = { ...(stats[p.name] ?? EMPTY_STATS) };
        s.games += 1;
        if (game.winnerId === p.id || game.sharedWin?.includes(p.id)) s.wins += 1;
        s.selfShots += p.stats.selfShots;
        if (!p.alive) s.deaths += 1;
        if (p.oathbreaker) s.oathsBroken += 1;
        if (p.peeker) s.peeks += 1;
        stats[p.name] = s;
      }
      const reward = { total, lines, newEnding };
      updateMeta(x => ({
        ...x,
        jade: x.jade + total,
        gamesPlayed: x.gamesPlayed + 1,
        stats,
        shellHall: [...x.shellHall, ...game.forged].slice(-60),
        endings: game.endingId && !x.endings.includes(game.endingId) ? [...x.endings, game.endingId] : x.endings,
        rewardedGames: [...x.rewardedGames, game.gameId].slice(-30),
      }));
      set({ lastReward: reward });
      return reward;
    },
    finishLocal: () => {
      const g = get().game;
      if (!g?.winnerId) return;
      get().settle(g, g.players.filter(p => !p.isBot).map(p => p.id));
      set({ screen: 'results' });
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
    toggleCues: () => updateMeta(m => ({ ...m, visualCues: !m.visualCues })),
    setOnlineName: name => updateMeta(m => ({ ...m, onlineName: name })),
    profileFor: name => get().meta.stats[name] ?? EMPTY_STATS,
  };
});
