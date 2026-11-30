// Web Audio sound effects — synthesised at runtime, no audio files needed.
// Works offline, no licensing issues, tiny code footprint.

export type SoundKind = 'select' | 'move' | 'capture' | 'check' | 'end';

const STORAGE_KEY = 'xiangqi-sound-enabled';

let ctx: AudioContext | null = null;
let enabled = true;
let unlocked = false;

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

// Short burst of filtered noise — gives the woody "clack" of a piece landing.
function woodyClack(c: AudioContext, strength: number): void {
  const dur = 0.09;
  const frames = Math.floor(c.sampleRate * dur);
  const buf = c.createBuffer(1, frames, c.sampleRate);
  const data = buf.getChannelData(0);
  for (let i = 0; i < frames; i++) {
    const decay = Math.pow(1 - i / frames, 3);
    data[i] = (Math.random() * 2 - 1) * decay;
  }
  const src = c.createBufferSource();
  src.buffer = buf;
  const filter = c.createBiquadFilter();
  filter.type = 'bandpass';
  filter.frequency.value = strength > 0.7 ? 420 : 620;
  filter.Q.value = 1.2;
  const gain = c.createGain();
  gain.gain.value = 0.5 * strength;
  src.connect(filter);
  filter.connect(gain);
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
        woodyClack(c, 0.55);
        tone(c, 200, 0.08, 'triangle', 0.18);
        break;
      case 'capture':
        woodyClack(c, 1.0);
        tone(c, 150, 0.14, 'triangle', 0.3);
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
