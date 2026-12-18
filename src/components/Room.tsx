import { useCallback, useEffect, useRef, useState } from 'react';
import { PLAYER_COLORS, PROPHECIES, RARITY_PERK, RARITY_STYLE, nationById } from '../game/data';
import { pullNation } from '../game/engine';
import { sfx } from '../game/sfx';
import { useStore, type Reward } from '../game/store';
import type { Action, Game, ProphecyKind } from '../game/types';
import { MAX_SEATS, useRoom, type RoomSeat, type RoomState } from '../net/room';
import Results from './Results';
import Table from './Table';
import { NationCard, ScreenShell } from './ui';

export default function Room() {
  const { state, me, peers, hostId, status, send, leave } = useRoom();
  const { go, settle, meta } = useStore();
  const [showResults, setShowResults] = useState(false);
  const [finished, setFinished] = useState<{ game: Game; reward: Reward } | null>(null);

  const exit = useCallback(() => { leave(); go('home'); }, [leave, go]);

  // Settle rewards the moment this device sees the war end (even if the host rematches quickly).
  const game = state?.game;
  useEffect(() => {
    if (!game?.winnerId || !me || finished?.game.gameId === game.gameId) return;
    const reward = settle(game, game.players.some(p => p.id === me.id) ? [me.id] : []);
    setFinished({ game, reward });
  }, [game, me, settle, finished]);

  useEffect(() => { if (state?.phase !== 'game') setShowResults(false); }, [state?.phase]);

  const dispatch = useCallback((_actor: string, action: Action) => send({ t: 'act', action }), [send]);

  if (status !== 'open' || !me) {
    return (
      <ScreenShell title="Room" onBack={exit}>
        <p className="text-bone/60">Disconnected. <button className="underline" onClick={() => go('online')}>Reconnect</button></p>
      </ScreenShell>
    );
  }
  if (!state) {
    return (
      <ScreenShell title="Room" onBack={exit}>
        <div className="panel p-8 text-center text-bone/70"><span className="animate-pulse">Finding the table…</span></div>
      </ScreenShell>
    );
  }

  const amHost = hostId === me.id;

  if (state.phase === 'game' && state.game) {
    if (showResults && finished) {
      return (
        <Results game={finished.game} reward={finished.reward} discovered={meta.endings}>
          {amHost ? (
            <>
              <button className="btn-primary py-4" onClick={() => useRoom.getState().rematch()}>🔁 Rematch (grudges carry over)</button>
              <button className="btn-ghost py-4" onClick={() => useRoom.getState().toLobby()}>🪑 Back to lobby</button>
            </>
          ) : (
            <p className="col-span-2 self-center text-center text-sm text-bone/50">Waiting for the host to start a rematch…</p>
          )}
          <button className="btn-ghost py-4" onClick={exit}>🚪 Leave room</button>
        </Results>
      );
    }
    return (
      <Table g={state.game} viewerId={state.game.players.some(p => p.id === me.id) ? me.id : null} mode="online"
        dispatch={dispatch} onQuit={exit} onDone={() => setShowResults(true)} />
    );
  }

  return (
    <ScreenShell title={state.phase === 'lobby' ? 'The waiting room' : 'Prepare for war'} subtitle={state.phase === 'lobby' ? 'Gather your friends around the table.' : 'Pull your nation, then foretell how this ends.'} onBack={exit} right={state.phase === 'prep' ? <RoomCode code={useRoom.getState().code!} /> : undefined}>
      {state.phase === 'lobby' ? (
        <Lobby state={state} meId={me.id} amHost={amHost} spectators={peers.filter(p => !state.seats.some(s => s.id === p.id))} />
      ) : (
        <Prep state={state} meId={me.id} />
      )}
    </ScreenShell>
  );
}

function RoomCode({ code }: { code: string }) {
  return <div className="font-display rounded-xl border border-candle/40 bg-black/30 px-3 py-1 text-xl tracking-[0.3em] text-candle" title="Room code">{code}</div>;
}

function InviteCard({ code }: { code: string }) {
  const [copied, setCopied] = useState(false);
  const link = window.location.href;
  const copy = async () => {
    try {
      await navigator.clipboard.writeText(link);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 1800);
    } catch { /* clipboard blocked */ }
  };
  return (
    <div className="paper p-5 text-center">
      <div className="label-ink">Invite your friends</div>
      <div className="font-display my-2 text-6xl tracking-[0.25em] text-sepia">{code}</div>
      <p className="text-sm text-faded">They open the site, press <b>Play online</b> and type this code. Or send them the link:</p>
      <div className="mt-3 flex gap-2">
        <input readOnly value={link} onFocus={e => e.target.select()} aria-label="Invite link"
          className="min-w-0 flex-1 rounded-lg border border-[#8a6f48]/50 bg-[#2b2016]/5 px-3 py-2 text-xs text-sepia outline-none" />
        <button className="btn-primary px-4 py-2 text-base" onClick={copy}>{copied ? 'Copied!' : 'Copy link'}</button>
      </div>
    </div>
  );
}

function SeatRow({ s, i, meId, hostId, onRemove, right }: {
  s: RoomSeat; i: number; meId: string; hostId: string; onRemove?: () => void; right?: React.ReactNode;
}) {
  return (
    <li className="animate-deal relative flex items-center gap-3 overflow-hidden rounded-xl border border-[#4a3524]/70 bg-gradient-to-b from-[#2a1e14] to-[#1a130d] p-3 pl-4" style={{ animationDelay: `${i * 70}ms` }}>
      <span className="absolute inset-y-0 left-0 w-1.5" style={{ background: PLAYER_COLORS[i] }} />
      <span className="text-2xl">{s.isBot ? '🤖' : '🪑'}</span>
      <span className="min-w-0 flex-1 truncate">
        <span className="font-fell text-xl" style={{ color: PLAYER_COLORS[i] }}>{s.name}</span>
        {s.id === meId && <span className="text-sm text-bone/40"> · you</span>}
        {s.id === hostId && <span className="ml-2 rounded bg-candle/15 px-1.5 py-0.5 text-[11px] uppercase tracking-wider text-candle">host</span>}
        {s.isBot && <span className="ml-2 text-xs text-bone/40">CPU</span>}
      </span>
      {right}
      {onRemove && <button className="btn-ghost px-3 py-1.5 text-sm" onClick={onRemove} aria-label={`Remove ${s.name}`}>✕</button>}
    </li>
  );
}

function Lobby({ state, meId, amHost, spectators }: { state: RoomState; meId: string; amHost: boolean; spectators: { id: string; name: string }[] }) {
  const room = useRoom();
  const host = state.seats.find(s => s.id === state.hostId);
  return (
    <div className="grid gap-5 md:grid-cols-[1fr_1.1fr]">
      <div className="space-y-4">
        <InviteCard code={room.code!} />
        <div className="panel p-4 text-sm text-bone/70">
          <div className="label mb-2">What happens next</div>
          <ol className="space-y-1.5">
            <li><b className="text-bone">1.</b> {amHost ? 'When everyone’s here, press Draft nations.' : `${host?.name ?? 'The host'} starts when everyone’s here.`}</li>
            <li><b className="text-bone">2.</b> Everyone pulls a nation card and picks a secret prophecy.</li>
            <li><b className="text-bone">3.</b> Take turns at the cannon. New here? Press <button className="text-candle underline" onClick={useStore.getState().openTutorial}>How to play</button>.</li>
          </ol>
        </div>
      </div>
      <div>
        <div className="mb-2 flex items-baseline justify-between">
          <span className="label">Seats</span>
          <span className="text-xs text-bone/50">{state.seats.length} / {MAX_SEATS}</span>
        </div>
        <ul className="space-y-2.5">
          {state.seats.map((s, i) => (
            <SeatRow key={s.id} s={s} i={i} meId={meId} hostId={state.hostId} onRemove={amHost && s.isBot ? () => room.removeSeat(s.id) : undefined} />
          ))}
          {Array.from({ length: MAX_SEATS - state.seats.length }, (_, i) => (
            <li key={`empty${i}`} className="flex items-center gap-3 rounded-xl border border-dashed border-[#4a3524]/80 p-3 text-sm text-bone/35">
              <span className="text-2xl opacity-40">🪑</span> An empty chair. Waiting for a friend…
            </li>
          ))}
        </ul>
        {spectators.length > 0 && <p className="mt-3 text-sm text-bone/50">Watching (room full): {spectators.map(s => s.name).join(', ')}</p>}
        {amHost ? (
          <div className="mt-4 space-y-2">
            <button className="btn-ghost w-full" onClick={room.addBot} disabled={state.seats.length >= MAX_SEATS}>+ Seat a CPU</button>
            <button className="btn-primary w-full py-4 text-xl" disabled={state.seats.length < 2} onClick={room.beginPrep}>Draft nations</button>
            {state.seats.length < 2 && <p className="text-center text-sm text-bone/45">You need at least one other player: invite a friend or seat a CPU.</p>}
          </div>
        ) : (
          <p className="font-fell mt-5 text-center text-lg italic text-bone/60">Waiting for {host?.name ?? 'the host'} to deal the nations…</p>
        )}
      </div>
    </div>
  );
}

const KINDS = Object.keys(PROPHECIES) as ProphecyKind[];

function Prep({ state, meId }: { state: RoomState; meId: string }) {
  const { send } = useRoom();
  const { collect } = useStore();
  const mine = state.seats.find(s => s.id === meId);
  const [rolling, setRolling] = useState(false);
  const [rerolled, setRerolled] = useState(false);
  const [kind, setKind] = useState<ProphecyKind | null>(mine?.prophecy?.kind ?? null);
  const [target, setTarget] = useState<string | null>(mine?.prophecy?.target ?? null);
  const timer = useRef<number>();
  useEffect(() => () => window.clearTimeout(timer.current), []);

  if (!mine) return <p className="text-bone/60">The room is full. You're watching this one.</p>;

  const nation = mine.nationId ? nationById(mine.nationId) : null;
  const taken = new Set(state.seats.filter(s => s.id !== meId).map(s => s.nationId));

  const pull = () => {
    let n = pullNation();
    for (let i = 0; i < 30 && taken.has(n.id); i++) n = pullNation();
    setRolling(true);
    sfx.pull();
    timer.current = window.setTimeout(() => {
      setRolling(false);
      if (n.rarity === 'legendary') sfx.legendary(); else if (n.rarity !== 'common') sfx.rare();
      collect([n.id]);
      send({ t: 'pick', nationId: n.id });
    }, 1300);
  };

  const others = state.seats.filter(s => s.id !== meId);
  const needsTarget = kind ? PROPHECIES[kind].needsTarget : false;
  const prophecyOk = !!kind && (!needsTarget || !!target);
  const chooseProphecy = (k: ProphecyKind, t: string | null) => {
    setKind(k);
    setTarget(t);
    if (!PROPHECIES[k].needsTarget || t) send({ t: 'prophecy', prophecy: { kind: k, target: t ?? undefined } });
  };

  return (
    <div className="grid gap-4 md:grid-cols-[auto_1fr]">
      <div className="panel flex flex-col items-center p-5">
        <div className="mb-3 text-xs font-bold uppercase tracking-wider text-bone/50">1 · Your nation</div>
        <div className="flex h-72 items-center">
          {nation && !rolling ? (
            <NationCard nation={nation} className="animate-flip" />
          ) : (
            <div className={`flex aspect-[3/4] w-44 items-center justify-center rounded-2xl border-2 border-[#4a3524]/70 bg-gradient-to-br from-wood to-ink text-6xl sm:w-52 ${rolling ? 'animate-wobble shadow-[0_0_50px_rgba(240,169,72,0.55)]' : ''}`}>⛩️</div>
          )}
        </div>
        {nation && !rolling && <p className={`mt-2 max-w-[14rem] text-center text-sm ${RARITY_STYLE[nation.rarity].text}`}>{RARITY_PERK[nation.rarity]}</p>}
        <div className="mt-4 flex gap-2">
          {!nation && <button className="btn-primary px-8" disabled={rolling} onClick={pull}>🎰 PULL</button>}
          {nation && !rerolled && !mine.ready && (
            <button className="btn-ghost" disabled={rolling} onClick={() => { setRerolled(true); pull(); }}>🔄 Reroll (1 free)</button>
          )}
        </div>
      </div>

      <div className="space-y-4">
        <div className="panel p-5">
          <div className="mb-1 text-xs font-bold uppercase tracking-wider text-bone/50">2 · Your secret prophecy</div>
          <p className="mb-3 text-sm text-bone/60">Nobody sees it until the war ends. If it comes true, you earn 💠100.</p>
          <div className="grid gap-2 sm:grid-cols-2">
            {KINDS.map(k => {
              const def = PROPHECIES[k];
              return (
                <button key={k} disabled={mine.ready} onClick={() => chooseProphecy(k, def.needsTarget ? target : null)}
                  className={`rounded-2xl border p-3 text-left transition ${kind === k ? 'border-candle/40 bg-candle/15' : 'border-[#4a3524]/70 bg-black/25 hover:bg-black/25'} disabled:opacity-60`}>
                  <div className="font-bold">{def.emoji} {def.title}</div>
                  <div className="text-xs text-bone/60">{def.text(def.needsTarget ? 'Someone' : undefined)}</div>
                </button>
              );
            })}
          </div>
          {needsTarget && (
            <div className="mt-3 flex flex-wrap items-center gap-2 text-sm">
              <span className="text-bone/60">Who falls first?</span>
              {others.map(s => (
                <button key={s.id} disabled={mine.ready} onClick={() => chooseProphecy(kind!, s.id)}
                  className={`btn px-3 py-1.5 ${target === s.id ? 'bg-candle/15 text-[#c4a0d4]' : 'btn-ghost'}`}>
                  {s.name}
                </button>
              ))}
            </div>
          )}
        </div>

        <button className={mine.ready ? 'btn-ghost w-full py-4' : 'btn-primary w-full py-4 text-lg'}
          disabled={!mine.ready && (!nation || rolling || !prophecyOk)}
          onClick={() => send({ t: 'ready', ready: !mine.ready })}>
          {mine.ready ? '✋ Not ready yet' : '⚔️ Ready'}
        </button>

        <div className="panel p-4">
          <ul className="space-y-2">
            {state.seats.map((s, i) => (
              <SeatRow key={s.id} s={s} i={i} meId={meId} hostId={state.hostId}
                right={<span className="text-sm">{s.nationId ? nationById(s.nationId).flag : '…'} {s.ready ? '✅' : '⏳'}</span>} />
            ))}
          </ul>
          <p className="mt-3 text-xs text-bone/40">The war begins when everyone is ready.</p>
        </div>
      </div>
    </div>
  );
}
