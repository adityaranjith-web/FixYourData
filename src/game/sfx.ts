// Tiny WebAudio synth: no audio files, works offline. Fails silently where audio is unavailable.
let ctx: AudioContext | null = null;
let muted = false;

export const setMuted = (m: boolean) => { muted = m; if (m) stopDread(); else if (dreadWanted) startDread(); };

function ac(): AudioContext | null {
  if (muted) return null;
  try {
    ctx ??= new AudioContext();
    if (ctx.state === 'suspended') void ctx.resume();
    return ctx;
  } catch {
    return null;
  }
}

function tone(freq: number, dur: number, type: OscillatorType = 'sine', vol = 0.15, delay = 0, slideTo?: number) {
  const a = ac();
  if (!a) return;
  const t = a.currentTime + delay;
  const o = a.createOscillator();
  const gn = a.createGain();
  o.type = type;
  o.frequency.setValueAtTime(freq, t);
  if (slideTo) o.frequency.exponentialRampToValueAtTime(slideTo, t + dur);
  gn.gain.setValueAtTime(vol, t);
  gn.gain.exponentialRampToValueAtTime(0.0001, t + dur);
  o.connect(gn).connect(a.destination);
  o.start(t);
  o.stop(t + dur + 0.02);
}

function noise(dur: number, vol = 0.5) {
  const a = ac();
  if (!a) return;
  const buf = a.createBuffer(1, a.sampleRate * dur, a.sampleRate);
  const data = buf.getChannelData(0);
  for (let i = 0; i < data.length; i++) data[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / data.length, 3);
  const src = a.createBufferSource();
  const gn = a.createGain();
  const filter = a.createBiquadFilter();
  filter.type = 'lowpass';
  filter.frequency.value = 1400;
  src.buffer = buf;
  gn.gain.value = vol;
  src.connect(filter).connect(gn).connect(a.destination);
  src.start();
}

export const sfx = {
  bang() { noise(0.6, 0.9); tone(90, 0.4, 'sawtooth', 0.25, 0, 40); },
  click() { tone(1800, 0.04, 'square', 0.08); tone(900, 0.05, 'square', 0.05, 0.05); },
  item() { tone(660, 0.08, 'triangle', 0.12); tone(990, 0.12, 'triangle', 0.1, 0.07); },
  heal() { [523, 659, 784].forEach((f, i) => tone(f, 0.15, 'sine', 0.1, i * 0.07)); },
  load() { [220, 260, 220].forEach((f, i) => tone(f, 0.07, 'square', 0.06, i * 0.12)); },
  pull() { [392, 523, 659, 784, 1046].forEach((f, i) => tone(f, 0.12, 'triangle', 0.08, i * 0.06)); },
  rare() { [523, 784, 1046].forEach(f => tone(f, 0.6, 'sine', 0.07)); },
  legendary() {
    [523, 659, 784, 1046, 1318].forEach((f, i) => tone(f, 0.9, 'triangle', 0.07, i * 0.09));
    tone(130, 1.2, 'sawtooth', 0.05);
  },
  win() { [523, 659, 784, 659, 784, 1046].forEach((f, i) => tone(f, 0.2, 'square', 0.07, i * 0.13)); },
  death() { tone(300, 0.9, 'sawtooth', 0.12, 0, 50); },
  /** The cannon racks the next shell. Live is a hair deeper than blank. Sharp ears get an edge. */
  rack(kind: 'live' | 'blank' | 'quantum') {
    const jitter = (Math.random() - 0.5) * 6;
    const base = kind === 'live' ? 196 : kind === 'blank' ? 224 : 210;
    tone(base + jitter, 0.09, 'square', 0.07);
    tone((base + jitter) * 1.5, 0.06, 'square', 0.04, 0.1);
    if (kind === 'quantum') { tone(1320, 0.4, 'sine', 0.025, 0.05, 1500); tone(990, 0.4, 'sine', 0.02, 0.12, 1180); }
  },
  whisper() { tone(880, 0.6, 'sine', 0.04, 0, 440); tone(660, 0.7, 'sine', 0.03, 0.15, 330); },
  treaty() { [392, 494, 587].forEach((f, i) => tone(f, 0.25, 'triangle', 0.07, i * 0.09)); },
  betray() { tone(440, 0.5, 'sawtooth', 0.1, 0, 110); tone(466, 0.5, 'sawtooth', 0.08, 0.05, 116); },
  rewind() { tone(200, 0.8, 'sine', 0.1, 0, 1200); tone(1200, 0.8, 'triangle', 0.05, 0.1, 200); },
  coin() { tone(1318, 0.08, 'square', 0.05); tone(1760, 0.15, 'square', 0.05, 0.07); },
};

// ---------------------------------------------------------------- Nightmare music
// A low detuned drone, a heartbeat that quickens with `dreadIntensity`, and a stray music-box note.
let dreadNodes: { stop: () => void } | null = null;
let dreadWanted = false;
let dreadIntensity = 0; // 0 (calm) .. 1 (a wave is coming)

export function setDreadIntensity(x: number) { dreadIntensity = Math.max(0, Math.min(1, x)); }

export function startDread() {
  dreadWanted = true;
  if (dreadNodes || muted) return;
  const a = ac();
  if (!a) return;
  const master = a.createGain();
  master.gain.setValueAtTime(0.0001, a.currentTime);
  master.gain.exponentialRampToValueAtTime(0.09, a.currentTime + 3);
  const filter = a.createBiquadFilter();
  filter.type = 'lowpass';
  filter.frequency.value = 260;
  master.connect(a.destination);
  filter.connect(master);
  const oscs = [55, 55.7, 82.4].map((f, i) => {
    const o = a.createOscillator();
    o.type = i === 2 ? 'triangle' : 'sawtooth';
    o.frequency.value = f;
    o.connect(filter);
    o.start();
    return o;
  });
  const lfo = a.createOscillator();
  const lfoGain = a.createGain();
  lfo.frequency.value = 0.13;
  lfoGain.gain.value = 120;
  lfo.connect(lfoGain).connect(filter.frequency);
  lfo.start();

  let stopped = false;
  let beatTimer = 0;
  const beat = () => {
    if (stopped) return;
    tone(52, 0.18, 'sine', 0.22 + dreadIntensity * 0.15);
    tone(46, 0.22, 'sine', 0.16 + dreadIntensity * 0.12, 0.24);
    if (Math.random() < 0.12) {
      const notes = [622, 587, 698, 554];
      tone(notes[Math.floor(Math.random() * notes.length)], 1.6, 'triangle', 0.025, 0.5);
    }
    beatTimer = window.setTimeout(beat, 1400 - dreadIntensity * 750);
  };
  beatTimer = window.setTimeout(beat, 1200);
  dreadNodes = {
    stop: () => {
      stopped = true;
      window.clearTimeout(beatTimer);
      try {
        master.gain.cancelScheduledValues(a.currentTime);
        master.gain.setValueAtTime(master.gain.value, a.currentTime);
        master.gain.exponentialRampToValueAtTime(0.0001, a.currentTime + 1.2);
        window.setTimeout(() => { oscs.forEach(o => o.stop()); lfo.stop(); master.disconnect(); }, 1300);
      } catch { /* already gone */ }
    },
  };
}

export function stopDread() {
  if (!muted) dreadWanted = false;
  dreadNodes?.stop();
  dreadNodes = null;
}

export function endDread() { dreadWanted = false; stopDread(); }
