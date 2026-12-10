import { useEffect, useRef, useState, type ReactNode } from 'react';
import { ITEMS, nationById } from '../game/data';
import { canUseItem, current, validTargets } from '../game/engine';
import { sfx } from '../game/sfx';
import { useStore } from '../game/store';
import type { Game, LogTone, Player, ShotEvent } from '../game/types';
import { Confetti, Hearts, ShellPip } from './ui';

const TONE: Record<LogTone, string> = {
  hit: 'text-rose-300',
  miss: 'text-slate-400',
  item: 'text-sky-300',
  info: 'text-white/70',
  death: 'text-red-400 font-bold',
  win: 'text-amber-300 font-bold',
  round: 'text-amber-200',
};

export default function Table() {
  const { game, fire, useItem, botStep, dismissSecret, finishGame, go } = useStore();
  const g = game as Game;
  const me = current(g);
  const humans = g.players.filter(p => !p.isBot).length;

  const [intro, setIntro] = useState<number | null>(null);
  const [fx, setFx] = useState<ShotEvent | null>(null);
  const [handoff, setHandoff] = useState<string | null>(null);
  const [pendingSlot, setPendingSlot] = useState<number | null>(null);
  const [peek, setPeek] = useState(false);
  const lastLogId = useRef(g.log[g.log.length - 1]?.id ?? 0);
  const prevTurnId = useRef<string>(me.id);

  // Round intro overlay whenever a new set of shells is loaded (after any shot animation finishes).
  useEffect(() => setIntro(g.round), [g.round]);
  useEffect(() => {
    if (intro === null || fx) return;
    sfx.load();
    const t = window.setTimeout(() => setIntro(null), 2600);
    return () => window.clearTimeout(t);
  }, [intro, fx]);

  // Shot effects.
  useEffect(() => {
    const shot = g.lastShot;
    if (!shot) return;
    setFx(shot);
    if (shot.shell === 'live') sfx.bang(); else sfx.click();
    const t = window.setTimeout(() => setFx(null), 1200);
    return () => window.clearTimeout(t);
  }, [g.lastShot?.seq]);

  // Sounds for items, deaths and wins (covers CPU actions too).
  useEffect(() => {
    const fresh = g.log.filter(l => l.id > lastLogId.current);
    lastLogId.current = g.log[g.log.length - 1]?.id ?? lastLogId.current;
    for (const l of fresh) {
      if (l.tone === 'item') (l.text.startsWith('🍜') ? sfx.heal : sfx.item)();
      if (l.tone === 'death') window.setTimeout(sfx.death, 400);
      if (l.tone === 'win') window.setTimeout(sfx.win, 900);
    }
  }, [g.log]);

  // Pass-the-device prompt when the turn moves to a different human.
  useEffect(() => {
    if (me.id !== prevTurnId.current) {
      prevTurnId.current = me.id;
      setPendingSlot(null);
      if (!me.isBot && humans >= 2 && !g.winnerId) setHandoff(me.id);
    }
  }, [me.id, me.isBot, humans, g.winnerId]);

  const secretOwner = g.secret ? g.players.find(p => p.id === g.secret!.playerId) : null;
  const busy = intro !== null || fx !== null || handoff !== null || !!g.secret || !!g.winnerId;

  // CPU turns.
  useEffect(() => {
    if (g.secret && secretOwner?.isBot) { dismissSecret(); return; }
    if (!me.isBot || busy) return;
    const t = window.setTimeout(botStep, 950);
    return () => window.clearTimeout(t);
  }, [g, busy, me.isBot, secretOwner?.isBot, botStep, dismissSecret]);

  const quit = () => {
    if (window.confirm('Quit this match? Nobody gets rewards.')) go('home');
  };

  const pendingItem = pendingSlot !== null ? me.items[pendingSlot] : null;
  const myTurn = !me.isBot && !busy;
  const shakeKey = fx?.shell === 'live' && !fx.blocked ? fx.seq : 0;

  return (
    <div className="mx-auto w-full max-w-6xl px-4 pb-16 pt-3">
      <div key={shakeKey} className={shakeKey ? 'animate-shake' : ''}>
        {/* Cannon / shells */}
        <div className="panel mb-4 flex flex-wrap items-center gap-x-6 gap-y-3 p-4">
          <div>
            <div className="font-display text-xl text-white">Round {g.round}</div>
            <div className="text-xs text-white/60">
              Loaded <span className="font-bold text-rose-300">{g.roundLive} live</span> ·{' '}
              <span className="font-bold text-slate-300">{g.roundBlank} blank</span>
            </div>
          </div>
          <div className="flex items-end gap-1.5" aria-label={`${g.shells.length} shells left in the cannon`}>
            <span className="mr-1 text-2xl">🎯</span>
            {g.shells.map((_, i) => <ShellPip key={i} shell="unknown" />)}
          </div>
          <div className="flex items-end gap-1" aria-label="Spent shells">
            <span className="mr-1 text-xs text-white/50">spent</span>
            {g.spent.length === 0 && <span className="text-xs text-white/30">none yet</span>}
            {g.spent.map((s, i) => <ShellPip key={i} shell={s} size="h-5 w-2.5" />)}
          </div>
          {g.doubleCharge && (
            <span className="animate-pop rounded-full bg-orange-500/20 px-3 py-1 text-sm font-bold text-orange-300">💥 DOUBLE CHARGED</span>
          )}
          <button className="btn-ghost ml-auto px-3 py-2 text-sm" onClick={quit}>Quit</button>
        </div>

        {/* Players */}
        <div className="grid grid-cols-2 gap-3 md:grid-cols-3">
          {g.players.map(p => (
            <PlayerCard key={p.id} p={p} active={p.id === me.id && !g.winnerId} hit={fx?.targetId === p.id ? fx : null} />
          ))}
        </div>
      </div>

      <div className="mt-4 grid gap-4 lg:grid-cols-[1fr_340px]">
        {/* Action panel */}
        <div className="panel p-4 sm:p-5" style={{ boxShadow: `0 0 36px ${me.color}33` }}>
          {me.isBot ? (
            <div className="flex items-center gap-3 py-6 text-lg">
              <span className="text-3xl">🤖</span>
              <span><b style={{ color: me.color }}>{me.name}</b> is plotting<span className="animate-pulse">…</span></span>
            </div>
          ) : (
            <>
              <div className="mb-4 flex items-baseline gap-2">
                <span className="font-display text-lg" style={{ color: me.color }}>{me.name}</span>
                <span className="text-white/60">it's your move</span>
              </div>

              {pendingItem ? (
                <div className="animate-rise">
                  <p className="mb-3 text-sm text-white/70">
                    Use {ITEMS[pendingItem].emoji} <b>{ITEMS[pendingItem].name}</b> on…
                  </p>
                  <div className="flex flex-wrap gap-2">
                    {validTargets(g, pendingItem).map(t => (
                      <button
                        key={t.id}
                        className="btn-ghost"
                        style={{ borderColor: t.color }}
                        disabled={!myTurn}
                        onClick={() => { useItem(pendingSlot!, t.id); setPendingSlot(null); }}
                      >
                        {nationById(t.nationId).flag} {t.name}
                      </button>
                    ))}
                    <button className="btn-ghost text-white/60" onClick={() => setPendingSlot(null)}>Cancel</button>
                  </div>
                </div>
              ) : (
                <>
                  <div className="mb-2 text-xs font-bold uppercase tracking-wider text-white/50">Your items</div>
                  {me.items.length === 0 ? (
                    <p className="mb-4 text-sm text-white/40">Empty pockets. Pure luck this turn.</p>
                  ) : (
                    <div className="mb-5 grid grid-cols-2 gap-2 sm:grid-cols-4">
                      {me.items.map((id, slot) => {
                        const reason = canUseItem(g, id);
                        const def = ITEMS[id];
                        return (
                          <button
                            key={slot}
                            disabled={!myTurn || !!reason}
                            title={reason ?? def.desc}
                            onClick={() => (def.target ? setPendingSlot(slot) : useItem(slot))}
                            className="group flex flex-col items-start rounded-2xl border border-white/10 bg-black/30 p-2.5 text-left transition hover:border-sky-400/60 hover:bg-sky-500/10 disabled:opacity-35 disabled:hover:border-white/10 disabled:hover:bg-black/30"
                          >
                            <span className="text-2xl">{def.emoji}</span>
                            <span className="text-sm font-bold">{def.name}</span>
                            <span className="text-[11px] leading-snug text-white/50">{reason ?? def.desc}</span>
                          </button>
                        );
                      })}
                    </div>
                  )}

                  <div className="mb-2 text-xs font-bold uppercase tracking-wider text-white/50">Fire the cannon at…</div>
                  <div className="flex flex-wrap gap-2">
                    <button className="btn-ghost border-white/30" disabled={!myTurn} onClick={() => fire(me.id)} title="A blank means you go again">
                      😬 Myself
                    </button>
                    {g.players.filter(p => p.alive && p.id !== me.id).map(t => (
                      <button
                        key={t.id}
                        disabled={!myTurn}
                        onClick={() => fire(t.id)}
                        className="btn text-white"
                        style={{ background: `${t.color}26`, border: `1px solid ${t.color}`, boxShadow: `0 0 14px ${t.color}55` }}
                      >
                        {nationById(t.nationId).flag} {t.name}
                      </button>
                    ))}
                  </div>
                  <p className="mt-3 text-xs text-white/40">Shoot yourself with a blank and you go again.</p>
                </>
              )}
            </>
          )}
        </div>

        {/* Log */}
        <div className="panel max-h-80 overflow-y-auto p-4">
          <div className="mb-2 text-xs font-bold uppercase tracking-wider text-white/50">War log</div>
          <ul className="space-y-1.5 text-sm">
            {[...g.log].reverse().slice(0, 14).map(l => (
              <li key={l.id} className={`animate-rise ${TONE[l.tone]}`}>{l.text}</li>
            ))}
          </ul>
        </div>
      </div>

      {/* ---------- Overlays ---------- */}
      {fx && <ShotOverlay fx={fx} g={g} />}

      {intro !== null && !fx && (
        <Overlay>
          <div className="animate-pop text-center">
            <div className="font-display text-4xl text-white sm:text-6xl">ROUND {intro}</div>
            <div className="mt-6 flex justify-center gap-2">
              {Array.from({ length: g.roundLive }, (_, i) => <ShellPip key={`l${i}`} shell="live" size="h-14 w-7" />)}
              {Array.from({ length: g.roundBlank }, (_, i) => <ShellPip key={`b${i}`} shell="blank" size="h-14 w-7" />)}
            </div>
            <p className="mt-5 text-lg">
              <b className="text-rose-300">{g.roundLive} live</b> · <b className="text-slate-300">{g.roundBlank} blank</b>
            </p>
            <p className="mt-1 text-sm text-white/60">Shuffling… new supplies handed out.</p>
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

      {g.secret && secretOwner && !secretOwner.isBot && !fx && intro === null && (
        <Overlay>
          <div className="animate-pop panel max-w-sm p-6 text-center">
            {!peek ? (
              <>
                <div className="text-5xl">🤫</div>
                <p className="mt-3 text-lg">Secret intel for <b style={{ color: secretOwner.color }}>{secretOwner.name}</b></p>
                <p className="mt-1 text-sm text-white/60">Everyone else, look away!</p>
                <button className="btn-primary mt-6 w-full" onClick={() => setPeek(true)}>👀 Reveal</button>
              </>
            ) : (
              <>
                <p className="text-white/70">{g.secret.text}</p>
                <div className="my-5 flex justify-center"><ShellPip shell={g.secret.shell ?? 'unknown'} size="h-20 w-10" /></div>
                <p className={`font-display text-3xl ${g.secret.shell === 'live' ? 'text-rose-400' : 'text-slate-300'}`}>
                  {g.secret.shell?.toUpperCase()}
                </p>
                <button className="btn-ghost mt-6 w-full" onClick={() => { setPeek(false); dismissSecret(); }}>Got it, hide</button>
              </>
            )}
          </div>
        </Overlay>
      )}

      {g.winnerId && !fx && <WinOverlay g={g} onContinue={finishGame} />}
    </div>
  );
}

function Overlay({ children, onClick }: { children: ReactNode; onClick?: () => void }) {
  return (
    <div className="fixed inset-0 z-40 flex items-center justify-center bg-black/80 p-4 backdrop-blur-sm" onClick={onClick}>
      <div onClick={e => e.stopPropagation()}>{children}</div>
    </div>
  );
}

function PlayerCard({ p, active, hit }: { p: Player; active: boolean; hit: ShotEvent | null }) {
  const nation = nationById(p.nationId);
  return (
    <div
      className={`relative overflow-hidden rounded-3xl border-2 bg-black/40 p-3 transition-all duration-300 sm:p-4 ${
        p.alive ? '' : 'opacity-40 grayscale'
      } ${active ? 'scale-[1.02]' : ''}`}
      style={{
        borderColor: active ? p.color : `${p.color}40`,
        boxShadow: active ? `0 0 28px ${p.color}aa, inset 0 0 24px ${p.color}22` : undefined,
      }}
    >
      {hit && hit.shell === 'live' && !hit.blocked && <div className="animate-flash pointer-events-none absolute inset-0 bg-red-500/50" />}
      <div className="flex items-start gap-2">
        <span className="text-4xl leading-none sm:text-5xl">{p.alive ? nation.flag : '☠️'}</span>
        <div className="min-w-0 flex-1">
          <div className="truncate font-bold" style={{ color: p.color }}>
            {p.isBot && '🤖 '}{p.name}
          </div>
          <div className="truncate text-xs text-white/50">{nation.name}</div>
        </div>
      </div>
      <div className="mt-2"><Hearts hp={p.hp} max={p.maxHp} size="text-sm sm:text-base" /></div>
      <div className="mt-2 flex min-h-[1.5rem] flex-wrap items-center gap-1 text-lg">
        {p.shield && <span title="Iron Dome up" className="rounded-full bg-sky-500/20 px-1.5 text-sm">🛡️</span>}
        {p.skipNext && <span title="Sanctioned: skips next turn" className="rounded-full bg-zinc-500/30 px-1.5 text-sm">⛓️</span>}
        {p.items.map((it, i) => <span key={i} title={ITEMS[it].name}>{ITEMS[it].emoji}</span>)}
      </div>
      {active && (
        <span className="absolute right-2 top-2 rounded-full px-2 py-0.5 text-[10px] font-bold uppercase text-black" style={{ background: p.color }}>
          Turn
        </span>
      )}
    </div>
  );
}

function ShotOverlay({ fx, g }: { fx: ShotEvent; g: Game }) {
  const shooter = g.players.find(p => p.id === fx.shooterId)!;
  const target = g.players.find(p => p.id === fx.targetId)!;
  const self = shooter.id === target.id;
  const live = fx.shell === 'live';
  return (
    <div className="pointer-events-none fixed inset-0 z-30 flex items-center justify-center">
      {live && !fx.blocked && <div className="animate-flash absolute inset-0 bg-red-600/40" />}
      <div className="animate-pop text-center drop-shadow-[0_0_30px_rgba(0,0,0,0.9)]">
        <div className={`font-display text-6xl sm:text-8xl ${live ? 'text-rose-500 neon-title' : 'text-slate-300'}`}>
          {fx.blocked ? 'BLOCKED' : live ? 'BANG!' : '*click*'}
        </div>
        <div className="mt-2 rounded-full bg-black/70 px-4 py-2 text-lg">
          <b style={{ color: shooter.color }}>{shooter.name}</b> → {self ? 'themself' : <b style={{ color: target.color }}>{target.name}</b>}
          {live && !fx.blocked && <span className="text-rose-300"> −{fx.damage} ❤️</span>}
          {!live && self && <span className="text-emerald-300"> · goes again!</span>}
        </div>
      </div>
    </div>
  );
}

function WinOverlay({ g, onContinue }: { g: Game; onContinue: () => void }) {
  const w = g.players.find(p => p.id === g.winnerId)!;
  const nation = nationById(w.nationId);
  return (
    <>
      <Confetti />
      <Overlay>
        <div className="animate-pop text-center">
          <div className="text-8xl">{nation.flag}</div>
          <div className="font-display neon-title mt-4 text-4xl sm:text-6xl" style={{ color: w.color }}>{w.name}</div>
          <div className="font-display mt-2 text-2xl text-amber-300">WINS!</div>
          <p className="mt-2 text-white/60">{nation.name} is the last nation standing.</p>
          <button className="btn-primary mt-8 px-10 py-4 text-lg" onClick={onContinue}>🏆 Collect rewards</button>
        </div>
      </Overlay>
    </>
  );
}
