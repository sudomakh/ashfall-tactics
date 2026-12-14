// ASHFALL COMMAND — tiny WebAudio synth: shots, hits, heals, UI blips.
// No audio assets. Created lazily on first user gesture; M toggles mute.

let ctx = null;
let muted = false;

export function isMuted() { return muted; }
export function toggleMute() { muted = !muted; return muted; }

function ensure() {
  if (ctx) { if (ctx.state === 'suspended') ctx.resume(); return ctx; }
  try {
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return null;
    ctx = new AC();
  } catch { return null; }
  return ctx;
}

function tone(freq, dur, type = 'square', vol = 0.12, slideTo = null, delay = 0) {
  if (muted) return;
  const ac = ensure();
  if (!ac) return;
  const t0 = ac.currentTime + delay;
  const osc = ac.createOscillator();
  const gain = ac.createGain();
  osc.type = type;
  osc.frequency.setValueAtTime(freq, t0);
  if (slideTo) osc.frequency.exponentialRampToValueAtTime(Math.max(20, slideTo), t0 + dur);
  gain.gain.setValueAtTime(vol, t0);
  gain.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
  osc.connect(gain).connect(ac.destination);
  osc.start(t0);
  osc.stop(t0 + dur + 0.02);
}

function noise(dur, vol = 0.16, delay = 0, lowpass = 1200) {
  if (muted) return;
  const ac = ensure();
  if (!ac) return;
  const t0 = ac.currentTime + delay;
  const len = Math.max(1, Math.floor(ac.sampleRate * dur));
  const buffer = ac.createBuffer(1, len, ac.sampleRate);
  const data = buffer.getChannelData(0);
  for (let i = 0; i < len; i++) data[i] = (Math.random() * 2 - 1) * (1 - i / len);
  const src = ac.createBufferSource();
  src.buffer = buffer;
  const filter = ac.createBiquadFilter();
  filter.type = 'lowpass';
  filter.frequency.value = lowpass;
  const gain = ac.createGain();
  gain.gain.setValueAtTime(vol, t0);
  gain.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
  src.connect(filter).connect(gain).connect(ac.destination);
  src.start(t0);
}

export const sfx = {
  select() { tone(660, 0.07, 'triangle', 0.08, 880); },
  move() { tone(220, 0.09, 'triangle', 0.05, 180); },
  shoot() { noise(0.14, 0.18, 0, 2600); tone(900, 0.1, 'sawtooth', 0.06, 160); },
  melee() { noise(0.1, 0.14, 0, 900); tone(140, 0.12, 'square', 0.1, 60); },
  hit() { tone(190, 0.18, 'square', 0.17, 62); noise(0.12, 0.16, 0, 850); tone(720, 0.07, 'triangle', 0.07, 240, 0.02); },
  miss() { tone(1200, 0.12, 'sine', 0.06, 500); },
  boom() { noise(0.45, 0.3, 0, 500); tone(70, 0.4, 'sine', 0.24, 34); },
  heal() { tone(523, 0.16, 'sine', 0.1); tone(659, 0.16, 'sine', 0.1, null, 0.1); tone(784, 0.24, 'sine', 0.1, null, 0.2); },
  stun() { tone(320, 0.2, 'square', 0.09, 90); },
  death() { tone(300, 0.4, 'sawtooth', 0.1, 40); noise(0.3, 0.12, 0, 600); },
  turn() { tone(440, 0.12, 'triangle', 0.09); tone(587, 0.16, 'triangle', 0.09, null, 0.1); },
  win() { [523, 659, 784, 1046].forEach((f, i) => tone(f, 0.28, 'triangle', 0.12, null, i * 0.13)); },
  lose() { [392, 330, 262, 196].forEach((f, i) => tone(f, 0.34, 'triangle', 0.11, null, i * 0.16)); },
  upgrade() { tone(784, 0.14, 'triangle', 0.1); tone(1046, 0.22, 'triangle', 0.1, null, 0.1); },
  deny() { tone(160, 0.14, 'square', 0.08, 120); },
};
