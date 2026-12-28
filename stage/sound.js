/* Every sound on the set, made in the browser. No audio files. */
let ac = null, out = null, noise = null, muted = false;
try { muted = localStorage.getItem("mute") === "1"; } catch (_) {}

const start = () => {
  if (ac) return ac.state === "suspended" && ac.resume();
  const C = window.AudioContext || window.webkitAudioContext; if (!C) return;
  ac = new C(); out = ac.createGain(); out.gain.value = muted ? 0 : 0.55;
  const comp = ac.createDynamicsCompressor(); out.connect(comp).connect(ac.destination);
  const n = ac.sampleRate * 2, b = (noise = ac.createBuffer(1, n, ac.sampleRate)).getChannelData(0); for (let i = 0; i < n; i++) b[i] = Math.random() * 2 - 1;
};
["pointerdown", "keydown", "touchend"].forEach((e) => addEventListener(e, start, { passive: true, capture: true }));

const env = (peak, at, dur, attack = 0.002) => { const g = ac.createGain(); g.gain.setValueAtTime(0.0001, at); g.gain.exponentialRampToValueAtTime(Math.max(peak, 0.0002), at + attack); g.gain.exponentialRampToValueAtTime(0.0001, at + dur); g.connect(out); return g; };
const hiss = (peak, dur, type, f, q = 0.8, f2, delay = 0, attack) => { const t = ac.currentTime + delay, s = ac.createBufferSource(), l = ac.createBiquadFilter(); s.buffer = noise; l.type = type; l.frequency.setValueAtTime(f, t); f2 && l.frequency.exponentialRampToValueAtTime(f2, t + dur); l.Q.value = q; s.connect(l).connect(env(peak, t, dur, attack)); s.start(t, Math.random()); s.stop(t + dur + 0.05); };
const tone = (peak, dur, f, f2 = f, type = "sine", delay = 0, attack) => { const t = ac.currentTime + delay, o = ac.createOscillator(); o.type = type; o.frequency.setValueAtTime(f, t); o.frequency.exponentialRampToValueAtTime(Math.max(f2, 1), t + dur * 0.8); o.connect(env(peak, t, dur, attack)); o.start(t); o.stop(t + dur + 0.05); };
const play = (f) => (...a) => { if (!ac || muted || ac.state !== "running") return; f(...a); };

export const sound = {
  start,
  get muted() { return muted; },
  toggle() { muted = !muted; try { localStorage.setItem("mute", muted ? "1" : "0"); } catch (_) {} start(); if (out) out.gain.setTargetAtTime(muted ? 0 : 0.55, ac.currentTime, 0.05); return muted; },
  clap: play(() => { hiss(0.9, 0.09, "bandpass", 1900, 0.7); hiss(0.5, 0.05, "highpass", 4200); tone(0.5, 0.09, 420, 150, "triangle"); hiss(0.14, 0.5, "bandpass", 1300, 0.5, 700, 0.03); }),
  bang: play((i = 0) => { hiss(0.42, 0.12, "lowpass", 900, 0.8, 200); tone(0.5, 0.22, 92 + i * 6, 44); hiss(0.16, 0.05, "highpass", 3000); tone(0.03, 0.8, 100, 100, "sawtooth", 0.05); }),
  thud: play((k = 1, i = 0) => { tone(0.75 * k, 0.26, 128 - i * 5, 42); hiss(0.4 * k, 0.12, "lowpass", 620, 0.8, 140); hiss(0.1 * k, 0.05, "bandpass", 2300); }),
  hop: play((i = 0) => { tone(0.13, 0.1, 340 + i * 38, 620 + i * 60, "triangle"); }),
  land: play((k = 0.5, note) => { tone(0.3 * k, 0.11, 210, 90, "triangle"); hiss(0.14 * k, 0.05, "bandpass", 1700, 1.2); note && tone(0.16, 0.5, note, note, "triangle"); }),
  click: play(() => { hiss(0.3, 0.025, "bandpass", 3100, 1.4); tone(0.12, 0.03, 1500, 700, "square"); hiss(0.2, 0.03, "bandpass", 2200, 1.4, 0, 0.055); }),
  shutter: play(() => { hiss(0.45, 0.035, "bandpass", 3800, 0.9); hiss(0.4, 0.05, "bandpass", 2100, 0.9, 0, 0.075); tone(0.2, 0.06, 190, 90, "triangle", 0.075); tone(0.05, 0.5, 5200, 9000, "sine", 0.14); }),
  whoosh: play((k = 1) => { hiss(0.2 * k, 0.7, "bandpass", 260, 0.9, 1500, 0, 0.28); }),
  tick: play(() => { hiss(0.07, 0.02, "highpass", 5200); }),
  focus: play(() => { hiss(0.05, 0.34, "bandpass", 900, 3, 2100, 0, 0.1); tone(0.05, 0.05, 2350, 2350, "sine", 0.3); tone(0.05, 0.05, 2350, 2350, "sine", 0.39); }),
  spray: play(() => { hiss(0.34, 0.55, "highpass", 3600, 0.7, 6200, 0, 0.03); tone(0.12, 0.05, 620, 380, "triangle"); }),
  stamp: play(() => { tone(0.9, 0.42, 96, 34); hiss(0.6, 0.16, "lowpass", 480, 0.8, 110); hiss(0.2, 0.07, "bandpass", 1500, 0.8, 0, 0.01); tone(0.1, 0.9, 1240, 1180, "sine", 0.02); }),
  pop: play(() => { hiss(0.5, 0.16, "bandpass", 1500, 0.7, 480); tone(0.42, 0.14, 320, 80); hiss(0.1, 1.1, "highpass", 5200, 0.6, 7600, 0.05, 0.1); }),
  paper: play(() => { hiss(0.14, 0.16, "bandpass", 2600, 0.6, 4200, 0, 0.04); }),
  tape: play(() => { hiss(0.12, 0.3, "bandpass", 1400, 2.5, 3000, 0, 0.02); }),
  drop: play(() => { tone(0.14, 0.12, 900, 1900, "sine"); }),
};
