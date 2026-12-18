import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { BOT_NAMES, PLAYER_COLORS, nationById } from '../game/data';
import { pullNation } from '../game/engine';
import { sfx } from '../game/sfx';
import { useStore } from '../game/store';
import { DOCTRINES, SEALS, card, type DoctrineId } from '../frontlines/cards';
import type { Unit } from '../frontlines/engine';
import {
  CAPITAL_HP, TRADE_GOODS, aliveCount, bell, boardTribute, cantPlay, cpuDraw, cpuNextPlay, cpuPicks, cpuRaze, createRing,
  draw, leftOf, oppositeOf, play, raze, rightOf, traderOffer, tributeValue,
  type RFrame, type RingState, type RPlayer, type Skill,
} from '../frontlines/ring';
import { FCard, SealGlossary, Slot } from './Frontlines';
import { Auntie, Modal, ScreenShell } from './ui';

const SKILLS: { id: Skill; name: string; icon: string; text: string }[] = [
  { id: 'clumsy', name: 'Easy', icon: '🍵', text: 'The other rulers are distracted and clumsy.' },
  { id: 'fair', name: 'Medium', icon: '🕯️', text: 'Sensible rivals with the odd lapse.' },
  { id: 'sharp', name: 'Hard', icon: '🔥', text: 'Every rival plays their best.' },
];
const REWARD = { 1: 150, 2: 70, 3: 40, 4: 30 } as Record<number, number>;

const asUnit = (id: string, uid = 0): Unit => {
  const d = card(id);
  return { uid, card: id, atk: d.atk, hp: d.hp, maxHp: d.hp, seals: [...d.seals], bornTurn: 0, age: 0, dir: 1 };
};

interface Config { doctrine: DoctrineId; nationId: string; skill: Skill; players: number }

export default function RingWar({ onExit }: { onExit: () => void }) {
  const { meta, addJade } = useStore();
  const [config, setConfig] = useState<Config | null>(null);
  const [picks, setPicks] = useState<string[] | null>(null);
  const [warId, setWarId] = useState(0);

  if (!config) return <RingSetup onExit={onExit} onStart={c => { setConfig(c); setPicks(null); }} />;
  if (!picks) return <Trader doctrine={config.doctrine} onDone={p => { setPicks(p); setWarId(Date.now()); }} onBack={() => setConfig(null)} />;
  return (
    <RingBattle key={warId} config={config} picks={picks} playerName={meta.onlineName || 'Player'}
      onReward={place => addJade(REWARD[place] ?? 30)}
      onAgain={() => setPicks(null)} onExit={() => { setConfig(null); setPicks(null); }} />
  );
}

// ---------------------------------------------------------------- setup

function RingSetup({ onStart, onExit }: { onStart: (c: Config) => void; onExit: () => void }) {
  const [doctrine, setDoctrine] = useState<DoctrineId>('steppe');
  const [nationId, setNationId] = useState(() => pullNation().id);
  const [skill, setSkill] = useState<Skill>('clumsy');
  const [players, setPlayers] = useState(4);
  const nation = nationById(nationId);
  return (
    <ScreenShell title="Four-Way War" subtitle="Four rulers, one ring of borders. The last capital standing wins." onBack={onExit}>
      <div className="mb-5 grid gap-3 text-sm text-bone/75 sm:grid-cols-3">
        {[
          ['🪑', 'A ring of rivals', 'Your lanes 1–2 face your LEFT neighbour, lanes 3–4 your RIGHT. Every pair of neighbours shares a front.'],
          ['🏰', 'Guard your capital', `You start with ${CAPITAL_HP} capital. A strike into an empty lane hits that neighbour’s capital. Lose it all and you’re out.`],
          ['🕊️', 'The ring closes', 'When a capital falls, its two neighbours now face each other. Airlift cities fly over the table to hit the player opposite.'],
        ].map(([i, t, d]) => (
          <div key={t} className="panel p-3"><div className="text-2xl">{i}</div><div className="font-fell text-lg text-bone">{t}</div><div>{d}</div></div>
        ))}
      </div>
      <div className="grid gap-5 md:grid-cols-[1fr_280px]">
        <div>
          <div className="label mb-2">1 · Your doctrine</div>
          <div className="grid gap-3 sm:grid-cols-2">
            {Object.values(DOCTRINES).map(d => {
              const on = d.id === doctrine;
              return (
                <button key={d.id} onClick={() => setDoctrine(d.id)} className={`p-4 text-left transition ${on ? 'paper ring-2 ring-candle' : 'panel hover:border-candle/50'}`}>
                  <div className="flex items-center gap-2"><span className="text-3xl">{d.emoji}</span><span className={`font-display text-2xl ${on ? 'text-sepia' : 'text-bone'}`}>{d.name}</span></div>
                  <p className={`mt-1 text-sm ${on ? 'text-sepia/80' : 'text-bone/65'}`}>{d.style}</p>
                </button>
              );
            })}
          </div>
        </div>
        <div className="space-y-4">
          <div>
            <div className="label mb-2">2 · Your nation</div>
            <div className="panel flex items-center gap-3 p-3">
              <span className="text-5xl">{nation.flag}</span>
              <span className="font-fell flex-1 text-xl">{nation.name}</span>
              <button className="btn-ghost px-3 py-1.5 text-sm" onClick={() => setNationId(pullNation().id)}>🎲</button>
            </div>
          </div>
          <div>
            <div className="label mb-2">3 · Rulers at the table</div>
            <div className="grid grid-cols-3 gap-2">
              {[2, 3, 4].map(n => (
                <button key={n} onClick={() => setPlayers(n)} className={players === n ? 'btn-paper py-2' : 'btn-ghost py-2'}>{n}</button>
              ))}
            </div>
            <p className="mt-1 text-xs text-bone/45">You plus {players - 1} CPU ruler{players > 2 ? 's' : ''}. Online four-player comes next.</p>
          </div>
          <div>
            <div className="label mb-2">4 · Rival skill</div>
            <div className="space-y-1.5">
              {SKILLS.map(s => (
                <button key={s.id} onClick={() => setSkill(s.id)}
                  className={`flex w-full items-center gap-2 rounded-lg border px-3 py-2 text-left text-sm ${skill === s.id ? 'border-candle bg-candle/15' : 'border-[#4a3524]/70 bg-black/20 text-bone/70'}`}>
                  <span>{s.icon}</span><span className="font-fell text-base">{s.name}</span>
                  <span className="ml-auto text-[11px] text-bone/45">{s.text}</span>
                </button>
              ))}
            </div>
          </div>
          <button className="btn-primary w-full py-4 text-xl" onClick={() => onStart({ doctrine, nationId, skill, players })}>Visit the Trader</button>
        </div>
      </div>
    </ScreenShell>
  );
}

// ---------------------------------------------------------------- the Trader

function Trader({ doctrine, onDone, onBack }: { doctrine: DoctrineId; onDone: (picks: string[]) => void; onBack: () => void }) {
  const [offer] = useState(() => traderOffer());
  const [chosen, setChosen] = useState<number[]>([]);
  const [focus, setFocus] = useState<number>(0);
  const left = TRADE_GOODS - chosen.length;
  const toggle = (i: number) => {
    setFocus(i);
    if (chosen.includes(i)) setChosen(chosen.filter(x => x !== i));
    else if (left > 0) { setChosen([...chosen, i]); sfx.coin(); }
  };
  const fd = card(offer[focus]);
  return (
    <ScreenShell title="The Trader" subtitle={`You carry ${TRADE_GOODS} trade goods. Spend them on cities to add to your ${DOCTRINES[doctrine].name} deck.`} onBack={onBack}>
      <div className="mb-4"><Auntie text="Two bundles of goods, eight cities on the cloth. Read them carefully, dear. Your rivals are choosing too." compact /></div>
      <div className="grid gap-5 lg:grid-cols-[1fr_300px]">
        <div className="wood p-4 sm:p-5">
          <div className="mb-3 flex items-center justify-between">
            <span className="label">On the cloth</span>
            <span className="text-sm text-bone/70">Trade goods left: {Array.from({ length: TRADE_GOODS }, (_, i) => <span key={i} className={i < left ? '' : 'opacity-25'}>🧺</span>)}</span>
          </div>
          <div className="grid grid-cols-4 gap-2 sm:gap-3">
            {offer.map((id, i) => {
              const on = chosen.includes(i);
              return (
                <button key={i} onClick={() => toggle(i)} onMouseEnter={() => setFocus(i)}
                  className={`relative block animate-deal transition ${on ? '-translate-y-2' : 'hover:-translate-y-1'} ${!on && left === 0 ? 'opacity-50' : ''}`}
                  style={{ animationDelay: `${i * 60}ms` }}>
                  <FCard u={asUnit(id)} selected={on} />
                  {on && <span className="absolute -right-1 -top-2 z-30 rounded-full bg-candle px-1.5 text-sm">🧺</span>}
                </button>
              );
            })}
          </div>
        </div>
        <div className="space-y-3">
          <div className="paper p-4">
            <div className="label-ink">Reading</div>
            <div className="font-display text-2xl text-sepia">{fd.emoji} {fd.name}</div>
            <div className="mt-1 text-sm text-faded">
              ⚔ {fd.atk} attack · ♥ {fd.hp} health · costs {fd.levy ? `${fd.levy} tribute` : fd.salvage ? `${fd.salvage} salvage` : 'nothing'}
            </div>
            <p className="font-fell mt-2 italic text-sepia/80">“{fd.flavor}”</p>
            {fd.seals.length > 0 && (
              <ul className="mt-2 space-y-1 text-sm text-sepia">
                {fd.seals.map(sid => <li key={sid}><b>{SEALS[sid].icon} {SEALS[sid].name}:</b> {SEALS[sid].text}</li>)}
              </ul>
            )}
            {fd.grows && <p className="mt-1 text-sm text-sepia">🌱 Grows into {card(fd.grows).name} ({card(fd.grows).atk}/{card(fd.grows).hp}).</p>}
          </div>
          <button className="btn-primary w-full py-4 text-xl" disabled={left > 0} onClick={() => onDone(chosen.map(i => offer[i]))}>
            {left > 0 ? `Choose ${left} more` : 'Seal the trade · to war'}
          </button>
        </div>
      </div>
    </ScreenShell>
  );
}

// ---------------------------------------------------------------- the battle

function RingBattle({ config, picks, playerName, onReward, onAgain, onExit }: {
  config: Config; picks: string[]; playerName: string;
  onReward: (place: number) => void; onAgain: () => void; onExit: () => void;
}) {
  const [rs, setRs] = useState<RingState>(() => {
    const docs = Object.keys(DOCTRINES) as DoctrineId[];
    const names = [...BOT_NAMES].sort(() => Math.random() - 0.5);
    const used = new Set([config.nationId]);
    return createRing(Array.from({ length: config.players }, (_, i) => {
      if (i === 0) return { id: 'you', name: playerName, nationId: config.nationId, doctrine: config.doctrine, picks, isCpu: false, color: PLAYER_COLORS[0] };
      let n = pullNation();
      for (let k = 0; k < 20 && used.has(n.id); k++) n = pullNation();
      used.add(n.id);
      return { id: `cpu${i}`, name: names[i].replace('Bot ', ''), nationId: n.id, doctrine: docs[Math.floor(Math.random() * docs.length)], picks: cpuPicks(traderOffer()), isCpu: true, color: PLAYER_COLORS[i] };
    }));
  });
  const [frames, setFrames] = useState<RFrame[] | null>(null);
  const [fi, setFi] = useState(0);
  const finalRef = useRef<RingState | null>(null);
  const [sel, setSel] = useState<{ handIdx: number; tributes: number[] } | null>(null);
  const [razing, setRazing] = useState(false);
  const [toast, setToast] = useState<string | null>(null);
  const rewarded = useRef(false);

  const frame = frames?.[fi];
  const view = frame?.state ?? rs;
  const me = view.players[0];
  const myTurn = !frames && rs.active === 0 && rs.winner === null && rs.players[0].alive;
  const cpuTurn = !frames && rs.active !== 0 && rs.winner === null;

  const ring = useCallback((from: RingState) => {
    const r = bell(from);
    finalRef.current = r.state;
    if (r.frames.length > 1) { setFrames(r.frames); setFi(0); } else setRs(r.state);
  }, []);

  useEffect(() => {
    if (!frames) return;
    const f = frames[fi];
    if (f?.target && 'capital' in f.target) sfx.bang(); else if (f?.target) sfx.click();
    const t = window.setTimeout(() => {
      if (fi < frames.length - 1) setFi(fi + 1);
      else { setFrames(null); setFi(0); setRs(finalRef.current!); }
    }, f?.target ? (rs.active === 0 ? 560 : 400) : 200);
    return () => window.clearTimeout(t);
  }, [frames, fi, rs.active]);

  // CPU rulers.
  useEffect(() => {
    if (!cpuTurn) return;
    const t = window.setTimeout(() => {
      if (rs.phase === 'draw') { setRs(draw(rs, cpuDraw(rs, config.skill))); return; }
      const rz = cpuRaze(rs, config.skill);
      if (rz >= 0) { setRs(raze(rs, rz)); return; }
      const p = cpuNextPlay(rs, config.skill);
      if (p) { sfx.item(); setRs(play(rs, p)); } else ring(rs);
    }, rs.phase === 'draw' ? 350 : 520);
    return () => window.clearTimeout(t);
  }, [cpuTurn, rs, config.skill, ring]);

  // If you're eliminated, the rest play on quickly; rewards once the war ends.
  const myPlace = rs.players[0].place;
  useEffect(() => {
    if (rewarded.current || (rs.winner === null && myPlace === null)) return;
    rewarded.current = true;
    onReward(myPlace ?? 1);
    window.setTimeout(myPlace === 1 ? sfx.win : sfx.death, 300);
  }, [rs.winner, myPlace, onReward]);

  const flash = (t: string) => { setToast(t); window.setTimeout(() => setToast(null), 1800); };
  const selected = sel ? rs.players[0].hand[sel.handIdx] : null;
  const selDef = selected ? card(selected.card) : null;
  const tributeSum = sel ? sel.tributes.reduce((n, l) => n + tributeValue(rs.players[0].board[l]!), 0) : 0;
  const tributeDone = !!selDef && tributeSum >= selDef.levy;

  const clickHand = (i: number) => {
    if (!myTurn || rs.phase !== 'main') return;
    if (razing) { setRs(raze(rs, i)); setRazing(false); sfx.coin(); return; }
    if (sel?.handIdx === i) { setSel(null); return; }
    const why = cantPlay(rs, 0, i);
    if (why) { flash(why); return; }
    setSel({ handIdx: i, tributes: [] });
  };
  const clickLane = (lane: number) => {
    if (!myTurn || !sel || !selDef) return;
    const u = rs.players[0].board[lane];
    if (u && selDef.levy > 0 && !tributeDone && !sel.tributes.includes(lane)) { setSel({ ...sel, tributes: [...sel.tributes, lane] }); return; }
    if (u && sel.tributes.includes(lane) && !tributeDone) { setSel({ ...sel, tributes: sel.tributes.filter(l => l !== lane) }); return; }
    if ((!u || sel.tributes.includes(lane)) && tributeDone) {
      const next = play(rs, { handIdx: sel.handIdx, tributes: sel.tributes, lane });
      if (next !== rs) { if (sel.tributes.length) sfx.death(); sfx.item(); setRs(next); setSel(null); }
    } else if (u && tributeDone) flash('That lane is taken.');
  };

  const hint = useMemo(() => {
    if (rs.winner !== null) return null;
    if (!rs.players[0].alive) return 'Your capital has fallen. Watch how the war ends…';
    if (rs.active !== 0) return `${rs.players[rs.active].name} is moving…`;
    if (rs.phase === 'draw') return 'Draw: a card from your deck, or a free Hamlet.';
    if (razing) return 'Raze: tap a card in your hand to burn it for 1 salvage.';
    if (!sel) return 'Play cities (tap a card), then ring the bell. Lanes 1–2 hit your left neighbour, 3–4 your right.';
    if (selDef && selDef.levy > 0 && !tributeDone) return `Sacrifice ${selDef.levy - tributeSum} more tribute: tap your cities.`;
    return 'Tap an empty lane of yours to raise it.';
  }, [rs, sel, selDef, tributeDone, tributeSum, razing]);

  const alive = aliveCount(view);
  const L = alive > 1 ? leftOf(view, 0) : null;
  const R = alive > 1 ? rightOf(view, 0) : null;
  const O = oppositeOf(view, 0);
  const isTarget = (p: number, lane: number) => !!frame?.target && 'player' in frame.target && frame.target.player === p && frame.target.lane === lane;
  const isAttacker = (p: number, lane: number) => frame?.attacker?.player === p && frame.attacker.lane === lane;
  const capHit = (p: number) => !!frame?.target && 'capital' in frame.target && frame.target.capital === p;

  const myLane = (lane: number) => {
    const u = me.board[lane];
    const isTrib = !!sel?.tributes.includes(lane);
    const canTrib = !!u && !!selDef && selDef.levy > 0 && !tributeDone;
    const canPlace = !!sel && tributeDone && (!u || isTrib);
    return (
      <Slot key={lane} lane={lane} glow={canPlace ? 'place' : canTrib ? 'tribute' : null} onClick={() => clickLane(lane)}>
        {u && <FCard u={u} tribute={isTrib} lifted={isAttacker(0, lane) ? 'up' : null} hit={isTarget(0, lane)} />}
        {!u && canPlace && <span className="font-fell text-sm text-candle">raise</span>}
        <span className="absolute bottom-0.5 left-1 text-[10px] text-bone/30">{lane + 1}</span>
      </Slot>
    );
  };
  const theirLane = (p: number, lane: number) => {
    const u = view.players[p].board[lane];
    return <Slot key={`${p}-${lane}`}>{u && <FCard u={u} lifted={isAttacker(p, lane) ? 'down' : null} hit={isTarget(p, lane)} />}</Slot>;
  };

  const front = (side: 'left' | 'right', foe: number | null) => {
    const theirs = side === 'left' ? [2, 3] : [0, 1];
    const mine = side === 'left' ? [0, 1] : [2, 3];
    const f = foe !== null ? view.players[foe] : null;
    return (
      <div className="wood relative p-3">
        <div className="mb-2 flex items-center gap-2 text-sm">
          <span className="text-bone/50">{side === 'left' ? '⟵ Left front' : 'Right front ⟶'}</span>
          {f && <PlayerChip p={f} hit={capHit(foe!)} />}
        </div>
        {f ? (
          <>
            <div className="mx-auto grid max-w-[230px] grid-cols-2 gap-2">{theirs.map(l => theirLane(foe!, l))}</div>
            <div className="mx-auto my-2 h-px max-w-[260px] bg-gradient-to-r from-transparent via-candle/40 to-transparent" />
            <div className="mx-auto grid max-w-[230px] grid-cols-2 gap-2">{mine.map(myLane)}</div>
          </>
        ) : <p className="py-10 text-center text-bone/40">No one left on this front.</p>}
      </div>
    );
  };

  const winner = rs.winner !== null ? rs.players[rs.winner] : null;
  const showEnd = (rs.winner !== null || (!rs.players[0].alive && myPlace !== null)) && !frames;

  return (
    <div className="mx-auto w-full max-w-[1240px] px-3 pb-16 pt-3 sm:px-4">
      <div className="grid gap-4 lg:grid-cols-[minmax(0,1fr)_300px]">
        <section className="min-w-0 space-y-3">
          {/* Across the table */}
          {O !== null && (
            <div className="panel flex flex-wrap items-center gap-3 px-3 py-2">
              <span className="text-xs uppercase tracking-wider text-bone/45">Across the table</span>
              <PlayerChip p={view.players[O]} hit={capHit(O)} />
              <div className="ml-auto grid w-[200px] grid-cols-4 gap-1">{[0, 1, 2, 3].map(l => theirLane(O, l))}</div>
              <span className="w-full text-[11px] text-bone/40">Only your 🕊️ Airlift cities can reach them, and theirs can reach you.</span>
            </div>
          )}

          <div className="grid gap-3 md:grid-cols-2">
            {front('left', L)}
            {front('right', R)}
          </div>

          <div className="panel flex flex-wrap items-center gap-3 px-4 py-2">
            <PlayerChip p={me} you hit={capHit(0)} />
            <span className="ml-auto flex gap-3 text-xs text-bone/70">
              <span>🂠 {me.deck.length}</span><span title="Salvage">🧱 {me.salvage}</span><span title="Tribute on your table">🕯️ {boardTribute(me)}</span>
            </span>
          </div>

          <div className="panel p-4">
            {hint && <p className={`mb-3 text-[15px] ${myTurn ? 'text-candle' : 'text-bone/60'}`}>{hint}</p>}
            {myTurn && rs.phase === 'draw' && (
              <div className="mb-3 flex flex-wrap gap-2">
                <button className="btn-paper" disabled={!me.deck.length} onClick={() => setRs(draw(rs, 'deck'))}>🂠 Draw from deck</button>
                <button className="btn-ghost" onClick={() => setRs(draw(rs, 'hamlet'))}>🛖 Take a Hamlet</button>
              </div>
            )}
            <div className="flex gap-2 overflow-x-auto px-1 pb-2 pt-2">
              {rs.players[0].hand.map((u, i) => (
                <div key={u.uid} className="w-[88px] shrink-0 sm:w-[100px]">
                  <button data-hand={i} onClick={() => clickHand(i)} title={card(u.card).flavor}
                    className={`block w-full transition ${sel?.handIdx === i ? '-translate-y-3' : 'hover:-translate-y-1.5'}`}>
                    <FCard u={u} selected={sel?.handIdx === i} />
                  </button>
                </div>
              ))}
            </div>
            <div className="mt-2 flex flex-wrap items-center gap-3">
              <button className="btn-primary px-7 py-3 text-lg" disabled={!myTurn || rs.phase !== 'main'} onClick={() => { setSel(null); setRazing(false); ring(rs); }}>🔔 Ring the bell</button>
              <button className={`btn-ghost ${razing ? 'border-ember text-candle' : ''}`} disabled={!myTurn || rs.phase !== 'main' || me.razed || !me.hand.length}
                onClick={() => { setSel(null); setRazing(r => !r); }}>🔥 {me.razed ? 'Razed' : 'Raze (+1 🧱)'}</button>
              {sel && <button className="text-sm text-bone/60 underline" onClick={() => setSel(null)}>cancel</button>}
            </div>
          </div>
        </section>

        <aside className="space-y-3">
          <div className="panel p-3">
            <div className="label mb-2">The ring</div>
            <ul className="space-y-1.5">
              {view.players.map((p, i) => (
                <li key={p.id} className={`flex items-center gap-2 rounded-lg px-2 py-1.5 ${view.active === i && view.winner === null ? 'bg-candle/10' : ''} ${p.alive ? '' : 'opacity-40'}`}>
                  <span className="h-6 w-1 rounded" style={{ background: p.color }} />
                  <span className="text-lg">{nationById(p.nationId).flag}</span>
                  <span className="min-w-0 flex-1 truncate text-sm" style={{ color: p.color }}>{p.name}{i === 0 && ' (you)'}</span>
                  {p.alive ? <CapitalBar hp={p.capital} hit={capHit(i)} /> : <span className="text-xs text-bone/50">{p.place === 1 ? '👑' : `fell · #${p.place}`}</span>}
                </li>
              ))}
            </ul>
            <p className="mt-2 text-[11px] text-bone/40">Turns go round to the right. Lanes 1–2 face left, 3–4 face right.</p>
          </div>
          <SealGlossary />
          <div className="paper max-h-[360px] overflow-y-auto p-3">
            <div className="label-ink mb-1">The ledger</div>
            <ul className="space-y-1 text-[12.5px] leading-snug">
              {[...view.log].reverse().slice(0, 30).map(l => (
                <li key={l.id} style={{ color: l.player !== null ? shade(view.players[l.player].color) : '#2b2016' }}>{l.text}</li>
              ))}
            </ul>
          </div>
          <button className="btn-ghost w-full py-2 text-sm" onClick={() => { if (window.confirm('Leave this war?')) onExit(); }}>Leave the war</button>
        </aside>
      </div>

      {toast && <div className="paper animate-pop fixed bottom-6 left-1/2 z-50 -translate-x-1/2 px-5 py-3 text-sm">{toast}</div>}

      {showEnd && (
        <Modal>
          <div className="paper animate-pop mx-auto max-w-md p-6 text-center">
            <div className="text-6xl">{myPlace === 1 ? nationById(me.nationId).flag : '🏳️'}</div>
            <div className="font-display mt-2 text-4xl text-sepia">
              {myPlace === 1 ? 'Last capital standing' : `Your capital fell · #${myPlace}`}
            </div>
            {winner && myPlace !== 1 && <p className="font-fell mt-1 text-lg italic text-sepia/80">{winner.name} of {nationById(winner.nationId).name} rules the ring.</p>}
            {!winner && <p className="font-fell mt-1 text-lg italic text-sepia/80">The war goes on without you…</p>}
            <p className="mt-2 text-sm text-faded">+💠{REWARD[myPlace ?? 4] ?? 30} Jade · you traded for {picks.map(id => card(id).name).join(' & ')}</p>
            <div className="mt-5 flex flex-wrap justify-center gap-2">
              <button className="btn-primary" onClick={onAgain}>New war (same setup)</button>
              <button className="btn-paper" onClick={onExit}>Change setup</button>
              {!winner && <button className="btn-ghost text-sepia" onClick={() => onWatch(setRs, rs)}>Watch the end</button>}
            </div>
          </div>
        </Modal>
      )}
    </div>
  );
}

/** Fast-forward the CPUs to the end when you've been knocked out. */
function onWatch(setRs: (s: RingState) => void, from: RingState) {
  let s = from;
  for (let guard = 0; guard < 5000 && s.winner === null; guard++) {
    if (s.phase === 'draw') { s = draw(s, cpuDraw(s, 'fair')); continue; }
    const p = cpuNextPlay(s, 'fair');
    s = p ? play(s, p) : bell(s).state;
  }
  setRs(s);
}

function shade(hex: string) {
  // Darken player colours so they read on parchment.
  const n = parseInt(hex.slice(1), 16);
  const f = (v: number) => Math.round(v * 0.48).toString(16).padStart(2, '0');
  return `#${f((n >> 16) & 255)}${f((n >> 8) & 255)}${f(n & 255)}`;
}

function CapitalBar({ hp, hit }: { hp: number; hit?: boolean }) {
  const pct = Math.max(0, Math.min(100, (hp / (CAPITAL_HP + 3)) * 100));
  return (
    <span className={`flex items-center gap-1.5 ${hit ? 'animate-shake' : ''}`} title={`${hp} capital`}>
      <span className="h-2 w-16 overflow-hidden rounded-full bg-black/40">
        <span className={`block h-full rounded-full ${hp <= 3 ? 'bg-wax' : 'bg-gradient-to-r from-ember to-candle'}`} style={{ width: `${pct}%` }} />
      </span>
      <span className="w-5 text-right text-xs tabular-nums text-bone/80">{hp}</span>
    </span>
  );
}

function PlayerChip({ p, you = false, hit = false }: { p: RPlayer; you?: boolean; hit?: boolean }) {
  return (
    <span className="flex items-center gap-2">
      <span className="text-xl">{nationById(p.nationId).flag}</span>
      <span className="font-fell text-lg" style={{ color: p.color }}>{p.name}{you && <span className="text-sm text-bone/45"> · you</span>}</span>
      <span className="text-[11px] text-bone/45">{DOCTRINES[p.doctrine].emoji}</span>
      <span className="flex items-center gap-1 text-sm">🏰<CapitalBar hp={p.capital} hit={hit} /></span>
    </span>
  );
}
