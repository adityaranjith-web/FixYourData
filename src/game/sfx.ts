// Tiny WebAudio synth: no audio files, works offline. Fails silently where audio is unavailable.
let ctx: AudioContext | null = null;
let muted = false;

export const setMuted = (m: boolean) => { muted = m; };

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
};
