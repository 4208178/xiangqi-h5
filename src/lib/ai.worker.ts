/// <reference lib="webworker" />
// AI worker: runs minimax off the main thread so the board stays responsive.

import { Chess, type Move, type Color } from '@weshell/xiangqi.js';

type Difficulty = 'easy' | 'medium' | 'hard';
type Request = { id: number; fen: string; difficulty: Difficulty };
type Result = {
  id: number;
  move: { from: string; to: string; san: string } | null;
};

const DEPTH: Record<Difficulty, number> = { easy: 1, medium: 2, hard: 3 };
const MAX_NODES: Record<Difficulty, number> = {
  easy: 2_000,
  medium: 12_000,
  hard: 25_000,
};

// Deterministic hash of a position — lets the easy AI vary its choices
// reproducibly (same position always same pick) without Math.random.
function hashString(s: string): number {
  let h = 2166136261;
  for (let i = 0; i < s.length; i++) {
    h ^= s.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return h >>> 0;
}
const PIECE_VALUE: Record<string, number> = {
  k: 10000, a: 200, b: 200, n: 400, r: 900, c: 450, p: 100,
};

function evaluate(chess: Chess): number {
  let score = 0;
  const board = chess.board();
  for (let rank = 0; rank < board.length; rank++) {
    for (let file = 0; file < board[rank].length; file++) {
      const piece = board[rank][file];
      if (!piece) continue;
      const value = PIECE_VALUE[piece.type] ?? 0;
      let bonus = 0;
      if (piece.type === 'p') {
        const advance = piece.color === 'w' ? 6 - rank : rank - 3;
        if (advance > 0) bonus = advance * 12;
      }
      score += piece.color === 'w' ? value + bonus : -(value + bonus);
    }
  }
  return score;
}

function search(
  chess: Chess,
  depth: number,
  maximizing: boolean,
  budget: { nodes: number },
  limit: number
): number {
  if (depth === 0 || budget.nodes >= limit) return evaluate(chess);
  const moves = chess.moves({ verbose: true }) as Move[];
  if (moves.length === 0) return maximizing ? -100000 : 100000;
  let best = maximizing ? -Infinity : Infinity;
  for (const move of moves) {
    if (budget.nodes >= limit) break;
    budget.nodes++;
    chess.move({ from: move.from, to: move.to });
    const score = search(chess, depth - 1, !maximizing, budget, limit);
    chess.undo();
    best = maximizing ? Math.max(best, score) : Math.min(best, score);
  }
  return best === Infinity || best === -Infinity ? evaluate(chess) : best;
}

// Score every legal move by the resulting position (one ply), used by the
// easy AI to pick a "decent but not best" move that varies by position.
function rankMoves(chess: Chess, maximizing: boolean): { move: Move; score: number }[] {
  const moves = chess.moves({ verbose: true }) as Move[];
  const ranked = moves.map((move) => {
    chess.move({ from: move.from, to: move.to });
    const score = evaluate(chess);
    chess.undo();
    return { move, score };
  });
  ranked.sort((a, b) => (maximizing ? b.score - a.score : a.score - b.score));
  return ranked;
}

function bestMove(fen: string, difficulty: Difficulty) {
  const chess = new Chess(fen);
  const moves = chess.moves({ verbose: true }) as Move[];
  if (moves.length === 0) return null;

  const turn: Color = chess.turn();
  const maximizing = turn === 'w';

  // Easy: rank moves shallowly, then pick from the top ~40% deterministically.
  // This makes it visibly weaker and varied, instead of mirroring medium.
  if (difficulty === 'easy') {
    const ranked = rankMoves(chess, maximizing);
    const poolSize = Math.max(1, Math.min(ranked.length, Math.ceil(ranked.length * 0.4)));
    const idx = hashString(fen) % poolSize;
    const chosen = ranked[idx].move;
    return { from: chosen.from, to: chosen.to, san: `${chosen.from}→${chosen.to}` };
  }

  // Medium / hard: full minimax at increasing depth.
  const depth = DEPTH[difficulty] ?? 2;
  const budget = { nodes: 0 };
  const limit = MAX_NODES[difficulty] ?? 12_000;

  let chosen = moves[0];
  let bestScore = maximizing ? -Infinity : Infinity;
  for (const move of moves) {
    if (budget.nodes >= limit) break;
    budget.nodes++;
    chess.move({ from: move.from, to: move.to });
    const score = search(chess, depth - 1, !maximizing, budget, limit);
    chess.undo();
    if (maximizing ? score > bestScore : score < bestScore) {
      bestScore = score;
      chosen = move;
    }
  }
  return { from: chosen.from, to: chosen.to, san: `${chosen.from}→${chosen.to}` };
}

self.onmessage = (event: MessageEvent<Request>) => {
  const { id, fen, difficulty } = event.data;
  let move: Result['move'] = null;
  try {
    move = bestMove(fen, difficulty);
  } catch (error) {
    console.error('AI worker error:', error);
  }
  (self as unknown as Worker).postMessage({ id, move } satisfies Result);
};
