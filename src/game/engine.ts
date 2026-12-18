import {
  AMNESIA_LABEL, BOND_OPTIONS, BUY_COST, GOLD_PER_ROUND, ITEMS, ITEM_RATES, MIN_FATE, NARRATOR, NATIONS,
  PLAYER_COLORS, RARITY_RATES, SELL_FATE, SELL_GOLD, SHELL_ADJ, SHELL_NOUN, START_GOLD, TREATY_TURNS,
  WHISPER_EMOJI, nationById,
} from './data';
import type {
  Action, Amnesia, Game, ItemId, LogTone, Nation, Player, Prophecy, Rarity, Resolved, SeatSetup, Shell, Treaty,
} from './types';

export const MAX_ITEMS = 8;
const BASE_HP = 4;

// ---------------------------------------------------------------- helpers

export const randInt = (min: number, max: number) => min + Math.floor(Math.random() * (max - min + 1));
const pick = <T,>(arr: T[]): T => arr[Math.floor(Math.random() * arr.length)];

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
  for (const [k, w] of entries) if ((r -= w) < 0) return k;
  return entries[0][0];
}

/** Gacha pull for a nation. `minRarity` guarantees at least that tier (used for 10-pull pity). */
export function pullNation(minRarity?: Rarity): Nation {
  const order: Rarity[] = ['common', 'rare', 'epic', 'legendary'];
  let rarity = weighted(RARITY_RATES);
  if (minRarity && order.indexOf(rarity) < order.indexOf(minRarity)) rarity = minRarity;
  return pick(NATIONS.filter(x => x.rarity === rarity));
}

export function rollItem(): ItemId {
  const rarity = weighted(ITEM_RATES);
  return pick(Object.values(ITEMS).filter(i => i.rarity === rarity)).id;
}

const clone = (g: Game): Game => structuredClone(g);

function log(g: Game, text: string, tone: LogTone) {
  g.seq += 1;
  g.log = [...g.log.slice(-80), { id: g.seq, text, tone }];
}

function narrate(g: Game, text: string) {
  log(g, `${NARRATOR.emoji} ${text}`, 'narrator');
  g.narration = { seq: g.seq, text };
}

export const current = (g: Game) => g.players[g.turn];
export const alivePlayers = (g: Game) => g.players.filter(p => p.alive);
export const playerById = (g: Game, id: string) => g.players.find(p => p.id === id);
export const nameOf = (g: Game, id: string) => playerById(g, id)?.name ?? '?';
export const isCpuControlled = (p: Player) => p.isBot || p.away;

export function activeTreaty(g: Game, x: string, y: string): Treaty | undefined {
  return g.treaties.find(t => t.status === 'active' && ((t.a === x && t.b === y) || (t.a === y && t.b === x)));
}

export function shellName(): string {
  return `The ${pick(SHELL_ADJ)} ${pick(SHELL_NOUN)}`;
}

// ---------------------------------------------------------------- setup

function itemsPerRound(p: Player) {
  const r = nationById(p.nationId).rarity;
  return 2 + (r === 'rare' || r === 'legendary' ? 1 : 0);
}

export interface CreateOptions {
  grudges?: Record<string, string>;
  /** Names of shells that killed in past games, for veteran shells. */
  veterans?: string[];
}

export function createGame(seats: SeatSetup[], opts: CreateOptions = {}): Game {
  const players: Player[] = seats.map((s, i) => {
    const r = nationById(s.nationId).rarity;
    const maxHp = BASE_HP + (r === 'epic' || r === 'legendary' ? 1 : 0);
    return {
      id: s.id ?? `p${i}`,
      name: s.name,
      isBot: s.isBot,
      away: false,
      color: PLAYER_COLORS[i % PLAYER_COLORS.length],
      nationId: s.nationId,
      hp: maxHp,
      maxHp,
      items: r === 'common' ? ['dome', 'ramen'] : [],
      shield: false,
      skipNext: false,
      alive: true,
      gold: START_GOLD,
      fate: 100,
      amnesia: [],
      oathbreaker: false,
      peeker: false,
      prophecy: s.prophecy,
      profile: s.profile,
      stats: { kills: 0, hits: 0, selfShots: 0, shotsFired: 0 },
      awayRound: 0,
      whisperRound: 0,
    };
  });
  const g: Game = {
    gameId: `g${Date.now().toString(36)}${Math.random().toString(36).slice(2, 6)}`,
    players,
    shells: [],
    spent: [],
    knowledge: {},
    round: 0,
    announced: { live: 0, blank: 0, quantum: 0 },
    actual: { live: 0, blank: 0, quantum: 0 },
    lied: false,
    vetThisRound: null,
    turn: randInt(0, players.length - 1),
    doubleCharge: false,
    truth: 100,
    shotCount: 0,
    treaties: [],
    grudges: opts.grudges ?? {},
    nemesis: {},
    ghostNudgeRound: 0,
    aggression: false,
    firedThisRound: [],
    shotsThisRound: 0,
    killsThisRound: 0,
    flags: { selfLive: false, treatyBroken: false, quantumKill: false, lastDeathNudged: false },
    deaths: [],
    forged: [],
    veterans: opts.veterans ?? [],
    whispers: [],
    narration: null,
    log: [],
    secrets: [],
    snapshot: null,
    winnerId: null,
    sharedWin: null,
    endingId: null,
    lastShot: null,
    seq: 0,
  };
  narrate(g, openingLine(g));
  log(g, `🎲 ${players[g.turn].name} won the coin toss and goes first.`, 'info');
  for (const [victim, killer] of Object.entries(g.grudges)) {
    const v = playerById(g, victim);
    const k = playerById(g, killer);
    if (v && k) log(g, `😈 ${v.name} remembers who killed them last time: ${k.name}. Their shots at ${k.name} ignore Iron Dome.`, 'info');
  }
  return startRound(g);
}

/** The narrator reads this device's save file. */
function openingLine(g: Game): string {
  const lines: string[] = [];
  for (const p of g.players) {
    const s = p.profile;
    if (!s || p.isBot) continue;
    if (s.peeks > 0) lines.push(`${p.name}. I know you peek. I remember everything.`);
    else if (s.oathsBroken > 0) lines.push(`Ah, ${p.name}. ${s.oathsBroken} broken oath${s.oathsBroken > 1 ? 's' : ''}. I keep receipts.`);
    else if (s.selfShots >= 5) lines.push(`${p.name}, you've pointed the cannon at yourself ${s.selfShots} times. Brave, or something else?`);
    else if (s.games >= 3 && s.wins === 0) lines.push(`${p.name}: ${s.games} wars, zero crowns. Maybe tonight.`);
    else if (s.wins >= 3) lines.push(`${p.name} has won ${s.wins} times. Somebody humble them.`);
    else if (s.games === 0) lines.push(`${p.name} is new. Fresh tea for the newcomer.`);
  }
  return lines.length ? pick(lines) : 'Sit, sit. The cannon is warm and so is the tea.';
}

function resetKnowledge(g: Game) {
  g.knowledge = Object.fromEntries(g.players.map(p => [p.id, g.shells.map(() => null)]));
}

function shiftKnowledge(g: Game) {
  for (const id of Object.keys(g.knowledge)) g.knowledge[id] = g.knowledge[id].slice(1);
}

/** Collapses a quantum shell at index i. Returns its resolved kind. */
function collapse(g: Game, i: number): Resolved {
  const s = g.shells[i];
  if (s.kind === 'quantum') s.kind = Math.random() < 0.5 ? 'live' : 'blank';
  return s.kind as Resolved;
}

/** Loads a fresh set of shells and hands out items and gold. Mutates & returns g. */
function startRound(g: Game): Game {
  g.round += 1;
  const [lo, hi] = g.round === 1 ? [2, 4] : g.round === 2 ? [3, 6] : [4, 8];
  const total = randInt(lo, hi);
  const live = randInt(1, total - 1);
  let shells: Shell[] = shuffle([
    ...Array.from({ length: live }, () => ({ kind: 'live' as const })),
    ...Array.from({ length: total - live }, () => ({ kind: 'blank' as const })),
  ]);

  // Schrödinger shells from round 2.
  let quantum = 0;
  if (g.round >= 2) {
    for (const s of shells) {
      if (quantum < 2 && Math.random() < 0.15) { s.kind = 'quantum'; quantum += 1; }
    }
  }
  const actual = {
    live: shells.filter(s => s.kind === 'live').length,
    blank: shells.filter(s => s.kind === 'blank').length,
    quantum,
  };

  // Veteran shells: a famous killer from past games returns.
  g.vetThisRound = null;
  const liveShell = shells.find(s => s.kind === 'live');
  if (g.round >= 2 && g.veterans.length && liveShell && Math.random() < 0.3) {
    liveShell.vet = pick(g.veterans);
    g.vetThisRound = liveShell.vet;
  }
  shells = shuffle(shells);

  // The narrator may lie about live vs blank, more often the lower her Truth.
  const announced = { ...actual };
  g.lied = false;
  if (actual.live > 0 && actual.blank > 0 && Math.random() * 100 >= g.truth) {
    if (Math.random() < 0.5) { announced.live += 1; announced.blank -= 1; } else { announced.live -= 1; announced.blank += 1; }
    g.lied = true;
  }

  g.shells = shells;
  g.spent = [];
  g.actual = actual;
  g.announced = announced;
  g.doubleCharge = false;
  g.aggression = false;
  g.firedThisRound = [];
  g.shotsThisRound = 0;
  g.killsThisRound = 0;
  resetKnowledge(g);

  for (const p of g.players) {
    if (!p.alive) continue;
    const count = itemsPerRound(p);
    for (let i = 0; i < count && p.items.length < MAX_ITEMS; i++) p.items.push(rollItem());
    if (g.round > 1) p.gold += GOLD_PER_ROUND;
  }

  const q = announced.quantum ? ` · ${announced.quantum} SCHRÖDINGER` : '';
  log(g, `🔄 Round ${g.round}: "${announced.live} LIVE · ${announced.blank} BLANK${q}," says Auntie.`, 'round');
  if (g.vetThisRound) narrate(g, `A veteran is in the chamber tonight: "${g.vetThisRound}". It remembers how to kill.`);
  else if (g.truth < 50) narrate(g, pick(['Trust me.', 'Would I lie to you?', 'Every word true. Probably.']));
  return g;
}

function endRound(g: Game): Game {
  if (g.lied) log(g, `🤥 Auntie lied last round. It was really ${g.actual.live} live, ${g.actual.blank} blank.`, 'narrator');
  if (g.killsThisRound === 0) g.truth = Math.min(100, g.truth + 5);
  // Hidden ending: from round 3 on, a full round where every survivor pulled the trigger,
  // nobody aimed at (or used an item on) a rival, and nobody died.
  const alive = alivePlayers(g);
  const everyoneFired = alive.every(p => g.firedThisRound.includes(p.id));
  if (g.round >= 3 && !g.aggression && g.killsThisRound === 0 && everyoneFired && alive.length >= 2) {
    narrate(g, 'A whole round, and not one of you aimed at another. ...Fine. Put it down. Tea is ready.');
    return finish(g, null, alivePlayers(g).map(p => p.id));
  }
  return startRound(g);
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

// ---------------------------------------------------------------- endings & prophecies

export function prophecyTrue(g: Game, p: { id: string; prophecy?: Prophecy }): boolean {
  const pr = p.prophecy;
  if (!pr) return false;
  switch (pr.kind) {
    case 'firstBlood': return g.deaths[0]?.id === pr.target;
    case 'survive': return g.winnerId === p.id || !!g.sharedWin?.includes(p.id);
    case 'selfLive': return g.flags.selfLive;
    case 'betrayal': return g.flags.treatyBroken;
    case 'quantumKill': return g.flags.quantumKill;
    case 'longWar': return g.round >= 5;
  }
}

function computeEnding(g: Game): string {
  if (g.sharedWin) return 'peace';
  const w = g.winnerId ? playerById(g, g.winnerId) : undefined;
  if (!w) return 'longwar';
  if (g.flags.lastDeathNudged) return 'dead';
  if (w.stats.kills >= g.players.length - 1 && g.players.length > 2) return 'conquest';
  if (w.oathbreaker) return 'oath';
  if (prophecyTrue(g, w)) return 'prophet';
  if (w.stats.hits === 0) return 'clean';
  if (w.hp === 1) return 'lastbreath';
  if (g.truth <= 20) return 'liar';
  return 'longwar';
}

function finish(g: Game, winnerId: string | null, shared: string[] | null = null): Game {
  g.winnerId = winnerId ?? shared?.[0] ?? null;
  g.sharedWin = shared;
  g.treaties = [];
  g.endingId = computeEnding(g);
  if (shared) log(g, `🍵 Peace. ${shared.map(id => nameOf(g, id)).join(', ')} share the table.`, 'win');
  else if (winnerId) log(g, `👑 ${nameOf(g, winnerId)} is the last nation standing!`, 'win');
  return g;
}

function checkWinner(g: Game): boolean {
  const alive = alivePlayers(g);
  if (alive.length <= 1) {
    finish(g, alive[0]?.id ?? null);
    return true;
  }
  return false;
}

// ---------------------------------------------------------------- treaties

function settleTreaties(g: Game) {
  g.treaties = g.treaties.filter(t => {
    const a = playerById(g, t.a)!;
    const b = playerById(g, t.b)!;
    if (t.status === 'pending') {
      if (!a.alive || !b.alive || g.shotCount > t.createdShot + 1) {
        log(g, `📜 ${b.name} never answered ${a.name}'s treaty. It lapses.`, 'treaty');
        return false;
      }
      return true;
    }
    if (!a.alive || !b.alive || g.shotCount >= t.expiresShot) {
      if (a.alive) a.gold += t.bond;
      if (b.alive) b.gold += t.bond;
      log(g, `📜 The treaty between ${a.name} and ${b.name} ends peacefully. Bonds returned.`, 'treaty');
      return false;
    }
    return true;
  });
}

// ---------------------------------------------------------------- validation

export function canUseItem(g: Game, item: ItemId, actorId = current(g).id): string | null {
  const me = playerById(g, actorId)!;
  if (g.winnerId) return 'Game over';
  switch (item) {
    case 'ramen': return me.hp >= me.maxHp ? 'Already at full HP' : null;
    case 'double': return g.doubleCharge ? 'Already charged' : null;
    case 'dome': return me.shield ? 'Dome already up' : null;
    case 'burner': return g.shells.length < 2 ? 'Only one shell left' : null;
    case 'reroll': return g.shells.length < 2 ? 'Nothing to shuffle' : null;
    case 'chrono':
      if (!g.snapshot) return 'Nothing to rewind yet';
      return me.amnesia.length >= 5 ? 'Nothing left to forget' : null;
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

/** Why `actorId` may not do `a` right now, or null if allowed. */
export function whyNot(g: Game, actorId: string, a: Action): string | null {
  const me = playerById(g, actorId);
  if (!me) return 'Not in this game';
  if (g.winnerId) return 'Game over';
  const myTurn = current(g).id === actorId && me.alive;
  switch (a.t) {
    case 'fire': {
      if (!myTurn) return 'Not your turn';
      return playerById(g, a.target)?.alive ? null : 'Invalid target';
    }
    case 'item': {
      if (!myTurn) return 'Not your turn';
      const item = me.items[a.slot];
      if (!item) return 'No such item';
      const reason = canUseItem(g, item, actorId);
      if (reason) return reason;
      if (ITEMS[item].target && !validTargets(g, item).some(p => p.id === a.target)) return 'Pick a target';
      return null;
    }
    case 'sell':
      if (!myTurn) return 'Not your turn';
      return me.fate - SELL_FATE < MIN_FATE ? 'No luck left to sell' : null;
    case 'buy':
      if (!myTurn) return 'Not your turn';
      if (me.items.length >= MAX_ITEMS) return 'Your bag is full';
      return me.gold < BUY_COST ? `Needs ${BUY_COST} gold` : null;
    case 'propose': {
      if (!myTurn) return 'Not your turn';
      const t = playerById(g, a.target);
      if (!t?.alive || t.id === me.id) return 'Invalid target';
      if (!BOND_OPTIONS.includes(a.bond) || !TREATY_TURNS.includes(a.turns)) return 'Invalid terms';
      if (g.treaties.some(x => x.a === me.id && x.status === 'pending')) return 'You already have an offer out';
      if (g.treaties.some(x => (x.a === me.id && x.b === t.id) || (x.a === t.id && x.b === me.id))) return 'Already have a treaty';
      if (me.gold < a.bond) return 'Not enough gold for the bond';
      if (t.gold < a.bond) return `${t.name} can't afford that bond`;
      return null;
    }
    case 'answer': {
      const t = g.treaties.find(x => x.id === a.treatyId);
      if (!t || t.status !== 'pending' || t.b !== actorId) return 'No such offer';
      if (a.accept) {
        const prop = playerById(g, t.a)!;
        if (me.gold < t.bond || prop.gold < t.bond) return 'Someone can no longer afford the bond';
      }
      return null;
    }
    case 'whisper':
      if (me.alive) return 'Only ghosts whisper';
      if (me.whisperRound === g.round) return 'One whisper per round';
      if (!WHISPER_EMOJI.includes(a.emoji)) return 'Unknown whisper';
      return playerById(g, a.to)?.alive ? null : 'Invalid target';
    case 'nudge':
      if (me.alive) return 'Only ghosts can nudge';
      if (g.ghostNudgeRound === g.round) return 'The dead already nudged this round';
      return g.shells.length < 2 ? 'Nothing to nudge' : null;
    case 'away':
      if (!me.alive) return 'Ghosts may look away';
      return me.awayRound === g.round ? 'Already caught this round' : null;
    case 'peek':
      if (!me.alive) return 'Ghosts may peek';
      return me.peeker ? 'Already caught' : null;
  }
}

// ---------------------------------------------------------------- actions

export function applyAction(state: Game, actorId: string, a: Action): Game {
  if (whyNot(state, actorId, a)) return state;
  switch (a.t) {
    case 'fire': return fire(state, a.target);
    case 'item': return useItem(state, a.slot, a.target);
  }
  const g = clone(state);
  const me = playerById(g, actorId)!;
  switch (a.t) {
    case 'sell':
      me.fate -= SELL_FATE;
      me.gold += SELL_GOLD;
      log(g, `🪙 ${me.name} sold a slice of their luck for ${SELL_GOLD} gold (Fate ${me.fate}%).`, 'item');
      if (me.fate <= 50) narrate(g, `Careful, ${me.name}. Luck is a loan, and I collect.`);
      break;
    case 'buy': {
      me.gold -= BUY_COST;
      const item = rollItem();
      me.items.push(item);
      log(g, `🏪 ${me.name} bought something from the black market.`, 'item');
      g.seq += 1;
      g.secrets = [...g.secrets.slice(-20), { seq: g.seq, playerId: me.id, text: `Black market: you got ${ITEMS[item].emoji} ${ITEMS[item].name}`, shell: null }];
      break;
    }
    case 'propose': {
      const t = playerById(g, a.target)!;
      g.seq += 1;
      g.treaties.push({ id: `t${g.seq}`, a: me.id, b: t.id, bond: a.bond, turns: a.turns, status: 'pending', createdShot: g.shotCount, expiresShot: 0 });
      log(g, `📜 ${me.name} offers ${t.name} a treaty: no shots at each other for ${a.turns} shots, ${a.bond} gold bond each.`, 'treaty');
      break;
    }
    case 'answer': {
      const t = g.treaties.find(x => x.id === a.treatyId)!;
      const prop = playerById(g, t.a)!;
      if (a.accept) {
        prop.gold -= t.bond;
        me.gold -= t.bond;
        t.status = 'active';
        t.expiresShot = g.shotCount + t.turns;
        log(g, `🤝 ${me.name} signs ${prop.name}'s treaty. Bonds locked.`, 'treaty');
      } else {
        g.treaties = g.treaties.filter(x => x.id !== t.id);
        log(g, `✋ ${me.name} refuses ${prop.name}'s treaty.`, 'treaty');
      }
      break;
    }
    case 'whisper': {
      me.whisperRound = g.round;
      g.seq += 1;
      g.whispers = [...g.whispers.slice(-10), { seq: g.seq, to: a.to, emoji: a.emoji }];
      log(g, `👻 A ghost whispers ${a.emoji} to ${nameOf(g, a.to)}.`, 'ghost');
      break;
    }
    case 'nudge': {
      g.ghostNudgeRound = g.round;
      const j = randInt(1, g.shells.length - 1);
      [g.shells[0], g.shells[j]] = [g.shells[j], g.shells[0]];
      for (const id of Object.keys(g.knowledge)) { g.knowledge[id][0] = null; g.knowledge[id][j] = null; }
      log(g, `👻 Something cold brushes the cannon. The dead have nudged the shells.`, 'ghost');
      break;
    }
    case 'away': {
      me.awayRound = g.round;
      me.fate = Math.max(MIN_FATE, me.fate - 10);
      if (g.shells.length > 1) { g.shells = shuffle(g.shells); resetKnowledge(g); }
      narrate(g, `${me.name} looked away. I tidied the table while you were gone. Everyone's intel is gone. Thank ${me.name}.`);
      break;
    }
    case 'peek': {
      me.peeker = true;
      me.fate = Math.max(MIN_FATE, me.fate - 20);
      g.truth = Math.max(0, g.truth - 20);
      narrate(g, `I saw that, ${me.name}. Opening my insides to look at the shells? Your luck is mine now.`);
      break;
    }
  }
  return g;
}

function fire(state: Game, targetId: string): Game {
  const g = clone(state);
  g.snapshot = { ...clone(state), snapshot: null, log: [], secrets: [], whispers: [] };
  const shooter = current(g);
  const target = playerById(g, targetId)!;
  const self = target.id === shooter.id;

  const shell = g.shells[0];
  const wasQuantum = shell.kind === 'quantum';
  let kind = collapse(g, 0);
  g.shells = g.shells.slice(1);
  shiftKnowledge(g);

  // Sold luck comes due: blanks fired at you can turn live.
  let fated = false;
  if (kind === 'blank' && target.fate < 100 && Math.random() < (100 - target.fate) / 200) {
    kind = 'live';
    fated = true;
  }
  g.spent.push({ kind, quantum: wasQuantum, vet: shell.vet });
  g.shotCount += 1;
  g.shotsThisRound += 1;
  shooter.stats.shotsFired += 1;
  if (self) shooter.stats.selfShots += 1;
  if (!self) g.aggression = true;
  if (!g.firedThisRound.includes(shooter.id)) g.firedThisRound.push(shooter.id);

  // Treaty betrayal.
  let betrayal = false;
  const treaty = self ? undefined : activeTreaty(g, shooter.id, target.id);
  if (treaty) {
    betrayal = true;
    shooter.oathbreaker = true;
    target.gold += treaty.bond * 2;
    g.treaties = g.treaties.filter(t => t.id !== treaty.id);
    g.flags.treatyBroken = true;
    g.truth = Math.max(0, g.truth - 15);
    narrate(g, `${shooter.name} has broken their oath to ${target.name}. Both bonds go to the betrayed.`);
  }

  if (wasQuantum) log(g, `🌀 The Schrödinger shell collapses… ${kind.toUpperCase()}.`, 'info');
  if (fated) log(g, `🪙 Fate collects its debt from ${target.name}. The blank turns live.`, 'narrator');

  let damage = 0;
  let blocked = false;
  if (kind === 'live') {
    damage = (g.doubleCharge ? 2 : 1) + (shell.vet ? 1 : 0);
    const grudge = g.grudges[shooter.id] === target.id;
    if (target.shield && !grudge) {
      blocked = true;
      target.shield = false;
      log(g, `🛡️ BANG! ${target.name}'s Iron Dome absorbed ${shooter.name}'s shot.`, 'item');
      damage = 0;
    } else {
      if (target.shield && grudge) {
        target.shield = false;
        log(g, `😈 ${shooter.name}'s grudge punches straight through ${target.name}'s Iron Dome.`, 'item');
      }
      target.hp = Math.max(0, target.hp - damage);
      if (!self) shooter.stats.hits += 1;
      if (self) g.flags.selfLive = true;
      const vet = shell.vet ? ` "${shell.vet}" bites deep.` : '';
      log(g, `💥 BANG! ${shooter.name} shot ${self ? 'themself' : target.name} for ${damage}.${vet}`, 'hit');
    }
  } else {
    log(g, `💨 *click* ${shooter.name} fired a blank at ${self ? 'themself' : target.name}.`, 'miss');
  }
  g.doubleCharge = false;
  g.seq += 1;
  g.lastShot = { seq: g.seq, shooterId: shooter.id, targetId: target.id, shell: kind, damage, blocked, quantum: wasQuantum, fated, vet: shell.vet, betrayal };

  if (target.hp <= 0 && target.alive) {
    target.alive = false;
    target.items = [];
    target.shield = false;
    target.skipNext = false;
    g.killsThisRound += 1;
    g.truth = Math.max(0, g.truth - 10);
    g.deaths.push({ id: target.id, by: self ? null : shooter.id, round: g.round, quantum: wasQuantum });
    g.flags.lastDeathNudged = g.ghostNudgeRound === g.round;
    if (wasQuantum) g.flags.quantumKill = true;
    if (!self) { g.nemesis[target.id] = shooter.id; shooter.stats.kills += 1; }
    const name = shell.vet ?? shellName();
    g.forged.push({
      name,
      killer: shooter.name,
      victim: target.name,
      killerFlag: nationById(shooter.nationId).flag,
      victimFlag: nationById(target.nationId).flag,
      quantum: wasQuantum,
      at: Date.now(),
    });
    log(g, `☠️ ${target.name} has been wiped off the map. The shell is named "${name}".`, 'death');
    if (alivePlayers(g).length > 1) log(g, `👻 ${target.name} rises as a ghost.`, 'ghost');
  }
  settleTreaties(g);
  if (checkWinner(g)) return g;

  const keepsTurn = self && kind === 'blank';
  if (!keepsTurn || !shooter.alive) advance(g);
  if (g.shells.length === 0) return endRound(g);
  return g;
}

function useItem(state: Game, slot: number, targetId?: string): Game {
  const g = clone(state);
  const me = current(g);
  const item = me.items[slot];
  me.items.splice(slot, 1);
  const target = targetId ? playerById(g, targetId) : undefined;
  const secret = (text: string, shell: Resolved | null) => {
    g.seq += 1;
    g.secrets = [...g.secrets.slice(-20), { seq: g.seq, playerId: me.id, text, shell }];
  };

  switch (item) {
    case 'ramen':
      me.hp = Math.min(me.maxHp, me.hp + 1);
      log(g, `🍜 ${me.name} slurped some ramen (+1 HP).`, 'item');
      break;
    case 'spyglass': {
      const wasQ = g.shells[0].kind === 'quantum';
      const kind = collapse(g, 0);
      g.knowledge[me.id][0] = kind;
      log(g, `🔭 ${me.name} peeks into the chamber…`, 'item');
      secret(wasQ ? 'You looked at a Schrödinger shell, and it chose' : 'The loaded shell is', kind);
      break;
    }
    case 'eject': {
      const shell = g.shells[0];
      const wasQ = shell.kind === 'quantum';
      const kind = collapse(g, 0);
      g.shells = g.shells.slice(1);
      g.spent.push({ kind, quantum: wasQ, vet: shell.vet });
      shiftKnowledge(g);
      log(g, `⏏️ ${me.name} ejected a ${wasQ ? 'Schrödinger shell that collapsed ' : ''}${kind.toUpperCase()} shell${shell.vet ? ` ("${shell.vet}")` : ''}.`, 'item');
      if (g.shells.length === 0) return endRound(g);
      break;
    }
    case 'inverter': {
      const s = g.shells[0];
      if (s.kind === 'quantum') {
        log(g, `🔁 ${me.name} tried to invert a Schrödinger shell. It stays undecided.`, 'item');
        break;
      }
      s.kind = s.kind === 'live' ? 'blank' : 'live';
      if (s.kind === 'blank') delete s.vet;
      for (const id of Object.keys(g.knowledge)) {
        const k = g.knowledge[id][0];
        if (k) g.knowledge[id][0] = k === 'live' ? 'blank' : 'live';
      }
      log(g, `🔁 ${me.name} inverted the loaded shell.`, 'item');
      break;
    }
    case 'sanctions':
      g.aggression = true;
      target!.skipNext = true;
      log(g, `⛓️ ${me.name} slapped sanctions on ${target!.name}.`, 'item');
      break;
    case 'burner': {
      const idx = randInt(1, g.shells.length - 1);
      const kind = collapse(g, idx);
      g.knowledge[me.id][idx] = kind;
      log(g, `📱 ${me.name} gets a mysterious phone call…`, 'item');
      secret(`Shell #${idx + 1} from now is`, kind);
      break;
    }
    case 'double':
      g.doubleCharge = true;
      log(g, `💥 ${me.name} double-charged the cannon. Next shot deals 2!`, 'item');
      break;
    case 'spy': {
      g.aggression = true;
      const t = target!;
      const [stolen] = t.items.splice(randInt(0, t.items.length - 1), 1);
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
      g.truth = Math.max(0, g.truth - 15);
      log(g, `🎲 ${me.name} rerolled fate. The remaining shells are reshuffled!`, 'item');
      narrate(g, 'I arranged those so nicely. Remember that I remember.');
      break;
    case 'chrono':
      return rewind(state, g, me.id);
  }
  return g;
}

/** Restores the state from before the last shot. The user permanently forgets part of their screen. */
function rewind(original: Game, after: Game, actorId: string): Game {
  const snap = clone(original.snapshot!);
  const before = playerById(original, actorId)!;
  const options = (Object.keys(AMNESIA_LABEL) as Amnesia[]).filter(a => !before.amnesia.includes(a));
  const forgotten = pick(options);
  for (const p of snap.players) {
    const now = playerById(after, p.id)!;
    p.away = now.away;
    p.isBot = now.isBot;
    p.peeker = now.peeker;
    p.oathbreaker = now.oathbreaker;
    p.amnesia = now.amnesia;
  }
  const me = playerById(snap, actorId)!;
  const slot = me.items.indexOf('chrono');
  if (slot >= 0) me.items.splice(slot, 1);
  me.amnesia = [...before.amnesia, forgotten];
  snap.log = after.log;
  snap.seq = after.seq;
  snap.secrets = after.secrets;
  snap.whispers = after.whispers;
  snap.snapshot = null;
  snap.lastShot = null;
  snap.truth = Math.max(0, after.truth - 20);
  log(snap, `⏳ ${me.name} shattered a Chronoshard. Time runs backwards to before the last shot.`, 'item');
  narrate(snap, `Time has a price, ${me.name}. You have forgotten ${AMNESIA_LABEL[forgotten]}. Forever.`);
  return snap;
}

// ---------------------------------------------------------------- odds & CPU

/** Odds the loaded shell is live, from public info + this player's private intel. */
export function liveOdds(g: Game, playerId: string): number {
  const k = g.knowledge[playerId] ?? [];
  if (k[0]) return k[0] === 'live' ? 1 : 0;
  let live = g.shells.filter(s => s.kind === 'live').length + g.shells.filter(s => s.kind === 'quantum').length * 0.5;
  let total = g.shells.length;
  k.forEach((s, i) => {
    if (i > 0 && s) { total -= 1; live -= s === 'live' ? 1 : 0; }
  });
  return total > 0 ? Math.max(0, live) / total : 0;
}

/** Simple, readable CPU brain. Always returns an action that changes state. */
export function botDecide(g: Game): Action {
  const me = current(g);
  const rivals = alivePlayers(g).filter(p => p.id !== me.id);
  const has = (id: ItemId) => me.items.indexOf(id);
  const usable = (id: ItemId) => has(id) >= 0 && !canUseItem(g, id);
  const peaceful = (p: Player) => !!activeTreaty(g, me.id, p.id);
  const targets = rivals.filter(p => !peaceful(p));
  const pool = targets.length ? targets : rivals;
  const weakest = [...pool].sort((a, b) => a.hp - b.hp || Math.random() - 0.5)[0];
  const strongest = [...rivals].sort((a, b) => b.hp - a.hp || Math.random() - 0.5)[0];
  const item = (id: ItemId, target?: string): Action => ({ t: 'item', slot: has(id), target });

  if (usable('ramen') && me.hp < me.maxHp) return item('ramen');
  if (usable('dome') && me.hp <= 2) return item('dome');
  if (me.gold >= BUY_COST && me.items.length < 3 && !whyNot(g, me.id, { t: 'buy' })) return { t: 'buy' };
  if (me.gold < 2 && me.fate >= 80 && Math.random() < 0.3) return { t: 'sell' };
  if (usable('spy')) {
    const richest = validTargets(g, 'spy').sort((a, b) => b.items.length - a.items.length)[0];
    if (richest && richest.items.length >= 2) return item('spy', richest.id);
  }
  const known = g.knowledge[me.id]?.[0];
  if (!known && usable('spyglass')) return item('spyglass');

  const odds = liveOdds(g, me.id);
  if (!known && odds > 0.35 && odds < 0.65 && usable('eject')) return item('eject');
  if (odds === 0 && usable('inverter') && g.shells[0]?.kind !== 'quantum') return item('inverter');

  if (odds >= 0.5) {
    if (usable('double')) return item('double');
    if (usable('sanctions') && strongest && !strongest.skipNext) return item('sanctions', strongest.id);
    return { t: 'fire', target: weakest.id };
  }
  // CPUs get restless in quiet rounds: the hidden peace ending should take human intent.
  if (g.round >= 3 && !g.aggression && odds > 0.15) return { t: 'fire', target: weakest.id };
  return { t: 'fire', target: me.id };
}

/** Pending treaties addressed to CPU-controlled players, with the CPU's answer. */
export function botAnswers(g: Game): { actor: string; action: Action }[] {
  return g.treaties
    .filter(t => t.status === 'pending' && isCpuControlled(playerById(g, t.b)!))
    .map(t => ({ actor: t.b, action: { t: 'answer', treatyId: t.id, accept: Math.random() < 0.6 } as Action }))
    .map(x => (whyNot(g, x.actor, x.action) ? { ...x, action: { ...x.action, accept: false } as Action } : x));
}

export function botProphecy(players: { id: string }[], selfId: string): Prophecy {
  const kinds: Prophecy['kind'][] = ['firstBlood', 'survive', 'selfLive', 'betrayal', 'quantumKill', 'longWar'];
  const kind = pick(kinds);
  if (kind === 'firstBlood') {
    const others = players.filter(p => p.id !== selfId);
    return { kind, target: pick(others).id };
  }
  return { kind };
}
