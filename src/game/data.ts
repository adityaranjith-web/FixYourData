import type { Amnesia, ItemDef, ItemId, Nation, ProphecyKind, Rarity } from './types';

const n = (id: string, name: string, flag: string, rarity: Rarity): Nation => ({ id, name, flag, rarity });

export const NATIONS: Nation[] = [
  // Legendary
  n('china', 'China', '🇨🇳', 'legendary'),
  n('india', 'India', '🇮🇳', 'legendary'),
  n('japan', 'Japan', '🇯🇵', 'legendary'),
  n('russia', 'Russia', '🇷🇺', 'legendary'),
  // Epic
  n('south-korea', 'South Korea', '🇰🇷', 'epic'),
  n('turkey', 'Turkey', '🇹🇷', 'epic'),
  n('iran', 'Iran', '🇮🇷', 'epic'),
  n('saudi-arabia', 'Saudi Arabia', '🇸🇦', 'epic'),
  n('indonesia', 'Indonesia', '🇮🇩', 'epic'),
  n('pakistan', 'Pakistan', '🇵🇰', 'epic'),
  n('israel', 'Israel', '🇮🇱', 'epic'),
  n('mongolia', 'Mongolia', '🇲🇳', 'epic'),
  // Rare
  n('vietnam', 'Vietnam', '🇻🇳', 'rare'),
  n('thailand', 'Thailand', '🇹🇭', 'rare'),
  n('philippines', 'Philippines', '🇵🇭', 'rare'),
  n('malaysia', 'Malaysia', '🇲🇾', 'rare'),
  n('singapore', 'Singapore', '🇸🇬', 'rare'),
  n('kazakhstan', 'Kazakhstan', '🇰🇿', 'rare'),
  n('uae', 'UAE', '🇦🇪', 'rare'),
  n('taiwan', 'Taiwan', '🇹🇼', 'rare'),
  n('north-korea', 'North Korea', '🇰🇵', 'rare'),
  n('bangladesh', 'Bangladesh', '🇧🇩', 'rare'),
  n('iraq', 'Iraq', '🇮🇶', 'rare'),
  n('uzbekistan', 'Uzbekistan', '🇺🇿', 'rare'),
  n('qatar', 'Qatar', '🇶🇦', 'rare'),
  n('afghanistan', 'Afghanistan', '🇦🇫', 'rare'),
  // Common
  n('armenia', 'Armenia', '🇦🇲', 'common'),
  n('azerbaijan', 'Azerbaijan', '🇦🇿', 'common'),
  n('bahrain', 'Bahrain', '🇧🇭', 'common'),
  n('bhutan', 'Bhutan', '🇧🇹', 'common'),
  n('brunei', 'Brunei', '🇧🇳', 'common'),
  n('cambodia', 'Cambodia', '🇰🇭', 'common'),
  n('cyprus', 'Cyprus', '🇨🇾', 'common'),
  n('georgia', 'Georgia', '🇬🇪', 'common'),
  n('jordan', 'Jordan', '🇯🇴', 'common'),
  n('kuwait', 'Kuwait', '🇰🇼', 'common'),
  n('kyrgyzstan', 'Kyrgyzstan', '🇰🇬', 'common'),
  n('laos', 'Laos', '🇱🇦', 'common'),
  n('lebanon', 'Lebanon', '🇱🇧', 'common'),
  n('maldives', 'Maldives', '🇲🇻', 'common'),
  n('myanmar', 'Myanmar', '🇲🇲', 'common'),
  n('nepal', 'Nepal', '🇳🇵', 'common'),
  n('oman', 'Oman', '🇴🇲', 'common'),
  n('palestine', 'Palestine', '🇵🇸', 'common'),
  n('sri-lanka', 'Sri Lanka', '🇱🇰', 'common'),
  n('syria', 'Syria', '🇸🇾', 'common'),
  n('tajikistan', 'Tajikistan', '🇹🇯', 'common'),
  n('timor-leste', 'Timor-Leste', '🇹🇱', 'common'),
  n('turkmenistan', 'Turkmenistan', '🇹🇲', 'common'),
  n('yemen', 'Yemen', '🇾🇪', 'common'),
];

export const nationById = (id: string) => NATIONS.find(x => x.id === id)!;

export const RARITY_RATES: Record<Rarity, number> = { common: 58, rare: 30, epic: 10, legendary: 2 };

/** `text` is for dark wood, `ink` for parchment. */
export const RARITY_STYLE: Record<Rarity, { label: string; text: string; ink: string; ring: string; glow: string; bg: string; ribbon: string }> = {
  common: { label: 'Common', text: 'text-bone/70', ink: 'text-faded', ring: 'border-[#8a6f48]', glow: '', bg: '', ribbon: '#7a6a52' },
  rare: { label: 'Rare', text: 'text-[#8fb3c9]', ink: 'text-[#2f5a74]', ring: 'border-[#3f6f8c]', glow: 'shadow-[0_0_22px_rgba(79,143,176,0.35)]', bg: '', ribbon: '#3f6f8c' },
  epic: { label: 'Epic', text: 'text-[#c4a0d4]', ink: 'text-[#5e3570]', ring: 'border-[#6e4282]', glow: 'shadow-[0_0_28px_rgba(156,111,176,0.45)]', bg: '', ribbon: '#6e4282' },
  legendary: { label: 'Legendary', text: 'text-candle', ink: 'text-[#8a5a12]', ring: 'border-[#c08a2c]', glow: 'shadow-[0_0_36px_rgba(240,169,72,0.6)]', bg: '', ribbon: '#b07a1c' },
};

export const RARITY_PERK: Record<Rarity, string> = {
  common: 'Underdog: starts with a free 🛡️ Iron Dome + 🍜 Ramen',
  rare: 'Supply Lines: +1 item every round',
  epic: 'Fortified: +1 max HP',
  legendary: 'Superpower: +1 max HP and +1 item every round',
};

export const ITEMS: Record<ItemId, ItemDef> = {
  ramen: { id: 'ramen', name: 'Ramen', emoji: '🍜', rarity: 'common', desc: 'Heal 1 HP.' },
  spyglass: { id: 'spyglass', name: 'Spyglass', emoji: '🔭', rarity: 'common', desc: 'Secretly look at the loaded shell.' },
  eject: { id: 'eject', name: 'Eject', emoji: '⏏️', rarity: 'common', desc: 'Eject the loaded shell. Everyone sees what it was.' },
  inverter: { id: 'inverter', name: 'Inverter', emoji: '🔁', rarity: 'rare', desc: 'Flip the loaded shell: live ↔ blank.' },
  sanctions: { id: 'sanctions', name: 'Sanctions', emoji: '⛓️', rarity: 'rare', desc: 'A rival skips their next turn.', target: 'other' },
  burner: { id: 'burner', name: 'Burner Phone', emoji: '📱', rarity: 'rare', desc: 'Secretly learn one future shell.' },
  double: { id: 'double', name: 'Double Charge', emoji: '💥', rarity: 'epic', desc: 'Your next shot deals 2 damage.' },
  spy: { id: 'spy', name: 'Spy', emoji: '🕵️', rarity: 'epic', desc: 'Steal a random item from a rival.', target: 'other' },
  dome: { id: 'dome', name: 'Iron Dome', emoji: '🛡️', rarity: 'legendary', desc: 'Block the next live hit on you.' },
  reroll: { id: 'reroll', name: 'Fate Reroll', emoji: '🎲', rarity: 'legendary', desc: 'Shuffle all remaining shells. Wipes everyone’s intel. Auntie hates it.' },
  chrono: { id: 'chrono', name: 'Chronoshard', emoji: '⏳', rarity: 'legendary', desc: 'Rewind time to before the last shot. You forget something forever.' },
};

export const ITEM_RATES: Record<Rarity, number> = { common: 50, rare: 30, epic: 15, legendary: 5 };

export const PLAYER_COLORS = ['#d0604c', '#5d9cc0', '#9cb45a', '#e0b04a', '#a983c0', '#d98a4e'];

export const BOT_NAMES = ['Bot Khan', 'Bot Sakura', 'Bot Raja', 'Bot Mei', 'Bot Arash', 'Bot Dara'];

// ---------- Narrator ----------
export const NARRATOR = { name: 'Auntie Fate', emoji: '🏮' };

// ---------- Economy ----------
export const START_GOLD = 3;
export const GOLD_PER_ROUND = 2;
export const SELL_FATE = 10;
export const SELL_GOLD = 3;
export const MIN_FATE = 20;
export const BUY_COST = 4;
export const BOND_OPTIONS = [2, 4];
export const TREATY_TURNS = [3, 5];

// ---------- Ghosts ----------
export const WHISPER_EMOJI = ['💀', '😇', '🔥', '🙈', '🤫', '👀', '🐍', '❤️'];

// ---------- Amnesia ----------
export const AMNESIA_LABEL: Record<Amnesia, string> = {
  announce: 'how many live and blank shells were loaded',
  spent: 'the spent shells',
  log: 'the war log',
  hp: "your rivals' health",
  items: "your rivals' items",
};

// ---------- Prophecies ----------
export const PROPHECIES: Record<ProphecyKind, { title: string; emoji: string; needsTarget?: boolean; text: (target?: string) => string }> = {
  firstBlood: { title: 'First Blood', emoji: '🩸', needsTarget: true, text: t => `${t ?? 'Someone'} falls first.` },
  survive: { title: 'Crown', emoji: '👑', text: () => 'I will be standing at the end.' },
  selfLive: { title: 'Folly', emoji: '🤡', text: () => 'Someone shoots themself with a live shell.' },
  betrayal: { title: 'Betrayal', emoji: '🗡️', text: () => 'A treaty will be broken.' },
  quantumKill: { title: 'Uncertainty', emoji: '🌀', text: () => 'A Schrödinger shell kills someone.' },
  longWar: { title: 'The Long War', emoji: '⏳', text: () => 'The war lasts until round 5.' },
};

// ---------- Endings ----------
export interface EndingDef { id: string; title: string; text: string; hidden?: boolean }
export const ENDINGS: EndingDef[] = [
  { id: 'conquest', title: 'The Unbroken Banner', text: 'One nation fired every fatal shot. The map is a single colour now.' },
  { id: 'oath', title: 'The Oathbreaker’s Crown', text: 'The winner signed a treaty, then shot through it. History will call it strategy.' },
  { id: 'prophet', title: 'The Prophet', text: 'The winner foretold the war, then won it. Auntie is unsettled.' },
  { id: 'clean', title: 'Clean Hands', text: 'The winner never landed a single hit on a rival. Everyone else did the work.' },
  { id: 'lastbreath', title: 'Last Breath', text: 'One heart left. It was enough.' },
  { id: 'dead', title: 'The Dead Decide', text: 'The ghosts nudged the cannon, and the final shot was theirs as much as anyone’s.' },
  { id: 'liar', title: 'The Liar’s Table', text: 'By the end, nobody believed a word Auntie said. Neither did she.' },
  { id: 'longwar', title: 'The Long War', text: 'No miracles, no prophecy. Just the last nation standing.' },
  { id: 'peace', title: 'Tea With Auntie', text: 'A whole round passed and nobody aimed at anyone else. Auntie set the cannon down, poured tea, and declared the war over.', hidden: true },
];
export const endingById = (id: string) => ENDINGS.find(e => e.id === id);

// ---------- Named shells ----------
export const SHELL_ADJ = ['Crimson', 'Quiet', 'Widow’s', 'Monsoon', 'Paper', 'Hungry', 'Lucky', 'Jade', 'Hollow', 'Midnight', 'Smiling', 'Last', 'Borrowed', 'Silk', 'Iron'];
export const SHELL_NOUN = ['Kiss', 'Lantern', 'Verdict', 'Promise', 'Dragon', 'Lullaby', 'Ledger', 'Tiger', 'Whisper', 'Comet', 'Tax', 'Sermon', 'Monk', 'Debt', 'Typhoon'];
