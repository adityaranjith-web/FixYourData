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
