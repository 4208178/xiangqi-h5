/// <reference lib="webworker" />
// AI worker: runs the search off the main thread so the board stays responsive.

import { chooseMove, type AIDifficulty } from './ai-core';

type Request = { id: number; fen: string; difficulty: AIDifficulty };
type Result = {
  id: number;
  move: { from: string; to: string; san: string } | null;
};

self.onmessage = (event: MessageEvent<Request>) => {
  const { id, fen, difficulty } = event.data;
  let move: Result['move'] = null;
  try {
    const picked = chooseMove(fen, difficulty);
    if (picked) move = { from: picked.from, to: picked.to, san: `${picked.from}→${picked.to}` };
  } catch (error) {
    console.error('AI worker error:', error);
  }
  (self as unknown as Worker).postMessage({ id, move } satisfies Result);
};
