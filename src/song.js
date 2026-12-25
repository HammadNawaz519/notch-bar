/* ============================================================
   song.js — a small chill synth loop that ACTUALLY plays in the
   browser (Web Audio), at low volume. Its position + spectrum are
   streamed into the real island (postMessage → site_bridge.js),
   so the notch's word-synced lyrics and equalizer run on the sound.
   Created on the first user gesture (browser autoplay rules).
   ============================================================ */
import { getIframe } from './bus.js';

/* shared with the island's data (kept in sync with site_bridge TRACKS) */
export const SONG_TRACKS = [
  { title: 'River of Sodium', artist: 'Fathom', album: 'Night Drives', trackId: 'river-of-sodium', duration: 156 },
  { title: 'Cider Loop', artist: 'Fathom', album: 'Night Drives', trackId: 'cider-loop', duration: 192 },
  { title: 'Vantage Point', artist: 'Fathom', album: 'Night Drives', trackId: 'vantage-point', duration: 168 },
];

/* Hz chord palettes (low, warm) — one per track */
const PALETTES = [
  [ [174.6, 220.0, 261.6, 329.6], [164.8, 196.0, 246.9, 293.7], [146.8, 174.6, 220.0, 261.6], [116.5, 146.8, 174.6, 220.0] ],
  [ [196.0, 246.9, 293.7, 392.0], [174.6, 220.0, 261.6, 329.6], [164.8, 196.0, 246.9, 329.6], [146.8, 196.0, 220.0, 293.7] ],
  [ [196.0, 233.1, 293.7, 349.2], [174.6, 220.0, 261.6, 329.6], [164.8, 196.0, 246.9, 293.7], [138.6, 164.8, 196.0, 246.9] ],
];
const BASS_RATIO = 0.5;

let ctx = null, master = null, analyser = null;
let running = false;                 /* ctx created & graph built */
let playing = false;
let variant = 0;
let t0 = 0, posBase = 0;            /* pos = posBase + (ctx.now - t0) while playing */
let schedTimer = null, nextBar = 0, barDur = 3.333;
let syncTimer = null;

function noteFreq(f) { return f; }

function build() {
  ctx = new (window.AudioContext || window.webkitAudioContext)();
  master = ctx.createGain();
  master.gain.value = 0;
  analyser = ctx.createAnalyser();
  analyser.fftSize = 256;
  const comp = ctx.createDynamicsCompressor();
  comp.threshold.value = -24; comp.ratio.value = 4;
  master.connect(comp); comp.connect(analyser); analyser.connect(ctx.destination);
}

function playNote(type, freq, t, dur, gain, lpFreq) {
  const o = ctx.createOscillator();
  o.type = type; o.frequency.value = noteFreq(freq);
  const g = ctx.createGain();
  g.gain.setValueAtTime(0, t);
  g.gain.linearRampToValueAtTime(gain, t + 0.06);
  g.gain.setValueAtTime(gain, t + dur * 0.7);
  g.gain.linearRampToValueAtTime(0, t + dur);
  let node = o;
  if (lpFreq) { const f = ctx.createBiquadFilter(); f.type = 'lowpass'; f.frequency.value = lpFreq; o.connect(f); node = f; }
  node.connect(g); g.connect(master);
  o.start(t); o.stop(t + dur + 0.1);
}

function kick(t) {
  const o = ctx.createOscillator(); o.type = 'sine';
  o.frequency.setValueAtTime(64, t); o.frequency.exponentialRampToValueAtTime(38, t + 0.16);
  const g = ctx.createGain();
  g.gain.setValueAtTime(0.5, t); g.gain.exponentialRampToValueAtTime(0.001, t + 0.22);
  o.connect(g); g.connect(master); o.start(t); o.stop(t + 0.3);
}

let noiseBuf = null;
function noiseBufReady() {
  if (noiseBuf) return noiseBuf;
  noiseBuf = ctx.createBuffer(1, ctx.sampleRate * 0.2, ctx.sampleRate);
  const d = noiseBuf.getChannelData(0);
  for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
  return noiseBuf;
}
function hat(t, acc) {
  const s = ctx.createBufferSource(); s.buffer = noiseBufReady();
  const f = ctx.createBiquadFilter(); f.type = 'highpass'; f.frequency.value = 6500;
  const g = ctx.createGain();
  g.gain.setValueAtTime(acc ? 0.045 : 0.02, t);
  g.gain.exponentialRampToValueAtTime(0.001, t + 0.05);
  s.connect(f); f.connect(g); g.connect(master);
  s.start(t); s.stop(t + 0.08);
}

function scheduleBar(barIdx, t) {
  const pal = PALETTES[variant];
  const chord = pal[barIdx % pal.length];
  const bass = chord[0] * BASS_RATIO;
  /* pad: two detuned sines per voice */
  for (const f of chord) { playNote('sine', f, t, barDur + 0.4, 0.055, 2200); playNote('triangle', f * 1.003, t, barDur + 0.4, 0.014, 2600); }
  /* bass line on the beat */
  for (let b = 0; b < 4; b++) playNote('sine', bass, t + b * (barDur / 4), barDur / 4 * 0.9, 0.16, 900);
  kick(t); kick(t + barDur * 0.5);
  for (let e = 0; e < 8; e++) hat(t + e * (barDur / 8), e % 2 === 1);
}

function scheduler() {
  if (!playing) return;
  const ahead = ctx.currentTime + 0.6;
  while (true) {
    const barStart = t0 + nextBar * barDur;
    if (barStart >= ahead) break;
    scheduleBar(nextBar, Math.max(barStart, ctx.currentTime + 0.02));
    nextBar++;
  }
}

export function startSong() {
  if (!ctx) build();
  if (ctx.state === 'suspended') ctx.resume();
  if (!running) {
    running = true;
    t0 = ctx.currentTime; posBase = 0; nextBar = 0;
    schedTimer = setInterval(scheduler, 200);
  }
  setPlaying(true);
  startSync();
}
export function stopSong() { if (ctx && running) setPlaying(false); else playing = false; }
export function toggleSong() { playing ? stopSong() : startSong(); }
export function seekSong(sec) { posBase = Math.max(0, sec); if (running && playing) { t0 = ctx.currentTime; nextBar = 0; } }
export function nextTrack() {
  variant = (variant + 1) % PALETTES.length;
  seekSong(0);
  if (!running) startSong();
}
export function prevTrack() {
  variant = (variant + PALETTES.length - 1) % PALETTES.length;
  seekSong(0);
  if (!running) startSong();
}
export const isPlaying = () => playing && running;
export const isRunning = () => running;

function setPlaying(on) {
  if (on === playing) return;
  if (on) {
    playing = true;
    t0 = ctx.currentTime; nextBar = Math.floor(posBase / barDur); posBase = nextBar * barDur;
    master.gain.cancelScheduledValues(ctx.currentTime);
    master.gain.linearRampToValueAtTime(0.4, ctx.currentTime + 0.5);   /* audible, still gentle */
  } else {
    const p = posNow(); posBase = p; playing = false;
    master.gain.cancelScheduledValues(ctx.currentTime);
    master.gain.linearRampToValueAtTime(0, ctx.currentTime + 0.25);
  }
}
export function posNow() {
  if (!running) return posBase;
  return (playing ? posBase + (ctx.currentTime - t0) : posBase) % SONG_TRACKS[variant].duration;
}

function readLevels() {
  if (!analyser || !playing) return null;
  const raw = new Uint8Array(analyser.frequencyBinCount);
  analyser.getByteFrequencyData(raw);
  const out = new Array(24).fill(0);
  const per = Math.floor(raw.length / 24);
  for (let i = 0; i < 24; i++) {
    let s = 0; for (let j = 0; j < per; j++) s += raw[i * per + j];
    out[i] = Math.min(1, (s / per / 255) * 1.6);
  }
  return out;
}

/* stream state into the island (the notch's source of truth once audio starts) */
function startSync() {
  if (syncTimer) return;
  var first = true;
  syncTimer = setInterval(() => {
    const f = getIframe();
    if (!f || !f.contentWindow) return;
    f.contentWindow.postMessage({
      src: 'notchsite', cmd: 'media-sync',
      playing, variant, pos: posNow(),
      levels: readLevels(),
      first: first,
    }, '*');
    first = false;
  }, 120);
}

/* island media buttons → the parent's song */
window.addEventListener('message', (e) => {
  const d = e.data;
  if (!d || d.src !== 'dalu-media') return;
  mediaControl(d.action, d.arg);
});
export function mediaControl(action, arg) {
  switch (action) {
    case 'toggle': toggleSong(); break;
    case 'seek': seekSong(Number(arg) || 0); startSong(); break;   /* a seek implies playing */
    case 'next': nextTrack(); startSong(); break;
    case 'prev': prevTrack(); startSong(); break;
    case 'shuffle': case 'repeat': break;
  }
}
