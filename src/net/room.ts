/**
 * Online rooms (up to 4 seats).
 *
 * Model: one player's device is the HOST. It runs the rules engine and broadcasts the full room state
 * after every change. Everyone else sends "intents" (pick a nation, fire, use an item…) to the host.
 * The host is whoever joined the room earliest among the people currently present, so if the host
 * leaves, the next player takes over using the last state they received ("claim" handshake below).
 * Humans who disconnect mid-game are played by the CPU until they come back.
 */
import { create } from 'zustand';
import { applyAction, botAnswers, botDecide, botProphecy, createGame, current, isCpuControlled, pullNation } from '../game/engine';
import { useStore } from '../game/store';
import { BOT_NAMES } from '../game/data';
import type { Action, Game, ProfileStats, Prophecy } from '../game/types';
import { connect, type PeerInfo, type Transport } from './transport';

export const MAX_SEATS = 4;
export type Phase = 'lobby' | 'prep' | 'game';

export interface RoomSeat {
  id: string;
  name: string;
  isBot: boolean;
  nationId?: string;
  prophecy?: Prophecy;
  ready: boolean;
  profile?: ProfileStats;
}

export interface RoomState {
  v: number;
  phase: Phase;
  seats: RoomSeat[];
  game: Game | null;
  grudges: Record<string, string>;
  hostId: string;
}

export type Intent =
  | { t: 'hello'; profile: ProfileStats }
  | { t: 'pick'; nationId: string }
  | { t: 'prophecy'; prophecy: Prophecy }
  | { t: 'ready'; ready: boolean }
  | { t: 'act'; action: Action };

type Msg =
  | { k: 'sync'; state: RoomState }
  | { k: 'intent'; from: string; intent: Intent }
  | { k: 'claim'; from: string }
  | { k: 'state'; from: string; state: RoomState | null };

interface RoomStore {
  status: 'idle' | 'connecting' | 'open' | 'error';
  error: string | null;
  code: string | null;
  me: PeerInfo | null;
  peers: PeerInfo[];
  hostId: string | null;
  state: RoomState | null;
  join: (code: string, name: string) => Promise<void>;
  leave: () => void;
  send: (intent: Intent) => void;
  addBot: () => void;
  removeSeat: (id: string) => void;
  beginPrep: () => void;
  rematch: () => void;
  toLobby: () => void;
}

const CODE_CHARS = 'ABCDEFGHJKMNPQRSTUVWXYZ';
export const newRoomCode = () => Array.from({ length: 4 }, () => CODE_CHARS[Math.floor(Math.random() * CODE_CHARS.length)]).join('');
export const normalizeCode = (c: string) => c.toUpperCase().replace(/[^A-Z]/g, '').slice(0, 4);

let transport: Transport | null = null;
let tickTimer: number | undefined;
let graceTimer: number | undefined;
let graceOver = false;
let claiming: { replies: RoomState[] } | null = null;
let lastTickRound = 0;
let lastTickShot = 0;
const profiles: Record<string, ProfileStats> = {};

function identity(code: string, name: string): PeerInfo {
  const key = `nr-id-${code}`;
  try {
    const saved = sessionStorage.getItem(key);
    if (saved) return { ...JSON.parse(saved), name };
  } catch { /* ignore */ }
  const me = { id: `u${Math.random().toString(36).slice(2, 10)}`, name, joinedAt: Date.now() };
  try { sessionStorage.setItem(key, JSON.stringify(me)); } catch { /* ignore */ }
  return me;
}

function persist(code: string | null, state: RoomState | null) {
  if (!code) return;
  try {
    if (state) sessionStorage.setItem(`nr-room-${code}`, JSON.stringify(state));
    else sessionStorage.removeItem(`nr-room-${code}`);
  } catch { /* ignore */ }
}

function restore(code: string): RoomState | null {
  try {
    const raw = sessionStorage.getItem(`nr-room-${code}`);
    return raw ? JSON.parse(raw) : null;
  } catch {
    return null;
  }
}

const computeHost = (peers: PeerInfo[]) =>
  [...peers].sort((a, b) => a.joinedAt - b.joinedAt || a.id.localeCompare(b.id))[0]?.id ?? null;

function freshState(hostId: string): RoomState {
  return { v: 1, phase: 'lobby', seats: [], game: null, grudges: {}, hostId };
}

/** Makes seats / away flags match who is actually in the room. Returns the same object if nothing changed. */
function reconcile(state: RoomState, peers: PeerInfo[]): RoomState {
  const present = [...peers].sort((a, b) => a.joinedAt - b.joinedAt || a.id.localeCompare(b.id));
  if (state.phase === 'game' && state.game) {
    let changed = false;
    const players = state.game.players.map(p => {
      if (p.isBot) return p;
      const away = !present.some(x => x.id === p.id);
      if (away !== p.away) { changed = true; return { ...p, away }; }
      return p;
    });
    return changed ? { ...state, game: { ...state.game, players } } : state;
  }
  const humans = present.slice(0, MAX_SEATS);
  const kept = state.seats.filter(s => s.isBot || humans.some(h => h.id === s.id)).map(s => {
    const h = humans.find(x => x.id === s.id);
    return h && h.name !== s.name ? { ...s, name: h.name } : s;
  });
  for (const h of humans) {
    if (!kept.some(s => s.id === h.id)) kept.push({ id: h.id, name: h.name, isBot: false, ready: false, profile: profiles[h.id] });
  }
  let seats = kept;
  const humanCount = seats.filter(s => !s.isBot).length;
  let botsAllowed = MAX_SEATS - humanCount;
  seats = seats.filter(s => !s.isBot || botsAllowed-- > 0);
  const same = seats.length === state.seats.length && seats.every((s, i) => s === state.seats[i]);
  return same ? state : { ...state, seats };
}

function prepBots(seats: RoomSeat[]): RoomSeat[] {
  const taken = new Set(seats.filter(s => !s.isBot && s.nationId).map(s => s.nationId));
  return seats.map(s => {
    if (!s.isBot) return s;
    let n = pullNation();
    for (let i = 0; i < 30 && taken.has(n.id); i++) n = pullNation();
    taken.add(n.id);
    return { ...s, nationId: n.id, prophecy: botProphecy(seats, s.id), ready: true };
  });
}

function maybeStart(state: RoomState): RoomState {
  if (state.phase !== 'prep' || state.seats.length < 2 || !state.seats.every(s => s.ready && s.nationId && s.prophecy)) return state;
  const veterans = useStore.getState().meta.shellHall.map(s => s.name).slice(-30);
  const ids = state.seats.map(s => s.id);
  const grudges = Object.fromEntries(Object.entries(state.grudges).filter(([v, k]) => ids.includes(v) && ids.includes(k)));
  const game = createGame(
    state.seats.map(s => ({ id: s.id, name: s.name, isBot: s.isBot, nationId: s.nationId!, prophecy: s.prophecy, profile: s.profile })),
    { grudges, veterans },
  );
  lastTickRound = 0;
  lastTickShot = 0;
  return { ...state, phase: 'game', game };
}

function hostIntent(state: RoomState, from: string, intent: Intent): RoomState {
  const seatIdx = state.seats.findIndex(s => s.id === from);
  const patchSeat = (p: Partial<RoomSeat>) => {
    if (seatIdx < 0) return state;
    const seats = state.seats.map((s, i) => (i === seatIdx ? { ...s, ...p } : s));
    return { ...state, seats };
  };
  switch (intent.t) {
    case 'hello':
      profiles[from] = intent.profile;
      return seatIdx >= 0 && state.phase !== 'game' ? patchSeat({ profile: intent.profile }) : state;
    case 'pick':
      if (state.phase !== 'prep') return state;
      return patchSeat({ nationId: intent.nationId, ready: false });
    case 'prophecy':
      if (state.phase !== 'prep') return state;
      return patchSeat({ prophecy: intent.prophecy, ready: false });
    case 'ready': {
      if (state.phase !== 'prep' || seatIdx < 0) return state;
      const seat = state.seats[seatIdx];
      return maybeStart(patchSeat({ ready: intent.ready && !!seat.nationId && !!seat.prophecy }));
    }
    case 'act': {
      if (state.phase !== 'game' || !state.game) return state;
      const game = applyAction(state.game, from, intent.action);
      return game === state.game ? state : { ...state, game };
    }
  }
}

export const useRoom = create<RoomStore>((set, get) => {
  const isHost = () => {
    const { me, hostId } = get();
    return !!me && me.id === hostId && !claiming;
  };

  const broadcast = (msg: Msg) => transport?.send(msg);

  /** Host only: accept a new state, persist, broadcast, and keep the CPU loop going. */
  const commit = (next: RoomState) => {
    const prev = get().state;
    if (next === prev) return;
    const state = { ...next, v: Math.max(next.v, prev?.v ?? 0) + 1, hostId: get().me!.id };
    set({ state });
    persist(get().code, state);
    broadcast({ k: 'sync', state });
    scheduleTick();
  };

  const scheduleTick = () => {
    window.clearTimeout(tickTimer);
    const st = get().state;
    if (!isHost() || !st || st.phase !== 'game' || !st.game || st.game.winnerId) return;
    const g = st.game;
    const answers = botAnswers(g);
    const cur = current(g);
    if (!answers.length && !isCpuControlled(cur)) return;
    // Leave time for shot and round-intro animations on everyone's screen.
    let delay = answers.length ? 1100 : 1700;
    if (g.round !== lastTickRound) delay += 2700;
    if (g.lastShot && g.lastShot.seq !== lastTickShot) delay += 900;
    tickTimer = window.setTimeout(() => {
      const now = get().state;
      if (!isHost() || !now?.game || now.game.winnerId) return;
      lastTickRound = now.game.round;
      lastTickShot = now.game.lastShot?.seq ?? 0;
      let game = now.game;
      const pending = botAnswers(game);
      if (pending.length) for (const { actor, action } of pending) game = applyAction(game, actor, action);
      else {
        const c = current(game);
        if (isCpuControlled(c)) game = applyAction(game, c.id, botDecide(game));
      }
      if (game !== now.game) commit({ ...now, game });
    }, delay);
  };

  const becomeHost = () => {
    if (claiming) return;
    claiming = { replies: [] };
    broadcast({ k: 'claim', from: get().me!.id });
    window.setTimeout(() => {
      const replies = claiming?.replies ?? [];
      claiming = null;
      const candidates = [get().state, ...replies].filter((s): s is RoomState => !!s);
      const best = candidates.sort((a, b) => b.v - a.v)[0] ?? freshState(get().me!.id);
      const reconciled = reconcile({ ...best, hostId: get().me!.id }, get().peers);
      set({ state: best });
      commit(reconciled === best ? { ...best } : reconciled);
    }, candidatesWait());
  };

  const candidatesWait = () => (get().peers.length > 1 ? 800 : 50);

  const onPeers = (peers: PeerInfo[]) => {
    const me = get().me;
    if (!me) return;
    if (!peers.some(p => p.id === me.id)) peers = [...peers, me];
    const prevHost = get().hostId;
    const hostId = computeHost(peers);
    set({ peers, hostId });
    if (!graceOver) return;
    if (hostId === me.id && prevHost !== me.id) becomeHost();
    else if (hostId !== me.id && prevHost !== hostId) {
      transport?.send({ k: 'intent', from: me.id, intent: { t: 'hello', profile: useStore.getState().profileFor(me.name) } } satisfies Msg);
    } else if (isHost() && get().state) {
      commit(maybeStart(reconcile(get().state!, peers)));
    }
  };

  const onMessage = (raw: unknown) => {
    const msg = raw as Msg;
    const me = get().me;
    if (!me) return;
    switch (msg.k) {
      case 'sync': {
        if (isHost()) return; // the host is the authority
        const local = get().state;
        if (!local || msg.state.v > local.v || msg.state.hostId === get().hostId) {
          set({ state: msg.state });
          persist(get().code, msg.state);
        }
        return;
      }
      case 'intent':
        if (isHost() && get().state) commit(hostIntent(get().state!, msg.from, msg.intent));
        return;
      case 'claim':
        if (msg.from !== me.id) broadcast({ k: 'state', from: me.id, state: get().state });
        return;
      case 'state':
        if (claiming && msg.state) claiming.replies.push(msg.state);
        return;
    }
  };

  return {
    status: 'idle',
    error: null,
    code: null,
    me: null,
    peers: [],
    hostId: null,
    state: null,

    join: async (rawCode, name) => {
      get().leave();
      const code = normalizeCode(rawCode);
      if (code.length !== 4) { set({ status: 'error', error: 'Room codes are 4 letters.' }); return; }
      const me = identity(code, name);
      set({ status: 'connecting', error: null, code, me, peers: [me], hostId: me.id, state: restore(code) });
      try {
        transport = await connect(code, me);
      } catch (e) {
        set({ status: 'error', error: e instanceof Error ? e.message : String(e) });
        return;
      }
      transport.onMessage(onMessage);
      transport.onPeers(onPeers);
      set({ status: 'open' });
      const url = new URL(window.location.href);
      url.searchParams.set('room', code);
      window.history.replaceState(null, '', url);
      const hello = () => {
        const profile = useStore.getState().profileFor(name);
        profiles[me.id] = profile;
        if (!isHost()) transport?.send({ k: 'intent', from: me.id, intent: { t: 'hello', profile } } satisfies Msg);
      };
      hello();
      // Give presence a moment to show who's already here before deciding who hosts.
      graceTimer = window.setTimeout(() => {
        graceOver = true;
        if (get().hostId === me.id) becomeHost();
        else hello();
      }, 1300);
    },

    leave: () => {
      window.clearTimeout(tickTimer);
      window.clearTimeout(graceTimer);
      graceOver = false;
      claiming = null;
      transport?.close();
      transport = null;
      const code = get().code;
      persist(code, null);
      if (code) {
        try { sessionStorage.removeItem(`nr-id-${code}`); } catch { /* ignore */ }
        const url = new URL(window.location.href);
        url.searchParams.delete('room');
        window.history.replaceState(null, '', url);
      }
      set({ status: 'idle', error: null, code: null, me: null, peers: [], hostId: null, state: null });
    },

    send: intent => {
      const me = get().me;
      if (!me) return;
      if (isHost() && get().state) commit(hostIntent(get().state!, me.id, intent));
      else transport?.send({ k: 'intent', from: me.id, intent } satisfies Msg);
    },

    addBot: () => {
      const st = get().state;
      if (!isHost() || !st || st.phase !== 'lobby' || st.seats.length >= MAX_SEATS) return;
      const name = BOT_NAMES.find(n => !st.seats.some(s => s.name === n)) ?? `Bot ${st.seats.length + 1}`;
      commit({ ...st, seats: [...st.seats, { id: `bot-${Date.now().toString(36)}`, name, isBot: true, ready: true }] });
    },

    removeSeat: id => {
      const st = get().state;
      if (!isHost() || !st || st.phase !== 'lobby') return;
      commit({ ...st, seats: st.seats.filter(s => !(s.isBot && s.id === id)) });
    },

    beginPrep: () => {
      const st = get().state;
      if (!isHost() || !st || st.seats.length < 2) return;
      const seats = prepBots(st.seats.map(s => ({ ...s, nationId: undefined, prophecy: undefined, ready: false })));
      commit({ ...st, phase: 'prep', game: null, seats });
    },

    rematch: () => {
      const st = get().state;
      if (!isHost() || !st?.game?.winnerId) return;
      const seats = prepBots(st.seats.map(s => ({ ...s, nationId: undefined, prophecy: undefined, ready: false })));
      commit({ ...st, phase: 'prep', seats, grudges: st.game.nemesis, game: null });
    },

    toLobby: () => {
      const st = get().state;
      if (!isHost() || !st) return;
      commit(reconcile({ ...st, phase: 'lobby', game: null, seats: st.seats.map(s => ({ ...s, ready: false })) }, get().peers));
    },
  };
});
