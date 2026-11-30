// Background music controller — a looping HTMLAudio element, independent of
// the Web Audio SFX so music volume never affects move/check sounds.

const BGM_KEY = 'xiangqi-bgm-enabled';
let audio: HTMLAudioElement | null = null;
let enabled = true;

function readEnabled(): boolean {
  try { const v = localStorage.getItem(BGM_KEY); return v === null ? false : v === '1'; }
  catch { return false; }
}

function getAudio(): HTMLAudioElement | null {
  if (typeof document === 'undefined') return null;
  if (!audio) {
    const src = new URL('./bgm.wav', document.baseURI).href;
    audio = new Audio(src);
    audio.loop = true;
    audio.volume = 0.35;
    audio.preload = 'auto';
  }
  return audio;
}

export function isBgmEnabled(): boolean { return enabled; }

export function setBgmEnabled(on: boolean): void {
  enabled = on;
  try { localStorage.setItem(BGM_KEY, on ? '1' : '0'); } catch { /* ignore */ }
  const a = getAudio();
  if (!a) return;
  if (on) { a.play().catch(() => {}); }
  else { a.pause(); }
}

// Called after a user gesture (browser autoplay policy).
export function startBgm(): void {
  if (!enabled) return;
  const a = getAudio();
  if (a && a.paused) a.play().catch(() => {});
}

if (typeof window !== 'undefined') enabled = readEnabled();
