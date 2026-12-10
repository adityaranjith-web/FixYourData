export type Rarity = 'common' | 'rare' | 'epic' | 'legendary';

export interface Nation {
  id: string;
  name: string;
  flag: string;
  rarity: Rarity;
}

export type ItemId =
  | 'ramen' | 'spyglass' | 'eject' | 'inverter' | 'sanctions'
  | 'burner' | 'double' | 'spy' | 'dome' | 'reroll';

export interface ItemDef {
  id: ItemId;
  name: string;
  emoji: string;
  rarity: Rarity;
  desc: string;
  target?: 'other';
}

export type Shell = 'live' | 'blank';

export interface Player {
  id: string;
  name: string;
  isBot: boolean;
  color: string;
  nationId: string;
  hp: number;
  maxHp: number;
  items: ItemId[];
  shield: boolean;
  skipNext: boolean;
  alive: boolean;
}

export type LogTone = 'hit' | 'miss' | 'item' | 'info' | 'death' | 'win' | 'round';

export interface LogEntry {
  id: number;
  text: string;
  tone: LogTone;
}

export interface ShotEvent {
  seq: number;
  shooterId: string;
  targetId: string;
  shell: Shell;
  damage: number;
  blocked: boolean;
}

export interface Secret {
  seq: number;
  playerId: string;
  text: string;
  shell: Shell | null;
}

export interface Game {
  players: Player[];
  shells: Shell[];
  spent: Shell[];
  /** knowledge[playerId][i] = what that player privately knows about shells[i] */
  knowledge: Record<string, (Shell | null)[]>;
  round: number;
  roundLive: number;
  roundBlank: number;
  turn: number; // index into players
  doubleCharge: boolean;
  log: LogEntry[];
  winnerId: string | null;
  lastShot: ShotEvent | null;
  secret: Secret | null;
  seq: number;
}

export interface SeatSetup {
  name: string;
  isBot: boolean;
  nationId: string;
}
