// WebAudio synthesis: every sound is generated, no audio files.
// Short oscillator blips for steps, pickups, relays, the probe sweep
// and the clear fanfare, plus a static burst when static drains you.

let context = null;

function ensureContext() {
  if (!context) {
    const AudioCtor = window.AudioContext || window.webkitAudioContext;
    if (!AudioCtor) return null;
    context = new AudioCtor();
  }
  if (context.state === 'suspended') context.resume();
  return context;
}

function tone(freq, duration, { type = 'sine', gain = 0.12, slideTo = null, delay = 0 } = {}) {
  const ctx = ensureContext();
  if (!ctx) return;
  const start = ctx.currentTime + delay;
  const osc = ctx.createOscillator();
  const amp = ctx.createGain();
  osc.type = type;
  osc.frequency.setValueAtTime(freq, start);
  if (slideTo) osc.frequency.exponentialRampToValueAtTime(slideTo, start + duration);
  amp.gain.setValueAtTime(gain, start);
  amp.gain.exponentialRampToValueAtTime(0.0001, start + duration);
  osc.connect(amp).connect(ctx.destination);
  osc.start(start);
  osc.stop(start + duration + 0.02);
}

export const sounds = {
  step() {
    tone(140 + Math.random() * 40, 0.05, { type: 'triangle', gain: 0.03 });
  },
  key() {
    tone(880, 0.12, { type: 'triangle', gain: 0.14 });
    tone(1318, 0.2, { type: 'triangle', gain: 0.14, delay: 0.09 });
  },
  gate() {
    tone(196, 0.35, { type: 'sawtooth', gain: 0.06, slideTo: 98 });
    tone(523, 0.25, { type: 'triangle', gain: 0.12, delay: 0.18 });
  },
  oil() {
    tone(420, 0.18, { type: 'sine', gain: 0.12, slideTo: 760 });
  },
  chalk() {
    tone(1150, 0.06, { type: 'square', gain: 0.04 });
    tone(1150, 0.06, { type: 'square', gain: 0.04, delay: 0.08 });
  },
  shadeHit() {
    tone(90, 0.4, { type: 'sawtooth', gain: 0.16, slideTo: 45 });
    tone(1200, 0.25, { type: 'sine', gain: 0.05, slideTo: 300 });
  },
  clear() {
    [523, 659, 784, 1046].forEach((freq, i) => {
      tone(freq, 0.32, { type: 'triangle', gain: 0.15, delay: i * 0.13 });
    });
  },
  click() {
    tone(660, 0.05, { type: 'triangle', gain: 0.06 });
  },
  probe() {
    tone(320, 0.5, { type: 'sine', gain: 0.1, slideTo: 1440 });
    tone(1440, 0.22, { type: 'sine', gain: 0.05, slideTo: 720, delay: 0.42 });
  },
};
