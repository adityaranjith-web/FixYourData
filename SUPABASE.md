# Connecting Nation Roulette to Supabase

> **Current setup:** the game uses the dedicated Supabase project **`nation-roulette`**
> (`sfylhumauwljuerisgvk`, region ap-south-1). Its URL and publishable key are committed in
> [`.env.production`](.env.production), which Vite reads at build time, so **Vercel needs no extra configuration**.
> To switch projects, edit that file (or set the same variables in Vercel, which override it) and redeploy.

Online play uses **Supabase Realtime** only: *broadcast* messages for game moves and *presence* to see who's in a room.
It creates **no tables** and stores **nothing** in the database, so it can't interfere with anything else in the project.
The game needs just two values: the project URL and its publishable key.

## 1. Pick (or wake up) a project

The free plan allows **2 active projects** per account. If both slots are taken, pause one first:

1. Open <https://supabase.com/dashboard> and choose the project to pause.
2. **Project Settings → General → Pause project**. Pausing keeps all data; you can restore it any time within 90 days.
3. Open the project you want for the game (e.g. *NoobAt397's Project*) and press **Restore project**. Wait 1–3 minutes until it shows *Healthy*.

## 2. Copy the two values

In that project: **Project Settings → API Keys** (or the **Connect** button at the top of the dashboard).

| Value | Where | Looks like |
|---|---|---|
| Project URL | Settings → Data API → Project URL | `https://abcdefghijklmnop.supabase.co` |
| Publishable key | Settings → API Keys → *Publishable key* | `sb_publishable_…` |

If there's no publishable key, the legacy **anon** key (`eyJ…`) works too.
Both are safe to expose in a browser: they're designed to be public. **Never** use the `service_role` / secret key.

## 3. Check Realtime allows public channels

**Project Settings → Realtime** (or **Realtime → Settings**): make sure **"Allow public access"** is **on**
(i.e. *not* restricted to private channels only). It's on by default for older projects.

## 4. Add them to Vercel

1. <https://vercel.com> → your project → **Settings → Environment Variables**.
2. Add, for **Production**, **Preview** and **Development**:
   - `VITE_SUPABASE_URL` = your Project URL
   - `VITE_SUPABASE_PUBLISHABLE_KEY` = your publishable (or anon) key
3. **Deployments** → open the latest deployment → **⋯ → Redeploy**. (Vite bakes these in at build time, so a redeploy is required.)

## 5. Running locally (optional)

Create `.env.local` in the repo root (it's git-ignored):

```
VITE_SUPABASE_URL=https://abcdefghijklmnop.supabase.co
VITE_SUPABASE_PUBLISHABLE_KEY=sb_publishable_xxx
```

Then `npm install && npm run dev`.

No Supabase handy? Open the site with `?net=local` (e.g. `http://localhost:5173/?net=local`) in several tabs of the same browser:
rooms then connect tabs to each other, which is how the game was tested.

## 6. Test it

1. Open the deployed site on your computer → **Play online with friends** → enter a name → **Create a room**.
2. On your phone, open the invite link (or type the 4-letter code).
3. Both should appear in **Seats** within a couple of seconds. The host presses **Draft nations**.

### Troubleshooting

| Symptom | Fix |
|---|---|
| "The candles aren't lit yet" on the online screen | The env vars weren't present at build time. Check names, then redeploy. |
| "Could not join the room (CHANNEL_ERROR)" | Realtime public access is off (step 3), or the key is wrong/disabled. |
| "Timed out connecting" | The project is paused or still restoring. Check it shows *Healthy*. |
| Friends don't see each other | Make sure everyone uses the same deployed URL and code; ad-blockers can block `*.supabase.co` websockets. |

### Limits on the free plan

Realtime allows ~200 concurrent connections and 2 million messages a month. Each player is one connection, and a
4-player war sends a few hundred messages, so that's thousands of games a month.
