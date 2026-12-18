import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { NARRATOR, nationById } from '../game/data';
import { pullNation } from '../game/engine';
import { endDread, setDreadIntensity, sfx, startDread } from '../game/sfx';
import { useStore } from '../game/store';
import { DOCTRINES, SEALS, card, type DoctrineId } from '../frontlines/cards';
import {
  DIFFICULTIES, LANES, WIN_AT, auntieSkill, bell, boardTribute, cantPlay, cpuDraw, cpuNextPlay, cpuRaze, createFL, draw,
  nextWaveIn, play, playerGoal, raze, tributeValue,
  type Difficulty, type FLState, type Frame, type Unit,
} from '../frontlines/engine';
import RingWar from './RingWar';
import { Auntie, Modal, ScreenShell } from './ui';

const WIN_JADE: Record<Difficulty, number> = { easy: 40, medium: 80, hard: 140, extreme: 400, nightmare: 500 };
const LOSS_JADE = 30;

export default function Frontlines() {
  const { go, meta, addJade, frontlinesSeen, markFrontlinesSeen } = useStore();
  const [setup, setSetup] = useState<{ doctrine: DoctrineId; nationId: string; difficulty: Difficulty } | null>(null);
  const [battle, setBattle] = useState<{ id: number; doctrine: DoctrineId; nationId: string; cpuDoctrine: DoctrineId; cpuNation: string; difficulty: Difficulty } | null>(null);
  const [help, setHelp] = useState(!frontlinesSeen);
  const [ringMode, setRingMode] = useState(false);

  const closeHelp = () => { setHelp(false); markFrontlinesSeen(); };

  if (ringMode) {
    return (
      <>
        <RingWar onExit={() => setRingMode(false)} />
        {help && <HowToFrontlines onClose={closeHelp} />}
      </>
    );
  }

  return (
    <>
      {!battle ? (
        <Setup onRing={() => setRingMode(true)} initial={setup} onStart={(doctrine, nationId, difficulty) => {
          setSetup({ doctrine, nationId, difficulty });
          const others = (Object.keys(DOCTRINES) as DoctrineId[]).filter(d => d !== doctrine);
          let cpuNation = pullNation().id;
          for (let i = 0; i < 10 && cpuNation === nationId; i++) cpuNation = pullNation().id;
          setBattle({ id: Date.now(), difficulty, doctrine, nationId, cpuDoctrine: others[Math.floor(Math.random() * others.length)], cpuNation });
        }} onBack={() => go('home')} onHelp={() => setHelp(true)} />
      ) : (
        <Battle key={battle.id} doctrine={battle.doctrine} nationId={battle.nationId} cpuDoctrine={battle.cpuDoctrine} cpuNation={battle.cpuNation} difficulty={battle.difficulty} playerName={meta.onlineName || 'Player'}
          onExit={() => setBattle(null)} onHelp={() => setHelp(true)}
          onReward={won => addJade(won ? WIN_JADE[battle.difficulty] : LOSS_JADE)} />
      )}
      {help && <HowToFrontlines onClose={closeHelp} />}
    </>
  );
}

// ---------------------------------------------------------------- setup

function Setup({ initial, onStart, onBack, onHelp, onRing }: {
  onRing: () => void;
  initial: { doctrine: DoctrineId; nationId: string; difficulty: Difficulty } | null;
  onStart: (d: DoctrineId, nationId: string, difficulty: Difficulty) => void; onBack: () => void; onHelp: () => void;
}) {
  const [doctrine, setDoctrine] = useState<DoctrineId>(initial?.doctrine ?? 'coast');
  const [difficulty, setDifficulty] = useState<Difficulty>(initial?.difficulty ?? 'easy');
  const [nationId, setNationId] = useState(() => initial?.nationId ?? pullNation().id);
  const nation = nationById(nationId);
  return (
    <ScreenShell title="Frontlines" subtitle="A card war for the border. You against Auntie." onBack={onBack}
      right={<button className="btn-ghost px-3 py-2 text-sm" onClick={onHelp}>How it works</button>}>
      <button onClick={onRing} className="panel group mb-5 flex w-full items-center gap-4 border-candle/40 p-4 text-left transition hover:border-candle hover:shadow-[0_0_30px_rgba(240,169,72,0.2)]">
        <span className="text-4xl">🪑</span>
        <span className="flex-1">
          <span className="font-display block text-2xl text-bone">Four-Way War <span className="ml-1 rounded bg-blood px-1.5 py-0.5 align-middle font-sans text-[10px] uppercase tracking-wider">new</span></span>
          <span className="block text-sm text-bone/65">Up to four rulers in a ring: fight your left and right neighbours, trade for cities at the start, and be the last capital standing.</span>
        </span>
        <span className="font-fell text-candle group-hover:translate-x-1 transition">Enter →</span>
      </button>
      <div className="label mb-3">Or a duel against Auntie</div>
      <div className="grid gap-5 md:grid-cols-[1fr_280px]">
        <div>
          <div className="label mb-2">1 · Choose a doctrine (your deck)</div>
          <div className="grid gap-3 sm:grid-cols-2">
            {(Object.values(DOCTRINES)).map(d => {
              const picked = d.id === doctrine;
              const preview = [...new Set(d.deck.map(([id]) => id))].slice(0, 6);
              return (
                <button key={d.id} onClick={() => setDoctrine(d.id)}
                  className={`text-left transition ${picked ? 'paper scale-[1.01] ring-2 ring-candle' : 'panel hover:border-candle/50'} p-4`}>
                  <div className="flex items-center gap-2">
                    <span className="text-3xl">{d.emoji}</span>
                    <span className={`font-display text-2xl ${picked ? 'text-sepia' : 'text-bone'}`}>{d.name}</span>
                  </div>
                  <p className={`mt-1 text-sm ${picked ? 'text-sepia/80' : 'text-bone/65'}`}>{d.style}</p>
                  <div className="mt-2 flex gap-1 text-xl" aria-label="Some cards in this deck">
                    {preview.map(id => <span key={id} title={card(id).name}>{card(id).emoji}</span>)}
                  </div>
                </button>
              );
            })}
          </div>
        </div>
        <div>
          <div className="label mb-2">2 · Your nation</div>
          <div className="panel flex flex-col items-center p-5 text-center">
            <div className="text-7xl">{nation.flag}</div>
            <div className="font-fell mt-2 text-2xl">{nation.name}</div>
            <p className="mt-1 text-xs text-bone/50">Your banner on the border. (Nation abilities come later.)</p>
            <button className="btn-ghost mt-3 px-4 py-2 text-sm" onClick={() => setNationId(pullNation().id)}>🎲 Another nation</button>
          </div>
          <div className="label mb-2 mt-5">3 · How cruel is Auntie?</div>
          <div className="space-y-1.5">
            {(Object.keys(DIFFICULTIES) as Difficulty[]).map(d => {
              const def = DIFFICULTIES[d];
              const on = d === difficulty;
              const scary = d === 'nightmare';
              return (
                <button key={d} onClick={() => setDifficulty(d)} title={def.text}
                  className={`flex w-full items-center gap-2 rounded-lg border px-3 py-2 text-left text-sm transition ${
                    on ? (scary ? 'border-[#e0452f] bg-[#5a0d08]/60 text-[#ffd6cf] shadow-[0_0_24px_rgba(224,69,47,0.45)]' : 'border-candle bg-candle/15 text-bone')
                      : 'border-[#4a3524]/70 bg-black/20 text-bone/70 hover:border-candle/50'}`}>
                  <span className="text-lg">{def.icon}</span>
                  <span className="font-fell text-base">{def.name}</span>
                  <span className="ml-auto text-[11px] text-bone/45">💠{WIN_JADE[d]}</span>
                </button>
              );
            })}
          </div>
          <p className={`mt-2 text-xs ${difficulty === 'nightmare' ? 'text-[#f0a090]' : 'text-bone/55'}`}>{DIFFICULTIES[difficulty].text}</p>
          <button className={`mt-4 w-full py-4 text-xl ${difficulty === 'nightmare' ? 'btn-primary shadow-[0_0_30px_rgba(224,69,47,0.6)]' : 'btn-primary'}`} onClick={() => onStart(doctrine, nationId, difficulty)}>
            {difficulty === 'nightmare' ? 'Enter the nightmare' : 'To the border'}
          </button>
        </div>
      </div>
    </ScreenShell>
  );
}

// ---------------------------------------------------------------- battle

const AUNTIE_LINES = {
  start: ['My governors will hold this border, dear.', 'Shall we? I’ll try not to win too quickly.', 'Mind your hamlets. They go quickly.'],
  pushYou: ['The border creeps your way. How does it feel?', 'Another step closer to your capital.', 'Tsk. You left that lane open.'],
  pushHer: ['Hm. Lucky.', 'You’re pressing your luck, child.', 'Fine. Have a step. I have more.'],
  sacrifice: ['A sacrifice. Good. The table likes those.', 'Hamlets weep, but cities rise.'],
  win: ['The border is mine. Again. More tea?'],
  lose: ['…well. The border is yours. Don’t get used to it.'],
};
const pick = (a: string[]) => a[Math.floor(Math.random() * a.length)];

function Battle({ doctrine, nationId, cpuDoctrine, cpuNation, difficulty, playerName, onExit, onHelp, onReward }: {
  doctrine: DoctrineId; nationId: string; cpuDoctrine: DoctrineId; cpuNation: string; difficulty: Difficulty; playerName: string;
  onExit: () => void; onHelp: () => void; onReward: (won: boolean) => void;
}) {
  const [fl, setFl] = useState<FLState>(() => createFL(
    { name: playerName, nationId, doctrine, isCpu: false },
    { name: 'Auntie', nationId: cpuNation, doctrine: cpuDoctrine, isCpu: true },
    difficulty,
  ));
  const [razing, setRazing] = useState(false);
  const nightmare = difficulty === 'nightmare';
  const [frames, setFrames] = useState<Frame[] | null>(null);
  const [frameIdx, setFrameIdx] = useState(0);
  const [sel, setSel] = useState<{ handIdx: number; tributes: number[] } | null>(null);
  const [say, setSay] = useState(() => pick(AUNTIE_LINES.start));
  const [toast, setToast] = useState<string | null>(null);
  const rewarded = useRef(false);
  const pendingFinal = useRef<FLState | null>(null);

  const frame = frames?.[frameIdx];
  const view = frame?.state ?? fl;
  const me = view.sides[0];
  const her = view.sides[1];
  const busy = !!frames || fl.active === 1;
  const myMove = !busy && fl.active === 0 && fl.winner === null;

  // Play combat frames one by one.
  useEffect(() => {
    if (!frames) return;
    const f = frames[frameIdx];
    if (f?.target === 'border') sfx.bang();
    else if (f?.target) sfx.click();
    const t = window.setTimeout(() => {
      if (frameIdx < frames.length - 1) setFrameIdx(frameIdx + 1);
      else {
        const before = fl.scale;
        const final = pendingFinal.current!;
        setFrames(null);
        setFrameIdx(0);
        setFl(final);
        if (final.scale < before) setSay(pick(AUNTIE_LINES.pushYou));
        else if (final.scale > before) setSay(pick(AUNTIE_LINES.pushHer));
      }
    }, f?.target ? 620 : 280);
    return () => window.clearTimeout(t);
  }, [frames, frameIdx, fl.scale]);

  const ring = useCallback((from: FLState) => {
    const r = bell(from);
    pendingFinal.current = r.state;
    if (r.frames.length) { setFrames(r.frames); setFrameIdx(0); } else setFl(r.state);
  }, []);

  // Auntie's turn.
  useEffect(() => {
    if (frames || fl.active !== 1 || fl.winner !== null) return;
    const t = window.setTimeout(() => {
      const skill = auntieSkill(fl);
      if (fl.phase === 'draw') { setFl(draw(fl, cpuDraw(fl, skill))); return; }
      const rz = cpuRaze(fl, skill);
      if (rz >= 0) { setFl(raze(fl, rz)); return; }
      const p = cpuNextPlay(fl, skill);
      if (p) {
        if (p.tributes.length && Math.random() < 0.4) setSay(pick(AUNTIE_LINES.sacrifice));
        sfx.item();
        setFl(play(fl, p));
      } else ring(fl);
    }, fl.phase === 'draw' ? 700 : 850);
    return () => window.clearTimeout(t);
  }, [fl, frames, ring]);

  // Nightmare: dread music that quickens as a wave approaches.
  useEffect(() => {
    if (!nightmare) return;
    startDread();
    return () => endDread();
  }, [nightmare]);
  const waveIn = nextWaveIn(fl);
  useEffect(() => {
    if (!nightmare) return;
    setDreadIntensity(waveIn === null ? 0.2 : waveIn === 0 ? 1 : waveIn === 1 ? 0.75 : 0.35);
    if (fl.winner !== null) endDread();
  }, [nightmare, waveIn, fl.winner]);
  const lastWaveLog = view_lastWave(fl);
  useEffect(() => {
    if (lastWaveLog) { setSay(pick(['Did you think I would play fair forever?', 'More of me. There is always more of me.', 'Every lane. Every one.'])); sfx.death(); }
  }, [lastWaveLog]);

  // End of war.
  useEffect(() => {
    if (fl.winner === null || rewarded.current) return;
    rewarded.current = true;
    onReward(fl.winner === 0);
    setSay(pick(fl.winner === 0 ? AUNTIE_LINES.lose : AUNTIE_LINES.win));
    window.setTimeout(fl.winner === 0 ? sfx.win : sfx.death, 300);
  }, [fl.winner, onReward]);

  const flash = (text: string) => { setToast(text); window.setTimeout(() => setToast(null), 1800); };

  const selected = sel ? fl.sides[0].hand[sel.handIdx] : null;
  const selDef = selected ? card(selected.card) : null;
  const tributeSum = sel ? sel.tributes.reduce((n, l) => n + tributeValue(fl.sides[0].board[l]!), 0) : 0;
  const tributeDone = !!selDef && tributeSum >= selDef.levy;

  const clickHand = (i: number) => {
    if (!myMove || fl.phase !== 'main') return;
    if (razing) {
      setFl(raze(fl, i));
      setRazing(false);
      setSel(null);
      sfx.coin();
      return;
    }
    if (sel?.handIdx === i) { setSel(null); return; }
    const why = cantPlay(fl, 0, i);
    if (why) { flash(why); return; }
    setSel({ handIdx: i, tributes: [] });
  };

  const clickOwnLane = (lane: number) => {
    if (!myMove || !sel || !selDef) return;
    const u = fl.sides[0].board[lane];
    if (u && selDef.levy > 0 && !tributeDone && !sel.tributes.includes(lane)) {
      setSel({ ...sel, tributes: [...sel.tributes, lane] });
      return;
    }
    if (u && sel.tributes.includes(lane) && !tributeDone) {
      setSel({ ...sel, tributes: sel.tributes.filter(l => l !== lane) });
      return;
    }
    const free = !u || sel.tributes.includes(lane);
    if (free && tributeDone) {
      const next = play(fl, { handIdx: sel.handIdx, tributes: sel.tributes, lane });
      if (next !== fl) {
        if (sel.tributes.length) sfx.death();
        sfx.item();
        setFl(next);
        setSel(null);
      }
    } else if (u && tributeDone) flash('That lane is taken. Pick an empty lane (or one you’re sacrificing).');
  };

  const hint = useMemo(() => {
    if (fl.winner !== null) return null;
    if (fl.active === 1) return 'Auntie is moving…';
    if (fl.phase === 'draw') return 'Step 1: draw. Take a card from your deck, or a free Hamlet to sacrifice later.';
    if (razing) return 'Raze: tap a card in your hand to burn it for 1 salvage 🧱.';
    if (!sel) return 'Step 2: play cities (tap a card in your hand), then ring the bell to attack.';
    if (selDef && selDef.levy > 0 && !tributeDone) return `Sacrifice ${selDef.levy - tributeSum} more tribute: tap your cities on the table (🌾 Granary counts as 3).`;
    return 'Now tap an empty lane on your side to raise the city.';
  }, [fl, sel, selDef, tributeDone, tributeSum, razing]);

  return (
    <div className={`mx-auto w-full max-w-[1180px] px-3 pb-16 pt-3 sm:px-4 ${nightmare ? 'nightmare' : ''}`}>
      {nightmare && <div className="nightmare-veil" aria-hidden />}
      <div className="grid gap-4 lg:grid-cols-[minmax(0,1fr)_300px]">
        <section className="min-w-0">
          <div className="mb-3"><Auntie key={say} text={say} compact /></div>

          <div className="wood relative overflow-hidden p-3 sm:p-5">
            <div className="pointer-events-none absolute left-1/2 top-1/2 h-40 w-[70%] -translate-x-1/2 -translate-y-1/2 rounded-full bg-candle/10 blur-3xl" />

            {/* Auntie's side */}
            <SideBar side={her} you={false} />
            <div className="relative mx-auto mt-2 grid max-w-[560px] grid-cols-4 gap-2 sm:gap-3">
              {Array.from({ length: LANES }, (_, l) => (
                <Slot key={l}>
                  {her.board[l] && (
                    <FCard u={her.board[l]!}
                      lifted={frame?.attacker?.side === 1 && frame.attacker.lane === l ? 'down' : null}
                      hit={!!frame && frame.target !== 'border' && frame.target?.side === 1 && frame.target.lane === l} />
                  )}
                </Slot>
              ))}
            </div>

            <BorderTrack scale={view.scale} goal={playerGoal(view)} hit={frame?.target === 'border' ? frame.attacker?.side ?? null : null} />
            {nightmare && waveIn !== null && (
              <div className={`-mt-2 mb-3 text-center text-xs font-semibold uppercase tracking-[0.2em] ${waveIn <= 1 ? 'animate-pulse text-[#ff6a55]' : 'text-[#f0a090]/80'}`}>
                {waveIn === 0 ? '🩸 Her shadows rise this turn' : waveIn === 1 ? '🩸 Her shadows rise on her next turn' : `🩸 Shadows rise in ${waveIn} of her turns`}
              </div>
            )}

            {/* Your side */}
            <div className="relative mx-auto grid max-w-[560px] grid-cols-4 gap-2 sm:gap-3">
              {Array.from({ length: LANES }, (_, l) => {
                const u = me.board[l];
                const isTribute = !!sel?.tributes.includes(l);
                const canTribute = !!u && !!selDef && selDef.levy > 0 && !tributeDone;
                const canPlace = !!sel && tributeDone && (!u || isTribute);
                return (
                  <Slot key={l} lane={l} glow={canPlace ? 'place' : canTribute ? 'tribute' : null} onClick={() => clickOwnLane(l)}>
                    {u && (
                      <FCard u={u} tribute={isTribute}
                        lifted={frame?.attacker?.side === 0 && frame.attacker.lane === l ? 'up' : null}
                        hit={!!frame && frame.target !== 'border' && frame.target?.side === 0 && frame.target.lane === l} />
                    )}
                    {!u && canPlace && <span className="font-fell text-sm text-candle">raise here</span>}
                  </Slot>
                );
              })}
            </div>
            <div className="mt-3"><SideBar side={me} you /></div>
          </div>

          {/* Controls */}
          <div className="panel mt-4 p-4">
            {fl.winner === null ? (
              <p className={`mb-3 text-[15px] ${myMove ? 'text-candle' : 'text-bone/60'}`}>{hint}</p>
            ) : null}

            {myMove && fl.phase === 'draw' && (
              <div className="mb-4 flex flex-wrap gap-3">
                <button className="btn-paper" disabled={!fl.sides[0].deck.length} onClick={() => setFl(draw(fl, 'deck'))}>
                  🂠 Draw from deck ({fl.sides[0].deck.length} left)
                </button>
                <button className="btn-ghost" onClick={() => setFl(draw(fl, 'hamlet'))}>🛖 Take a Hamlet (free 0/1 to sacrifice)</button>
              </div>
            )}

            <div className="mb-2 flex items-baseline justify-between">
              <span className="label">Your hand</span>
              {sel && <button className="text-sm text-bone/60 underline" onClick={() => setSel(null)}>cancel</button>}
            </div>
            <div className="flex gap-2 overflow-x-auto px-1 pb-2 pt-2">
              {fl.sides[0].hand.map((u, i) => {
                const why = fl.phase === 'main' && myMove ? cantPlay(fl, 0, i) : 'wait';
                return (
                  <div key={u.uid} className="w-[92px] shrink-0 sm:w-[104px]">
                    <button data-hand={i} className={`block w-full transition ${sel?.handIdx === i ? '-translate-y-3' : 'hover:-translate-y-1.5'} ${why && myMove && fl.phase === 'main' ? 'opacity-55' : ''}`}
                      onClick={() => clickHand(i)} title={why && why !== 'wait' ? why : card(u.card).flavor}>
                      <FCard u={u} selected={sel?.handIdx === i} />
                    </button>
                  </div>
                );
              })}
            </div>

            <div className="mt-3 flex flex-wrap items-center gap-3">
              <button className="btn-primary px-8 py-3.5 text-xl" disabled={!myMove || fl.phase !== 'main'} onClick={() => { setSel(null); setRazing(false); ring(fl); }}>
                🔔 Ring the bell
              </button>
              <button className={`btn-ghost ${razing ? 'border-ember text-candle' : ''}`} disabled={!myMove || fl.phase !== 'main' || fl.sides[0].razed || !fl.sides[0].hand.length}
                onClick={() => { setSel(null); setRazing(r => !r); }} title="Once per turn: burn a card from your hand for 1 salvage.">
                🔥 {fl.sides[0].razed ? 'Razed this turn' : razing ? 'Pick a card to raze' : 'Raze (+1 🧱)'}
              </button>
              <span className="text-xs text-bone/50">The bell ends your turn: your cities strike across their lanes.</span>
            </div>
          </div>
        </section>

        {/* Ledger */}
        <aside className="space-y-3">
          <div className="flex gap-2">
            <button className="btn-ghost flex-1 py-2 text-sm" onClick={onHelp}>How it works</button>
            <button className="btn-ghost flex-1 py-2 text-sm" onClick={() => { if (window.confirm('Leave this war?')) onExit(); }}>Leave</button>
          </div>
          <SealGlossary />
          <div className="paper max-h-[420px] overflow-y-auto p-4">
            <div className="label-ink mb-2">The ledger</div>
            <ul className="space-y-1.5 text-[13px] leading-snug">
              {[...view.log].reverse().slice(0, 30).map(l => (
                <li key={l.id} className={l.side === 0 ? 'text-[#2f5a74]' : l.side === 1 ? 'text-[#8e2a22]' : 'text-sepia font-semibold'}>{l.text}</li>
              ))}
            </ul>
          </div>
        </aside>
      </div>

      {toast && (
        <div className="paper animate-pop fixed bottom-6 left-1/2 z-50 -translate-x-1/2 px-5 py-3 text-sm">{toast}</div>
      )}

      {fl.winner !== null && !frames && (
        <Modal>
          <div className="paper animate-pop mx-auto max-w-md p-6 text-center">
            <div className="text-6xl">{fl.winner === 0 ? nationById(nationId).flag : fl.winner === 1 ? NARRATOR.emoji : '🕯️'}</div>
            <div className="font-display mt-2 text-4xl text-sepia">
              {fl.winner === 0 ? 'The border is yours' : fl.winner === 1 ? 'Auntie takes the border' : 'Stalemate'}
            </div>
            <p className="font-fell mt-2 text-lg italic text-sepia/80">{say}</p>
            <p className="mt-3 text-sm text-faded">+💠{fl.winner === 0 ? WIN_JADE[difficulty] : LOSS_JADE} Jade · {DIFFICULTIES[difficulty].icon} {DIFFICULTIES[difficulty].name} · {fl.turnNo - 1} turns</p>
            <div className="mt-5 flex justify-center gap-2">
              <button className="btn-primary" onClick={onExit}>Another war</button>
            </div>
          </div>
        </Modal>
      )}
    </div>
  );
}

// ---------------------------------------------------------------- pieces

function SideBar({ side, you }: { side: FLState['sides'][number]; you: boolean }) {
  const n = nationById(side.nationId);
  return (
    <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-sm">
      <span className="flex items-center gap-2">
        <span className="text-2xl">{you ? n.flag : NARRATOR.emoji}</span>
        <span className="font-fell text-lg text-bone">{you ? side.name : 'Auntie'}</span>
        <span className="text-xs text-bone/50">{DOCTRINES[side.doctrine].emoji} {DOCTRINES[side.doctrine].name}{!you && ` · ${n.flag}`}</span>
      </span>
      <span className="ml-auto flex gap-3 text-xs text-bone/70">
        <span title="Cards left in deck">🂠 {side.deck.length}</span>
        {!you && <span title="Cards in Auntie's hand">✋ {side.hand.length}</span>}
        <span title="Salvage: earned when your cities fall. Spent on salvage cards.">🧱 {side.salvage}</span>
        <span title="Tribute you could sacrifice right now">🕯️ {boardTribute(side)}</span>
      </span>
    </div>
  );
}

export function Slot({ children, glow = null, onClick, lane }: { children: React.ReactNode; glow?: 'place' | 'tribute' | null; onClick?: () => void; lane?: number }) {
  return (
    <div onClick={onClick} data-own-lane={lane}
      className={`relative flex aspect-[3/4] items-center justify-center rounded-lg border-2 border-dashed transition ${
        glow === 'place' ? 'cursor-pointer border-candle bg-candle/10 shadow-[0_0_20px_rgba(240,169,72,0.35)]'
          : glow === 'tribute' ? 'cursor-pointer border-wax/70' : 'border-[#5a4230]/50 bg-black/15'}`}>
      {children}
    </div>
  );
}

export function FCard({ u, lifted = null, hit = false, tribute = false, selected = false }: {
  u: Unit; lifted?: 'up' | 'down' | null; hit?: boolean; tribute?: boolean; selected?: boolean;
}) {
  const d = card(u.card);
  const hurt = u.hp < u.maxHp;
  const shadow = u.card === 'shadow';
  return (
    <div className={`${shadow ? 'shadow-card' : 'paper'} relative flex aspect-[3/4] w-full flex-col overflow-hidden p-1.5 text-center transition-transform duration-200
      ${lifted === 'up' ? '-translate-y-5 scale-105' : lifted === 'down' ? 'translate-y-5 scale-105' : ''}
      ${selected ? 'ring-2 ring-candle' : ''} ${hit ? 'animate-shake' : ''}`}>
      {hit && <div className="animate-flash pointer-events-none absolute inset-0 z-10 bg-blood/50" />}
      <div className="flex items-start justify-between gap-0.5">
        <span className="font-fell truncate text-left text-[11px] leading-tight text-sepia sm:text-[12.5px]">{d.name}</span>
        <Cost levy={d.levy} salvage={d.salvage} />
      </div>
      <div className="my-0.5 flex flex-1 items-center justify-center rounded border border-[#8a6f48]/40 bg-[#2b2016]/10 text-2xl sm:text-3xl">{d.emoji}</div>
      <div className="flex min-h-[16px] justify-center gap-0.5 text-[12px]">
        {u.seals.map(sid => <span key={sid} title={`${SEALS[sid].name}: ${SEALS[sid].text}`}>{SEALS[sid].icon}</span>)}
      </div>
      <div className="flex items-end justify-between px-0.5 font-display text-base leading-none sm:text-lg">
        <span className="text-sepia" title="Attack">⚔{u.atk}</span>
        <span className={hurt ? 'text-blood' : 'text-sepia'} title="Health">♥{u.hp}</span>
      </div>
      {tribute && (
        <div className="absolute inset-0 z-20 flex items-center justify-center bg-blood/45">
          <span className="font-display text-4xl text-bone drop-shadow">✕</span>
        </div>
      )}
    </div>
  );
}

function Cost({ levy, salvage }: { levy: number; salvage: number }) {
  if (levy) return (
    <span className="flex shrink-0 gap-[2px] pt-0.5" title={`Costs ${levy} tribute (sacrifice from your table)`}>
      {Array.from({ length: levy }, (_, i) => <span key={i} className="block h-2 w-2 rounded-full bg-gradient-to-b from-[#c9483a] to-[#6e1f18]" />)}
    </span>
  );
  if (salvage) return <span className="shrink-0 text-[10px] font-semibold text-faded" title={`Costs ${salvage} salvage`}>🧱{salvage}</span>;
  return <span className="shrink-0 text-[9px] uppercase text-faded" title="Free">free</span>;
}

function BorderTrack({ scale, goal, hit }: { scale: number; goal: number; hit: 0 | 1 | null }) {
  const span = WIN_AT + goal;
  const pos = ((Math.max(-WIN_AT, Math.min(goal, scale)) + WIN_AT) / span) * 100;
  const label = scale === 0 ? 'The border is even' : scale > 0 ? `${scale} step${scale > 1 ? 's' : ''} into Auntie’s land` : `${-scale} step${scale < -1 ? 's' : ''} into your land`;
  return (
    <div className="relative mx-auto my-4 max-w-[620px]">
      <div className="flex items-center justify-between text-[11px] uppercase tracking-wider text-bone/45">
        <span>Your capital</span>
        <span className={`font-fell normal-case tracking-normal text-sm ${scale > 0 ? 'text-candle' : scale < 0 ? 'text-[#f0b2a8]' : 'text-bone/70'}`}>{label}</span>
        <span>Auntie’s capital</span>
      </div>
      <div className="relative mt-1.5 h-3 rounded-full bg-gradient-to-r from-[#6e1f18] via-[#2a1e14] to-[#5f7638]">
        {Array.from({ length: span + 1 }, (_, i) => (
          <span key={i} className="absolute top-0 h-3 w-px bg-bone/20" style={{ left: `${(i / span) * 100}%` }} />
        ))}
        <span className={`absolute -top-3 -translate-x-1/2 text-2xl transition-all duration-500 ${hit !== null ? 'scale-125' : ''}`} style={{ left: `${pos}%` }}>🚩</span>
      </div>
    </div>
  );
}

export function SealGlossary() {
  const [open, setOpen] = useState(false);
  return (
    <div className="panel p-3">
      <button className="flex w-full items-center justify-between text-left" onClick={() => setOpen(o => !o)}>
        <span className="label">Seals</span><span className="text-bone/50">{open ? '▾' : '▸'}</span>
      </button>
      {open && (
        <ul className="mt-2 space-y-1.5 text-[13px]">
          {Object.values(SEALS).map(s => <li key={s.id}><b>{s.icon} {s.name}:</b> <span className="text-bone/65">{s.text}</span></li>)}
        </ul>
      )}
    </div>
  );
}

function HowToFrontlines({ onClose }: { onClose: () => void }) {
  const steps: [string, string, string][] = [
    ['🛖', 'Draw', 'Each turn, take a card from your deck or a free Hamlet. Hamlets are weak, but they’re what you sacrifice.'],
    ['🕯️', 'Sacrifice & raise', 'Cities with red dots cost tribute: sacrifice that many of your cities on the table. Cities with 🧱 cost salvage instead.'],
    ['🔔', 'Ring the bell', 'Ends your turn. Each of your cities strikes the lane straight across. If that lane is empty, the hit pushes the border.'],
    ['🚩', 'Push the border', `Push the border ${WIN_AT} steps into Auntie’s land to win (further in Nightmare). Every city that falls leaves 1 salvage 🧱.`],
    ['🔥', 'Raze', 'Once per turn you may burn a card from your hand for 1 salvage. Useful when a salvage card is one short.'],
    ['🔱', 'Read the seals', 'Icons on cards are seals: flying over walls, striking two lanes, tunnelling to block… Tap the Seals list any time.'],
  ];
  return (
    <Modal onClose={onClose}>
      <div className="panel p-5 sm:p-6">
        <div className="label mb-1">Frontlines</div>
        <h2 className="font-display candle-glow mb-3 text-3xl">How the border war works</h2>
        <Auntie text="Four lanes each. Cities strike straight ahead. Push my border five steps and you win. Simple, dear. Mostly." compact />
        <ol className="mt-4 space-y-3">
          {steps.map(([icon, t, d], i) => (
            <li key={t} className="flex gap-3">
              <span className="text-2xl">{icon}</span>
              <span><b className="font-fell text-lg text-bone">{i + 1}. {t}.</b> <span className="text-bone/75">{d}</span></span>
            </li>
          ))}
        </ol>
        <button className="btn-primary mt-6 w-full" onClick={onClose}>Understood</button>
      </div>
    </Modal>
  );
}

/** Id of the latest Nightmare wave log line, so Auntie can react to it. */
function view_lastWave(fl: FLState): number | null {
  const l = [...fl.log].reverse().find(x => x.text.startsWith('🩸'));
  return l?.id ?? null;
}
