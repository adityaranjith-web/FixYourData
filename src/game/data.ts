import type { ItemDef, ItemId, Nation, Rarity } from './types';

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

export const RARITY_STYLE: Record<Rarity, { label: string; text: string; ring: string; glow: string; bg: string }> = {
  common: { label: 'Common', text: 'text-slate-300', ring: 'border-slate-400/50', glow: 'shadow-[0_0_24px_rgba(148,163,184,0.35)]', bg: 'from-slate-700 to-slate-900' },
  rare: { label: 'Rare', text: 'text-sky-300', ring: 'border-sky-400/70', glow: 'shadow-[0_0_32px_rgba(56,189,248,0.55)]', bg: 'from-sky-800 to-slate-900' },
  epic: { label: 'Epic', text: 'text-fuchsia-300', ring: 'border-fuchsia-400/80', glow: 'shadow-[0_0_40px_rgba(232,121,249,0.6)]', bg: 'from-fuchsia-800 to-slate-900' },
  legendary: { label: 'Legendary', text: 'text-amber-300', ring: 'border-amber-300', glow: 'shadow-[0_0_56px_rgba(252,211,77,0.75)]', bg: 'from-amber-600 via-orange-800 to-slate-900' },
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
  reroll: { id: 'reroll', name: 'Fate Reroll', emoji: '🎲', rarity: 'legendary', desc: 'Shuffle all remaining shells. Wipes everyone’s intel.' },
};

export const ITEM_RATES: Record<Rarity, number> = { common: 50, rare: 30, epic: 15, legendary: 5 };

export const PLAYER_COLORS = ['#f43f5e', '#38bdf8', '#a3e635', '#facc15', '#c084fc', '#fb923c'];

export const BOT_NAMES = ['Bot Khan', 'Bot Sakura', 'Bot Raja', 'Bot Mei', 'Bot Arash', 'Bot Dara'];
