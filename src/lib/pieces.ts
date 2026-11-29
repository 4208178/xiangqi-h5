// Chinese Chess piece symbols and rendering
export const PIECE_SYMBOLS = {
  // Red pieces (bottom)
  r: { ch: '车', color: 'red', unicode: '🏰' },  // Rook
  n: { ch: '马', color: 'red', unicode: '🐎' },  // Horse
  b: { ch: '相', color: 'red', unicode: '🐘' },  // Elephant
  a: { ch: '仕', color: 'red', unicode: '🛡️' },  // Advisor
  k: { ch: '帅', color: 'red', unicode: '👑' },  // King
  c: { ch: '炮', color: 'red', unicode: '💣' },  // Cannon
  p: { ch: '兵', color: 'red', unicode: '⚔️' },  // Pawn

  // Black pieces (top)
  R: { ch: '车', color: 'black', unicode: '🏰' },
  N: { ch: '马', color: 'black', unicode: '🐎' },
  B: { ch: '象', color: 'black', unicode: '🐘' },
  A: { ch: '士', color: 'black', unicode: '🛡️' },
  K: { ch: '将', color: 'black', unicode: '👑' },
  C: { ch: '炮', color: 'black', unicode: '💣' },
  P: { ch: '卒', color: 'black', unicode: '⚔️' },
} as const;

export type PieceKey = keyof typeof PIECE_SYMBOLS;

export const FILES = ['a', 'b', 'c', 'd', 'e', 'f', 'g', 'h', 'i'] as const;
export const RANKS = ['0', '1', '2', '3', '4', '5', '6', '7', '8', '9'] as const;

export function parseSquare(square: string): { file: number; rank: number } | null {
  const file = FILES.indexOf(square[0] as typeof FILES[0]);
  const rank = parseInt(square[1], 10);
  if (file === -1 || isNaN(rank) || rank < 0 || rank > 9) return null;
  return { file, rank };
}

export function squareToCoord(file: number, rank: number): string {
  return `${FILES[file]}${rank}`;
}

export function getPieceKeyFromFenChar(char: string): PieceKey | null {
  return (PIECE_SYMBOLS as Record<string, typeof PIECE_SYMBOLS[PieceKey]>)[char] ? char as PieceKey : null;
}