import { ITEMS, ITEM_RATES, NATIONS, PLAYER_COLORS, RARITY_RATES, nationById } from './data';
import type { Game, ItemId, LogTone, Nation, Player, Rarity, SeatSetup, Shell } from './types';

export const MAX_ITEMS = 8;
const BASE_HP = 4;

export const randInt = (min: number, max: number) => min + Math.floor(Math.random() * (max - min + 1));

export function shuffle<T>(arr: T[]): T[] {
  const a = [...arr];
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
}

function weighted<K extends string>(rates: Record<K, number>): K {
  const entries = Object.entries(rates) as [K, number][];
  const total = entries.reduce((s, [, w]) => s + w, 0);
  let r = Math.random() * total;
  for (const [k, w] of entries) {
    if ((r -= w) < 0) return k;
  }
  return entries[0][0];
}

/** Gacha pull for a nation. `minRarity` guarantees at least that tier (used for 10-pull pity). */
export function pullNation(minRarity?: Rarity): Nation {
  const order: Rarity[] = ['common', 'rare', 'epic', 'legendary'];
  let rarity = weighted(RARITY_RATES);
  if (minRarity && order.indexOf(rarity) < order.indexOf(minRarity)) rarity = minRarity;
  const pool = NATIONS.filter(x => x.rarity === rarity);
  return pool[Math.floor(Math.random() * pool.length)];
}

export function rollItem(): ItemId {
  const rarity = weighted(ITEM_RATES);
  const pool = Object.values(ITEMS).filter(i => i.rarity === rarity);
  return pool[Math.floor(Math.random() * pool.length)].id;
}

const clone = (g: Game): Game => structuredClone(g);

function log(g: Game, text: string, tone: LogTone) {
  g.seq += 1;
  g.log = [...g.log.slice(-60), { id: g.seq, text, tone }];
}

export const current = (g: Game) => g.players[g.turn];
export const alivePlayers = (g: Game) => g.players.filter(p => p.alive);
export const nameOf = (g: Game, id: string) => g.players.find(p => p.id === id)?.name ?? '?';

function itemsPerRound(p: Player) {
  const r = nationById(p.nationId).rarity;
  return 2 + (r === 'rare' || r === 'legendary' ? 1 : 0);
}

export function createGame(seats: SeatSetup[]): Game {
  const players: Player[] = seats.map((s, i) => {
    const r = nationById(s.nationId).rarity;
    const maxHp = BASE_HP + (r === 'epic' || r === 'legendary' ? 1 : 0);
    return {
      id: `p${i}`,
      name: s.name,
      isBot: s.isBot,
      color: PLAYER_COLORS[i % PLAYER_COLORS.length],
      nationId: s.nationId,
      hp: maxHp,
      maxHp,
      items: r === 'common' ? ['dome', 'ramen'] : [],
      shield: false,
      skipNext: false,
      alive: true,
    };
  });
  const g: Game = {
    players,
    shells: [],
    spent: [],
    knowledge: {},
    round: 0,
    roundLive: 0,
    roundBlank: 0,
    turn: randInt(0, players.length - 1),
    doubleCharge: false,
    log: [],
    winnerId: null,
    lastShot: null,
    secret: null,
    seq: 0,
  };
  log(g, `🎲 ${players[g.turn].name} won the coin toss and goes first.`, 'info');
  return startRound(g);
}

function resetKnowledge(g: Game) {
  g.knowledge = Object.fromEntries(g.players.map(p => [p.id, g.shells.map(() => null)]));
}

function shiftKnowledge(g: Game) {
  for (const id of Object.keys(g.knowledge)) g.knowledge[id] = g.knowledge[id].slice(1);
}

/** Loads a fresh set of shells and hands out items. Mutates & returns g. */
function startRound(g: Game): Game {
  g.round += 1;
  const [lo, hi] = g.round === 1 ? [2, 4] : g.round === 2 ? [3, 6] : [4, 8];
  const total = randInt(lo, hi);
  const live = randInt(1, total - 1);
  g.shells = shuffle([...Array(live).fill('live'), ...Array(total - live).fill('blank')] as Shell[]);
  g.spent = [];
  g.roundLive = live;
  g.roundBlank = total - live;
  g.doubleCharge = false;
  resetKnowledge(g);
  for (const p of g.players) {
    if (!p.alive) continue;
    const count = itemsPerRound(p);
    for (let i = 0; i < count && p.items.length < MAX_ITEMS; i++) p.items.push(rollItem());
  }
  log(g, `🔄 Round ${g.round}: ${live} LIVE · ${total - live} BLANK loaded and shuffled.`, 'round');
  return g;
}

/** Moves the turn to the next living player, honouring sanctions. */
function advance(g: Game) {
  const count = g.players.length;
  let idx = g.turn;
  for (let guard = 0; guard < count * 3; guard++) {
    idx = (idx + 1) % count;
    const p = g.players[idx];
    if (!p.alive) continue;
    if (p.skipNext && alivePlayers(g).length > 1) {
      p.skipNext = false;
      log(g, `⛓️ ${p.name} is under sanctions and skips a turn.`, 'item');
      continue;
    }
    g.turn = idx;
    return;
  }
}

function checkWinner(g: Game): boolean {
  const alive = alivePlayers(g);
  if (alive.length <= 1) {
    g.winnerId = alive[0]?.id ?? null;
    if (alive[0]) log(g, `👑 ${alive[0].name} is the last nation standing!`, 'win');
    return true;
  }
  return false;
}

export function fire(state: Game, targetId: string): Game {
  if (state.winnerId || state.shells.length === 0) return state;
  const g = clone(state);
  const shooter = current(g);
  const target = g.players.find(p => p.id === targetId && p.alive);
  if (!target) return state;

  const shell = g.shells[0];
  g.shells = g.shells.slice(1);
  g.spent.push(shell);
  shiftKnowledge(g);

  const self = target.id === shooter.id;
  let damage = 0;
  let blocked = false;
  if (shell === 'live') {
    damage = g.doubleCharge ? 2 : 1;
    if (target.shield) {
      blocked = true;
      target.shield = false;
      log(g, `🛡️ BANG! ${target.name}'s Iron Dome absorbed ${shooter.name}'s shot.`, 'item');
      damage = 0;
    } else {
      target.hp = Math.max(0, target.hp - damage);
      log(g, `💥 BANG! ${shooter.name} shot ${self ? 'themself' : target.name} for ${damage}.`, 'hit');
    }
  } else {
    log(g, `💨 *click* ${shooter.name} fired a blank at ${self ? 'themself' : target.name}.`, 'miss');
  }
  g.doubleCharge = false;
  g.seq += 1;
  g.lastShot = { seq: g.seq, shooterId: shooter.id, targetId: target.id, shell, damage, blocked };

  if (target.hp <= 0 && target.alive) {
    target.alive = false;
    target.items = [];
    log(g, `☠️ ${target.name} has been wiped off the map.`, 'death');
  }
  if (checkWinner(g)) return g;

  const keepsTurn = self && shell === 'blank';
  if (!keepsTurn || !shooter.alive) advance(g);
  if (g.shells.length === 0) startRound(g);
  return g;
}

export function canUseItem(g: Game, item: ItemId): string | null {
  const me = current(g);
  if (g.winnerId) return 'Game over';
  switch (item) {
    case 'ramen': return me.hp >= me.maxHp ? 'Already at full HP' : null;
    case 'double': return g.doubleCharge ? 'Already charged' : null;
    case 'dome': return me.shield ? 'Dome already up' : null;
    case 'burner': return g.shells.length < 2 ? 'Only one shell left' : null;
    case 'reroll': return g.shells.length < 2 ? 'Nothing to shuffle' : null;
    case 'sanctions':
      return alivePlayers(g).some(p => p.id !== me.id && !p.skipNext) ? null : 'No valid target';
    case 'spy':
      if (me.items.length >= MAX_ITEMS) return 'Your bag is full';
      return alivePlayers(g).some(p => p.id !== me.id && p.items.length > 0) ? null : 'No rival has items';
    default: return null;
  }
}

export function validTargets(g: Game, item: ItemId): Player[] {
  const me = current(g);
  return alivePlayers(g).filter(p => {
    if (p.id === me.id) return false;
    if (item === 'sanctions') return !p.skipNext;
    if (item === 'spy') return p.items.length > 0;
    return true;
  });
}

export function useItem(state: Game, slot: number, targetId?: string): Game {
  const me0 = current(state);
  const item = me0.items[slot];
  if (!item || canUseItem(state, item)) return state;
  const def = ITEMS[item];
  if (def.target && !validTargets(state, item).some(p => p.id === targetId)) return state;

  const g = clone(state);
  const me = current(g);
  me.items.splice(slot, 1);
  const target = g.players.find(p => p.id === targetId);
  const secret = (text: string, shell: Shell | null) => {
    g.seq += 1;
    g.secret = { seq: g.seq, playerId: me.id, text, shell };
  };

  switch (item) {
    case 'ramen':
      me.hp = Math.min(me.maxHp, me.hp + 1);
      log(g, `🍜 ${me.name} slurped some ramen (+1 HP).`, 'item');
      break;
    case 'spyglass':
      g.knowledge[me.id][0] = g.shells[0];
      log(g, `🔭 ${me.name} peeks into the chamber…`, 'item');
      secret('The loaded shell is', g.shells[0]);
      break;
    case 'eject': {
      const shell = g.shells[0];
      g.shells = g.shells.slice(1);
      g.spent.push(shell);
      shiftKnowledge(g);
      log(g, `⏏️ ${me.name} ejected a ${shell.toUpperCase()} shell.`, 'item');
      if (g.shells.length === 0) startRound(g);
      break;
    }
    case 'inverter':
      g.shells[0] = g.shells[0] === 'live' ? 'blank' : 'live';
      for (const id of Object.keys(g.knowledge)) {
        const k = g.knowledge[id][0];
        if (k) g.knowledge[id][0] = k === 'live' ? 'blank' : 'live';
      }
      log(g, `🔁 ${me.name} inverted the loaded shell.`, 'item');
      break;
    case 'sanctions':
      target!.skipNext = true;
      log(g, `⛓️ ${me.name} slapped sanctions on ${target!.name}.`, 'item');
      break;
    case 'burner': {
      const idx = randInt(1, g.shells.length - 1);
      g.knowledge[me.id][idx] = g.shells[idx];
      log(g, `📱 ${me.name} gets a mysterious phone call…`, 'item');
      secret(`Shell #${idx + 1} from now is`, g.shells[idx]);
      break;
    }
    case 'double':
      g.doubleCharge = true;
      log(g, `💥 ${me.name} double-charged the cannon. Next shot deals 2!`, 'item');
      break;
    case 'spy': {
      const t = target!;
      const pick = randInt(0, t.items.length - 1);
      const [stolen] = t.items.splice(pick, 1);
      me.items.push(stolen);
      log(g, `🕵️ ${me.name} stole ${ITEMS[stolen].emoji} ${ITEMS[stolen].name} from ${t.name}.`, 'item');
      break;
    }
    case 'dome':
      me.shield = true;
      log(g, `🛡️ ${me.name} raised an Iron Dome.`, 'item');
      break;
    case 'reroll':
      g.shells = shuffle(g.shells);
      resetKnowledge(g);
      log(g, `🎲 ${me.name} rerolled fate. The remaining shells are reshuffled!`, 'item');
      break;
  }
  return g;
}

export function dismissSecret(state: Game): Game {
  return { ...state, secret: null };
}

/** Odds the loaded shell is live, from public info + this player's private intel. */
export function liveOdds(g: Game, playerId: string): number {
  const known = g.knowledge[playerId]?.[0];
  if (known) return known === 'live' ? 1 : 0;
  // Remove privately known future shells from the unknown pool.
  const k = g.knowledge[playerId] ?? [];
  let live = g.shells.filter(s => s === 'live').length;
  let total = g.shells.length;
  k.forEach((s, i) => {
    if (i > 0 && s) { total -= 1; if (s === 'live') live -= 1; }
  });
  return total > 0 ? live / total : 0;
}

export type BotAction = { kind: 'item'; slot: number; targetId?: string } | { kind: 'fire'; targetId: string };

/** Simple, readable CPU brain. Always returns an action that changes state. */
export function botDecide(g: Game): BotAction {
  const me = current(g);
  const rivals = alivePlayers(g).filter(p => p.id !== me.id);
  const has = (id: ItemId) => me.items.indexOf(id);
  const usable = (id: ItemId) => has(id) >= 0 && !canUseItem(g, id);
  const weakest = [...rivals].sort((a, b) => a.hp - b.hp || Math.random() - 0.5)[0];
  const strongest = [...rivals].sort((a, b) => b.hp - a.hp || Math.random() - 0.5)[0];

  if (usable('ramen') && me.hp < me.maxHp) return { kind: 'item', slot: has('ramen') };
  if (usable('dome') && me.hp <= 2) return { kind: 'item', slot: has('dome') };
  if (usable('spy')) {
    const richest = validTargets(g, 'spy').sort((a, b) => b.items.length - a.items.length)[0];
    if (richest && richest.items.length >= 2) return { kind: 'item', slot: has('spy'), targetId: richest.id };
  }
  const known = g.knowledge[me.id]?.[0];
  if (!known && usable('spyglass')) return { kind: 'item', slot: has('spyglass') };

  const odds = liveOdds(g, me.id);
  if (!known && odds > 0.35 && odds < 0.65 && usable('eject')) return { kind: 'item', slot: has('eject') };
  if (odds === 0 && usable('inverter') && rivals.length > 0) return { kind: 'item', slot: has('inverter') };

  if (odds >= 0.5) {
    if (usable('double')) return { kind: 'item', slot: has('double') };
    if (usable('sanctions') && strongest && !strongest.skipNext) {
      return { kind: 'item', slot: has('sanctions'), targetId: strongest.id };
    }
    return { kind: 'fire', targetId: weakest.id };
  }
  return { kind: 'fire', targetId: me.id };
}
