// AI service — delegates the minimax search to a Web Worker so the UI never
// freezes. The old in-thread engine locked the browser on medium/hard.

export type AIDifficulty = 'easy' | 'medium' | 'hard';
type WorkerResult = { id: number; move: { from: string; to: string; san: string } | null };

let worker: Worker | null = null;
let nextId = 1;
const pending = new Map<number, (move: WorkerResult['move']) => void>();

function getWorker(): Worker {
  if (!worker) {
    worker = new Worker(new URL('./ai.worker.ts', import.meta.url), { type: 'module' });
    worker.onmessage = (event: MessageEvent<WorkerResult>) => {
      const resolve = pending.get(event.data.id);
      if (resolve) {
        pending.delete(event.data.id);
        resolve(event.data.move);
      }
    };
    worker.onerror = (e) => console.error('AI worker error:', e.message);
  }
  return worker;
}

export async function getBestMove(
  fen: string,
  difficulty: AIDifficulty = 'medium'
): Promise<{ from: string; to: string; san: string } | null> {
  const id = nextId++;
  const w = getWorker();
  return new Promise((resolve) => {
    const timer = setTimeout(() => {
      if (pending.has(id)) {
        pending.delete(id);
        console.warn('AI worker timed out');
        resolve(null);
      }
    }, 15000);
    pending.set(id, (move) => {
      clearTimeout(timer);
      resolve(move);
    });
    w.postMessage({ id, fen, difficulty });
  });
}

// Kept for API compatibility with the previous implementation.
export async function initAI(): Promise<void> {
  return;
}
export function disposeAI(): void {
  worker?.terminate();
  worker = null;
  pending.clear();
}

