// audio.js — synthesized sound effects for Ember Clash.
// One job: make every sound from raw oscillators and noise, so the game ships
// no audio files and makes no network request. Created lazily on first use,
// so a silent page (or a screenshot run) never touches the audio device.

let ctx = null;
let master = null;

function ensureContext() {
  if (ctx) return ctx;
  try {
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return null;
    ctx = new AC();
    master = ctx.createGain();
    master.gain.value = 0.32;
    master.connect(ctx.destination);
  } catch {
    ctx = null;
  }
  return ctx;
}

// Resume after a user gesture (browsers start the context suspended).
export function unlockAudio() {
  const c = ensureContext();
  if (c && c.state === 'suspended') c.resume().catch(() => {});
}

// A short tone that slides from `from` Hz to `to` Hz over `dur` seconds.
function tone(from, to, dur, type, volume, delay = 0) {
  const c = ensureContext();
  if (!c || !master) return;
  try {
    const t0 = c.currentTime + delay;
    const osc = c.createOscillator();
    const gain = c.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(from, t0);
    osc.frequency.exponentialRampToValueAtTime(Math.max(1, to), t0 + dur);
    gain.gain.setValueAtTime(volume, t0);
    gain.gain.exponentialRampToValueAtTime(0.001, t0 + dur);
    osc.connect(gain);
    gain.connect(master);
    osc.start(t0);
    osc.stop(t0 + dur + 0.02);
  } catch {
    // A sound that fails to play must never stop the game.
  }
}

// Filtered white noise: the thud and spark of an impact.
function noiseBurst(dur, volume, cutoff, delay = 0) {
  const c = ensureContext();
  if (!c || !master) return;
  try {
    const t0 = c.currentTime + delay;
    const len = Math.max(1, Math.floor(c.sampleRate * dur));
    const buffer = c.createBuffer(1, len, c.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < len; i++) data[i] = (Math.random() * 2 - 1) * (1 - i / len);
    const source = c.createBufferSource();
    source.buffer = buffer;
    const filter = c.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.value = cutoff;
    const gain = c.createGain();
    gain.gain.setValueAtTime(volume, t0);
    gain.gain.exponentialRampToValueAtTime(0.001, t0 + dur);
    source.connect(filter);
    filter.connect(gain);
    gain.connect(master);
    source.start(t0);
  } catch {
    // See tone(): never let audio break the game.
  }
}

export const sfx = {
  // A light whoosh as a limb swings through the air.
  swing() {
    noiseBurst(0.09, 0.25, 2400);
  },
  // A clean hit: low thump plus a bright crack.
  hit() {
    tone(180, 55, 0.12, 'sine', 0.9);
    noiseBurst(0.08, 0.5, 3200);
  },
  // A heavier hit: deeper thump, longer crack.
  heavyHit() {
    tone(140, 40, 0.2, 'sine', 1.0);
    noiseBurst(0.14, 0.6, 2200);
    tone(320, 90, 0.1, 'square', 0.25);
  },
  // A blocked strike: metallic clink, no thump.
  block() {
    tone(880, 620, 0.08, 'square', 0.22);
    tone(1320, 990, 0.06, 'triangle', 0.18, 0.02);
  },
  // The special: rising charge, then a burst.
  special() {
    tone(220, 880, 0.28, 'sawtooth', 0.3);
    noiseBurst(0.3, 0.7, 1500, 0.26);
    tone(120, 35, 0.3, 'sine', 1.0, 0.26);
  },
  // A jump: quick rising blip.
  jump() {
    tone(300, 520, 0.1, 'triangle', 0.2);
  },
  // Round start: two bell notes.
  roundBell() {
    tone(660, 660, 0.35, 'sine', 0.5);
    tone(990, 990, 0.4, 'sine', 0.35, 0.18);
  },
  // Knockout: a low gong that falls away.
  knockout() {
    tone(220, 55, 0.9, 'sine', 0.9);
    tone(440, 110, 0.7, 'triangle', 0.4, 0.05);
    noiseBurst(0.5, 0.4, 900, 0.02);
  },
  // Menu confirm: a warm two-note chirp.
  confirm() {
    tone(520, 520, 0.09, 'triangle', 0.35);
    tone(780, 780, 0.12, 'triangle', 0.35, 0.09);
  },
};
