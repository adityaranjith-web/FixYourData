/**
 * Frontlines: a lane-based card battle. Cards are invented cities, flavoured by region.
 * Costs: `levy` = how much tribute you sacrifice from your own board (Hamlets are free fodder);
 *        `salvage` = rubble collected whenever one of your cities is destroyed.
 */

export type SealId =
  | 'airlift' | 'watchtower' | 'garrison' | 'twofronts' | 'capital' | 'rebuild' | 'annex' | 'tunnels'
  | 'granary' | 'ramparts' | 'growth' | 'tariff' | 'militia' | 'smuggle' | 'refugees';

export interface SealDef { id: SealId; name: string; icon: string; text: string }

export const SEALS: Record<SealId, SealDef> = {
  airlift: { id: 'airlift', name: 'Airlift', icon: '🕊️', text: 'Strikes over the city opposite, straight at the border. Only a Watchtower can stop it.' },
  watchtower: { id: 'watchtower', name: 'Watchtower', icon: '🗼', text: 'Blocks Airlift attacks aimed at this lane.' },
  garrison: { id: 'garrison', name: 'Garrison', icon: '🛡️', text: 'When an enemy city arrives facing an empty lane, this city marches over to block it.' },
  twofronts: { id: 'twofronts', name: 'Two Fronts', icon: '🔱', text: 'Strikes both diagonal lanes instead of straight ahead.' },
  capital: { id: 'capital', name: 'Capital', icon: '👑', text: 'Cities beside it strike for +1.' },
  rebuild: { id: 'rebuild', name: 'Rebuild', icon: '🔁', text: 'When destroyed or sacrificed, a fresh copy returns to your hand.' },
  annex: { id: 'annex', name: 'Annex', icon: '🏴', text: 'Any city it damages is destroyed outright.' },
  tunnels: { id: 'tunnels', name: 'Tunnels', icon: '🕳️', text: 'When an empty lane of yours is struck, it tunnels there to take the hit.' },
  granary: { id: 'granary', name: 'Granary', icon: '🌾', text: 'Counts as 3 tribute when sacrificed.' },
  ramparts: { id: 'ramparts', name: 'Ramparts', icon: '🌵', text: 'Cities that strike it take 1 damage.' },
  growth: { id: 'growth', name: 'Growth', icon: '🌱', text: 'After surviving a full turn, grows into a bigger city.' },
  tariff: { id: 'tariff', name: 'Tariff', icon: '🪙', text: 'Each time it pushes the border, you gain 1 salvage.' },
  militia: { id: 'militia', name: 'Militia', icon: '⛏️', text: 'At the end of your turn, gain 1 salvage.' },
  smuggle: { id: 'smuggle', name: 'Smuggle', icon: '📦', text: 'When played, draw a card from your deck.' },
  refugees: { id: 'refugees', name: 'Refugees', icon: '🏕️', text: 'Cheap, but when destroyed your opponent gains a Hamlet.' },
};

export interface CardDef {
  id: string;
  name: string;
  emoji: string;
  levy: number;
  salvage: number;
  atk: number;
  hp: number;
  seals: SealId[];
  grows?: string;
  flavor: string;
}

const c = (id: string, name: string, emoji: string, cost: { levy?: number; salvage?: number }, atk: number, hp: number, seals: SealId[], flavor: string, grows?: string): CardDef =>
  ({ id, name, emoji, levy: cost.levy ?? 0, salvage: cost.salvage ?? 0, atk, hp, seals, flavor, grows });

export const CARDS: Record<string, CardDef> = Object.fromEntries([
  c('hamlet', 'Hamlet', '🛖', {}, 0, 1, [], 'A few roofs and a well. Easily given up.'),
  c('granary', 'Old Granary', '🌾', { levy: 1 }, 0, 2, ['granary'], 'Feeds three villages. Worth three in tribute.'),
  c('metropolis', 'Imperial Metropolis', '🌆', { levy: 4 }, 6, 6, [], 'A city that swallowed a dozen others.'),
  // Monsoon Coast
  c('wharf', 'Fishing Wharf', '⚓', { levy: 1 }, 1, 2, [], 'Nets at dawn, gossip by noon.'),
  c('lantern', 'Lantern Harbor', '🏮', { levy: 1 }, 1, 2, ['airlift'], 'Its kites carry letters over any wall.'),
  c('spiceport', 'Spice Port', '🚢', { levy: 2 }, 2, 3, ['airlift'], 'Pepper and cloves, paid for twice.'),
  c('tollhouse', 'Toll House', '🏛️', { salvage: 3 }, 1, 2, ['tariff'], 'Every crossing costs a coin.'),
  c('bazaar', 'Night Bazaar', '🎪', { levy: 1 }, 1, 1, ['smuggle'], 'Anything can be bought after dark.'),
  c('typhoon', 'Typhoon Citadel', '🌀', { levy: 3 }, 3, 4, ['airlift'], 'Built where the storms begin.'),
  c('kitetower', 'Kite Tower', '🪁', { salvage: 6 }, 2, 2, ['airlift'], 'Rebuilt from wreckage, flown from the rooftops.'),
  // High Passes
  c('monastery', 'Cliff Monastery', '🛕', { levy: 1 }, 0, 4, ['tunnels'], 'Monks who know every tunnel in the mountain.'),
  c('thornwall', 'Thornwall', '🌵', { levy: 1 }, 1, 2, ['ramparts'], 'Nobody climbs it twice.'),
  c('eaglewatch', 'Eagle Watch', '🗼', { levy: 1 }, 1, 2, ['watchtower'], 'Nothing flies past unseen.'),
  c('ironpass', 'Iron Pass Fort', '🏯', { levy: 2 }, 2, 3, ['garrison'], 'Its soldiers go wherever the gate is open.'),
  c('avalanche', 'Avalanche Hold', '🏔️', { levy: 3 }, 4, 6, [], 'When it moves, the valley moves with it.'),
  // Open Steppe
  c('horsemarket', 'Horse Market', '🐎', { levy: 1 }, 1, 3, [], 'Sturdy ponies, stubborn traders.'),
  c('raidercamp', 'Raider Camp', '🔥', { levy: 2 }, 3, 2, [], 'Here today, burning tomorrow.'),
  c('twinyurts', 'Twin Yurts', '⛺', { levy: 1 }, 1, 1, ['twofronts'], 'Two families, two directions.'),
  c('salvageyard', 'Salvage Yard', '⛏️', { salvage: 2 }, 0, 2, ['militia'], 'Picks through the ruins for anything useful.'),
  c('khan', 'Khan’s Pavilion', '👑', { salvage: 5 }, 1, 2, ['capital'], 'Wherever it is pitched, the horde gathers.'),
  c('ashen', 'Ashen Outpost', '🏚️', { salvage: 4 }, 2, 2, [], 'Rebuilt from what the last war left.'),
  c('hordecamp', 'Great Horde Camp', '🏹', { levy: 2 }, 2, 2, ['twofronts'], 'Ten thousand riders, two fronts.'),
  // River Delta
  c('boomtown', 'Boomtown', '🏗️', { levy: 1 }, 1, 1, ['growth'], 'Scaffolding everywhere. Give it a season.', 'marketcity'),
  c('marketcity', 'Market City', '🏙️', { levy: 2 }, 2, 3, [], 'It was a boomtown once.'),
  c('stilts', 'Stilt Village', '🎋', { salvage: 3 }, 1, 1, ['rebuild'], 'Floods take it every year. It always comes back.'),
  c('claimant', 'Border Claimant', '🏴', { levy: 2 }, 1, 1, ['annex'], 'Plants a flag on whatever it touches.'),
  c('tentcity', 'Tent City', '🏕️', {}, 1, 1, ['refugees'], 'Free to raise, costly to lose.'),
  c('ferry', 'Ferry Crossing', '⛴️', { levy: 1 }, 1, 2, [], 'The only way across for a hundred miles.'),
  c('lotus', 'Lotus Capital', '🪷', { levy: 3 }, 2, 5, ['capital'], 'Its canals carry orders to every town nearby.'),
].map(d => [d.id, d]));

export type DoctrineId = 'coast' | 'passes' | 'steppe' | 'delta';

export interface DoctrineDef {
  id: DoctrineId;
  name: string;
  emoji: string;
  style: string;
  deck: [string, number][];
}

export const DOCTRINES: Record<DoctrineId, DoctrineDef> = {
  coast: {
    id: 'coast', name: 'Monsoon Coast', emoji: '🌊',
    style: 'Fly over defences with Airlift, profit with Tariffs, and draw extra cards.',
    deck: [['wharf', 4], ['lantern', 3], ['spiceport', 3], ['tollhouse', 2], ['bazaar', 3], ['typhoon', 2], ['kitetower', 1], ['granary', 1], ['metropolis', 1]],
  },
  passes: {
    id: 'passes', name: 'High Passes', emoji: '🏔️',
    style: 'Walls, watchtowers and tunnels. Hard to break, slow to win.',
    deck: [['monastery', 3], ['thornwall', 3], ['eaglewatch', 3], ['ironpass', 3], ['avalanche', 2], ['granary', 2], ['horsemarket', 2], ['wharf', 1], ['metropolis', 1]],
  },
  steppe: {
    id: 'steppe', name: 'Open Steppe', emoji: '🐎',
    style: 'Raw aggression. Hit two lanes at once and rebuild from the ruins.',
    deck: [['horsemarket', 3], ['raidercamp', 3], ['twinyurts', 3], ['salvageyard', 2], ['khan', 2], ['ashen', 3], ['thornwall', 1], ['granary', 1], ['hordecamp', 1], ['metropolis', 1]],
  },
  delta: {
    id: 'delta', name: 'River Delta', emoji: '🌾',
    style: 'Cities that grow, cities that return, and one flag that claims anything.',
    deck: [['boomtown', 3], ['stilts', 3], ['claimant', 2], ['tentcity', 3], ['ferry', 4], ['lotus', 2], ['granary', 2], ['metropolis', 1]],
  },
};

export const card = (id: string) => CARDS[id];
