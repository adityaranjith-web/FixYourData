import { useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import {
  BOND_OPTIONS, BUY_COST, ITEMS, MIN_FATE, NARRATOR, SELL_FATE, SELL_GOLD, TREATY_TURNS, WHISPER_EMOJI,
  endingById, nationById,
} from '../game/data';
import { activeTreaty, canUseItem, current, playerById, validTargets, whyNot } from '../game/engine';
import { sfx } from '../game/sfx';
import { useStore } from '../game/store';
import type { Action, Amnesia, Game, LogTone, Player, ShotEvent } from '../game/types';
import { Confetti, Hearts, ShellPip } from './ui';

const TONE: Record<LogTone, string> = {
  hit: 'text-rose-300',
  miss: 'text-slate-400',
  item: 'text-sky-300',
  info: 'text-white/70',
  death: 'text-red-400 font-bold',
  win: 'text-amber-300 font-bold',
  round: 'text-amber-200',
  narrator: 'text-orange-200 italic',
  ghost: 'text-violet-300',
  treaty: 'text-emerald-300',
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

// Auntie's greeting to anyone who opens developer tools.
let consoleGreeted = false;
function greetConsole() {
  if (consoleGreeted) return;
  consoleGreeted = true;
  console.log(
    '%c🏮 Auntie Fate sees you.%c\nLooking for the shells in here? Go ahead. I remember everyone who peeks.',
    'font-size:20px;font-weight:bold;color:#fb923c',
    'font-size:13px;color:#fdba74',
  );
}

export default function Table({ g, viewerId, mode, dispatch, onQuit, onDone }: Props) {
  const { meta } = useStore();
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
  const lastLogId = useRef(g.log[g.log.length - 1]?.id ?? 0);
  const prevTurnId = useRef<string>(me.id);
  const seenWhisper = useRef(g.whispers[g.whispers.length - 1]?.seq ?? 0);
  const rackKey = useRef('');

  // Round intro overlay whenever a new set of shells is loaded (after any shot animation finishes).
  useEffect(() => setIntro(g.round), [g.round]);
  useEffect(() => {
    if (intro === null || fx) return;
    sfx.load();
    const t = window.setTimeout(() => setIntro(null), 2800);
    return () => window.clearTimeout(t);
  }, [intro, fx]);

  // Shot effects.
  useEffect(() => {
    const shot = g.lastShot;
    if (!shot) return;
    setFx(shot);
    if (shot.betrayal) sfx.betray();
    if (shot.shell === 'live') sfx.bang(); else sfx.click();
    const t = window.setTimeout(() => setFx(null), 1300);
    return () => window.clearTimeout(t);
  }, [g.lastShot?.seq]);

  // Sounds for log events (covers everyone's actions, including CPUs and remote players).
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

  // Whispers from the dead, addressed to the viewer.
  useEffect(() => {
    const fresh = g.whispers.filter(w => w.seq > seenWhisper.current && w.to === viewerId);
    seenWhisper.current = g.whispers[g.whispers.length - 1]?.seq ?? seenWhisper.current;
    if (!fresh.length) return;
    setWhisper(fresh[fresh.length - 1].emoji);
    sfx.whisper();
    const t = window.setTimeout(() => setWhisper(null), 2600);
    return () => window.clearTimeout(t);
  }, [g.whispers, viewerId]);

  // Pass-the-device prompt (local mode only).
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
    const t = window.setTimeout(() => {
      sfx.rack(kind);
      setCue({ key: Date.now(), kind });
    }, 350);
    return () => window.clearTimeout(t);
  }, [busy, g.seq, g.turn, g.shells, g.winnerId]);

  // Tab title shows the viewer's health.
  useEffect(() => {
    const p = viewer ?? me;
    document.title = g.winnerId
      ? '👑 Nation Roulette'
      : `${'❤️'.repeat(p.hp)}${'🖤'.repeat(Math.max(0, p.maxHp - p.hp))} · Nation Roulette`;
    return () => { document.title = 'Nation Roulette'; };
  }, [viewer?.hp, me.hp, g.winnerId]);

  // The game knows things it shouldn't: looking away and opening developer tools (online only).
  const canBeCaught = mode === 'online' && !!viewer?.alive && !g.winnerId;
  useEffect(() => {
    greetConsole();
    if (!canBeCaught || !viewerId) return;
    // Caught when you come back after 2+ seconds away. Closing the tab never counts.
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
    return () => {
      document.removeEventListener('visibilitychange', onVis);
      window.clearInterval(timer);
    };
  }, [canBeCaught, viewerId, dispatch]);

  const act = (a: Action) => viewerId && dispatch(viewerId, a);
  const myTurn = !!viewer && viewer.id === me.id && viewer.alive && !busy && !g.winnerId && !isCpu(viewer);
  const pendingItem = pendingSlot !== null && viewer ? viewer.items[pendingSlot] : null;
  const shakeKey = fx?.shell === 'live' && !fx.blocked ? fx.seq : 0;

  const secret = g.secrets.find(s => s.seq > seenSecret && s.playerId === viewerId);
  const offersToMe = g.treaties.filter(t => t.status === 'pending' && t.b === viewerId);
  const localOffer = mode === 'local'
    ? g.treaties.find(t => t.status === 'pending' && !playerById(g, t.b)!.isBot)
    : undefined;

  const quit = () => {
    if (window.confirm(mode === 'online' ? 'Leave this room?' : 'Quit this match? Nobody gets rewards.')) onQuit();
  };

  return (
    <div className="mx-auto w-full max-w-6xl px-4 pb-16 pt-3">
      <div key={shakeKey} className={shakeKey ? 'animate-shake' : ''}>
        {/* Cannon / shells */}
        <div className="panel mb-3 flex flex-wrap items-center gap-x-6 gap-y-3 p-4">
          <div>
            <div className="font-display text-xl text-white">Round {g.round}</div>
            <div className="text-xs text-white/60">
              {forgot('announce') ? (
                <span title="You forgot this with a Chronoshard">Auntie said… you can't remember.</span>
              ) : (
                <>
                  Auntie says <span className="font-bold text-rose-300">{g.announced.live} live</span> ·{' '}
                  <span className="font-bold text-slate-300">{g.announced.blank} blank</span>
                  {g.announced.quantum > 0 && <> · <span className="font-bold text-violet-300">{g.announced.quantum} 🌀</span></>}
                </>
              )}
            </div>
          </div>
          <div className="flex items-center gap-2" title="How honest Auntie is being. Low Truth means the announced counts may be lies.">
            <span className="text-xs text-white/50">Truth</span>
            <div className="h-2 w-20 overflow-hidden rounded-full bg-white/10">
              <div className="h-full rounded-full bg-gradient-to-r from-red-500 via-amber-400 to-emerald-400" style={{ width: `${g.truth}%` }} />
            </div>
            <span className="text-xs tabular-nums text-white/70">{g.truth}%</span>
          </div>
          <div className="flex items-end gap-1.5" aria-label={`${g.shells.length} shells left`}>
            <span className="mr-1 text-2xl">🎯</span>
            {g.shells.map((_, i) => {
              const known = viewerId ? g.knowledge[viewerId]?.[i] : null;
              return <ShellPip key={i} shell={known ?? 'unknown'} />;
            })}
            {meta.visualCues && cue && !busy && (
              <span key={cue.key} className="animate-flash ml-2 flex items-end gap-0.5" title="Rack sound, shown visually">
                {[0, 1, 2].map(i => (
                  <span key={i} className="w-1 rounded-full bg-amber-300" style={{ height: `${(cue.kind === 'live' ? 14 : cue.kind === 'blank' ? 12 : 13) + i * 3}px` }} />
                ))}
              </span>
            )}
          </div>
          <div className="flex items-end gap-1" aria-label="Spent shells">
            <span className="mr-1 text-xs text-white/50">spent</span>
            {forgot('spent') ? <span className="text-xs text-white/30">forgotten</span> : (
              <>
                {g.spent.length === 0 && <span className="text-xs text-white/30">none yet</span>}
                {g.spent.map((s, i) => (
                  <span key={i} className="relative" title={`${s.kind}${s.quantum ? ' (was Schrödinger)' : ''}${s.vet ? ` · ${s.vet}` : ''}`}>
                    <ShellPip shell={s.kind} size="h-5 w-2.5" />
                    {s.quantum && <span className="absolute -top-2 left-1/2 -translate-x-1/2 text-[9px]">🌀</span>}
                  </span>
                ))}
              </>
            )}
          </div>
          <div className="flex flex-wrap gap-2">
            {g.doubleCharge && <span className="animate-pop rounded-full bg-orange-500/20 px-3 py-1 text-xs font-bold text-orange-300">💥 DOUBLE</span>}
            {g.vetThisRound && <span className="rounded-full bg-red-500/15 px-3 py-1 text-xs font-bold text-red-300" title="A shell that killed in a past game. Always live, +1 damage.">🎖️ {g.vetThisRound}</span>}
          </div>
          <button className="btn-ghost ml-auto px-3 py-2 text-sm" onClick={quit}>{mode === 'online' ? 'Leave' : 'Quit'}</button>
        </div>

        {/* Narrator */}
        {g.narration && (
          <div key={g.narration.seq} className="animate-rise mb-3 flex items-start gap-3 rounded-2xl border border-orange-400/20 bg-orange-500/5 px-4 py-3">
            <span className="text-2xl">{NARRATOR.emoji}</span>
            <p className="text-sm italic text-orange-100/90"><b className="not-italic text-orange-300">{NARRATOR.name}:</b> {g.narration.text}</p>
          </div>
        )}

        {/* Players */}
        <div className={`grid grid-cols-2 gap-3 ${g.players.length >= 4 ? 'lg:grid-cols-4' : 'md:grid-cols-3'}`}>
          {g.players.map(p => (
            <PlayerCard
              key={p.id}
              g={g}
              p={p}
              viewer={viewer}
              active={p.id === me.id && !g.winnerId}
              hit={fx?.targetId === p.id ? fx : null}
              whisper={p.id === viewerId ? whisper : null}
            />
          ))}
        </div>
      </div>

      <div className="mt-4 grid gap-4 lg:grid-cols-[1fr_340px]">
        {/* Action panel */}
        <div className="panel p-4 sm:p-5" style={{ boxShadow: `0 0 36px ${(viewer ?? me).color}33` }}>
          {g.winnerId ? (
            <p className="py-6 text-center text-white/60">The war is over.</p>
          ) : viewer && !viewer.alive ? (
            <GhostPanel g={g} viewer={viewer} target={ghostTarget} setTarget={setGhostTarget} act={act} />
          ) : !myTurn ? (
            <div className="py-4">
              <div className="flex items-center gap-3 text-lg">
                <span className="text-3xl">{isCpu(me) ? '🤖' : '⏳'}</span>
                <span>
                  <b style={{ color: me.color }}>{me.name}</b>
                  {me.away ? ' is disconnected. The CPU is covering' : isCpu(me) ? ' is plotting' : "'s turn"}
                  <span className="animate-pulse">…</span>
                </span>
              </div>
              {!viewer && <p className="mt-2 text-sm text-white/50">You're spectating. The room is full.</p>}
              {offersToMe.map(t => (
                <TreatyOffer key={t.id} g={g} t={t} onAnswer={accept => act({ t: 'answer', treatyId: t.id, accept })} />
              ))}
            </div>
          ) : (
            <>
              <div className="mb-4 flex flex-wrap items-baseline gap-2">
                <span className="font-display text-lg" style={{ color: viewer!.color }}>{viewer!.name}</span>
                <span className="text-white/60">it's your move</span>
                <span className="ml-auto text-sm text-amber-300">🪙 {viewer!.gold} · 🍀 Fate {viewer!.fate}%</span>
              </div>

              {pendingItem ? (
                <div className="animate-rise">
                  <p className="mb-3 text-sm text-white/70">Use {ITEMS[pendingItem].emoji} <b>{ITEMS[pendingItem].name}</b> on…</p>
                  <div className="flex flex-wrap gap-2">
                    {validTargets(g, pendingItem).map(t => (
                      <button key={t.id} className="btn-ghost" style={{ borderColor: t.color }}
                        onClick={() => { act({ t: 'item', slot: pendingSlot!, target: t.id }); setPendingSlot(null); }}>
                        {nationById(t.nationId).flag} {t.name}
                      </button>
                    ))}
                    <button className="btn-ghost text-white/60" onClick={() => setPendingSlot(null)}>Cancel</button>
                  </div>
                </div>
              ) : treatyDraft ? (
                <TreatyDraft g={g} viewer={viewer!} draft={treatyDraft} setDraft={setTreatyDraft}
                  onSend={() => { act({ t: 'propose', ...treatyDraft }); setTreatyDraft(null); }} />
              ) : (
                <>
                  <SectionLabel>Your items</SectionLabel>
                  {viewer!.items.length === 0 ? (
                    <p className="mb-4 text-sm text-white/40">Empty pockets. Pure luck this turn.</p>
                  ) : (
                    <div className="mb-4 grid grid-cols-2 gap-2 sm:grid-cols-4">
                      {viewer!.items.map((id, slot) => {
                        const reason = canUseItem(g, id, viewer!.id);
                        const def = ITEMS[id];
                        return (
                          <button key={slot} disabled={!!reason} title={reason ?? def.desc}
                            onClick={() => (def.target ? setPendingSlot(slot) : act({ t: 'item', slot }))}
                            className="group flex flex-col items-start rounded-2xl border border-white/10 bg-black/30 p-2.5 text-left transition hover:border-sky-400/60 hover:bg-sky-500/10 disabled:opacity-35 disabled:hover:border-white/10 disabled:hover:bg-black/30">
                            <span className="text-2xl">{def.emoji}</span>
                            <span className="text-sm font-bold">{def.name}</span>
                            <span className="text-[11px] leading-snug text-white/50">{reason ?? def.desc}</span>
                          </button>
                        );
                      })}
                    </div>
                  )}

                  <SectionLabel>Wheel and deal</SectionLabel>
                  <div className="mb-4 flex flex-wrap gap-2">
                    <button className="btn-ghost text-sm" disabled={!!whyNot(g, viewer!.id, { t: 'sell' })} onClick={() => act({ t: 'sell' })}
                      title={`Lose ${SELL_FATE}% Fate, gain ${SELL_GOLD} gold. Blanks fired at you may turn live. Minimum ${MIN_FATE}%.`}>
                      🍀 Sell luck (+{SELL_GOLD}🪙)
                    </button>
                    <button className="btn-ghost text-sm" disabled={!!whyNot(g, viewer!.id, { t: 'buy' })} onClick={() => act({ t: 'buy' })}
                      title="A random item, secretly.">
                      🏪 Black market ({BUY_COST}🪙)
                    </button>
                    <button className="btn-ghost text-sm"
                      disabled={g.treaties.some(t => t.a === viewer!.id && t.status === 'pending')}
                      onClick={() => {
                        const target = g.players.find(p => p.alive && p.id !== viewer!.id && !activeTreaty(g, viewer!.id, p.id));
                        if (target) setTreatyDraft({ target: target.id, bond: BOND_OPTIONS[0], turns: TREATY_TURNS[0] });
                      }}>
                      📜 Offer treaty
                    </button>
                  </div>

                  <SectionLabel>Fire the cannon at…</SectionLabel>
                  <div className="flex flex-wrap gap-2">
                    <button className="btn-ghost border-white/30" onClick={() => act({ t: 'fire', target: viewer!.id })} title="A blank means you go again">
                      😬 Myself
                    </button>
                    {g.players.filter(p => p.alive && p.id !== viewer!.id).map(t => {
                      const pact = activeTreaty(g, viewer!.id, t.id);
                      return (
                        <button key={t.id}
                          onClick={() => {
                            if (pact && !window.confirm(`You have a treaty with ${t.name}. Shooting them breaks it: you lose your ${pact.bond} gold bond to them and become an Oathbreaker. Fire anyway?`)) return;
                            act({ t: 'fire', target: t.id });
                          }}
                          className="btn text-white"
                          style={{ background: `${t.color}26`, border: `1px solid ${t.color}`, boxShadow: `0 0 14px ${t.color}55` }}>
                          {nationById(t.nationId).flag} {t.name}{pact && ' 🤝'}
                        </button>
                      );
                    })}
                  </div>
                  <p className="mt-3 text-xs text-white/40">Shoot yourself with a blank and you go again. Listen to the rack: live is a little deeper.</p>
                </>
              )}
            </>
          )}
        </div>

        {/* Log */}
        <div className="panel max-h-96 overflow-y-auto p-4">
          <SectionLabel>War log</SectionLabel>
          {forgot('log') ? (
            <p className="text-sm text-white/40">You traded your memory of the war for a second chance. The page is blank.</p>
          ) : (
            <ul className="space-y-1.5 text-sm">
              {[...g.log].reverse().slice(0, 18).map(l => (
                <li key={l.id} className={`animate-rise ${TONE[l.tone]}`}>{l.text}</li>
              ))}
            </ul>
          )}
        </div>
      </div>

      {/* ---------- Overlays ---------- */}
      {fx && <ShotOverlay fx={fx} g={g} />}

      {intro !== null && !fx && (
        <Overlay>
          <div className="animate-pop text-center">
            <div className="font-display text-4xl text-white sm:text-6xl">ROUND {intro}</div>
            {forgot('announce') ? (
              <p className="mt-6 text-white/60">Auntie announces the shells… but you can't hold onto the numbers.</p>
            ) : (
              <>
                <div className="mt-6 flex justify-center gap-2">
                  {Array.from({ length: g.announced.live }, (_, i) => <ShellPip key={`l${i}`} shell="live" size="h-14 w-7" />)}
                  {Array.from({ length: g.announced.blank }, (_, i) => <ShellPip key={`b${i}`} shell="blank" size="h-14 w-7" />)}
                  {Array.from({ length: g.announced.quantum }, (_, i) => (
                    <span key={`q${i}`} className="relative"><ShellPip shell="unknown" size="h-14 w-7" /><span className="absolute inset-0 flex items-center justify-center">🌀</span></span>
                  ))}
                </div>
                <p className="mt-5 text-lg">
                  <span className="text-orange-200">“</span>
                  <b className="text-rose-300">{g.announced.live} live</b> · <b className="text-slate-300">{g.announced.blank} blank</b>
                  {g.announced.quantum > 0 && <> · <b className="text-violet-300">{g.announced.quantum} Schrödinger</b></>}
                  <span className="text-orange-200">,” says Auntie.</span>
                </p>
              </>
            )}
            <p className="mt-1 text-sm text-white/60">Truth {g.truth}%{g.truth < 100 ? '. She might be lying.' : '.'} New supplies and gold handed out.</p>
            {g.vetThisRound && <p className="mt-2 text-sm font-bold text-red-300">🎖️ A veteran shell is loaded: “{g.vetThisRound}”</p>}
          </div>
        </Overlay>
      )}

      {handoff && intro === null && !fx && (
        <Overlay onClick={() => setHandoff(null)}>
          <div className="animate-pop text-center">
            <div className="text-6xl">📱</div>
            <p className="mt-4 text-white/70">Pass the device to</p>
            <p className="font-display mt-1 text-4xl" style={{ color: me.color }}>{me.name}</p>
            <button className="btn-primary mt-8 px-10" onClick={() => setHandoff(null)}>I'm {me.name}, let's go</button>
          </div>
        </Overlay>
      )}

      {localOffer && !busy && !g.winnerId && (
        <Overlay>
          <div className="animate-pop panel max-w-sm p-6 text-center">
            <p className="text-sm text-white/60">Pass the device to</p>
            <p className="font-display text-2xl" style={{ color: playerById(g, localOffer.b)!.color }}>{playerById(g, localOffer.b)!.name}</p>
            <TreatyOffer g={g} t={localOffer} onAnswer={accept => dispatch(localOffer.b, { t: 'answer', treatyId: localOffer.id, accept })} />
          </div>
        </Overlay>
      )}

      {secret && !fx && intro === null && !handoff && (
        <Overlay>
          <div className="animate-pop panel max-w-sm p-6 text-center">
            {!peek ? (
              <>
                <div className="text-5xl">🤫</div>
                <p className="mt-3 text-lg">Secret for <b style={{ color: viewer?.color }}>{viewer?.name}</b></p>
                {mode === 'local' && <p className="mt-1 text-sm text-white/60">Everyone else, look away!</p>}
                <button className="btn-primary mt-6 w-full" onClick={() => setPeek(true)}>👀 Reveal</button>
              </>
            ) : (
              <>
                <p className="text-white/70">{secret.text}</p>
                {secret.shell && (
                  <>
                    <div className="my-5 flex justify-center"><ShellPip shell={secret.shell} size="h-20 w-10" /></div>
                    <p className={`font-display text-3xl ${secret.shell === 'live' ? 'text-rose-400' : 'text-slate-300'}`}>{secret.shell.toUpperCase()}</p>
                  </>
                )}
                <button className="btn-ghost mt-6 w-full" onClick={() => { setPeek(false); setSeenSecret(secret.seq); }}>Got it, hide</button>
              </>
            )}
          </div>
        </Overlay>
      )}

      {g.winnerId && !fx && <WinOverlay g={g} onContinue={onDone} />}
    </div>
  );
}

const isCpu = (p: Player) => p.isBot || p.away;

function SectionLabel({ children }: { children: ReactNode }) {
  return <div className="mb-2 text-xs font-bold uppercase tracking-wider text-white/50">{children}</div>;
}

function Overlay({ children, onClick }: { children: ReactNode; onClick?: () => void }) {
  return (
    <div className="fixed inset-0 z-40 flex items-center justify-center bg-black/80 p-4 backdrop-blur-sm" onClick={onClick}>
      <div onClick={e => e.stopPropagation()}>{children}</div>
    </div>
  );
}

function TreatyOffer({ g, t, onAnswer }: { g: Game; t: Game['treaties'][number]; onAnswer: (accept: boolean) => void }) {
  const from = playerById(g, t.a)!;
  const reason = whyNot(g, t.b, { t: 'answer', treatyId: t.id, accept: true });
  return (
    <div className="animate-rise mt-4 rounded-2xl border border-emerald-400/30 bg-emerald-500/10 p-4">
      <p className="text-sm">
        📜 <b style={{ color: from.color }}>{from.name}</b> offers a treaty: neither of you shoots the other for{' '}
        <b>{t.turns} shots</b>. Each puts up a <b>{t.bond}🪙</b> bond. Whoever breaks it loses their bond to the other.
      </p>
      <div className="mt-3 flex gap-2">
        <button className="btn-jade px-4 py-2 text-sm" disabled={!!reason} title={reason ?? ''} onClick={() => onAnswer(true)}>🤝 Sign</button>
        <button className="btn-ghost px-4 py-2 text-sm" onClick={() => onAnswer(false)}>✋ Refuse</button>
      </div>
    </div>
  );
}

function TreatyDraft({ g, viewer, draft, setDraft, onSend }: {
  g: Game; viewer: Player; draft: { target: string; bond: number; turns: number };
  setDraft: (d: { target: string; bond: number; turns: number } | null) => void; onSend: () => void;
}) {
  const reason = whyNot(g, viewer.id, { t: 'propose', ...draft });
  return (
    <div className="animate-rise space-y-3">
      <p className="text-sm text-white/70">📜 Offer a non-aggression treaty. They answer before the next shots land.</p>
      <div className="flex flex-wrap gap-2">
        {g.players.filter(p => p.alive && p.id !== viewer.id).map(p => (
          <button key={p.id} onClick={() => setDraft({ ...draft, target: p.id })}
            className={`btn px-3 py-2 text-sm ${draft.target === p.id ? 'text-white' : 'text-white/60'}`}
            style={{ border: `1px solid ${p.color}${draft.target === p.id ? '' : '55'}`, background: draft.target === p.id ? `${p.color}33` : 'transparent' }}>
            {nationById(p.nationId).flag} {p.name}
          </button>
        ))}
      </div>
      <div className="flex flex-wrap items-center gap-2 text-sm">
        <span className="text-white/60">Bond</span>
        {BOND_OPTIONS.map(b => (
          <button key={b} className={`btn px-3 py-1.5 ${draft.bond === b ? 'bg-amber-500/30 text-amber-200' : 'btn-ghost'}`} onClick={() => setDraft({ ...draft, bond: b })}>{b}🪙</button>
        ))}
        <span className="ml-3 text-white/60">For</span>
        {TREATY_TURNS.map(n => (
          <button key={n} className={`btn px-3 py-1.5 ${draft.turns === n ? 'bg-emerald-500/30 text-emerald-200' : 'btn-ghost'}`} onClick={() => setDraft({ ...draft, turns: n })}>{n} shots</button>
        ))}
      </div>
      <div className="flex gap-2">
        <button className="btn-jade" disabled={!!reason} onClick={onSend}>Send offer</button>
        <button className="btn-ghost" onClick={() => setDraft(null)}>Cancel</button>
      </div>
      {reason && <p className="text-sm text-rose-300">{reason}</p>}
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
    <div>
      <div className="mb-3 flex items-center gap-3">
        <span className="text-4xl">👻</span>
        <div>
          <div className="font-display text-lg text-violet-300">You are a ghost</div>
          <div className="text-sm text-white/60">You can't see the shells, but you can still meddle.</div>
        </div>
      </div>
      <SectionLabel>Whisper (once per round)</SectionLabel>
      <div className="mb-2 flex flex-wrap gap-2">
        {living.map(p => (
          <button key={p.id} onClick={() => setTarget(p.id)} className="btn px-3 py-1.5 text-sm"
            style={{ border: `1px solid ${p.color}${to === p.id ? '' : '44'}`, background: to === p.id ? `${p.color}33` : 'transparent' }}>
            {p.name}
          </button>
        ))}
      </div>
      <div className="mb-4 flex flex-wrap gap-2">
        {WHISPER_EMOJI.map(e => (
          <button key={e} disabled={whisperBlocked || !to} onClick={() => to && act({ t: 'whisper', to, emoji: e })}
            className="rounded-xl border border-violet-400/30 bg-violet-500/10 px-3 py-2 text-2xl transition hover:bg-violet-500/25 disabled:opacity-30">
            {e}
          </button>
        ))}
      </div>
      {whisperBlocked && <p className="-mt-2 mb-3 text-xs text-white/40">You've whispered this round.</p>}
      <SectionLabel>Nudge the cannon (once per round, shared by all ghosts)</SectionLabel>
      <button className="btn border border-violet-400/50 bg-violet-600/30 text-violet-100" disabled={!!nudgeReason} onClick={() => act({ t: 'nudge' })}
        title="Swap the loaded shell with a random later one. Nobody knows what changed.">
        🫳 Nudge
      </button>
      {nudgeReason && <span className="ml-3 text-xs text-white/40">{nudgeReason}</span>}
    </div>
  );
}

function PlayerCard({ g, p, viewer, active, hit, whisper }: {
  g: Game; p: Player; viewer: Player | undefined; active: boolean; hit: ShotEvent | null; whisper: string | null;
}) {
  const nation = nationById(p.nationId);
  const isViewer = viewer?.id === p.id;
  const hideHp = !isViewer && !!viewer?.amnesia.includes('hp');
  const hideItems = !isViewer && !!viewer?.amnesia.includes('items');
  const treaties = g.treaties.filter(t => t.status === 'active' && (t.a === p.id || t.b === p.id));
  const myNemesis = viewer && g.grudges[viewer.id] === p.id;
  const huntsMe = viewer && g.grudges[p.id] === viewer.id;
  const prophecyRevealed = g.winnerId && p.prophecy;
  return (
    <div
      className={`relative overflow-hidden rounded-3xl border-2 bg-black/40 p-3 transition-all duration-300 sm:p-4 ${p.alive ? '' : 'opacity-60'} ${active ? 'scale-[1.02]' : ''}`}
      style={{
        borderColor: active ? p.color : `${p.color}40`,
        boxShadow: active ? `0 0 28px ${p.color}aa, inset 0 0 24px ${p.color}22` : undefined,
      }}
    >
      {hit && hit.shell === 'live' && !hit.blocked && <div className="animate-flash pointer-events-none absolute inset-0 bg-red-500/50" />}
      {whisper && (
        <div className="animate-pop pointer-events-none absolute inset-0 z-10 flex items-center justify-center bg-violet-950/70 text-6xl">
          <span className="drop-shadow-[0_0_20px_rgba(167,139,250,0.9)]">{whisper}</span>
        </div>
      )}
      <div className="flex items-start gap-2">
        <span className={`text-4xl leading-none sm:text-5xl ${p.alive ? '' : 'grayscale'}`}>{p.alive ? nation.flag : '👻'}</span>
        <div className="min-w-0 flex-1">
          <div className="truncate font-bold" style={{ color: p.color }}>
            {p.isBot && '🤖 '}{p.name}{isViewer && <span className="text-white/40"> (you)</span>}
          </div>
          <div className="truncate text-xs text-white/50">{p.alive ? nation.name : `ghost of ${nation.name}`}</div>
        </div>
      </div>
      <div className="mt-2">
        {hideHp ? <span className="text-sm text-white/40">❓ health forgotten</span> : <Hearts hp={p.hp} max={p.maxHp} size="text-sm sm:text-base" />}
      </div>
      {p.alive && (
        <div className="mt-1 flex gap-3 text-xs text-white/60">
          <span title="Gold">🪙 {p.gold}</span>
          <span title="Fate: blanks fired at this player turn live with chance (100 - Fate) / 200" className={p.fate < 60 ? 'text-amber-300' : ''}>🍀 {p.fate}%</span>
        </div>
      )}
      <div className="mt-2 flex min-h-[1.5rem] flex-wrap items-center gap-1 text-lg">
        {p.shield && <Badge title="Iron Dome up">🛡️</Badge>}
        {p.skipNext && <Badge title="Sanctioned: skips next turn">⛓️</Badge>}
        {p.away && <Badge title="Disconnected. The CPU is playing for them.">📴</Badge>}
        {p.oathbreaker && <Badge title="Oathbreaker: broke a treaty">🗡️</Badge>}
        {p.peeker && <Badge title="Caught peeking. Auntie remembers.">👁️</Badge>}
        {myNemesis && <Badge title="Your nemesis: your shots ignore their Iron Dome">😈</Badge>}
        {huntsMe && <Badge title="They hold a grudge against you: their shots ignore your Iron Dome">🎯</Badge>}
        {treaties.map(t => {
          const other = playerById(g, t.a === p.id ? t.b : t.a)!;
          return <Badge key={t.id} title={`Treaty with ${other.name} until shot #${t.expiresShot}`}><span style={{ color: other.color }}>🤝</span></Badge>;
        })}
        {hideItems ? <span className="text-xs text-white/40">{p.items.length} forgotten items</span> : p.items.map((it, i) => <span key={i} title={ITEMS[it].name}>{ITEMS[it].emoji}</span>)}
      </div>
      {prophecyRevealed && (
        <div className="mt-1 text-xs text-white/50">🔮 prophecy revealed after the war</div>
      )}
      {active && (
        <span className="absolute right-2 top-2 rounded-full px-2 py-0.5 text-[10px] font-bold uppercase text-black" style={{ background: p.color }}>Turn</span>
      )}
    </div>
  );
}

function Badge({ title, children }: { title: string; children: ReactNode }) {
  return <span title={title} className="rounded-full bg-white/10 px-1.5 text-sm">{children}</span>;
}

function ShotOverlay({ fx, g }: { fx: ShotEvent; g: Game }) {
  const shooter = playerById(g, fx.shooterId)!;
  const target = playerById(g, fx.targetId)!;
  const self = shooter.id === target.id;
  const live = fx.shell === 'live';
  const sub = useMemo(() => {
    const bits: string[] = [];
    if (fx.quantum) bits.push(`🌀 Schrödinger shell collapsed ${fx.shell.toUpperCase()}`);
    if (fx.fated) bits.push('🍀 Fate collected its debt');
    if (fx.vet) bits.push(`🎖️ "${fx.vet}"`);
    if (fx.betrayal) bits.push('🗡️ TREATY BROKEN');
    return bits;
  }, [fx]);
  return (
    <div className="pointer-events-none fixed inset-0 z-30 flex items-center justify-center">
      {live && !fx.blocked && <div className="animate-flash absolute inset-0 bg-red-600/40" />}
      <div className="animate-pop text-center drop-shadow-[0_0_30px_rgba(0,0,0,0.9)]">
        <div className={`font-display text-6xl sm:text-8xl ${live ? 'neon-title text-rose-500' : 'text-slate-300'}`}>
          {fx.blocked ? 'BLOCKED' : live ? 'BANG!' : '*click*'}
        </div>
        <div className="mt-2 rounded-full bg-black/70 px-4 py-2 text-lg">
          <b style={{ color: shooter.color }}>{shooter.name}</b> → {self ? 'themself' : <b style={{ color: target.color }}>{target.name}</b>}
          {live && !fx.blocked && <span className="text-rose-300"> −{fx.damage} ❤️</span>}
          {!live && self && <span className="text-emerald-300"> · goes again!</span>}
        </div>
        {sub.map(s => <div key={s} className="mt-2 text-sm font-bold text-amber-200">{s}</div>)}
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
      <Overlay>
        <div className="animate-pop max-w-lg text-center">
          <div className="text-7xl">{g.sharedWin ? '🍵' : nationById(winners[0].nationId).flag}</div>
          {ending && (
            <>
              <div className="mt-4 text-xs font-bold uppercase tracking-[0.3em] text-orange-300">Ending · {ending.title}</div>
              <p className="mt-2 text-white/70">{ending.text}</p>
            </>
          )}
          <div className="font-display neon-title mt-4 text-3xl sm:text-5xl">
            {winners.map((w, i) => <span key={w.id} style={{ color: w.color }}>{i > 0 && ' & '}{w.name}</span>)}
          </div>
          <div className="font-display mt-2 text-2xl text-amber-300">{g.sharedWin ? 'SHARE THE PEACE' : 'WINS!'}</div>
          <button className="btn-primary mt-8 px-10 py-4 text-lg" onClick={onContinue}>🏆 Results</button>
        </div>
      </Overlay>
    </>
  );
}
