/**
 * Frontlines: a lane-based card battle. Cards are invented cities, flavoured by region.
 * Costs: `levy` = how much tribute you sacrifice from your own board (Hamlets are free fodder);
 *        `salvage` = rubble collected whenever one of your cities is destroyed.
 */

export type SealId =
  | 'airlift' | 'watchtower' | 'garrison' | 'twofronts' | 'capital' | 'rebuild' | 'annex' | 'tunnels'
  | 'granary' | 'ramparts' | 'growth' | 'tariff' | 'militia' | 'smuggle' | 'refugees'
  | 'compound' | 'caravan' | 'nomad' | 'conscripts' | 'smog' | 'levee' | 'twincity' | 'treasury' | 'resettle';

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
  compound: { id: 'compound', name: 'Compound', icon: '🏦', text: 'At the end of your turn, gain salvage: 1 at first, doubling every 5 turns it survives (1, 2, 4, 8).' },
  caravan: { id: 'caravan', name: 'Caravan', icon: '🐫', text: 'After attacking, rolls one lane along, shoving any cities in its way. Turns around at the edge.' },
  nomad: { id: 'nomad', name: 'Nomad', icon: '🏇', text: 'After attacking, rides to the next empty lane. Turns around when blocked.' },
  conscripts: { id: 'conscripts', name: 'Conscripts', icon: '🪖', text: 'Each time it is struck, you gain a free Militia Band (1/1) card.' },
  smog: { id: 'smog', name: 'Smog', icon: '🏭', text: 'The enemy city directly opposite strikes for 1 less.' },
  levee: { id: 'levee', name: 'Levee', icon: '🚧', text: 'When played, raises 0/1 Levee Walls in the empty lanes beside it.' },
  twincity: { id: 'twincity', name: 'Twin City', icon: '👯', text: 'When played, a copy of it is added to your hand.' },
  treasury: { id: 'treasury', name: 'Treasury', icon: '💰', text: 'When it falls or is sacrificed, gives 4 salvage instead of 1.' },
  resettle: { id: 'resettle', name: 'Resettle', icon: '♻️', text: 'When destroyed, a fresh copy is shuffled back into your deck.' },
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
  // Expansion: growth, engines, movers and returners
  c('mint', 'Old Mint', '🏦', { levy: 1 }, 0, 2, ['compound'], 'Coins pile up. Then they pile up faster.'),
  c('settlers', 'Settlers’ Camp', '🪓', { levy: 1 }, 1, 1, ['growth'], 'Axes, tents and big plans.', 'frontier'),
  c('frontier', 'Frontier Town', '🏘️', { levy: 2 }, 3, 2, [], 'The settlers stayed. Now they want more.'),
  c('pearlhut', 'Pearl Divers’ Hut', '🐚', { levy: 1 }, 0, 2, ['growth'], 'Patient divers, deep water.', 'pearlmarket'),
  c('pearlmarket', 'Pearl Market', '🦪', { levy: 2 }, 2, 3, ['tariff'], 'Every pearl taxed, every buyer smiling.'),
  c('caravan', 'Great Caravan', '🐫', { levy: 3 }, 3, 5, ['caravan'], 'A city on the move. Get out of its way.'),
  c('nomads', 'Nomad Riders', '🏇', { levy: 2 }, 2, 3, ['nomad'], 'Never where you left them.'),
  c('barracks', 'Conscript Barracks', '🪖', { levy: 2 }, 1, 3, ['conscripts'], 'Every blow sends more volunteers.'),
  c('militiaband', 'Militia Band', '🗡️', {}, 1, 1, [], 'Farmers with spears. Brave ones.'),
  c('smokestack', 'Smokestack Town', '🏭', { levy: 1 }, 1, 2, ['smog'], 'Nobody fights well downwind of it.'),
  c('floodworks', 'Floodworks', '🚧', { levy: 2 }, 1, 2, ['levee'], 'Dig a channel, raise a wall, wait for the river.'),
  c('leveewall', 'Levee Wall', '🪨', {}, 0, 1, [], 'Earth and stubbornness.'),
  c('twinharbors', 'Twin Harbors', '⛵', { levy: 1 }, 1, 1, ['twincity'], 'Founded twice, by two quarrelling brothers.'),
  c('treasury', 'Royal Treasury', '💰', { levy: 2 }, 0, 3, ['treasury'], 'Loot it, and you’ll be rich. Lose it, and so will they.'),
  c('ashfall', 'Ashfall Town', '🌋', { salvage: 3 }, 2, 2, ['resettle'], 'Burned every war. Rebuilt every peace.'),
  c('shadow', 'Auntie’s Shadow', '👤', {}, 1, 1, [], 'Where did that come from?'),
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
    deck: [['wharf', 2], ['lantern', 3], ['spiceport', 3], ['tollhouse', 2], ['bazaar', 2], ['typhoon', 2], ['kitetower', 1], ['pearlhut', 2], ['twinharbors', 2], ['granary', 1], ['metropolis', 1]],
  },
  passes: {
    id: 'passes', name: 'High Passes', emoji: '🏔️',
    style: 'Walls, watchtowers, smog and levees. Hard to break, slow to win.',
    deck: [['monastery', 2], ['thornwall', 2], ['eaglewatch', 2], ['ironpass', 2], ['avalanche', 1], ['smokestack', 1], ['floodworks', 1], ['treasury', 1], ['granary', 1], ['horsemarket', 3], ['wharf', 2], ['metropolis', 1]],
  },
  steppe: {
    id: 'steppe', name: 'Open Steppe', emoji: '🐎',
    style: 'Raw aggression. Hit two lanes, ride across the board, and grow camps into towns.',
    deck: [['horsemarket', 2], ['raidercamp', 2], ['twinyurts', 2], ['salvageyard', 1], ['khan', 2], ['ashen', 2], ['settlers', 2], ['nomads', 2], ['caravan', 1], ['granary', 1], ['hordecamp', 1], ['metropolis', 1]],
  },
  delta: {
    id: 'delta', name: 'River Delta', emoji: '🌾',
    style: 'Cities that grow, return and multiply, a mint that never stops, and one flag that claims anything.',
    deck: [['boomtown', 2], ['stilts', 2], ['claimant', 2], ['tentcity', 2], ['ferry', 3], ['lotus', 2], ['mint', 1], ['ashfall', 1], ['barracks', 2], ['granary', 2], ['metropolis', 1]],
  },
};

export const card = (id: string) => CARDS[id];
