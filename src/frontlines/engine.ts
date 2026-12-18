import { CARDS, DOCTRINES, SEALS, card, type DoctrineId, type SealId } from './cards';

export const LANES = 4;
export const WIN_AT = 5;
export const MAX_TURNS = 60;

export interface Unit {
  uid: number;
  card: string;
  atk: number;
  hp: number;
  maxHp: number;
  seals: SealId[];
  /** Turn number it was placed on the board (for Growth). */
  bornTurn: number;
}

export interface Side {
  name: string;
  nationId: string;
  doctrine: DoctrineId;
  isCpu: boolean;
  deck: Unit[];
  hand: Unit[];
  board: (Unit | null)[];
  salvage: number;
}

export type Phase = 'draw' | 'main' | 'over';

export interface FLState {
  sides: [Side, Side];
  active: 0 | 1;
  phase: Phase;
  /** Positive: side 0 has pushed the border toward side 1. Reaching ±WIN_AT wins. */
  scale: number;
  winner: 0 | 1 | 'draw' | null;
  turnNo: number;
  log: { id: number; text: string; side: 0 | 1 | null }[];
  seq: number;
  nextUid: number;
}

export interface Frame {
  state: FLState;
  attacker: { side: 0 | 1; lane: number } | null;
  target: { side: 0 | 1; lane: number } | 'border' | null;
  text: string;
}

export interface Play {
  handIdx: number;
  tributes: number[];
  lane: number;
}

const clone = (s: FLState): FLState => structuredClone(s);
const other = (x: 0 | 1): 0 | 1 => (x === 0 ? 1 : 0);
const has = (u: Unit | null | undefined, seal: SealId) => !!u && u.seals.includes(seal);

function shuffle<T>(arr: T[]): T[] {
  const a = [...arr];
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
}

function make(s: FLState, id: string): Unit {
  const d = card(id);
  s.nextUid += 1;
  return { uid: s.nextUid, card: id, atk: d.atk, hp: d.hp, maxHp: d.hp, seals: [...d.seals], bornTurn: 0 };
}

function log(s: FLState, text: string, side: 0 | 1 | null = null) {
  s.seq += 1;
  s.log = [...s.log.slice(-60), { id: s.seq, text, side }];
}

export interface SideSetup { name: string; nationId: string; doctrine: DoctrineId; isCpu: boolean }

export function createFL(a: SideSetup, b: SideSetup): FLState {
  const s: FLState = {
    sides: [null!, null!] as unknown as [Side, Side],
    active: 0, phase: 'main', scale: 0, winner: null, turnNo: 1, log: [], seq: 0, nextUid: 0,
  };
  const build = (x: SideSetup): Side => {
    const deck = shuffle(DOCTRINES[x.doctrine].deck.flatMap(([id, n]) => Array.from({ length: n }, () => make(s, id))));
    const hand = [make(s, 'hamlet'), ...deck.splice(0, 3)];
    return { ...x, deck, hand, board: Array(LANES).fill(null), salvage: 0 };
  };
  s.sides = [build(a), build(b)];
  log(s, `First move: ${a.name}. Push the border ${WIN_AT} steps to win.`);
  return s;
}

export const tributeValue = (u: Unit) => (has(u, 'granary') ? 3 : 1);
export const boardTribute = (side: Side) => side.board.reduce((n, u) => n + (u ? tributeValue(u) : 0), 0);

/** Why the active side can't play this card at all right now (ignoring lane choice), or null. */
export function cantPlay(s: FLState, sideIdx: 0 | 1, handIdx: number): string | null {
  if (s.phase !== 'main' || s.active !== sideIdx || s.winner !== null) return 'Not now';
  const side = s.sides[sideIdx];
  const u = side.hand[handIdx];
  if (!u) return 'No such card';
  const d = card(u.card);
  if (d.salvage > side.salvage) return `Needs ${d.salvage} salvage`;
  if (d.levy > 0) return boardTribute(side) >= d.levy ? null : `Needs ${d.levy} tribute on the table`;
  return side.board.some(x => !x) ? null : 'No empty lane';
}

function kill(s: FLState, sideIdx: 0 | 1, lane: number, how: 'destroyed' | 'sacrificed') {
  const side = s.sides[sideIdx];
  const u = side.board[lane];
  if (!u) return;
  side.board[lane] = null;
  side.salvage += 1;
  const d = card(u.card);
  if (how === 'destroyed') log(s, `${d.emoji} ${side.name}’s ${d.name} falls. (+1 salvage)`, sideIdx);
  if (has(u, 'rebuild')) {
    side.hand.push(make(s, u.card));
    log(s, `🔁 ${d.name} will rebuild: back in ${side.name}’s hand.`, sideIdx);
  }
  if (has(u, 'refugees')) {
    const opp = s.sides[other(sideIdx)];
    opp.hand.push(make(s, 'hamlet'));
    log(s, `🏕️ Refugees from ${d.name} settle with ${opp.name}: they gain a Hamlet.`, other(sideIdx));
  }
}

export function draw(state: FLState, from: 'deck' | 'hamlet'): FLState {
  if (state.phase !== 'draw' || state.winner !== null) return state;
  const s = clone(state);
  const side = s.sides[s.active];
  if (from === 'deck' && side.deck.length) {
    side.hand.push(side.deck.shift()!);
    log(s, `${side.name} draws from their deck.`, s.active);
  } else {
    side.hand.push(make(s, 'hamlet'));
    log(s, `${side.name} takes a Hamlet.`, s.active);
  }
  s.phase = 'main';
  return s;
}

export function validPlay(s: FLState, p: Play): boolean {
  const side = s.sides[s.active];
  if (cantPlay(s, s.active, p.handIdx)) return false;
  const d = card(side.hand[p.handIdx].card);
  if (new Set(p.tributes).size !== p.tributes.length) return false;
  if (p.tributes.some(l => l < 0 || l >= LANES || !side.board[l])) return false;
  const value = p.tributes.reduce((n, l) => n + tributeValue(side.board[l]!), 0);
  if (d.levy === 0 && p.tributes.length) return false;
  if (value < d.levy) return false;
  if (p.lane < 0 || p.lane >= LANES) return false;
  return !side.board[p.lane] || p.tributes.includes(p.lane);
}

export function play(state: FLState, p: Play): FLState {
  if (!validPlay(state, p)) return state;
  const s = clone(state);
  const a = s.active;
  const side = s.sides[a];
  const [u] = side.hand.splice(p.handIdx, 1);
  const d = card(u.card);
  for (const l of p.tributes) {
    const t = side.board[l]!;
    log(s, `🕯️ ${side.name} sacrifices ${card(t.card).name}.`, a);
    kill(s, a, l, 'sacrificed');
  }
  side.salvage -= d.salvage;
  u.bornTurn = s.turnNo;
  side.board[p.lane] = u;
  log(s, `${d.emoji} ${side.name} raises ${d.name}.`, a);
  if (has(u, 'smuggle') && side.deck.length) {
    side.hand.push(side.deck.shift()!);
    log(s, `📦 ${d.name} smuggles in a card.`, a);
  }
  // Enemy garrisons march to face the newcomer.
  const opp = s.sides[other(a)];
  if (!opp.board[p.lane]) {
    const g = opp.board.findIndex(x => has(x, 'garrison'));
    if (g >= 0) {
      opp.board[p.lane] = opp.board[g];
      opp.board[g] = null;
      log(s, `🛡️ ${opp.name}’s ${card(opp.board[p.lane]!.card).name} marches to meet it.`, other(a));
    }
  }
  return s;
}

function effectiveAtk(side: Side, lane: number): number {
  const u = side.board[lane];
  if (!u) return 0;
  const capitals = [lane - 1, lane + 1].filter(l => has(side.board[l], 'capital')).length;
  return u.atk + capitals;
}

function checkWin(s: FLState): boolean {
  if (s.scale >= WIN_AT) s.winner = 0;
  else if (s.scale <= -WIN_AT) s.winner = 1;
  if (s.winner !== null) {
    s.phase = 'over';
    log(s, `🏳️ The border breaks. ${s.sides[s.winner as 0 | 1].name} wins!`);
    return true;
  }
  return false;
}

/** Ring the bell: the active side's cities strike, end-of-turn effects happen, and the turn passes. */
export function bell(state: FLState): { state: FLState; frames: Frame[] } {
  if (state.phase !== 'main' || state.winner !== null) return { state, frames: [] };
  const s = clone(state);
  const a = s.active;
  const o = other(a);
  const me = s.sides[a];
  const foe = s.sides[o];
  const dir = a === 0 ? 1 : -1;
  const frames: Frame[] = [];
  const snap = (attacker: Frame['attacker'], target: Frame['target'], text: string) => frames.push({ state: clone(s), attacker, target, text });

  for (let i = 0; i < LANES; i++) {
    const unit = me.board[i];
    if (!unit) continue;
    const atk = effectiveAtk(me, i);
    if (atk <= 0) continue;
    const targets = has(unit, 'twofronts') ? [i - 1, i + 1].filter(t => t >= 0 && t < LANES) : [i];
    for (const t of targets) {
      if (me.board[i]?.uid !== unit.uid) break; // died mid-attack
      const d = card(unit.card);
      let opp = foe.board[t];
      let direct = false;
      if (has(unit, 'airlift')) {
        direct = !has(opp, 'watchtower');
        if (!direct) log(s, `🗼 ${foe.name}’s watchtower catches ${d.name}’s airlift.`, o);
      } else if (!opp) {
        const tunneler = foe.board.findIndex((x, idx) => idx !== t && has(x, 'tunnels'));
        if (tunneler >= 0) {
          foe.board[t] = foe.board[tunneler];
          foe.board[tunneler] = null;
          opp = foe.board[t];
          log(s, `🕳️ ${card(opp!.card).name} tunnels over to take the blow.`, o);
        } else direct = true;
      }
      if (direct) {
        s.scale += dir * atk;
        if (has(unit, 'tariff')) me.salvage += 1;
        log(s, `⚔️ ${d.name} pushes the border ${atk} toward ${foe.name}.${has(unit, 'tariff') ? ' (+1 salvage)' : ''}`, a);
        snap({ side: a, lane: i }, 'border', `${d.name} pushes the border`);
        if (checkWin(s)) { frames[frames.length - 1].state = clone(s); return { state: s, frames }; }
        continue;
      }
      opp = foe.board[t]!;
      const od = card(opp.card);
      if (has(unit, 'annex')) opp.hp = 0; else opp.hp -= atk;
      log(s, `⚔️ ${d.name} strikes ${od.name}${has(unit, 'annex') ? ' and annexes it' : ` for ${atk}`}.`, a);
      if (has(opp, 'ramparts')) {
        unit.hp -= 1;
        log(s, `🌵 ${od.name}’s ramparts wound ${d.name}.`, o);
      }
      snap({ side: a, lane: i }, { side: o, lane: t }, `${d.name} strikes ${od.name}`);
      if (opp.hp <= 0) kill(s, o, t, 'destroyed');
      if (unit.hp <= 0) kill(s, a, i, 'destroyed');
      if (opp.hp <= 0 || unit.hp <= 0) snap(null, null, '');
    }
  }

  // End of turn.
  const militia = me.board.filter(u => has(u, 'militia')).length;
  if (militia) { me.salvage += militia; log(s, `⛏️ Militia dig up ${militia} salvage.`, a); }
  me.board.forEach((u, i) => {
    if (u && has(u, 'growth') && u.bornTurn < s.turnNo && card(u.card).grows) {
      const g = make(s, card(u.card).grows!);
      g.bornTurn = s.turnNo;
      me.board[i] = g;
      log(s, `🌱 ${card(u.card).name} grows into ${card(g.card).name}!`, a);
    }
  });

  s.active = o;
  s.turnNo += 1;
  s.phase = 'draw';
  if (s.turnNo > MAX_TURNS) {
    s.winner = s.scale > 0 ? 0 : s.scale < 0 ? 1 : 'draw';
    s.phase = 'over';
    log(s, '🕯️ The candles burn out. Auntie calls the war on the border’s position.');
  }
  snap(null, null, '');
  return { state: s, frames };
}

// ---------------------------------------------------------------- CPU

const power = (id: string) => {
  const d = card(id);
  return d.atk * 2 + d.hp + d.seals.length * 1.5 + d.levy * 1.5 + d.salvage * 0.4;
};

export function cpuDraw(s: FLState): 'deck' | 'hamlet' {
  const side = s.sides[s.active];
  if (!side.deck.length) return 'hamlet';
  const needs = Math.max(0, ...side.hand.map(u => card(u.card).levy));
  const fodderInHand = side.hand.filter(u => u.card === 'hamlet').length;
  if (fodderInHand === 0 && boardTribute(side) < needs) return 'hamlet';
  return 'deck';
}

function laneScore(s: FLState, cardId: string, lane: number): number {
  const foe = s.sides[other(s.active)];
  const d = card(cardId);
  const opp = foe.board[lane];
  const airlift = d.seals.includes('airlift');
  if (airlift) return has(opp, 'watchtower') ? 0 : d.atk * 3 + 1;
  if (!opp) return d.atk * 2.5 + (d.atk === 0 ? -1 : 0);
  let score = opp.atk * 2; // blocking matters
  if (d.atk >= opp.hp) score += 4;
  if (d.hp > opp.atk) score += 2;
  if (has(opp, 'ramparts') && d.hp <= 1) score -= 3;
  return score;
}

/** The CPU's next play this turn, or null to ring the bell. */
export function cpuNextPlay(s: FLState): Play | null {
  const side = s.sides[s.active];
  const foe = s.sides[other(s.active)];
  let best: { play: Play; score: number } | null = null;
  const levyNeeds = side.hand.map(u => card(u.card).levy);
  const maxNeed = Math.max(0, ...levyNeeds);

  side.hand.forEach((u, handIdx) => {
    const d = card(u.card);
    if (cantPlay(s, s.active, handIdx)) return;
    let tributes: number[] = [];
    if (d.levy > 0) {
      const candidates = side.board
        .map((x, lane) => ({ x, lane }))
        .filter(({ x }) => !!x)
        .sort((p, q) => power(p.x!.card) - power(q.x!.card) || tributeValue(q.x!) - tributeValue(p.x!));
      let value = 0;
      let lost = 0;
      for (const cnd of candidates) {
        if (value >= d.levy) break;
        tributes.push(cnd.lane);
        value += tributeValue(cnd.x!);
        lost += power(cnd.x!.card);
      }
      if (value < d.levy || lost >= power(d.id)) return;
    }
    const free = d.levy === 0 && d.salvage === 0;
    const lanes = Array.from({ length: LANES }, (_, l) => l).filter(l => !side.board[l] || tributes.includes(l));
    if (!lanes.length) return;
    if (free) {
      const threatened = lanes.filter(l => (foe.board[l]?.atk ?? 0) > 0);
      const wantFodder = maxNeed > boardTribute(side);
      if (!wantFodder && !threatened.length && d.atk === 0) return;
    }
    const lane = lanes.sort((p, q) => laneScore(s, d.id, q) - laneScore(s, d.id, p))[0];
    const score = power(d.id) * 3 + laneScore(s, d.id, lane) - tributes.length * 2;
    if (!best || score > best.score) best = { play: { handIdx, tributes, lane }, score };
  });
  return best ? (best as { play: Play }).play : null;
}

export const sealList = (u: Unit) => u.seals.map(x => SEALS[x]);
export { CARDS };
