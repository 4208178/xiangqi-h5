// Web Audio sound effects. Move/capture use a real recorded wooden-click
// (see README for attribution); select/check/end are synthesised cues.

export type SoundKind = 'select' | 'move' | 'capture' | 'check' | 'end';

const STORAGE_KEY = 'xiangqi-sound-enabled';

let ctx: AudioContext | null = null;
let enabled = true;
let unlocked = false;
let moveBuffer: AudioBuffer | null = null;
let bufferTried = false;

function readEnabled(): boolean {
  try {
    const v = localStorage.getItem(STORAGE_KEY);
    return v === null ? true : v === '1';
  } catch {
    return true;
  }
}

function getCtx(): AudioContext | null {
  if (typeof window === 'undefined') return null;
  if (!ctx) {
    const AC = window.AudioContext || (window as any).webkitAudioContext;
    if (!AC) return null;
    try { ctx = new AC(); } catch { return null; }
  }
  return ctx;
}

// Browsers block audio until the first user gesture. Call this from any click.
export function unlockAudio(): void {
  if (unlocked) return;
  const c = getCtx();
  if (!c) return;
  if (c.state === 'suspended') c.resume().catch(() => {});
  loadMoveBuffer(c); // preload so the first move already uses the real sound
  unlocked = true;
}

export function isSoundEnabled(): boolean {
  return enabled;
}

export function setSoundEnabled(on: boolean): void {
  enabled = on;
  try { localStorage.setItem(STORAGE_KEY, on ? '1' : '0'); } catch { /* ignore */ }
  if (on) unlockAudio();
}

// One decaying tone with a chosen waveform — the building block for all cues.
function tone(c: AudioContext, freq: number, dur: number, type: OscillatorType, peak: number, delay = 0): void {
  const t = c.currentTime + delay;
  const osc = c.createOscillator();
  const gain = c.createGain();
  osc.type = type;
  osc.frequency.setValueAtTime(freq, t);
  osc.frequency.exponentialRampToValueAtTime(Math.max(40, freq * 0.6), t + dur);
  gain.gain.setValueAtTime(0.0001, t);
  gain.gain.linearRampToValueAtTime(peak, t + 0.006);
  gain.gain.exponentialRampToValueAtTime(0.0001, t + dur);
  osc.connect(gain);
  gain.connect(c.destination);
  osc.start(t);
  osc.stop(t + dur + 0.03);
}

// Load the recorded wooden-click once and decode it into an AudioBuffer.
function loadMoveBuffer(c: AudioContext): void {
  if (bufferTried) return;
  bufferTried = true;
  // Relative base so it works under the GitHub Pages sub-path.
  const url = new URL('./move.wav', document.baseURI).href;
  fetch(url)
    .then((r) => r.ok ? r.arrayBuffer() : Promise.reject())
    .then((buf) => c.decodeAudioData(buf))
    .then((decoded) => { moveBuffer = decoded; })
    .catch(() => { /* fall back to synth if the recording can't load */ });
}

// Play the real recording, optionally pitched down / louder for a capture.
function playWood(c: AudioContext, capture: boolean): void {
  loadMoveBuffer(c);
  if (!moveBuffer) {
    // Fallback until loaded (first move): a short synthesised thunk.
    tone(c, capture ? 150 : 220, 0.07, 'triangle', capture ? 0.22 : 0.14);
    return;
  }
  // Slight random pitch each time so repeated moves don't sound identical.
  const jitter = 0.97 + Math.random() * 0.06;
  const src = c.createBufferSource();
  src.buffer = moveBuffer;
  src.playbackRate.value = (capture ? 0.86 : 1.0) * jitter;
  const gain = c.createGain();
  gain.gain.value = capture ? 0.85 : 0.55;
  src.connect(gain);
  gain.connect(c.destination);
  src.start();
}

export function playSound(kind: SoundKind): void {
  if (!enabled) return;
  const c = getCtx();
  if (!c) return;
  if (c.state === 'suspended') { c.resume().catch(() => {}); return; }
  try {
    switch (kind) {
      case 'select':
        tone(c, 620, 0.06, 'sine', 0.16);
        break;
      case 'move':
        playWood(c, false);
        break;
      case 'capture':
        playWood(c, true);
        break;
      case 'check':
        tone(c, 880, 0.14, 'square', 0.14);
        tone(c, 660, 0.16, 'square', 0.12, 0.1);
        break;
      case 'end':
        tone(c, 523, 0.22, 'sine', 0.2);
        tone(c, 659, 0.24, 'sine', 0.18, 0.14);
        tone(c, 784, 0.32, 'sine', 0.18, 0.28);
        break;
    }
  } catch {
    // Audio must never break the game.
  }
}

// Initialise enabled state from storage at module load.
if (typeof window !== 'undefined') enabled = readEnabled();
