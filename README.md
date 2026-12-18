# 🎯 Nation Roulette

A free, luck-based party game for **2–6 friends on one device**, inspired by Buckshot Roulette, with gacha-style nation pulls.

## How it plays
1. **Lobby:** add friends (and optional CPU players).
2. **Draft:** everyone pulls a nation from the gacha. Rarer nations get perks, and each player gets one free reroll.
3. **Table:** each round the cannon loads a known number of live and blank shells, then shuffles them. On your turn, use items, then fire at a rival or yourself. If you shoot yourself with a blank, you go again.
4. **Last nation standing wins.**

### Items
🍜 Ramen · 🔭 Spyglass · ⏏️ Eject · 🔁 Inverter · ⛓️ Sanctions · 📱 Burner Phone · 💥 Double Charge · 🕵️ Spy · 🛡️ Iron Dome · 🎲 Fate Reroll

### Shrine & Collection
Matches earn 💠 **Jade**, pretend money that's free and can never be bought. Spend it at the Shrine to collect all 50 Asian nations. Progress is saved in the browser (localStorage).

## Online play setup
See [SUPABASE.md](SUPABASE.md) for connecting a Supabase project (two environment variables, no tables).

## Development
```bash
npm install
npm run dev     # local dev server
npm run build   # type-check + production build into dist/
```

Stack: React 18, TypeScript, Vite, Tailwind CSS, Zustand. The game rules live in `src/game/engine.ts` as pure functions. Sound effects are synthesized with WebAudio, so there are no audio files.
