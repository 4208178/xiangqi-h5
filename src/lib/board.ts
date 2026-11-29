// Board rendering logic
import type { Chess } from '@weshell/xiangqi.js';
import { FILES, RANKS, parseSquare, PIECE_SYMBOLS, type PieceKey } from './pieces';

export const BOARD_WIDTH = 9;
export const BOARD_HEIGHT = 10;

export interface BoardConfig {
  cellSize: number;
  margin: number;
  pieceRadius: number;
}

export const DEFAULT_CONFIG: BoardConfig = {
  cellSize: 40,
  margin: 20,
  pieceRadius: 16,
};

export function getCanvasSize(config: BoardConfig) {
  return {
    width: config.margin * 2 + config.cellSize * (BOARD_WIDTH - 1),
    height: config.margin * 2 + config.cellSize * (BOARD_HEIGHT - 1),
  };
}

export function getSquareCenter(
  file: number,
  rank: number,
  config: BoardConfig,
  flip = false
): { x: number; y: number } {
  const { cellSize, margin } = config;
  const f = flip ? BOARD_WIDTH - 1 - file : file;
  // flip=false: 内部 rank 9(红方底部) 渲染在视觉 rank 9(底部)
  // flip=true: 内部 rank 9(红方) 渲染在视觉 rank 0(顶部)
  const r = flip ? BOARD_HEIGHT - 1 - rank : rank;
  return {
    x: margin + f * cellSize,
    y: margin + r * cellSize,
  };
}

export function coordToSquare(
  x: number,
  y: number,
  config: BoardConfig,
  flip = false
): { file: number; rank: number } | null {
  const { cellSize, margin } = config;
  const f = Math.round((x - margin) / cellSize);
  const r = Math.round((y - margin) / cellSize);

  if (f < 0 || f >= BOARD_WIDTH || r < 0 || r >= BOARD_HEIGHT) return null;

  const file = flip ? BOARD_WIDTH - 1 - f : f;
  // flip=false (红方在下): 视觉 rank 0=顶部(黑方) 对应内部 rank 0，无需翻转
  // flip=true (黑方在下): 视觉 rank 0=顶部(红方) 对应内部 rank 9，需翻转
  const rank = flip ? BOARD_HEIGHT - 1 - r : r;

  return { file, rank };
}

export function renderBoard(
  ctx: CanvasRenderingContext2D,
  config: BoardConfig,
  flip = false
) {
  const { cellSize, margin } = config;
  const { width, height } = getCanvasSize(config);

  // Background
  ctx.fillStyle = '#f5e6c8';
  ctx.fillRect(0, 0, width, height);

  // Board border
  ctx.strokeStyle = '#8b6914';
  ctx.lineWidth = 3;
  ctx.strokeRect(margin - 2, margin - 2, cellSize * (BOARD_WIDTH - 1) + 4, cellSize * (BOARD_HEIGHT - 1) + 4);

  // Grid lines
  ctx.strokeStyle = '#8b6914';
  ctx.lineWidth = 1;

  // Vertical lines (files)
  for (let f = 0; f < BOARD_WIDTH; f++) {
    const x = margin + f * cellSize;
    ctx.beginPath();
    ctx.moveTo(x, margin);
    ctx.lineTo(x, margin + cellSize * (BOARD_HEIGHT - 1));
    ctx.stroke();
  }

  // Horizontal lines (ranks)
  for (let r = 0; r < BOARD_HEIGHT; r++) {
    const y = margin + r * cellSize;
    ctx.beginPath();
    ctx.moveTo(margin, y);
    ctx.lineTo(margin + cellSize * (BOARD_WIDTH - 1), y);
    ctx.stroke();
  }

  // Palace diagonals (顶部/底部 九宫格)
  // Top palace (black side, ranks 0-2, files 3-5)
  const topLeft = { x: margin + 3 * cellSize, y: margin };
  const topRight = { x: margin + 5 * cellSize, y: margin };
  const topBottom = { x: margin + 3 * cellSize, y: margin + 2 * cellSize };
  const topBottomRight = { x: margin + 5 * cellSize, y: margin + 2 * cellSize };

  ctx.beginPath();
  ctx.moveTo(topLeft.x, topLeft.y);
  ctx.lineTo(topRight.x, topRight.y);
  ctx.lineTo(topBottomRight.x, topBottomRight.y);
  ctx.lineTo(topBottom.x, topBottom.y);
  ctx.closePath();
  ctx.stroke();

  // Diagonals
  ctx.beginPath();
  ctx.moveTo(topLeft.x, topLeft.y);
  ctx.lineTo(topBottomRight.x, topBottomRight.y);
  ctx.moveTo(topRight.x, topRight.y);
  ctx.lineTo(topBottom.x, topBottom.y);
  ctx.stroke();

  // Bottom palace (red side, ranks 7-9, files 3-5)
  const botLeft = { x: margin + 3 * cellSize, y: margin + 7 * cellSize };
  const botRight = { x: margin + 5 * cellSize, y: margin + 7 * cellSize };
  const botTop = { x: margin + 3 * cellSize, y: margin + 9 * cellSize };
  const botTopRight = { x: margin + 5 * cellSize, y: margin + 9 * cellSize };

  ctx.beginPath();
  ctx.moveTo(botLeft.x, botLeft.y);
  ctx.lineTo(botRight.x, botRight.y);
  ctx.lineTo(botTopRight.x, botTopRight.y);
  ctx.lineTo(botTop.x, botTop.y);
  ctx.closePath();
  ctx.stroke();

  ctx.beginPath();
  ctx.moveTo(botLeft.x, botLeft.y);
  ctx.lineTo(botTopRight.x, botTopRight.y);
  ctx.moveTo(botRight.x, botRight.y);
  ctx.lineTo(botTop.x, botTop.y);
  ctx.stroke();

  // River text
  ctx.font = 'bold 20px KaiTi, STKaiti, serif';
  ctx.fillStyle = '#8b6914';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  const riverY = margin + 4.5 * cellSize;
  ctx.fillText('楚河', margin + 1.5 * cellSize, riverY);
  ctx.fillText('汉界', margin + 7.5 * cellSize, riverY);

  // Coordinate labels
  ctx.font = '12px monospace';
  ctx.fillStyle = '#666';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'top';

  // File labels (a-i) at bottom
  for (let f = 0; f < BOARD_WIDTH; f++) {
    const x = margin + f * cellSize;
    const label = flip ? FILES[BOARD_WIDTH - 1 - f] : FILES[f];
    ctx.fillText(label.toUpperCase(), x, height - margin + 5);
  }

  // Rank labels (0-9) at left
  ctx.textAlign = 'right';
  ctx.textBaseline = 'middle';
  for (let r = 0; r < BOARD_HEIGHT; r++) {
    const y = margin + r * cellSize;
    const label = flip ? r : BOARD_HEIGHT - 1 - r;
    ctx.fillText(label.toString(), margin - 8, y);
  }
}

export function renderPieces(
  ctx: CanvasRenderingContext2D,
  chess: Chess,
  config: BoardConfig,
  flip = false,
  selectedSquare: string | null = null,
  lastMove: { from: string; to: string } | null = null,
  validMoves: string[] = []
) {
  const { cellSize, margin, pieceRadius } = config;

  // Highlight last move
  if (lastMove) {
    ctx.fillStyle = 'rgba(255, 255, 0, 0.3)';
    const fromCenter = getSquareCenter(...Object.values(parseSquare(lastMove.from)!), config, flip);
    const toCenter = getSquareCenter(...Object.values(parseSquare(lastMove.to)!), config, flip);
    ctx.beginPath();
    ctx.arc(fromCenter.x, fromCenter.y, pieceRadius + 2, 0, Math.PI * 2);
    ctx.fill();
    ctx.beginPath();
    ctx.arc(toCenter.x, toCenter.y, pieceRadius + 2, 0, Math.PI * 2);
    ctx.fill();
  }

  // Highlight valid moves for selected piece
  if (selectedSquare && validMoves.length > 0) {
    ctx.fillStyle = 'rgba(0, 200, 0, 0.25)';
    for (const move of validMoves) {
      const center = getSquareCenter(...Object.values(parseSquare(move)!), config, flip);
      ctx.beginPath();
      ctx.arc(center.x, center.y, pieceRadius, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  // Highlight selected square
  if (selectedSquare) {
    ctx.strokeStyle = '#00c800';
    ctx.lineWidth = 3;
    const center = getSquareCenter(...Object.values(parseSquare(selectedSquare)!), config, flip);
    ctx.beginPath();
    ctx.arc(center.x, center.y, pieceRadius + 4, 0, Math.PI * 2);
    ctx.stroke();
  }

  // Render pieces
  const board = chess.board();
  for (let rank = 0; rank < BOARD_HEIGHT; rank++) {
    for (let file = 0; file < BOARD_WIDTH; file++) {
      const square = board[rank][file];
      if (!square) continue;

      const pieceKey = getPieceKeyFromPiece(square);
      if (!pieceKey) continue;

      const center = getSquareCenter(file, rank, config, flip);
      const piece = PIECE_SYMBOLS[pieceKey];

      // Piece background circle
      ctx.fillStyle = piece.color === 'red' ? '#fff8e7' : '#2d2d2d';
      ctx.beginPath();
      ctx.arc(center.x, center.y, pieceRadius, 0, Math.PI * 2);
      ctx.fill();

      // Piece border
      ctx.strokeStyle = piece.color === 'red' ? '#c00' : '#fff';
      ctx.lineWidth = 1.5;
      ctx.stroke();

      // Piece text (Chinese character)
      ctx.font = `bold ${pieceRadius * 1.1}px KaiTi, STKaiti, 'Microsoft YaHei', sans-serif`;
      ctx.fillStyle = piece.color === 'red' ? '#c00' : '#fff';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(piece.ch, center.x, center.y + 1);
    }
  }
}

function getPieceKeyFromPiece(piece: { type: string; color: string }): PieceKey | null {
  const { type, color } = piece;
  const typeMap: Record<string, string> = {
    r: 'r', n: 'n', b: 'b', a: 'a', k: 'k', c: 'c', p: 'p',
  };
  const base = typeMap[type];
  if (!base) return null;
  return color === 'w' ? base.toUpperCase() : base;
}