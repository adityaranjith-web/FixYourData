import { ITEMS, RARITY_PERK, RARITY_STYLE } from '../game/data';
import { useStore } from '../game/store';
import type { Rarity } from '../game/types';
import { ScreenShell, ShellPip } from './ui';

export default function Rules() {
  const { go } = useStore();
  return (
    <ScreenShell title="How to play" onBack={() => go('home')}>
      <div className="grid gap-4 md:grid-cols-2">
        <section className="panel p-5">
          <h2 className="font-display mb-3 text-lg text-rose-300">The basics</h2>
          <ol className="list-decimal space-y-2 pl-5 text-white/80">
            <li>Each player pulls a <b>nation</b> from the gacha. Rarer nations get perks.</li>
            <li>Each round the cannon is loaded with <span className="inline-flex gap-1 align-middle"><ShellPip shell="live" size="h-4 w-2" /></span> <b>live</b> and <span className="inline-flex align-middle"><ShellPip shell="blank" size="h-4 w-2" /></span> <b>blank</b> shells. You see the count, then they're shuffled.</li>
            <li>On your turn, use any items, then <b>fire at someone</b>, including yourself.</li>
            <li>A live shell deals 1 damage. If you shoot <b>yourself</b> with a blank, you <b>go again</b>.</li>
            <li>When the cannon is empty, a new round loads and everyone gets new items.</li>
            <li>Last nation standing wins. Count the spent shells to work out the odds!</li>
            <li>Online: up to 4 players, each on their own phone or PC. Pass &amp; play: up to 6 on one device.</li>
          </ol>
        </section>

        <section className="panel p-5">
          <h2 className="font-display mb-3 text-lg text-amber-300">Nation rarities</h2>
          <ul className="space-y-2">
            {(['legendary', 'epic', 'rare', 'common'] as Rarity[]).map(r => (
              <li key={r}>
                <b className={RARITY_STYLE[r].text}>{RARITY_STYLE[r].label}</b>
                <span className="text-white/70">: {RARITY_PERK[r]}</span>
              </li>
            ))}
          </ul>
          <p className="mt-4 text-sm text-white/50">Everyone gets one free reroll in the draft.</p>
        </section>

        <section className="panel p-5 md:col-span-2">
          <h2 className="font-display mb-3 text-lg text-sky-300">Items</h2>
          <div className="grid gap-2 sm:grid-cols-2">
            {Object.values(ITEMS).map(it => (
              <div key={it.id} className="flex items-start gap-3 rounded-2xl bg-black/30 p-3">
                <span className="text-2xl">{it.emoji}</span>
                <div>
                  <div className="font-bold">
                    {it.name} <span className={`text-xs ${RARITY_STYLE[it.rarity].text}`}>{RARITY_STYLE[it.rarity].label}</span>
                  </div>
                  <div className="text-sm text-white/60">{it.desc}</div>
                </div>
              </div>
            ))}
          </div>
        </section>

        <section className="panel p-5">
          <h2 className="font-display mb-3 text-lg text-orange-300">🏮 Auntie Fate lies</h2>
          <ul className="space-y-2 text-white/80">
            <li>Auntie announces how many live and blank shells she loaded. Her <b>Truth</b> meter says how likely she is to be honest.</li>
            <li>Kills, rerolls, broken oaths, rewinds and peekers all make her less honest. Quiet rounds win back her trust.</li>
            <li>At the end of each round she admits if she lied. The spent shells never lie.</li>
            <li>She also remembers you. She quotes your history on this device.</li>
          </ul>
        </section>

        <section className="panel p-5">
          <h2 className="font-display mb-3 text-lg text-violet-300">🌀 Strange shells</h2>
          <ul className="space-y-2 text-white/80">
            <li><b>Schrödinger shells</b> (from round 2) are neither live nor blank until fired or looked at: a coin flip that a Spyglass settles for good.</li>
            <li><b>Listen for it.</b> Each turn the cannon racks the next shell. Live sounds a hair deeper than blank. Turn on 👂 visual cues in the top bar if you can't hear it.</li>
            <li><b>Named shells.</b> A shell that kills gets a name. When you host, famous shells can return as <b>veterans</b>: always live, +1 damage.</li>
          </ul>
        </section>

        <section className="panel p-5">
          <h2 className="font-display mb-3 text-lg text-amber-300">🪙 Luck is a currency</h2>
          <ul className="space-y-2 text-white/80">
            <li>Everyone starts with 3 gold and gains 2 each round.</li>
            <li><b>Sell luck:</b> −10% Fate for +3 gold. Blanks fired at you may turn live, with chance (100 − Fate) ÷ 200.</li>
            <li><b>Black market:</b> 4 gold for a random item, delivered secretly.</li>
            <li><b>Treaties:</b> offer a rival a no-shooting pact for 3 or 5 shots, each side putting up a gold bond. Shoot through it and your bond goes to them, plus you're branded 🗡️ Oathbreaker on this device forever.</li>
          </ul>
        </section>

        <section className="panel p-5">
          <h2 className="font-display mb-3 text-lg text-sky-300">👻 Death is not the end</h2>
          <ul className="space-y-2 text-white/80">
            <li><b>Ghosts</b> can whisper one emoji to a living player each round, and together nudge the cannon once per round (swap the loaded shell with a random later one).</li>
            <li><b>Nemesis:</b> in a rematch, your shots at whoever killed you ignore their Iron Dome.</li>
            <li><b>Prophecies</b> (online): before the war, pick a secret prediction. It's revealed at the end and pays 💠100 if true.</li>
            <li><b>⏳ Chronoshard:</b> rewinds to before the last shot, but you permanently forget part of your screen for the rest of the war.</li>
          </ul>
        </section>

        <section className="panel p-5 md:col-span-2">
          <h2 className="font-display mb-3 text-lg text-rose-300">👁️ The game knows</h2>
          <p className="text-white/80">
            In online games, switching tabs during the war gets you caught looking away: Auntie reshuffles the shells
            (wiping everyone's intel) and takes some of your luck. Opening developer tools to peek at the shells is
            noticed too. There are 9 endings. One of them is hidden.
          </p>
        </section>

        <section className="panel p-5 md:col-span-2">
          <h2 className="font-display mb-3 text-lg text-emerald-300">💠 Jade &amp; the Shrine</h2>
          <p className="text-white/70">
            Every match earns Jade (more if a human wins). Spend it at the Shrine to collect all 50 nations.
            Jade is pretend: it's free, it stays on this device, and it can never be bought.
          </p>
        </section>
      </div>
    </ScreenShell>
  );
}
