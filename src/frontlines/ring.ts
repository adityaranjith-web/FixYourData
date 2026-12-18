/**
 * Four-Way War: Frontlines for 2–4 players seated in a ring.
 *
 * Every player has 4 lanes. Lanes 0–1 are the LEFT front (facing the left neighbour's lanes 2–3);
 * lanes 2–3 are the RIGHT front (facing the right neighbour's lanes 0–1). Strikes into an empty lane
 * hit that neighbour's capital. Airlift flies over to the player OPPOSITE (when 4 are alive).
 * When a capital falls, that seat is removed and the ring closes: its two neighbours now face each other.
 */
import { CARDS, DOCTRINES, SEALS, card, type DoctrineId, type SealId } from './cards';
import type { Unit } from './engine';

export const LANES = 4;
export const CAPITAL_HP = 10;
export const MAX_TURNS = 200;
/** From this turn on, the active player's capital starves 1 per turn, so every war ends. */
export const FAMINE_FROM = 70;
export const TRADE_GOODS = 2;
export const TRADER_OFFER = 8;
/** How much CPUs prefer attacking a weakened capital (0 = ignore). */
export let PRESSURE = 0;
export const setPressure = (x: number) => { PRESSURE = x; };

/** Head starts by turn-order position (0 = moves first), per player count. Tuned by simulation. */
export const START_BONUS: Record<number, { cards: number; capital: number }[]> = {
  2: [{ cards: 0, capital: 2 }, { cards: 0, capital: 0 }],
  3: [{ cards: 0, capital: 3 }, { cards: 0, capital: 0 }, { cards: 0, capital: 1 }],
  4: [{ cards: 0, capital: 1 }, { cards: 0, capital: 0 }, { cards: 0, capital: 0 }, { cards: 0, capital: 0 }],
};

export type Skill = 'clumsy' | 'fair' | 'sharp';

export interface RPlayer {
  id: string;
  name: string;
  nationId: string;
  doctrine: DoctrineId;
  isCpu: boolean;
  color: string;
  deck: Unit[];
  hand: Unit[];
  board: (Unit | null)[];
  salvage: number;
  razed: boolean;
  capital: number;
  alive: boolean;
  /** 1 = winner, 2 = last to fall, … (set on elimination). */
  place: number | null;
}

export interface RingState {
  players: RPlayer[];
  active: number;
  phase: 'draw' | 'main' | 'over';
  winner: number | null;
  turnNo: number;
  firstTurn: boolean;
  log: { id: number; text: string; player: number | null }[];
  seq: number;
  nextUid: number;
}

export type RTarget = { player: number; lane: number } | { capital: number };

export interface RFrame {
  state: RingState;
  attacker: { player: number; lane: number } | null;
  target: RTarget | null;
}

export interface RPlay { handIdx: number; tributes: number[]; lane: number }

export interface SeatSetup {
  id: string;
  name: string;
  nationId: string;
  doctrine: DoctrineId;
  /** Extra cards chosen at the Trader. */
  picks: string[];
  isCpu: boolean;
  color: string;
}

const clone = (s: RingState): RingState => structuredClone(s);
const has = (u: Unit | null | undefined, seal: SealId) => !!u && u.seals.includes(seal);

function shuffle<T>(arr: T[]): T[] {
  const a = [...arr];
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
}

function make(s: RingState, id: string): Unit {
  const d = card(id);
  s.nextUid += 1;
  return { uid: s.nextUid, card: id, atk: d.atk, hp: d.hp, maxHp: d.hp, seals: [...d.seals], bornTurn: 0, age: 0, dir: 1 };
}

function log(s: RingState, text: string, player: number | null = null) {
  s.seq += 1;
  s.log = [...s.log.slice(-90), { id: s.seq, text, player }];
}

// ---------------------------------------------------------------- the Trader (opening draft)

/** Cards that never appear at the Trader: tokens and grown forms. */
const NOT_TRADED = new Set(['hamlet', 'shadow', 'leveewall', 'militiaband', 'marketcity', 'frontier', 'pearlmarket']);
export const TRADER_POOL = Object.keys(CARDS).filter(id => !NOT_TRADED.has(id));

export function traderOffer(n = TRADER_OFFER): string[] {
  return shuffle(TRADER_POOL).slice(0, n);
}

export const cardPower = (id: string) => {
  const d = card(id);
  return d.atk * 2 + d.hp + d.seals.length * 1.5 + d.levy * 1.5 + d.salvage * 0.4;
};

/** What a CPU would take from an offer. */
export function cpuPicks(offer: string[], n = TRADE_GOODS): string[] {
  return [...offer].sort((a, b) => cardPower(b) - cardPower(a) + (Math.random() - 0.5) * 3).slice(0, n);
}

// ---------------------------------------------------------------- geometry

export const aliveCount = (s: RingState) => s.players.filter(p => p.alive).length;

function nextAlive(s: RingState, p: number, dir: 1 | -1): number {
  const n = s.players.length;
  let i = p;
  for (let k = 0; k < n; k++) {
    i = (i + dir + n) % n;
    if (s.players[i].alive && i !== p) return i;
  }
  return p;
}

export const leftOf = (s: RingState, p: number) => nextAlive(s, p, -1);
export const rightOf = (s: RingState, p: number) => nextAlive(s, p, 1);

/** The enemy lane that `lane` of player `p` faces. */
export function facing(s: RingState, p: number, lane: number): { player: number; lane: number } {
  return lane <= 1 ? { player: leftOf(s, p), lane: lane + 2 } : { player: rightOf(s, p), lane: lane - 2 };
}

/** Player across the table, only when 4 are alive. */
export function oppositeOf(s: RingState, p: number): number | null {
  if (aliveCount(s) !== 4) return null;
  return (p + 2) % s.players.length;
}

// ---------------------------------------------------------------- setup & actions

export function createRing(seats: SeatSetup[]): RingState {
  const s: RingState = { players: [], active: 0, phase: 'main', winner: null, turnNo: 1, firstTurn: true, log: [], seq: 0, nextUid: 0 };
  s.players = seats.map(x => {
    const base = DOCTRINES[x.doctrine].deck.flatMap(([id, n]) => Array.from({ length: n }, () => id));
    const deck = shuffle([...base, ...x.picks].map(id => make(s, id)));
    return {
      id: x.id, name: x.name, nationId: x.nationId, doctrine: x.doctrine, isCpu: x.isCpu, color: x.color,
      deck, hand: [make(s, 'hamlet'), ...deck.splice(0, 3)], board: Array(LANES).fill(null),
      salvage: 0, razed: false, capital: CAPITAL_HP, alive: true, place: null,
    };
  });
  s.active = Math.floor(Math.random() * seats.length);
  // Turn-order compensation: positions that act at awkward times get a head start.
  const bonus = START_BONUS[seats.length] ?? [];
  bonus.forEach((b, k) => {
    const pl = s.players[(s.active + k) % seats.length];
    for (let c = 0; c < b.cards && pl.deck.length; c++) pl.hand.push(pl.deck.shift()!);
    pl.capital += b.capital;
  });
  log(s, `🎲 ${s.players[s.active].name} takes the first turn. Last capital standing wins.`);
  return s;
}

export const tributeValue = (u: Unit) => (has(u, 'granary') ? 3 : 1);
export const boardTribute = (p: RPlayer) => p.board.reduce((n, u) => n + (u ? tributeValue(u) : 0), 0);

export function cantPlay(s: RingState, who: number, handIdx: number): string | null {
  if (s.phase !== 'main' || s.active !== who || s.winner !== null) return 'Not now';
  const p = s.players[who];
  const u = p.hand[handIdx];
  if (!u) return 'No such card';
  const d = card(u.card);
  if (d.salvage > p.salvage) return `Needs ${d.salvage} salvage`;
  if (d.levy > 0) return boardTribute(p) >= d.levy ? null : `Needs ${d.levy} tribute on the table`;
  return p.board.some(x => !x) ? null : 'No empty lane';
}

function kill(s: RingState, who: number, lane: number, how: 'destroyed' | 'sacrificed') {
  const p = s.players[who];
  const u = p.board[lane];
  if (!u) return;
  p.board[lane] = null;
  const d = card(u.card);
  const bonus = has(u, 'treasury') ? 3 : 0;
  p.salvage += 1 + bonus;
  if (how === 'destroyed') log(s, `${d.emoji} ${p.name}’s ${d.name} falls.`, who);
  if (has(u, 'rebuild')) p.hand.push(make(s, u.card));
  if (how === 'destroyed' && has(u, 'resettle')) p.deck.splice(Math.floor(Math.random() * (p.deck.length + 1)), 0, make(s, u.card));
  if (has(u, 'refugees') && how === 'destroyed') {
    // Refugees flee to whoever destroyed them: the neighbour on that front.
    const f = facing(s, who, lane);
    if (s.players[f.player].alive && f.player !== who) s.players[f.player].hand.push(make(s, 'hamlet'));
  }
}

export function draw(state: RingState, from: 'deck' | 'hamlet'): RingState {
  if (state.phase !== 'draw' || state.winner !== null) return state;
  const s = clone(state);
  const p = s.players[s.active];
  if (from === 'deck' && p.deck.length) p.hand.push(p.deck.shift()!);
  else p.hand.push(make(s, 'hamlet'));
  s.phase = 'main';
  return s;
}

export function raze(state: RingState, handIdx: number): RingState {
  const p0 = state.players[state.active];
  if (state.phase !== 'main' || state.winner !== null || p0.razed || !p0.hand[handIdx]) return state;
  const s = clone(state);
  const p = s.players[s.active];
  const [u] = p.hand.splice(handIdx, 1);
  p.salvage += 1;
  p.razed = true;
  log(s, `🔥 ${p.name} razes ${card(u.card).name}.`, s.active);
  return s;
}

export function validPlay(s: RingState, pl: RPlay): boolean {
  const p = s.players[s.active];
  if (cantPlay(s, s.active, pl.handIdx)) return false;
  const d = card(p.hand[pl.handIdx].card);
  if (new Set(pl.tributes).size !== pl.tributes.length) return false;
  if (pl.tributes.some(l => l < 0 || l >= LANES || !p.board[l])) return false;
  const value = pl.tributes.reduce((n, l) => n + tributeValue(p.board[l]!), 0);
  if (d.levy === 0 && pl.tributes.length) return false;
  if (value < d.levy) return false;
  if (pl.lane < 0 || pl.lane >= LANES) return false;
  return !p.board[pl.lane] || pl.tributes.includes(pl.lane);
}

export function play(state: RingState, pl: RPlay): RingState {
  if (!validPlay(state, pl)) return state;
  const s = clone(state);
  const a = s.active;
  const p = s.players[a];
  const [u] = p.hand.splice(pl.handIdx, 1);
  const d = card(u.card);
  for (const l of pl.tributes) kill(s, a, l, 'sacrificed');
  p.salvage -= d.salvage;
  u.bornTurn = s.turnNo;
  u.age = 0;
  u.dir = pl.lane <= 1 ? -1 : 1;
  p.board[pl.lane] = u;
  log(s, `${d.emoji} ${p.name} raises ${d.name}${pl.tributes.length ? ` (sacrificing ${pl.tributes.length})` : ''}.`, a);
  if (has(u, 'smuggle') && p.deck.length) p.hand.push(p.deck.shift()!);
  if (has(u, 'twincity')) p.hand.push(make(s, u.card));
  if (has(u, 'levee')) {
    for (const l of [pl.lane - 1, pl.lane + 1]) if (l >= 0 && l < LANES && !p.board[l]) p.board[l] = { ...make(s, 'leveewall'), bornTurn: s.turnNo };
  }
  // The neighbour on that front may send a garrison to meet it.
  const f = facing(s, a, pl.lane);
  const opp = s.players[f.player];
  if (f.player !== a && !opp.board[f.lane]) {
    const g = opp.board.findIndex(x => has(x, 'garrison'));
    if (g >= 0) {
      opp.board[f.lane] = opp.board[g];
      opp.board[g] = null;
      log(s, `🛡️ ${opp.name}’s garrison marches to meet it.`, f.player);
    }
  }
  return s;
}

export function attackOf(s: RingState, who: number, lane: number): number {
  const p = s.players[who];
  const u = p.board[lane];
  if (!u) return 0;
  const capitals = [lane - 1, lane + 1].filter(l => has(p.board[l], 'capital')).length;
  const f = facing(s, who, lane);
  const smog = f.player !== who && has(s.players[f.player].board[f.lane], 'smog') ? 1 : 0;
  return Math.max(0, u.atk + capitals - smog);
}

function eliminate(s: RingState, victim: number, by: number | null) {
  const v = s.players[victim];
  v.alive = false;
  v.capital = 0;
  v.board = Array(LANES).fill(null);
  v.place = aliveCount(s) + 1;
  if (by !== null && by !== victim) {
    const k = s.players[by];
    k.salvage += 3;
    if (k.deck.length) k.hand.push(k.deck.shift()!);
    log(s, `🏳️ ${v.name}’s capital falls to ${k.name}! The ring closes. (${k.name} takes 3 salvage and a card as spoils.)`, victim);
  } else {
    log(s, `🏳️ ${v.name}’s capital starves. The ring closes.`, victim);
  }
  if (aliveCount(s) === 1) {
    s.winner = s.players.findIndex(p => p.alive);
    s.players[s.winner].place = 1;
    s.phase = 'over';
    log(s, `👑 ${s.players[s.winner].name} is the last capital standing!`, s.winner);
  }
}

function hitCapital(s: RingState, victim: number, by: number, dmg: number) {
  const v = s.players[victim];
  if (!v.alive) return;
  v.capital -= dmg;
  if (v.capital <= 0) eliminate(s, victim, by);
}

function travel(s: RingState, who: number) {
  const board = s.players[who].board;
  for (const u of board.filter((x): x is Unit => !!x && (has(x, 'caravan') || has(x, 'nomad')))) {
    const i = board.findIndex(x => x?.uid === u.uid);
    if (i < 0) continue;
    const go = (dir: 1 | -1): boolean => {
      const t = i + dir;
      if (t < 0 || t >= LANES) return false;
      if (!board[t]) { board[t] = u; board[i] = null; return true; }
      if (has(u, 'nomad')) return false;
      let gap = t;
      while (gap >= 0 && gap < LANES && board[gap]) gap += dir;
      if (gap < 0 || gap >= LANES) return false;
      for (let k = gap; k !== t; k -= dir) board[k] = board[k - dir];
      board[t] = u;
      board[i] = null;
      return true;
    };
    if (!go(u.dir)) { u.dir = u.dir === 1 ? -1 : 1; go(u.dir); }
  }
}

/** Ring the bell for the active player. */
export function bell(state: RingState): { state: RingState; frames: RFrame[] } {
  if (state.phase !== 'main' || state.winner !== null) return { state, frames: [] };
  const s = clone(state);
  const a = s.active;
  const me = s.players[a];
  const frames: RFrame[] = [];
  const snap = (attacker: RFrame['attacker'], target: RFrame['target']) => frames.push({ state: clone(s), attacker, target });

  for (const uid of me.board.map(u => u?.uid ?? -1)) {
    if (uid < 0 || s.winner !== null) continue;
    const i = me.board.findIndex(x => x?.uid === uid);
    if (i < 0) continue;
    const unit = me.board[i]!;
    const atk = attackOf(s, a, i);
    if (atk <= 0) continue;
    const lanes = has(unit, 'twofronts') ? [i - 1, i + 1].filter(l => l >= 0 && l < LANES) : [i];
    for (const myLane of lanes) {
      if (me.board[i]?.uid !== unit.uid || s.winner !== null) break;
      const f = facing(s, a, myLane);
      if (f.player === a) continue;
      const foe = s.players[f.player];
      const d = card(unit.card);
      let opp = foe.board[f.lane];
      if (has(unit, 'airlift')) {
        if (has(opp, 'watchtower')) {
          log(s, `🗼 ${foe.name}’s watchtower catches ${d.name}.`, f.player);
        } else {
          const tgt = oppositeOf(s, a) ?? f.player;
          hitCapital(s, tgt, a, atk);
          log(s, `🕊️ ${d.name} flies over to strike ${s.players[tgt].name}’s capital for ${atk}.`, a);
          snap({ player: a, lane: i }, { capital: tgt });
          continue;
        }
      }
      if (!opp) {
        const tun = foe.board.findIndex((x, idx) => idx !== f.lane && has(x, 'tunnels'));
        if (tun >= 0) {
          foe.board[f.lane] = foe.board[tun];
          foe.board[tun] = null;
          opp = foe.board[f.lane];
        }
      }
      if (!opp) {
        hitCapital(s, f.player, a, atk);
        if (has(unit, 'tariff')) me.salvage += 1;
        log(s, `⚔️ ${d.name} strikes ${foe.name}’s capital for ${atk}.`, a);
        snap({ player: a, lane: i }, { capital: f.player });
        continue;
      }
      if (has(unit, 'annex')) opp.hp = 0; else opp.hp -= atk;
      if (has(opp, 'ramparts')) unit.hp -= 1;
      if (has(opp, 'conscripts')) foe.hand.push(make(s, 'militiaband'));
      snap({ player: a, lane: i }, { player: f.player, lane: f.lane });
      if (opp.hp <= 0) kill(s, f.player, f.lane, 'destroyed');
      if (unit.hp <= 0) kill(s, a, i, 'destroyed');
    }
  }
  if (s.winner !== null) { snap(null, null); return { state: s, frames }; }

  // End of turn.
  me.salvage += me.board.filter(u => has(u, 'militia')).length;
  for (const u of me.board) {
    if (!u) continue;
    u.age += 1;
    if (has(u, 'compound')) me.salvage += Math.min(8, 2 ** Math.floor((u.age - 1) / 5));
  }
  me.board.forEach((u, i) => {
    if (u && has(u, 'growth') && u.bornTurn < s.turnNo && card(u.card).grows) {
      const g = make(s, card(u.card).grows!);
      g.bornTurn = s.turnNo;
      g.dir = u.dir;
      me.board[i] = g;
      log(s, `🌱 ${me.name}’s ${card(u.card).name} grows into ${card(g.card).name}.`, a);
    }
  });
  travel(s, a);
  me.razed = false;

  s.active = rightOf(s, a);
  s.turnNo += 1;
  s.firstTurn = false;
  s.phase = 'draw';
  if (s.turnNo >= FAMINE_FROM && aliveCount(s) > 1) {
    const v = s.players[s.active];
    v.capital -= 1;
    log(s, `🕯️ Famine: ${v.name}’s capital starves (−1).`, s.active);
    if (v.capital <= 0) {
      eliminate(s, s.active, null);
      if (s.winner === null) s.active = rightOf(s, s.active);
    }
  }
  if (s.turnNo > MAX_TURNS) {
    const best = [...s.players.keys()].filter(i => s.players[i].alive).sort((x, y) => s.players[y].capital - s.players[x].capital)[0];
    s.winner = best;
    s.players[best].place = 1;
    s.phase = 'over';
    log(s, `🕯️ The candles burn out. ${s.players[best].name} holds the strongest capital.`);
  }
  snap(null, null);
  return { state: s, frames };
}

// ---------------------------------------------------------------- CPU

export function cpuDraw(s: RingState, skill: Skill): 'deck' | 'hamlet' {
  const p = s.players[s.active];
  if (!p.deck.length) return 'hamlet';
  if (skill === 'clumsy') return Math.random() < 0.5 ? 'deck' : 'hamlet';
  const need = Math.max(0, ...p.hand.map(u => card(u.card).levy));
  if (!p.hand.some(u => u.card === 'hamlet') && boardTribute(p) < need) return 'hamlet';
  return 'deck';
}

function laneScore(s: RingState, cardId: string, lane: number): number {
  const a = s.active;
  const d = card(cardId);
  const f = facing(s, a, lane);
  const foe = s.players[f.player];
  const opp = foe.board[f.lane];
  // Prefer pressing whoever is weakest.
  const pressure = (CAPITAL_HP - foe.capital) * PRESSURE;
  if (d.seals.includes('airlift')) return has(opp, 'watchtower') ? 0 : d.atk * 3 + 1;
  if (d.seals.includes('twofronts')) return (lane === 1 || lane === 2 ? 4 : 0) + d.atk;
  if (!opp) return d.atk * 2.5 + pressure + (d.atk === 0 ? -1 : 0);
  let score = opp.atk * 2.2;
  if (d.atk >= opp.hp) score += 4;
  if (d.hp > opp.atk) score += 2;
  if (has(opp, 'ramparts') && d.hp <= 1) score -= 3;
  if (d.seals.includes('smog')) score += opp.atk;
  return score;
}

export function cpuNextPlay(s: RingState, skill: Skill): RPlay | null {
  const a = s.active;
  const p = s.players[a];
  const maxNeed = Math.max(0, ...p.hand.map(u => card(u.card).levy));
  const options: { play: RPlay; score: number }[] = [];
  p.hand.forEach((u, handIdx) => {
    const d = card(u.card);
    if (cantPlay(s, a, handIdx)) return;
    const tributes: number[] = [];
    if (d.levy > 0) {
      const cands = p.board.map((x, lane) => ({ x, lane })).filter(c => !!c.x)
        .sort((x, y) => cardPower(x.x!.card) - cardPower(y.x!.card) || tributeValue(y.x!) - tributeValue(x.x!));
      let value = 0;
      let lost = 0;
      for (const c of cands) {
        if (value >= d.levy) break;
        tributes.push(c.lane);
        value += tributeValue(c.x!);
        lost += cardPower(c.x!.card);
      }
      if (value < d.levy || (skill !== 'clumsy' && lost >= cardPower(d.id))) return;
    }
    const lanes = [0, 1, 2, 3].filter(l => !p.board[l] || tributes.includes(l));
    if (!lanes.length) return;
    if (d.levy === 0 && d.salvage === 0) {
      const threatened = lanes.filter(l => { const f = facing(s, a, l); return (s.players[f.player].board[f.lane]?.atk ?? 0) > 0; });
      if (maxNeed <= boardTribute(p) && !threatened.length && d.atk === 0) return;
    }
    const lane = skill === 'clumsy' ? lanes[Math.floor(Math.random() * lanes.length)]
      : lanes.sort((x, y) => laneScore(s, d.id, y) - laneScore(s, d.id, x))[0];
    options.push({ play: { handIdx, tributes, lane }, score: cardPower(d.id) * 3 + laneScore(s, d.id, lane) - tributes.length * 2 });
  });
  if (!options.length) return null;
  if (skill === 'clumsy') return Math.random() < 0.4 ? null : options[Math.floor(Math.random() * options.length)].play;
  options.sort((x, y) => y.score - x.score);
  if (skill === 'fair') {
    if (Math.random() < 0.15) return null;
    if (options.length > 1 && Math.random() < 0.3) return options[1].play;
  }
  return options[0].play;
}

export function cpuRaze(s: RingState, skill: Skill): number {
  const p = s.players[s.active];
  if (skill === 'clumsy' || p.razed || p.hand.length < 3) return -1;
  if (!p.hand.some(u => card(u.card).salvage === p.salvage + 1)) return -1;
  return p.hand.findIndex(u => u.card === 'hamlet' || u.card === 'militiaband');
}

export { SEALS };
