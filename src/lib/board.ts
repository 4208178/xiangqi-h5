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
  // Inverse of getSquareCenter: flip mirrors both axes, so undo both here.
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
  validMoves: string[] = [],
  hint: { from: string; to: string } | null = null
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

  // Highlight valid moves for selected piece — a solid dot for empty targets
  // and a ring for capturable pieces, so the next tap is unambiguous.
  if (selectedSquare && validMoves.length > 0) {
    for (const move of validMoves) {
      const sq = parseSquare(move)!;
      const center = getSquareCenter(sq.file, sq.rank, config, flip);
      const occupied = chess.board()[sq.rank]?.[sq.file];
      if (occupied) {
        ctx.strokeStyle = 'rgba(220, 40, 40, 0.9)';
        ctx.lineWidth = 4;
        ctx.beginPath();
        ctx.arc(center.x, center.y, pieceRadius + 3, 0, Math.PI * 2);
        ctx.stroke();
      } else {
        ctx.fillStyle = 'rgba(0, 170, 0, 0.55)';
        ctx.beginPath();
        ctx.arc(center.x, center.y, 9, 0, Math.PI * 2);
        ctx.fill();
      }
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

  // Highlight AI hint: a purple arrow from -> to with rings on both ends.
  // Drawn before pieces so the rings sit behind the piece discs but the
  // connecting line is still visible along the way.
  if (hint) {
    const fromSq = parseSquare(hint.from);
    const toSq = parseSquare(hint.to);
    if (fromSq && toSq) {
      const fromC = getSquareCenter(fromSq.file, fromSq.rank, config, flip);
      const toC = getSquareCenter(toSq.file, toSq.rank, config, flip);
      ctx.strokeStyle = 'rgba(150, 40, 220, 0.85)';
      ctx.lineWidth = 3;
      ctx.setLineDash([6, 5]);
      ctx.beginPath();
      ctx.moveTo(fromC.x, fromC.y);
      ctx.lineTo(toC.x, toC.y);
      ctx.stroke();
      ctx.setLineDash([]);
      for (const c of [fromC, toC]) {
        ctx.beginPath();
        ctx.arc(c.x, c.y, pieceRadius + 5, 0, Math.PI * 2);
        ctx.stroke();
      }
    }
  }

  // Render pieces
  // The engine's board() rows are NOT in rank order: board[0] holds rank 9
  // pieces (square "a9"), board[9] holds rank 0 (square "a0"). Using the array
  // index as the rank mirrors the board and makes taps select the wrong side.
  // Always derive file/rank from the piece's own square name instead.
  const board = chess.board();
  for (let row = 0; row < BOARD_HEIGHT; row++) {
    for (let col = 0; col < BOARD_WIDTH; col++) {
      const pieceData = board[row][col];
      if (!pieceData) continue;

      const pieceKey = getPieceKeyFromPiece(pieceData);
      if (!pieceKey) continue;

      const coord = parseSquare(pieceData.square)!;
      const center = getSquareCenter(coord.file, coord.rank, config, flip);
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
  // xiangqi.js uses 'w' for the red side and 'b' for black. In PIECE_SYMBOLS,
  // lowercase keys are RED and uppercase keys are BLACK — map accordingly.
  // (Reversing this paints the two sides the wrong colours, which makes the
  // player click the opponent's pieces thinking they are their own.)
  return (color === 'w' ? base.toLowerCase() : base.toUpperCase()) as PieceKey;
}