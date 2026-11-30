// Web Audio sound effects. Move/capture use a real recorded wooden-click;
// check and game results use spoken voice clips (see README for attribution).

export type SoundKind = 'select' | 'move' | 'capture' | 'check' | 'win_red' | 'win_black' | 'draw';
export type CheckStyle = 'gong' | 'voice';

const STORAGE_KEY = 'xiangqi-sound-enabled';
const CHECK_STYLE_KEY = 'xiangqi-check-style';

let ctx: AudioContext | null = null;
let enabled = true;
let unlocked = false;
const buffers: Record<string, AudioBuffer | null> = {
  'move.wav': null, 'check.wav': null, 'check_slow.wav': null, 'gong.wav': null,
  'win_red.wav': null, 'win_black.wav': null, 'draw.wav': null,
};
let checkStyle: CheckStyle = 'gong';
const tried: Record<string, boolean> = {};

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
  loadBuffer(c, 'move.wav'); // preload so the first move uses the real sound
  for (const name of ['check.wav', 'check_slow.wav', 'gong.wav', 'win_red.wav', 'win_black.wav', 'draw.wav']) loadBuffer(c, name);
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

export function getCheckStyle(): CheckStyle {
  return checkStyle;
}

export function setCheckStyle(style: CheckStyle): void {
  checkStyle = style;
  try { localStorage.setItem(CHECK_STYLE_KEY, style); } catch { /* ignore */ }
  unlockAudio();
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

// Load a recorded sound once and decode it into an AudioBuffer.
function loadBuffer(c: AudioContext, name: string): void {
  if (tried[name]) return;
  tried[name] = true;
  // Relative base so it works under the GitHub Pages sub-path.
  const url = new URL(`./${name}`, document.baseURI).href;
  fetch(url)
    .then((r) => r.ok ? r.arrayBuffer() : Promise.reject())
    .then((buf) => c.decodeAudioData(buf))
    .then((decoded) => { buffers[name] = decoded; })
    .catch(() => { /* fall back to synth if the recording can't load */ });
}

// Play a recorded buffer with optional pitch / volume adjustment.
function playBuffer(c: AudioContext, name: string, rate: number, volume: number): boolean {
  loadBuffer(c, name);
  const buf = buffers[name];
  if (!buf) return false;
  const jitter = 0.97 + Math.random() * 0.06;
  const src = c.createBufferSource();
  src.buffer = buf;
  src.playbackRate.value = rate * jitter;
  const gain = c.createGain();
  gain.gain.value = volume;
  src.connect(gain);
  gain.connect(c.destination);
  src.start();
  return true;
}

// Play the recorded wooden-click, or a short synth thunk before it loads.
function playWood(c: AudioContext, capture: boolean): void {
  if (playBuffer(c, 'move.wav', capture ? 0.86 : 1.0, capture ? 0.85 : 0.55)) return;
  tone(c, capture ? 150 : 220, 0.07, 'triangle', capture ? 0.22 : 0.14);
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
        // Style: gong (ancient gong) or voice (slower spoken "将军").
        if (checkStyle === 'gong') {
          if (!playBuffer(c, 'gong.wav', 1.0, 0.7)) {
            tone(c, 180, 0.5, 'sine', 0.2);
          }
        } else {
          if (!playBuffer(c, 'check_slow.wav', 1.0, 1.0)) {
            tone(c, 880, 0.14, 'square', 0.14);
          }
        }
        break;
      case 'win_red':
      case 'win_black':
      case 'draw': {
        const name = kind === 'win_red' ? 'win_red.wav'
          : kind === 'win_black' ? 'win_black.wav' : 'draw.wav';
        if (!playBuffer(c, name, 1.0, 1.0)) {
          tone(c, 523, 0.22, 'sine', 0.2);
          tone(c, 659, 0.24, 'sine', 0.18, 0.14);
          tone(c, 784, 0.32, 'sine', 0.18, 0.28);
        }
        break;
      }
    }
  } catch {
    // Audio must never break the game.
  }
}

// Initialise from storage at module load.
if (typeof window !== 'undefined') {
  enabled = readEnabled();
  try { if (localStorage.getItem(CHECK_STYLE_KEY) === 'voice') checkStyle = 'voice'; } catch { /* ignore */ }
}
