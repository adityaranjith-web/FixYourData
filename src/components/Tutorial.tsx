import { useState, type ReactNode } from 'react';
import { ITEMS, NATIONS } from '../game/data';
import { Auntie, Candles, Modal, NationCard, ShellPip } from './ui';

interface Page {
  title: string;
  say: string;
  show: ReactNode;
  points: string[];
}

const pick = (ids: string[]) => ids.map(id => NATIONS.find(n => n.id === id)!);

const PAGES: Page[] = [
  {
    title: 'Sit down',
    say: 'Sit, sit. Tonight each of you is a nation. When your last candle goes out, so does your nation.',
    show: (
      <div className="flex justify-center gap-2">
        {pick(['nepal', 'japan', 'oman']).map((n, i) => (
          <div key={n.id} className="animate-deal" style={{ animationDelay: `${i * 120}ms` }}>
            <div style={{ transform: `rotate(${(i - 1) * 5}deg)` }}><NationCard nation={n} small className="w-20" /></div>
          </div>
        ))}
      </div>
    ),
    points: [
      '2–4 players, each on their own phone or PC (or up to 6 passing one device).',
      'Everyone pulls a random nation card. Rarer nations get small perks.',
      'Your candles are your health. Last nation with a lit candle wins.',
    ],
  },
  {
    title: 'The cannon',
    say: 'Each round I load the cannon with live shells and blanks. I tell you how many of each. Then I shuffle them.',
    show: (
      <div className="flex items-end justify-center gap-2">
        <ShellPip shell="live" size="h-12 w-6" /><ShellPip shell="live" size="h-12 w-6" />
        <ShellPip shell="blank" size="h-12 w-6" /><ShellPip shell="blank" size="h-12 w-6" /><ShellPip shell="blank" size="h-12 w-6" />
      </div>
    ),
    points: [
      'Red = live. Bone = blank. You never see which one is loaded next.',
      'When the cannon is empty, a new round begins and everyone gets new cards and gold.',
    ],
  },
  {
    title: 'Your turn: two steps',
    say: 'On your turn, play any cards you like. Then point the cannon at someone and pull. Yourself included.',
    show: (
      <div className="flex items-center justify-center gap-6">
        <div className="flex -space-x-3">
          {(['spyglass', 'ramen', 'dome'] as const).map((id, i) => (
            <div key={id} className="paper flex h-20 w-14 flex-col items-center justify-center text-2xl" style={{ transform: `rotate(${(i - 1) * 8}deg)` }}>
              {ITEMS[id].emoji}
            </div>
          ))}
        </div>
        <div className="text-center">
          <Candles hp={3} max={4} />
          <div className="mt-1 text-xs text-bone/60">a candle goes out</div>
        </div>
      </div>
    ),
    points: [
      'Step 1 (optional): play cards from your hand. Spyglass shows the loaded shell, Ramen heals, and so on.',
      'Step 2: fire. A live shell puts out one of their candles.',
      'Fire at yourself and it’s a blank? You go again. That’s the gamble.',
    ],
  },
  {
    title: 'Count, listen, doubt',
    say: 'Watch the spent shells. Listen when I rack the next one. And do remember: I sometimes lie.',
    show: (
      <div className="flex flex-col items-center gap-2">
        <div className="flex items-end gap-1">
          <span className="mr-2 text-xs text-bone/60">spent</span>
          <ShellPip shell="live" size="h-6 w-3" /><ShellPip shell="blank" size="h-6 w-3" />
        </div>
        <div className="flex items-center gap-2 text-xs text-bone/70">
          Auntie’s honesty
          <span className="h-2 w-24 overflow-hidden rounded-full bg-black/40"><span className="block h-full w-3/5 bg-gradient-to-r from-wax to-candle" /></span>
        </div>
      </div>
    ),
    points: [
      'Used shells stay on the table. Count them to work out what’s left.',
      'Each turn the cannon racks the next shell. Live sounds a little deeper. (👂 in the top bar shows it visually.)',
      'Auntie’s honesty meter: lower means her live/blank count is more likely a lie. She confesses at round end.',
      '🌀 Schrödinger shells are undecided until fired or looked at.',
    ],
  },
  {
    title: 'Gold, luck and oaths',
    say: 'Coin buys favours. Luck can be sold. Promises can be broken… for a price.',
    show: <div className="text-center text-4xl">🪙 🍀 📜</div>,
    points: [
      '🍀 Sell luck for gold. But blanks fired at you might turn live.',
      '🏪 Black market: spend gold on a secret random card.',
      '📜 Treaties: agree not to shoot each other for a few shots, both putting up gold. Break it and they take your gold, and you’re marked 🗡️ Oathbreaker.',
    ],
  },
  {
    title: 'Death is only a seat further back',
    say: 'The dead still play. They whisper, they meddle. And every war ends in one of nine ways. One of them, nobody has found.',
    show: <div className="text-center text-4xl">👻 🔮 🏮</div>,
    points: [
      '👻 Ghosts whisper an emoji to the living and can nudge the cannon once a round.',
      '🔮 Before an online war, pick a secret prophecy. If it comes true, you’re rewarded.',
      '💠 Jade is pretend money you earn by playing. Spend it at the Shrine to collect nations. It can never be bought.',
    ],
  },
];

export default function Tutorial({ onClose }: { onClose: () => void }) {
  const [i, setI] = useState(0);
  const page = PAGES[i];
  const last = i === PAGES.length - 1;
  return (
    <Modal onClose={onClose}>
      <div className="panel p-5 sm:p-6">
        <div className="mb-4 flex items-center justify-between">
          <span className="label">How to play · {i + 1} of {PAGES.length}</span>
          <button className="text-sm text-bone/50 hover:text-bone" onClick={onClose}>Skip</button>
        </div>
        <h2 className="font-display candle-glow mb-4 text-3xl text-bone">{page.title}</h2>
        <Auntie key={i} text={page.say} compact />
        <div className="wood my-5 flex min-h-[120px] items-center justify-center p-5">{page.show}</div>
        <ul className="space-y-2">
          {page.points.map(p => (
            <li key={p} className="flex gap-2 text-[15px] leading-snug text-bone/85">
              <span className="mt-1 text-candle">✦</span><span>{p}</span>
            </li>
          ))}
        </ul>
        <div className="mt-6 flex items-center gap-3">
          <button className="btn-ghost" disabled={i === 0} onClick={() => setI(i - 1)}>Back</button>
          <div className="mx-auto flex gap-1.5">
            {PAGES.map((_, k) => (
              <button key={k} onClick={() => setI(k)} aria-label={`Page ${k + 1}`}
                className={`h-2 rounded-full transition-all ${k === i ? 'w-6 bg-candle' : 'w-2 bg-bone/25'}`} />
            ))}
          </div>
          {last ? <button className="btn-primary" onClick={onClose}>Find a seat</button> : <button className="btn-paper" onClick={() => setI(i + 1)}>Next</button>}
        </div>
      </div>
    </Modal>
  );
}
