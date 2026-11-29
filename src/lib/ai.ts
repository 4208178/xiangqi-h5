// AI service for Chinese Chess.
//
// Uses @weshell/xiangqi.js itself for move generation plus a pure-JS minimax
// search with material + simple positional evaluation. No WebAssembly engine:
// the previous implementation called APIs from `ffish` that this package does
// not expose, which left the AI unusable. Keeping the AI in plain JS makes it
// dependency-free, deterministic and testable in any browser.

import { Chess, type Move, type Color } from '@weshell/xiangqi.js';

export type AIDifficulty = 'easy' | 'medium' | 'hard';

// Search depth per difficulty. Xiangqi branches ~40 moves/ply, so depth 3 is
// already a meaningful opponent while staying responsive in the browser.
const DEPTH: Record<AIDifficulty, number> = {
  easy: 1,
  medium: 2,
  hard: 3,
};

// Node budget as a safety net (keeps the UI responsive on slow phones).
const MAX_NODES: Record<AIDifficulty, number> = {
  easy: 2_000,
  medium: 20_000,
  hard: 30_000,
};

const PIECE_VALUE: Record<string, number> = {
  k: 10000, a: 200, b: 200, n: 400, r: 900, c: 450, p: 100,
};

// Positive score = red (w) is better.
function evaluate(chess: Chess): number {
  let score = 0;
  const board = chess.board();
  for (let rank = 0; rank < board.length; rank++) {
    for (let file = 0; file < board[rank].length; file++) {
      const piece = board[rank][file];
      if (!piece) continue;
      const value = PIECE_VALUE[piece.type] ?? 0;
      // Pawns get a small bonus the closer they are to crossing the river.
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
  if (moves.length === 0) {
    // No legal move: checkmate (or stalemate) is bad for the side to move.
    return maximizing ? -100000 : 100000;
  }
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

/**
 * Pick the strongest move for the side to move in `fen`.
 * Returns { from, to, san } — san may be empty when the engine has none.
 */
export async function getBestMove(
  fen: string,
  difficulty: AIDifficulty = 'medium'
): Promise<{ from: string; to: string; san: string } | null> {
  try {
    const chess = new Chess(fen);
    const moves = chess.moves({ verbose: true }) as Move[];
    if (moves.length === 0) return null;

    const turn: Color = chess.turn();
    const maximizing = turn === 'w';
    const depth = DEPTH[difficulty] ?? 2;
    const budget = { nodes: 0 };
    const limit = MAX_NODES[difficulty] ?? 20_000;

    let bestMove = moves[0];
    let bestScore = maximizing ? -Infinity : Infinity;

    for (const move of moves) {
      if (budget.nodes >= limit) break;
      budget.nodes++;
      chess.move({ from: move.from, to: move.to });
      const score = search(chess, depth - 1, !maximizing, budget, limit);
      chess.undo();
      const better = maximizing ? score > bestScore : score < bestScore;
      if (better) {
        bestScore = score;
        bestMove = move;
      }
    }

    // The engine's Move type does not expose SAN; produce a compact coordinate
    // notation for display instead (e.g. "e3→e4").
    const san = `${bestMove.from}→${bestMove.to}`;
    return { from: bestMove.from, to: bestMove.to, san };
  } catch (error) {
    console.error('AI error:', error);
    return null;
  }
}

// Kept for API compatibility with the previous implementation.
export async function initAI(): Promise<void> {
  return;
}
export function disposeAI(): void {
  // Nothing to dispose: this AI is stateless.
}

