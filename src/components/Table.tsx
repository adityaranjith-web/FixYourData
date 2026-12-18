import { useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import {
  BOND_OPTIONS, BUY_COST, ITEMS, MIN_FATE, SELL_FATE, SELL_GOLD, TREATY_TURNS, WHISPER_EMOJI,
  endingById, nationById,
} from '../game/data';
import { activeTreaty, canUseItem, current, playerById, validTargets, whyNot } from '../game/engine';
import { sfx } from '../game/sfx';
import { useStore } from '../game/store';
import type { Action, Amnesia, Game, LogTone, Player, ShotEvent, Treaty } from '../game/types';
import { Auntie, Candles, Confetti, Modal, ShellPip } from './ui';

const TONE: Record<LogTone, string> = {
  hit: 'text-[#8e2a22]',
  miss: 'text-faded',
  item: 'text-[#2f5a74]',
  info: 'text-sepia/80',
  death: 'text-[#7a1d16] font-bold',
  win: 'text-[#8a5a12] font-bold',
  round: 'text-sepia font-semibold border-t border-sepia/20 pt-1.5',
  narrator: 'font-type text-[#7a4a1c]',
  ghost: 'text-[#5e3570] italic',
  treaty: 'text-[#4f6a2a]',
};

interface Props {
  g: Game;
  /** Whose eyes are on the screen. Local: the current human. Online: this device's player (or a spectator). */
  viewerId: string | null;
  mode: 'local' | 'online';
  dispatch: (actorId: string, action: Action) => void;
  onQuit: () => void;
  onDone: () => void;
}

let consoleGreeted = false;
function greetConsole() {
  if (consoleGreeted) return;
  consoleGreeted = true;
  console.log(
    '%c🏮 Auntie Fate sees you.%c\nLooking for the shells in here? Go ahead. I remember everyone who peeks.',
    'font-size:20px;font-weight:bold;color:#f0a948',
    'font-size:13px;color:#e8dbbd',
  );
}

/** Odds the next shell is live, using only what Auntie SAID plus the viewer's own secrets. */
function wordOdds(g: Game, viewerId: string | null): number | null {
  const known = viewerId ? g.knowledge[viewerId]?.[0] : null;
  if (known) return known === 'live' ? 1 : 0;
  const spent = g.spent;
  let live = Math.max(0, g.announced.live - spent.filter(s => s.kind === 'live' && !s.quantum).length);
  let blank = Math.max(0, g.announced.blank - spent.filter(s => s.kind === 'blank' && !s.quantum).length);
  const q = Math.max(0, g.announced.quantum - spent.filter(s => s.quantum).length);
  const mine = viewerId ? g.knowledge[viewerId] ?? [] : [];
  mine.forEach((k, i) => { if (i > 0 && k === 'live') live = Math.max(0, live - 1); if (i > 0 && k === 'blank') blank = Math.max(0, blank - 1); });
  const total = live + blank + q;
  return total > 0 ? (live + q / 2) / total : null;
}

export default function Table({ g, viewerId, mode, dispatch, onQuit, onDone }: Props) {
  const { meta, openTutorial } = useStore();
  const me = current(g);
  const viewer = viewerId ? playerById(g, viewerId) : undefined;
  const humans = g.players.filter(p => !p.isBot).length;
  const forgot = (k: Amnesia) => !!viewer?.amnesia.includes(k);

  const [intro, setIntro] = useState<number | null>(null);
  const [fx, setFx] = useState<ShotEvent | null>(null);
  const [handoff, setHandoff] = useState<string | null>(null);
  const [pendingSlot, setPendingSlot] = useState<number | null>(null);
  const [treatyDraft, setTreatyDraft] = useState<{ target: string; bond: number; turns: number } | null>(null);
  const [peek, setPeek] = useState(false);
  const [seenSecret, setSeenSecret] = useState(() => g.secrets[g.secrets.length - 1]?.seq ?? 0);
  const [whisper, setWhisper] = useState<string | null>(null);
  const [cue, setCue] = useState<{ key: number; kind: string } | null>(null);
  const [ghostTarget, setGhostTarget] = useState<string | null>(null);
  const [showDeals, setShowDeals] = useState(false);
  const lastLogId = useRef(g.log[g.log.length - 1]?.id ?? 0);
  const prevTurnId = useRef<string>(me.id);
  const seenWhisper = useRef(g.whispers[g.whispers.length - 1]?.seq ?? 0);
  const rackKey = useRef('');

  // Round intro whenever a new set of shells is loaded (after any shot animation finishes).
  useEffect(() => setIntro(g.round), [g.round]);
  useEffect(() => {
    if (intro === null || fx) return;
    sfx.load();
    const t = window.setTimeout(() => setIntro(null), 3000);
    return () => window.clearTimeout(t);
  }, [intro, fx]);

  useEffect(() => {
    const shot = g.lastShot;
    if (!shot) return;
    setFx(shot);
    if (shot.betrayal) sfx.betray();
    if (shot.shell === 'live') sfx.bang(); else sfx.click();
    const t = window.setTimeout(() => setFx(null), 1400);
    return () => window.clearTimeout(t);
  }, [g.lastShot?.seq]);

  useEffect(() => {
    const fresh = g.log.filter(l => l.id > lastLogId.current);
    lastLogId.current = g.log[g.log.length - 1]?.id ?? lastLogId.current;
    for (const l of fresh) {
      if (l.tone === 'item') {
        if (l.text.startsWith('🍜')) sfx.heal();
        else if (l.text.startsWith('⏳')) sfx.rewind();
        else if (l.text.startsWith('🪙') || l.text.startsWith('🏪')) sfx.coin();
        else sfx.item();
      }
      if (l.tone === 'treaty' && l.text.startsWith('🤝')) sfx.treaty();
      if (l.tone === 'death') window.setTimeout(sfx.death, 400);
      if (l.tone === 'win') window.setTimeout(sfx.win, 900);
    }
  }, [g.log]);

  useEffect(() => {
    const fresh = g.whispers.filter(w => w.seq > seenWhisper.current && w.to === viewerId);
    seenWhisper.current = g.whispers[g.whispers.length - 1]?.seq ?? seenWhisper.current;
    if (!fresh.length) return;
    setWhisper(fresh[fresh.length - 1].emoji);
    sfx.whisper();
    const t = window.setTimeout(() => setWhisper(null), 2800);
    return () => window.clearTimeout(t);
  }, [g.whispers, viewerId]);

  useEffect(() => {
    if (me.id !== prevTurnId.current) {
      prevTurnId.current = me.id;
      setPendingSlot(null);
      setTreatyDraft(null);
      if (mode === 'local' && !me.isBot && humans >= 2 && !g.winnerId) setHandoff(me.id);
    }
  }, [me.id, me.isBot, humans, g.winnerId, mode]);

  const busy = intro !== null || fx !== null || handoff !== null;

  // "Listen for it": the cannon racks the next shell each turn. Live sounds a hair deeper.
  useEffect(() => {
    if (busy || g.winnerId || !g.shells.length) return;
    const key = `${g.seq}:${g.turn}:${g.shells.length}`;
    if (key === rackKey.current) return;
    rackKey.current = key;
    const kind = g.shells[0].kind;
    const t = window.setTimeout(() => { sfx.rack(kind); setCue({ key: Date.now(), kind }); }, 350);
    return () => window.clearTimeout(t);
  }, [busy, g.seq, g.turn, g.shells, g.winnerId]);

  useEffect(() => {
    const p = viewer ?? me;
    document.title = g.winnerId ? '🏮 Nation Roulette' : `${'🕯️'.repeat(p.hp)} · Nation Roulette`;
    return () => { document.title = 'Nation Roulette'; };
  }, [viewer?.hp, me.hp, g.winnerId]);

  // The game knows: looking away and opening developer tools (online only).
  const canBeCaught = mode === 'online' && !!viewer?.alive && !g.winnerId;
  useEffect(() => {
    greetConsole();
    if (!canBeCaught || !viewerId) return;
    let hiddenAt = 0;
    const onVis = () => {
      if (document.visibilityState === 'hidden') hiddenAt = Date.now();
      else if (hiddenAt && Date.now() - hiddenAt >= 2000) { hiddenAt = 0; dispatch(viewerId, { t: 'away' }); }
      else hiddenAt = 0;
    };
    document.addEventListener('visibilitychange', onVis);
    const desktop = window.matchMedia('(pointer: fine)').matches;
    let wasOpen: boolean | null = null;
    const timer = desktop
      ? window.setInterval(() => {
          const open = window.outerWidth - window.innerWidth > 170 || window.outerHeight - window.innerHeight > 200;
          if (wasOpen === false && open) dispatch(viewerId, { t: 'peek' });
          wasOpen = open;
        }, 1000)
      : undefined;
    return () => { document.removeEventListener('visibilitychange', onVis); window.clearInterval(timer); };
  }, [canBeCaught, viewerId, dispatch]);

  const act = (a: Action) => viewerId && dispatch(viewerId, a);
  const isCpu = (p: Player) => p.isBot || p.away;
  const myTurn = !!viewer && viewer.id === me.id && viewer.alive && !busy && !g.winnerId && !isCpu(viewer);
  const pendingItem = pendingSlot !== null && viewer ? viewer.items[pendingSlot] : null;
  const shakeKey = fx?.shell === 'live' && !fx.blocked ? fx.seq : 0;
  const secret = g.secrets.find(s => s.seq > seenSecret && s.playerId === viewerId);
  const offersToMe = g.treaties.filter(t => t.status === 'pending' && t.b === viewerId);
  const localOffer = mode === 'local' ? g.treaties.find(t => t.status === 'pending' && !playerById(g, t.b)!.isBot) : undefined;
  const odds = forgot('announce') || forgot('spent') ? null : wordOdds(g, viewerId);
  const knowsNext = viewerId ? g.knowledge[viewerId]?.[0] : null;

  const quit = () => {
    if (window.confirm(mode === 'online' ? 'Leave this room?' : 'Quit this match? Nobody gets rewards.')) onQuit();
  };

  return (
    <div className="mx-auto w-full max-w-[1280px] px-3 pb-16 pt-3 sm:px-4">
      <div className="grid gap-4 lg:grid-cols-[260px_minmax(0,1fr)_300px]">
        {/* ---------------- Seats (left) ---------------- */}
        <aside className="order-1 lg:order-none">
          <div className="mb-2 hidden items-center justify-between lg:flex">
            <span className="label">At the table</span>
          </div>
          <div className="flex gap-2 overflow-x-auto pb-1 lg:flex-col lg:overflow-visible">
            {g.players.map(p => (
              <Seat key={p.id} g={g} p={p} viewer={viewer} active={p.id === me.id && !g.winnerId}
                hit={fx?.targetId === p.id ? fx : null} whisper={p.id === viewerId ? whisper : null} />
            ))}
          </div>
        </aside>

        {/* ---------------- The table (centre) ---------------- */}
        <section className="order-2 min-w-0 lg:order-none">
          <div key={shakeKey} className={shakeKey ? 'animate-shake' : ''}>
            {g.narration && <div key={g.narration.seq} className="mb-3"><Auntie text={g.narration.text} compact /></div>}

            <div className="wood relative overflow-hidden p-4 sm:p-6">
              <div className="pointer-events-none absolute left-1/2 top-0 h-40 w-[70%] -translate-x-1/2 rounded-full bg-candle/10 blur-3xl" />
              <div className="relative flex flex-wrap items-start justify-between gap-3">
                <div>
                  <div className="font-display text-3xl text-bone">Round {g.round}</div>
                  <div className="font-fell text-[15px] italic text-bone/70">
                    {forgot('announce') ? 'Auntie told you the count… and it’s gone.' : (
                      <>“{g.announced.live} live, {g.announced.blank} blank{g.announced.quantum > 0 ? `, ${g.announced.quantum} undecided` : ''},” she said.</>
                    )}
                  </div>
                </div>
                <div className="flex items-center gap-3">
                  <Honesty truth={g.truth} />
                  <button className="btn-ghost px-3 py-1.5 text-sm" onClick={openTutorial} title="How to play">?</button>
                  <button className="btn-ghost px-3 py-1.5 text-sm" onClick={quit}>{mode === 'online' ? 'Leave' : 'Quit'}</button>
                </div>
              </div>

              {/* Cannon */}
              <div className="relative mt-6 flex flex-col items-center">
                <div className="flex items-end gap-2 sm:gap-3" aria-label={`${g.shells.length} shells in the cannon`}>
                  {g.shells.map((_, i) => {
                    const known = viewerId ? g.knowledge[viewerId]?.[i] : null;
                    return (
                      <span key={`${g.round}-${i}`} className="animate-deal" style={{ animationDelay: `${i * 60}ms` }}>
                        <span className={`block ${i === 0 ? 'scale-110 drop-shadow-[0_0_10px_rgba(240,169,72,0.6)]' : 'opacity-80'}`}>
                          <ShellPip shell={known ?? 'unknown'} size="h-12 w-6 sm:h-14 sm:w-7" />
                        </span>
                      </span>
                    );
                  })}
                  {meta.visualCues && cue && !busy && (
                    <span key={cue.key} className="animate-flash ml-2 flex items-end gap-0.5" title="The rack sound, shown visually">
                      {[0, 1, 2].map(i => (
                        <span key={i} className="w-1 rounded-full bg-candle" style={{ height: `${(cue.kind === 'live' ? 14 : cue.kind === 'blank' ? 12 : 13) + i * 3}px` }} />
                      ))}
                    </span>
                  )}
                </div>
                <div className="mt-2 text-xs text-bone/50">
                  ▲ next shell{knowsNext && <span className="ml-1 text-candle">(you know it’s {knowsNext})</span>}
                </div>
                <div className="mt-2 flex flex-wrap justify-center gap-2">
                  {g.doubleCharge && <Chip tone="ember">💥 Double charged: next hit takes 2</Chip>}
                  {g.vetThisRound && <Chip tone="blood">🎖️ Veteran loaded: “{g.vetThisRound}”</Chip>}
                </div>
              </div>

              {/* Spent tray + odds */}
              <div className="relative mt-5 flex flex-wrap items-center justify-between gap-3 rounded-xl bg-black/25 px-4 py-2.5">
                <div className="flex items-end gap-1.5">
                  <span className="mr-1 text-xs text-bone/60">Spent</span>
                  {forgot('spent') ? <span className="text-xs text-bone/40">forgotten</span> : g.spent.length === 0 ? <span className="text-xs text-bone/35">none yet</span> : g.spent.map((s, i) => (
                    <span key={i} className="relative" title={`${s.kind}${s.quantum ? ' (was undecided)' : ''}${s.vet ? ` · ${s.vet}` : ''}`}>
                      <ShellPip shell={s.kind} size="h-6 w-3" />
                      {s.quantum && <span className="absolute -top-3 left-1/2 -translate-x-1/2 text-[10px]">🌀</span>}
                    </span>
                  ))}
                </div>
                {odds !== null && !g.winnerId && (
                  <div className="text-xs text-bone/70" title="Worked out from what Auntie announced, the spent shells and your own secrets. If she lied, this is wrong.">
                    By her word, next is live: <b className="text-candle">{Math.round(odds * 100)}%</b>
                    {g.truth < 100 && !knowsNext && <span className="text-bone/40"> (if she told the truth)</span>}
                  </div>
                )}
              </div>
            </div>
          </div>

          {/* Turn banner + actions */}
          <div className="mt-4">
            {g.winnerId ? null : viewer && !viewer.alive ? (
              <GhostPanel g={g} viewer={viewer} target={ghostTarget} setTarget={setGhostTarget} act={act} />
            ) : !myTurn ? (
              <div className="panel p-4">
                <div className="flex items-center gap-3">
                  <span className="h-3 w-3 animate-pulse rounded-full" style={{ background: me.color, boxShadow: `0 0 12px ${me.color}` }} />
                  <span className="font-fell text-xl">
                    <b style={{ color: me.color }}>{me.name}</b>
                    <span className="text-bone/70">{me.away ? ' left the table; the CPU is covering' : isCpu(me) ? ' is thinking' : '’s turn'}…</span>
                  </span>
                </div>
                {!viewer && <p className="mt-2 text-sm text-bone/50">You’re watching. The room is full.</p>}
                {viewer && <p className="mt-2 text-sm text-bone/50">Watch the spent shells and listen for the rack. Your turn is coming.</p>}
                {offersToMe.map(t => <TreatyOffer key={t.id} g={g} t={t} onAnswer={accept => act({ t: 'answer', treatyId: t.id, accept })} />)}
              </div>
            ) : (
              <div className="panel overflow-hidden" style={{ boxShadow: `0 0 0 1px ${viewer!.color}55, 0 0 40px ${viewer!.color}22` }}>
                <div className="flex flex-wrap items-center gap-3 border-b border-[#4a3524]/70 bg-black/20 px-4 py-3">
                  <span className="font-display candle-glow text-2xl" style={{ color: viewer!.color }}>Your turn</span>
                  <span className="text-sm text-bone/60">Play cards if you want, then fire.</span>
                  <span className="ml-auto flex gap-3 text-sm">
                    <span title="Gold">🪙 <b>{viewer!.gold}</b></span>
                    <span title="Luck. Below 100%, blanks fired at you can turn live." className={viewer!.fate < 60 ? 'text-candle' : ''}>🍀 <b>{viewer!.fate}%</b></span>
                  </span>
                </div>

                <div className="p-4">
                  {pendingItem ? (
                    <div className="animate-rise">
                      <p className="mb-3 text-bone/80">Play {ITEMS[pendingItem].emoji} <b>{ITEMS[pendingItem].name}</b> on whom?</p>
                      <div className="flex flex-wrap gap-2">
                        {validTargets(g, pendingItem).map(t => (
                          <TargetTag key={t.id} p={t} onClick={() => { act({ t: 'item', slot: pendingSlot!, target: t.id }); setPendingSlot(null); }} />
                        ))}
                        <button className="btn-ghost" onClick={() => setPendingSlot(null)}>Cancel</button>
                      </div>
                    </div>
                  ) : treatyDraft ? (
                    <TreatyDraft g={g} viewer={viewer!} draft={treatyDraft} setDraft={setTreatyDraft}
                      onSend={() => { act({ t: 'propose', ...treatyDraft }); setTreatyDraft(null); }} />
                  ) : (
                    <>
                      <Step n={1} title="Play cards" hint="optional · tap a card">
                        {viewer!.items.length === 0 ? (
                          <p className="text-sm text-bone/45">Empty hand. Pure luck this turn.</p>
                        ) : (
                          <Hand items={viewer!.items} reasons={viewer!.items.map(id => canUseItem(g, id, viewer!.id))}
                            onPlay={slot => (ITEMS[viewer!.items[slot]].target ? setPendingSlot(slot) : act({ t: 'item', slot }))} />
                        )}
                      </Step>

                      <Step n={2} title="Fire the cannon" hint="blank at yourself = go again">
                        <div className="flex flex-wrap gap-2">
                          <button onClick={() => act({ t: 'fire', target: viewer!.id })}
                            className="btn border border-bone/25 bg-black/30 text-bone hover:border-candle/60">
                            😬 Myself
                          </button>
                          {g.players.filter(p => p.alive && p.id !== viewer!.id).map(t => {
                            const pact = activeTreaty(g, viewer!.id, t.id);
                            return (
                              <TargetTag key={t.id} p={t} pact={!!pact} onClick={() => {
                                if (pact && !window.confirm(`You have a treaty with ${t.name}. Shooting them breaks it: your ${pact.bond}🪙 bond goes to them and you become an Oathbreaker. Fire anyway?`)) return;
                                act({ t: 'fire', target: t.id });
                              }} />
                            );
                          })}
                        </div>
                      </Step>

                      <button className="mt-1 text-sm text-candle/80 underline-offset-4 hover:underline" onClick={() => setShowDeals(v => !v)}>
                        {showDeals ? '▾' : '▸'} Gold, luck &amp; treaties
                      </button>
                      {showDeals && (
                        <div className="animate-rise mt-3 grid gap-2 sm:grid-cols-3">
                          <DealButton icon="🍀" title={`Sell luck · +${SELL_GOLD}🪙`} sub={`−${SELL_FATE}% luck. Blanks at you may turn live. Min ${MIN_FATE}%.`}
                            reason={whyNot(g, viewer!.id, { t: 'sell' })} onClick={() => act({ t: 'sell' })} />
                          <DealButton icon="🏪" title={`Black market · ${BUY_COST}🪙`} sub="A random card, delivered secretly."
                            reason={whyNot(g, viewer!.id, { t: 'buy' })} onClick={() => act({ t: 'buy' })} />
                          <DealButton icon="📜" title="Offer a treaty" sub="No shooting each other for a while. Both put up gold."
                            reason={g.treaties.some(t => t.a === viewer!.id && t.status === 'pending') ? 'Offer already out' : null}
                            onClick={() => {
                              const target = g.players.find(p => p.alive && p.id !== viewer!.id && !activeTreaty(g, viewer!.id, p.id));
                              if (target) setTreatyDraft({ target: target.id, bond: BOND_OPTIONS[0], turns: TREATY_TURNS[0] });
                            }} />
                        </div>
                      )}
                    </>
                  )}
                </div>
              </div>
            )}
          </div>
        </section>

        {/* ---------------- Ledger (right) ---------------- */}
        <aside className="order-3 lg:order-none">
          <div className="paper relative max-h-[560px] overflow-y-auto p-4"
            style={{ backgroundImage: 'var(--grain), repeating-linear-gradient(transparent 0 27px, rgba(107,90,67,0.22) 27px 28px), radial-gradient(120% 90% at 30% 20%, #f1e6cb 0%, #e3d3b0 55%, #cdb88d 100%)' }}>
            <div className="label-ink mb-2">The ledger</div>
            {forgot('log') ? (
              <p className="font-fell italic text-faded">You traded your memory of this war for a second chance. The pages are blank.</p>
            ) : (
              <ul className="space-y-1.5 text-[13.5px] leading-snug">
                {[...g.log].reverse().slice(0, 24).map(l => <li key={l.id} className={`animate-rise ${TONE[l.tone]}`}>{l.text}</li>)}
              </ul>
            )}
          </div>
        </aside>
      </div>

      {/* ---------------- Overlays ---------------- */}
      {fx && <ShotOverlay fx={fx} g={g} />}

      {intro !== null && !fx && (
        <Modal>
          <div className="paper animate-pop mx-auto max-w-md p-6 text-center">
            <div className="label-ink">The cannon is loaded</div>
            <div className="font-display text-5xl text-sepia">Round {intro}</div>
            {forgot('announce') ? (
              <p className="font-fell mt-5 italic text-faded">She says the numbers… and they slip right out of your head.</p>
            ) : (
              <>
                <div className="mt-5 flex justify-center gap-2">
                  {Array.from({ length: g.announced.live }, (_, i) => <span key={`l${i}`} className="animate-deal" style={{ animationDelay: `${i * 80}ms` }}><ShellPip shell="live" size="h-14 w-7" /></span>)}
                  {Array.from({ length: g.announced.blank }, (_, i) => <span key={`b${i}`} className="animate-deal" style={{ animationDelay: `${(g.announced.live + i) * 80}ms` }}><ShellPip shell="blank" size="h-14 w-7" /></span>)}
                  {Array.from({ length: g.announced.quantum }, (_, i) => (
                    <span key={`q${i}`} className="relative"><ShellPip shell="unknown" size="h-14 w-7" /><span className="absolute inset-0 flex items-center justify-center">🌀</span></span>
                  ))}
                </div>
                <p className="font-type mt-5 text-lg text-sepia">
                  “{g.announced.live} live. {g.announced.blank} blank.{g.announced.quantum > 0 ? ` ${g.announced.quantum} undecided.` : ''}”
                </p>
              </>
            )}
            <p className="mt-2 text-sm text-faded">
              Auntie’s honesty: {g.truth}%{g.truth < 100 ? ', so she may be lying.' : '.'} Everyone gets new cards and 🪙.
            </p>
            {g.vetThisRound && <p className="mt-2 text-sm font-bold text-blood">🎖️ A veteran shell is loaded: “{g.vetThisRound}”</p>}
          </div>
        </Modal>
      )}

      {handoff && intro === null && !fx && (
        <Modal onClose={() => setHandoff(null)}>
          <div className="animate-pop text-center">
            <div className="text-6xl">🕯️</div>
            <p className="font-fell mt-4 text-xl italic text-bone/70">Pass the device to</p>
            <p className="font-display candle-glow mt-1 text-5xl" style={{ color: me.color }}>{me.name}</p>
            <button className="btn-primary mt-8 px-10" onClick={() => setHandoff(null)}>I’m {me.name}</button>
          </div>
        </Modal>
      )}

      {localOffer && !busy && !g.winnerId && (
        <Modal>
          <div className="panel animate-pop p-6 text-center">
            <p className="text-sm text-bone/60">Pass the device to</p>
            <p className="font-display text-3xl" style={{ color: playerById(g, localOffer.b)!.color }}>{playerById(g, localOffer.b)!.name}</p>
            <TreatyOffer g={g} t={localOffer} onAnswer={accept => dispatch(localOffer.b, { t: 'answer', treatyId: localOffer.id, accept })} />
          </div>
        </Modal>
      )}

      {secret && !fx && intro === null && !handoff && (
        <Modal>
          <div className="paper animate-pop mx-auto max-w-sm p-6 text-center">
            {!peek ? (
              <>
                <div className="text-5xl">🤫</div>
                <p className="font-fell mt-3 text-xl">A secret for <b style={{ color: viewer?.color }}>{viewer?.name}</b></p>
                {mode === 'local' && <p className="mt-1 text-sm text-faded">Everyone else, look away!</p>}
                <button className="btn-primary mt-6 w-full" onClick={() => setPeek(true)}>Reveal</button>
              </>
            ) : (
              <>
                <p className="font-type text-sepia">{secret.text}</p>
                {secret.shell && (
                  <>
                    <div className="my-5 flex justify-center"><ShellPip shell={secret.shell} size="h-20 w-10" /></div>
                    <p className={`font-display text-4xl ${secret.shell === 'live' ? 'text-blood' : 'text-faded'}`}>{secret.shell.toUpperCase()}</p>
                  </>
                )}
                <button className="btn-paper mt-6 w-full" onClick={() => { setPeek(false); setSeenSecret(secret.seq); }}>Got it, hide it</button>
              </>
            )}
          </div>
        </Modal>
      )}

      {g.winnerId && !fx && <WinOverlay g={g} onContinue={onDone} />}
    </div>
  );
}

// ---------------------------------------------------------------- pieces

function Chip({ children, tone }: { children: ReactNode; tone: 'ember' | 'blood' }) {
  return (
    <span className={`animate-pop rounded-full px-3 py-1 text-xs font-semibold ${tone === 'ember' ? 'bg-ember/20 text-candle' : 'bg-blood/30 text-[#f0b2a8]'}`}>{children}</span>
  );
}

function Honesty({ truth }: { truth: number }) {
  return (
    <div className="text-right" title="Auntie’s honesty. The lower it is, the more likely her live/blank count is a lie. She admits lies at the end of each round.">
      <div className="text-[11px] uppercase tracking-wider text-bone/50">Auntie’s honesty</div>
      <div className="flex items-center gap-2">
        <span className="h-2 w-24 overflow-hidden rounded-full bg-black/40">
          <span className="block h-full rounded-full bg-gradient-to-r from-wax via-ember to-candle transition-all" style={{ width: `${truth}%` }} />
        </span>
        <span className="text-xs tabular-nums text-bone/80">{truth}%</span>
      </div>
    </div>
  );
}

function Step({ n, title, hint, children }: { n: number; title: string; hint: string; children: ReactNode }) {
  return (
    <div className="mb-5">
      <div className="mb-2 flex items-baseline gap-2">
        <span className="font-display flex h-6 w-6 items-center justify-center rounded-full bg-candle/20 text-sm text-candle">{n}</span>
        <span className="font-fell text-lg text-bone">{title}</span>
        <span className="text-xs text-bone/45">{hint}</span>
      </div>
      {children}
    </div>
  );
}

/** Your cards, fanned like a hand. */
function Hand({ items, reasons, onPlay }: { items: Player['items']; reasons: (string | null)[]; onPlay: (slot: number) => void }) {
  const mid = (items.length - 1) / 2;
  return (
    <div className="flex gap-2 overflow-x-auto px-1 pb-2 pt-3 sm:justify-start">
      {items.map((id, slot) => {
        const def = ITEMS[id];
        const reason = reasons[slot];
        const tilt = (slot - mid) * 2.5;
        return (
          <span key={`${slot}-${id}`} className="animate-deal block shrink-0" style={{ animationDelay: `${slot * 50}ms` }}>
          <button disabled={!!reason} onClick={() => onPlay(slot)} title={reason ?? def.desc}
            className="paper group flex h-40 w-28 flex-col items-center p-2 text-center transition-transform duration-150 enabled:hover:!-translate-y-2 enabled:hover:!rotate-0 disabled:opacity-45 disabled:saturate-50"
            style={{ transform: `rotate(${tilt}deg)` }}>
            <span className="label-ink text-[9px]">{def.rarity}</span>
            <span className="my-1.5 flex h-12 w-full items-center justify-center rounded border border-[#8a6f48]/40 bg-[#2b2016]/10 text-3xl">{def.emoji}</span>
            <span className="font-fell text-[15px] leading-tight text-sepia">{def.name}</span>
            <span className="mt-1 text-[10.5px] leading-snug text-faded">{reason ?? def.desc}</span>
          </button>
          </span>
        );
      })}
    </div>
  );
}

function TargetTag({ p, onClick, pact = false }: { p: Player; onClick: () => void; pact?: boolean }) {
  return (
    <button data-target={p.id} onClick={onClick} className="btn group relative overflow-hidden border bg-black/30 pl-4 text-bone hover:bg-black/10"
      style={{ borderColor: `${p.color}aa`, boxShadow: `inset 4px 0 0 ${p.color}` }}>
      <span className="text-xl">{nationById(p.nationId).flag}</span>
      <span className="font-semibold">{p.name}</span>
      <span className="text-xs text-bone/50">🕯️{p.hp}</span>
      {pact && <span title="You have a treaty with them">🤝</span>}
    </button>
  );
}

function DealButton({ icon, title, sub, reason, onClick }: { icon: string; title: string; sub: string; reason: string | null; onClick: () => void }) {
  return (
    <button disabled={!!reason} onClick={onClick} title={reason ?? sub}
      className="flex items-start gap-2 rounded-xl border border-[#6a5038]/60 bg-black/25 p-3 text-left transition enabled:hover:border-candle/60 enabled:hover:bg-candle/5 disabled:opacity-40">
      <span className="text-2xl">{icon}</span>
      <span>
        <span className="block text-sm font-semibold text-bone">{title}</span>
        <span className="block text-xs text-bone/55">{reason ?? sub}</span>
      </span>
    </button>
  );
}

function TreatyOffer({ g, t, onAnswer }: { g: Game; t: Treaty; onAnswer: (accept: boolean) => void }) {
  const from = playerById(g, t.a)!;
  const reason = whyNot(g, t.b, { t: 'answer', treatyId: t.id, accept: true });
  return (
    <div className="paper animate-rise mt-4 p-4 text-left">
      <div className="label-ink mb-1">📜 A treaty is offered</div>
      <p className="font-fell text-[16px] leading-snug">
        <b style={{ color: from.color }}>{from.name}</b> proposes: neither of you fires at the other for the next <b>{t.turns} shots</b>.
        Each of you puts up <b>{t.bond}🪙</b>. Whoever breaks it loses their gold to the other.
      </p>
      <div className="mt-3 flex gap-2">
        <button className="btn-jade px-4 py-2 text-sm" disabled={!!reason} title={reason ?? ''} onClick={() => onAnswer(true)}>🤝 Sign it</button>
        <button className="btn-paper px-4 py-2 text-sm" onClick={() => onAnswer(false)}>Refuse</button>
      </div>
      {reason && <p className="mt-2 text-xs text-blood">{reason}</p>}
    </div>
  );
}

function TreatyDraft({ g, viewer, draft, setDraft, onSend }: {
  g: Game; viewer: Player; draft: { target: string; bond: number; turns: number };
  setDraft: (d: { target: string; bond: number; turns: number } | null) => void; onSend: () => void;
}) {
  const reason = whyNot(g, viewer.id, { t: 'propose', ...draft });
  return (
    <div className="animate-rise space-y-4">
      <p className="font-fell text-lg">📜 Draft a treaty</p>
      <div>
        <div className="mb-1.5 text-xs text-bone/55">With whom?</div>
        <div className="flex flex-wrap gap-2">
          {g.players.filter(p => p.alive && p.id !== viewer.id).map(p => (
            <button key={p.id} onClick={() => setDraft({ ...draft, target: p.id })}
              className={`btn px-3 py-2 text-sm ${draft.target === p.id ? 'text-bone' : 'text-bone/55'}`}
              style={{ border: `1px solid ${p.color}${draft.target === p.id ? '' : '55'}`, background: draft.target === p.id ? `${p.color}33` : 'transparent' }}>
              {nationById(p.nationId).flag} {p.name}
            </button>
          ))}
        </div>
      </div>
      <div className="flex flex-wrap items-center gap-2 text-sm">
        <span className="text-bone/55">Each puts up</span>
        {BOND_OPTIONS.map(b => (
          <button key={b} className={draft.bond === b ? 'btn-paper px-3 py-1.5' : 'btn-ghost px-3 py-1.5'} onClick={() => setDraft({ ...draft, bond: b })}>{b}🪙</button>
        ))}
        <span className="ml-2 text-bone/55">for the next</span>
        {TREATY_TURNS.map(n => (
          <button key={n} className={draft.turns === n ? 'btn-paper px-3 py-1.5' : 'btn-ghost px-3 py-1.5'} onClick={() => setDraft({ ...draft, turns: n })}>{n} shots</button>
        ))}
      </div>
      <div className="flex gap-2">
        <button className="btn-jade" disabled={!!reason} onClick={onSend}>Send offer</button>
        <button className="btn-ghost" onClick={() => setDraft(null)}>Cancel</button>
      </div>
      {reason && <p className="text-sm text-[#f0b2a8]">{reason}</p>}
    </div>
  );
}

function GhostPanel({ g, viewer, target, setTarget, act }: {
  g: Game; viewer: Player; target: string | null; setTarget: (id: string | null) => void; act: (a: Action) => void;
}) {
  const living = g.players.filter(p => p.alive);
  const to = target && living.some(p => p.id === target) ? target : living[0]?.id;
  const whisperBlocked = viewer.whisperRound === g.round;
  const nudgeReason = whyNot(g, viewer.id, { t: 'nudge' });
  return (
    <div className="panel border-ghost/30 p-4" style={{ boxShadow: '0 0 40px rgba(167,179,194,0.12)' }}>
      <div className="mb-3 flex items-center gap-3">
        <span className="animate-float text-4xl">👻</span>
        <div>
          <div className="font-display text-2xl text-ghost">You are a ghost</div>
          <div className="text-sm text-bone/60">Your candles are out, but you can still meddle. You can’t see the shells.</div>
        </div>
      </div>
      <Step n={1} title="Whisper" hint="once per round · they see it big on their screen">
        <div className="mb-2 flex flex-wrap gap-2">
          {living.map(p => (
            <button key={p.id} onClick={() => setTarget(p.id)} className="btn px-3 py-1.5 text-sm text-bone"
              style={{ border: `1px solid ${p.color}${to === p.id ? '' : '44'}`, background: to === p.id ? `${p.color}33` : 'transparent' }}>
              {p.name}
            </button>
          ))}
        </div>
        <div className="flex flex-wrap gap-2">
          {WHISPER_EMOJI.map(e => (
            <button key={e} disabled={whisperBlocked || !to} onClick={() => to && act({ t: 'whisper', to, emoji: e })}
              className="rounded-xl border border-ghost/30 bg-ghost/10 px-3 py-2 text-2xl transition hover:bg-ghost/20 disabled:opacity-30">{e}</button>
          ))}
        </div>
        {whisperBlocked && <p className="mt-2 text-xs text-bone/40">You’ve whispered this round.</p>}
      </Step>
      <Step n={2} title="Nudge the cannon" hint="once per round, shared by all ghosts">
        <button className="btn border border-ghost/40 bg-ghost/15 text-bone" disabled={!!nudgeReason} onClick={() => act({ t: 'nudge' })}
          title="Swap the loaded shell with a random later one. Nobody knows what changed.">🫳 Nudge</button>
        {nudgeReason && <span className="ml-3 text-xs text-bone/40">{nudgeReason}</span>}
      </Step>
    </div>
  );
}

function Seat({ g, p, viewer, active, hit, whisper }: {
  g: Game; p: Player; viewer: Player | undefined; active: boolean; hit: ShotEvent | null; whisper: string | null;
}) {
  const nation = nationById(p.nationId);
  const isViewer = viewer?.id === p.id;
  const hideHp = !isViewer && !!viewer?.amnesia.includes('hp');
  const hideItems = !isViewer && !!viewer?.amnesia.includes('items');
  const treaties = g.treaties.filter(t => t.status === 'active' && (t.a === p.id || t.b === p.id));
  const myNemesis = viewer && g.grudges[viewer.id] === p.id;
  const huntsMe = viewer && g.grudges[p.id] === viewer.id;
  return (
    <div className={`relative w-[220px] shrink-0 overflow-hidden rounded-xl border bg-gradient-to-b from-[#2a1e14] to-[#1a130d] p-3 transition-all lg:w-auto ${p.alive ? '' : 'opacity-60'}`}
      style={{
        borderColor: active ? p.color : '#4a352455',
        boxShadow: active ? `0 0 0 1px ${p.color}, 0 0 26px ${p.color}55` : undefined,
      }}>
      <span className="absolute inset-y-0 left-0 w-1" style={{ background: p.color }} />
      {hit && hit.shell === 'live' && !hit.blocked && <div className="animate-flash pointer-events-none absolute inset-0 bg-blood/60" />}
      {whisper && (
        <div className="animate-pop pointer-events-none absolute inset-0 z-10 flex items-center justify-center bg-[#1a1420]/85 text-5xl">
          <span className="drop-shadow-[0_0_18px_rgba(167,179,194,0.9)]">{whisper}</span>
        </div>
      )}
      <div className="flex items-center gap-2.5 pl-1">
        <span className={`text-3xl leading-none ${p.alive ? '' : 'grayscale'}`} style={{ filter: p.alive ? 'sepia(0.2)' : undefined }}>{p.alive ? nation.flag : '👻'}</span>
        <div className="min-w-0 flex-1">
          <div className="truncate font-semibold" style={{ color: p.color }}>
            {p.isBot && '🤖 '}{p.name}{isViewer && <span className="font-normal text-bone/40"> · you</span>}
          </div>
          <div className="font-fell truncate text-[13px] italic text-bone/50">{p.alive ? nation.name : `ghost of ${nation.name}`}</div>
        </div>
        {active && <span className="rounded px-1.5 py-0.5 text-[10px] font-bold uppercase text-ink" style={{ background: p.color }}>turn</span>}
      </div>
      <div className="mt-2 flex items-end justify-between pl-1">
        {hideHp ? <span className="text-xs text-bone/40">candles forgotten</span> : p.alive ? <Candles hp={p.hp} max={p.maxHp} size="sm" /> : <span className="text-xs text-ghost">haunting the table</span>}
        {p.alive && (
          <span className="text-xs text-bone/60">
            🪙{p.gold} <span className={p.fate < 60 ? 'text-candle' : ''} title="Luck">🍀{p.fate}%</span>
          </span>
        )}
      </div>
      <div className="mt-1.5 flex min-h-[1.4rem] flex-wrap items-center gap-1 pl-1 text-base">
        {p.shield && <Badge title="Iron Dome up: blocks the next live hit">🛡️</Badge>}
        {p.skipNext && <Badge title="Sanctioned: skips their next turn">⛓️</Badge>}
        {p.away && <Badge title="Disconnected. The CPU plays for them until they return.">📴</Badge>}
        {p.oathbreaker && <Badge title="Oathbreaker: broke a treaty">🗡️</Badge>}
        {p.peeker && <Badge title="Caught peeking. Auntie remembers.">👁️</Badge>}
        {myNemesis && <Badge title="Your nemesis: your shots ignore their Iron Dome">😈</Badge>}
        {huntsMe && <Badge title="Holds a grudge against you: their shots ignore your Iron Dome">🎯</Badge>}
        {treaties.map(t => {
          const other = playerById(g, t.a === p.id ? t.b : t.a)!;
          return <Badge key={t.id} title={`Treaty with ${other.name}`}><span style={{ color: other.color }}>🤝</span></Badge>;
        })}
        {p.alive && (hideItems
          ? <span className="text-xs text-bone/40">{p.items.length} cards</span>
          : <span className="ml-auto text-xs text-bone/50" title={p.items.map(i => ITEMS[i].name).join(', ')}>{p.items.length} card{p.items.length === 1 ? '' : 's'}</span>)}
      </div>
    </div>
  );
}

function Badge({ title, children }: { title: string; children: ReactNode }) {
  return <span title={title} className="rounded bg-black/30 px-1 text-sm">{children}</span>;
}

function ShotOverlay({ fx, g }: { fx: ShotEvent; g: Game }) {
  const shooter = playerById(g, fx.shooterId)!;
  const target = playerById(g, fx.targetId)!;
  const self = shooter.id === target.id;
  const live = fx.shell === 'live';
  const sub = useMemo(() => {
    const bits: string[] = [];
    if (fx.quantum) bits.push(`🌀 The undecided shell chose ${fx.shell}`);
    if (fx.fated) bits.push('🍀 Fate collected: the blank turned live');
    if (fx.vet) bits.push(`🎖️ “${fx.vet}”`);
    if (fx.betrayal) bits.push('🗡️ The treaty is broken');
    return bits;
  }, [fx]);
  return (
    <div className="pointer-events-none fixed inset-0 z-30 flex items-center justify-center">
      {live && !fx.blocked && <div className="animate-flash absolute inset-0 bg-blood/50" />}
      <div className="animate-pop text-center drop-shadow-[0_0_30px_rgba(0,0,0,0.95)]">
        <div className={`font-display text-7xl sm:text-9xl ${live ? 'text-[#e4574a] neon-title' : 'text-bone/85'}`}>
          {fx.blocked ? 'Blocked' : live ? 'BANG' : '…click'}
        </div>
        <div className="paper mt-3 inline-block px-5 py-2 text-lg">
          <b style={{ color: shooter.color }}>{shooter.name}</b> <span className="text-faded">fired at</span> {self ? <b>themself</b> : <b style={{ color: target.color }}>{target.name}</b>}
          {live && !fx.blocked && <span className="text-blood"> · a candle goes out{fx.damage > 1 ? ` (×${fx.damage})` : ''}</span>}
          {!live && self && <span className="text-[#4f6a2a]"> · and goes again</span>}
        </div>
        {sub.map(s => <div key={s} className="mt-2 text-sm font-semibold text-candle">{s}</div>)}
      </div>
    </div>
  );
}

function WinOverlay({ g, onContinue }: { g: Game; onContinue: () => void }) {
  const ending = g.endingId ? endingById(g.endingId) : undefined;
  const winners = (g.sharedWin ?? [g.winnerId!]).map(id => playerById(g, id)!).filter(Boolean);
  return (
    <>
      <Confetti />
      <Modal>
        <div className="animate-pop text-center">
          <div className="text-7xl">{g.sharedWin ? '🍵' : nationById(winners[0].nationId).flag}</div>
          {ending && (
            <div className="paper mx-auto mt-5 max-w-md p-5">
              <div className="label-ink">An ending</div>
              <div className="font-display text-3xl text-sepia">{ending.title}</div>
              <p className="font-fell mt-1 text-lg italic text-sepia/80">{ending.text}</p>
            </div>
          )}
          <div className="font-display candle-glow mt-5 text-4xl sm:text-5xl">
            {winners.map((w, i) => <span key={w.id} style={{ color: w.color }}>{i > 0 && ' & '}{w.name}</span>)}
          </div>
          <div className="font-fell mt-1 text-2xl italic text-candle">{g.sharedWin ? 'share the peace' : 'is the last nation standing'}</div>
          <button className="btn-primary mt-8 px-10 py-4" onClick={onContinue}>See results</button>
        </div>
      </Modal>
    </>
  );
}
