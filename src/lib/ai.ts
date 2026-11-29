// AI Service using ffish (Fairy-Stockfish WASM) with inline base64 WASM
import Module from 'ffish';
import type { FairyStockfish, Board, Notation } from 'ffish';
import { wasmBase64 } from './wasm-base64';

let fairyStockfishPromise: Promise<FairyStockfish> | null = null;
let boardInstance: Board | null = null;

const XIANGQI_VARIANT = 'xiangqi';

// Convert base64 to Uint8Array
function base64ToUint8Array(base64: string): Uint8Array {
  const binary = atob(base64);
  const bytes = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i++) {
    bytes[i] = binary.charCodeAt(i);
  }
  return bytes;
}

// Initialize ffish engine with inline WASM
export async function initAI(): Promise<FairyStockfish> {
  if (fairyStockfishPromise) return fairyStockfishPromise;

  fairyStockfishPromise = (async () => {
    const Module = (await import('ffish')).default;
    
    const wasmBytes = base64ToUint8Array(wasmBase64);
    
    const fairy = await Module({
      instantiateWasm: async (imports, successCallback) => {
        const { instance } = await WebAssembly.instantiate(wasmBytes, imports);
        successCallback(instance);
        return instance.exports;
      },
    });

    // Load Xiangqi variant
    fairy.loadVariantConfig(`
[Variant "xiangqi"]
# Chinese Chess (Xiangqi) - UCCI protocol
# Board: 9x10
# Pieces: K, A, B, N, R, C, P (uppercase = black/first, lowercase = red/second)
# But fairy-stockfish uses its own internal representation
`);

    return fairy;
  })();

  return fairyStockfishPromise;
}

// Create/get board instance for a given FEN
export async function getBoard(fairy: FairyStockfish, fen: string): Promise<Board> {
  if (!boardInstance) {
    boardInstance = new fairy.Board(XIANGQI_VARIANT, fen);
  } else {
    boardInstance.setFen(fen);
  }
  return boardInstance;
}

// AI difficulty settings
export type AIDifficulty = 'easy' | 'medium' | 'hard';

const DIFFICULTY_CONFIG: Record<AIDifficulty, { depth: number; timeMs: number; threads: number }> = {
  easy: { depth: 8, timeMs: 500, threads: 1 },
  medium: { depth: 16, timeMs: 1500, threads: 1 },
  hard: { depth: 24, timeMs: 3000, threads: 1 },
};

// Get best move from AI
export async function getBestMove(
  fen: string,
  difficulty: AIDifficulty = 'medium'
): Promise<{ from: string; to: string; san: string } | null> {
  try {
    const fairy = await initAI();
    const board = await getBoard(fairy, fen);

    const config = DIFFICULTY_CONFIG[difficulty];

    // Set engine options
    fairy.setOption('Threads', config.threads);
    fairy.setOption('Hash', 64); // MB

    // Get legal moves
    const legalMovesUci = board.legalMoves(); // UCI format moves separated by spaces
    if (!legalMovesUci.trim()) return null;

    // Evaluate each legal move and pick the best
    const moves = legalMovesUci.trim().split(' ');
    let bestMove = moves[0];
    let bestScore = -Infinity;

    for (const uciMove of moves) {
      board.push(uciMove);
      const score = evaluatePosition(board, fairy);
      board.pop();

      if (score > bestScore) {
        bestScore = score;
        bestMove = uciMove;
      }
    }

    // Convert UCI to SAN for display
    const san = board.sanMove(bestMove, Notation.XIANGQI_WXF);

    // Parse UCI move (format: "fromto" like "h2e2" or "a0a1")
    const from = bestMove.slice(0, 2);
    const to = bestMove.slice(2, 4);

    return { from, to, san };
  } catch (error) {
    console.error('AI error:', error);
    return null;
  }
}

// Simple position evaluation
function evaluatePosition(board: Board, fairy: FairyStockfish): number {
  const fen = board.fen();
  return evaluateFENMaterial(fen);
}

// Material evaluation from FEN
function evaluateFENMaterial(fen: string): number {
  const pieceValues: Record<string, number> = {
    // Black pieces (uppercase) - positive for black
    K: 10000, A: 200, B: 200, N: 400, R: 900, C: 450, P: 100,
    // Red pieces (lowercase) - negative for black
    k: -10000, a: -200, b: -200, n: -400, r: -900, c: -450, p: -100,
  };

  const fenPieces = fen.split(' ')[0];
  let score = 0;

  for (const char of fenPieces) {
    if (pieceValues[char]) {
      score += pieceValues[char];
    }
  }

  return score;
}

// Cleanup
export function disposeAI() {
  if (boardInstance) {
    boardInstance.delete();
    boardInstance = null;
  }
}