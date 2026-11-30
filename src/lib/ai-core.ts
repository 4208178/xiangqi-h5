// Stronger chess AI core: alpha-beta with quiescence, iterative deepening and
// a wall-clock budget. Kept free of worker globals so it can be unit-tested.

import { Chess, type Move } from '@weshell/xiangqi.js';

export type AIDifficulty = 'easy' | 'medium' | 'hard';

const VALUE: Record<string, number> = {
  k: 100000, r: 900, c: 450, n: 400, a: 150, b: 150, p: 100,
};
const MATE = 100000;
const QUIET_MAX = 6;

// Per-level wall-clock budget (ms) and maximum depth. Iterative deepening
// guarantees we always return the best complete search within the budget.
const CONFIG: Record<AIDifficulty, { ms: number; depth: number }> = {
  easy: { ms: 500, depth: 2 },
  medium: { ms: 1500, depth: 3 },
  hard: { ms: 7000, depth: 4 },
};

type Context = { nodes: number; deadline: number; aborted: boolean };

class Timeout {}

function checkTime(ctx: Context) {
  if (ctx.nodes % 256 === 0 && Date.now() >= ctx.deadline) throw new Timeout();
}

// Score from the SIDE-TO-MOVE's perspective (required by negamax).
// Internally material is computed red-positive, then flipped for black.
function evaluate(ch: Chess): number {
  let score = 0;
  const board = ch.board();
  for (let rank = 0; rank < board.length; rank++) {
    for (let file = 0; file < board[rank].length; file++) {
      const p = board[rank][file];
      if (!p) continue;
      let v = VALUE[p.type] ?? 0;
      // centre-file bonus for pieces that like the middle
      const center = 4 - Math.abs(file - 4);
      if (p.type === 'r' || p.type === 'c' || p.type === 'n') v += center * 8;
      if (p.type === 'p') {
        const adv = p.color === 'w' ? 6 - rank : rank - 3;
        if (adv > 0) v += adv * 18 + center * 4;
      }
      score += p.color === 'w' ? v : -v;
    }
  }
  // negamax needs the score relative to whoever is to move.
  return ch.turn() === 'w' ? score : -score;
}

// Captures first, most-valuable-victim first — vital for alpha-beta pruning.
function orderMoves(moves: Move[]): Move[] {
  return moves.slice().sort((a, b) => {
    const va = a.captured ? VALUE[a.captured] : 0;
    const vb = b.captured ? VALUE[b.captured] : 0;
    return vb - va;
  });
}

// Search only captures until a quiet position (avoids the horizon effect).
function quiesce(ch: Chess, alpha: number, beta: number, qdepth: number, ctx: Context): number {
  ctx.nodes++;
  checkTime(ctx);
  const stand = evaluate(ch);
  if (qdepth <= 0) return stand;
  if (stand >= beta) return stand;
  if (stand > alpha) alpha = stand;
  const caps = (ch.moves({ verbose: true }) as Move[]).filter((m) => m.captured);
  for (const m of orderMoves(caps)) {
    ch.move({ from: m.from, to: m.to });
    const sc = -quiesce(ch, -beta, -alpha, qdepth - 1, ctx);
    ch.undo();
    if (sc >= beta) return sc;
    if (sc > alpha) alpha = sc;
  }
  return alpha;
}

function negamax(ch: Chess, depth: number, alpha: number, beta: number, ply: number, ctx: Context): number {
  ctx.nodes++;
  checkTime(ctx);
  if (ch.isCheckmate()) return -MATE + ply;
  if (depth <= 0) return quiesce(ch, alpha, beta, QUIET_MAX, ctx);
  const moves = ch.moves({ verbose: true }) as Move[];
  if (!moves.length) return 0; // stalemate
  let best = -Infinity;
  for (const m of orderMoves(moves)) {
    ch.move({ from: m.from, to: m.to });
    const sc = -negamax(ch, depth - 1, -beta, -alpha, ply + 1, ctx);
    ch.undo();
    if (sc > best) best = sc;
    if (best > alpha) alpha = best;
    if (alpha >= beta) break; // beta cutoff
  }
  return best === -Infinity ? evaluate(ch) : best;
}

export function chooseMove(fen: string, difficulty: AIDifficulty): { from: string; to: string } | null {
  const chess = new Chess(fen);
  const rootMoves = chess.moves({ verbose: true }) as Move[];
  if (!rootMoves.length) return null;
  const cfg = CONFIG[difficulty] ?? CONFIG.medium;
  const ctx: Context = { nodes: 0, deadline: Date.now() + cfg.ms, aborted: false };

  let best = rootMoves[0];
  for (let depth = 1; depth <= cfg.depth; depth++) {
    let iterBest = rootMoves[0];
    let iterScore = -Infinity;
    try {
      for (const m of orderMoves(rootMoves)) {
        chess.move({ from: m.from, to: m.to });
        // negamax returns the score from the mover's perspective, so the root
        // always wants the maximum regardless of which colour is moving.
        const sc = -negamax(chess, depth - 1, -Infinity, Infinity, 1, ctx);
        chess.undo();
        if (sc > iterScore) {
          iterScore = sc;
          iterBest = m;
        }
      }
      best = iterBest; // complete iteration
    } catch (e) {
      if (e instanceof Timeout) break; // keep last complete depth
      throw e;
    }
  }
  return { from: best.from, to: best.to };
}
