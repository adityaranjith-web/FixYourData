export type Rarity = 'common' | 'rare' | 'epic' | 'legendary';

export interface Nation {
  id: string;
  name: string;
  flag: string;
  rarity: Rarity;
}

export type ItemId =
  | 'ramen' | 'spyglass' | 'eject' | 'inverter' | 'sanctions'
  | 'burner' | 'double' | 'spy' | 'dome' | 'reroll' | 'chrono';

export interface ItemDef {
  id: ItemId;
  name: string;
  emoji: string;
  rarity: Rarity;
  desc: string;
  target?: 'other';
}

/** A quantum (Schrödinger) shell is neither live nor blank until it is fired or observed. */
export type ShellKind = 'live' | 'blank' | 'quantum';
export type Resolved = 'live' | 'blank';

export interface Shell {
  kind: ShellKind;
  /** Name of a veteran shell (a shell that killed someone in an earlier game). Always live, +1 damage. */
  vet?: string;
}

export interface SpentShell {
  kind: Resolved;
  quantum: boolean;
  vet?: string;
}

/** UI elements a player can permanently forget by using a Chronoshard. */
export type Amnesia = 'announce' | 'spent' | 'log' | 'hp' | 'items';

export type ProphecyKind = 'firstBlood' | 'survive' | 'selfLive' | 'betrayal' | 'quantumKill' | 'longWar';

export interface Prophecy {
  kind: ProphecyKind;
  /** Player id, for prophecies about a specific player. */
  target?: string;
}

/** Stats this device remembers about a player name. The narrator quotes them. */
export interface ProfileStats {
  games: number;
  wins: number;
  selfShots: number;
  deaths: number;
  oathsBroken: number;
  peeks: number;
}

export interface PlayerStats {
  kills: number;
  hits: number; // live hits on rivals
  selfShots: number;
  shotsFired: number;
}

export interface Player {
  id: string;
  name: string;
  isBot: boolean;
  /** Disconnected human: the host's CPU plays for them until they return. */
  away: boolean;
  color: string;
  nationId: string;
  hp: number;
  maxHp: number;
  items: ItemId[];
  shield: boolean;
  skipNext: boolean;
  alive: boolean;
  gold: number;
  /** 100 = untouched luck. Blanks fired at you can turn live with chance (100 - fate) / 200. */
  fate: number;
  amnesia: Amnesia[];
  oathbreaker: boolean;
  peeker: boolean;
  prophecy?: Prophecy;
  profile?: ProfileStats;
  stats: PlayerStats;
  awayRound: number;
  whisperRound: number;
}

export type LogTone = 'hit' | 'miss' | 'item' | 'info' | 'death' | 'win' | 'round' | 'narrator' | 'ghost' | 'treaty';

export interface LogEntry {
  id: number;
  text: string;
  tone: LogTone;
}

export interface ShotEvent {
  seq: number;
  shooterId: string;
  targetId: string;
  shell: Resolved;
  damage: number;
  blocked: boolean;
  quantum: boolean;
  fated: boolean;
  vet?: string;
  betrayal: boolean;
}

export interface Secret {
  seq: number;
  playerId: string;
  text: string;
  shell: Resolved | null;
}

export interface Treaty {
  id: string;
  a: string; // proposer
  b: string; // target
  bond: number;
  turns: number;
  status: 'pending' | 'active';
  createdShot: number;
  expiresShot: number;
}

export interface Whisper {
  seq: number;
  to: string;
  emoji: string;
}

export interface Death {
  id: string;
  by: string | null;
  round: number;
  quantum: boolean;
}

/** A shell that killed someone. Saved on devices and can return in later games as a veteran. */
export interface NamedShell {
  name: string;
  killer: string;
  victim: string;
  killerFlag: string;
  victimFlag: string;
  quantum: boolean;
  at: number;
}

export interface Game {
  gameId: string;
  players: Player[];
  shells: Shell[];
  spent: SpentShell[];
  /** knowledge[playerId][i] = what that player privately knows about shells[i] */
  knowledge: Record<string, (Resolved | null)[]>;
  round: number;
  /** What the narrator SAID was loaded. Might be a lie. */
  announced: { live: number; blank: number; quantum: number };
  actual: { live: number; blank: number; quantum: number };
  lied: boolean;
  vetThisRound: string | null;
  turn: number;
  doubleCharge: boolean;
  /** Narrator honesty 0-100. Lower = more likely the announced counts are lies. */
  truth: number;
  shotCount: number;
  treaties: Treaty[];
  /** victimId -> killerId from the previous game. Your shots at your nemesis ignore Iron Dome. */
  grudges: Record<string, string>;
  /** victimId -> killerId in this game (becomes next game's grudges). */
  nemesis: Record<string, string>;
  ghostNudgeRound: number;
  aggression: boolean;
  /** Players who pulled the trigger this round (for the hidden peace ending). */
  firedThisRound: string[];
  shotsThisRound: number;
  killsThisRound: number;
  flags: { selfLive: boolean; treatyBroken: boolean; quantumKill: boolean; lastDeathNudged: boolean };
  deaths: Death[];
  forged: NamedShell[];
  veterans: string[];
  whispers: Whisper[];
  narration: { seq: number; text: string } | null;
  log: LogEntry[];
  secrets: Secret[];
  snapshot: Game | null;
  winnerId: string | null;
  sharedWin: string[] | null;
  endingId: string | null;
  lastShot: ShotEvent | null;
  seq: number;
}

export interface SeatSetup {
  id?: string;
  name: string;
  isBot: boolean;
  nationId: string;
  prophecy?: Prophecy;
  profile?: ProfileStats;
}

export type Action =
  | { t: 'fire'; target: string }
  | { t: 'item'; slot: number; target?: string }
  | { t: 'sell' }
  | { t: 'buy' }
  | { t: 'propose'; target: string; bond: number; turns: number }
  | { t: 'answer'; treatyId: string; accept: boolean }
  | { t: 'whisper'; to: string; emoji: string }
  | { t: 'nudge' }
  | { t: 'away' }
  | { t: 'peek' };
