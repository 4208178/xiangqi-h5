// Game state management using Svelte stores
import { writable, derived, get } from 'svelte/store';
import { Chess, type Move, type Color, type Square } from '@weshell/xiangqi.js';
import { parseSquare, FILES, RANKS } from './pieces';
import type { BoardConfig } from './board';
import { getBestMove, type AIDifficulty } from './ai';
import { playSound, unlockAudio } from './sound';

// Game modes
export type GameMode = 'pvp' | 'ai';
export type AIDifficulty = 'easy' | 'medium' | 'hard';
export type GameStatus = 'playing' | 'check' | 'checkmate' | 'stalemate' | 'draw';

// Game state interface
export interface GameState {
  fen: string;
  turn: Color;
  mode: GameMode;
  aiDifficulty: AIDifficulty;
  aiColor: Color; // AI plays as this color
  status: GameStatus;
  winner: Color | null;
  history: Move[];
  selectedSquare: Square | null;
  validMoves: Square[];
  lastMove: { from: Square; to: Square } | null;
  hint: { from: Square; to: Square } | null; // suggested move (not played); highlighted on board
  flipBoard: boolean; // false = red at bottom, true = black at bottom
  isThinking: boolean;
  hintThinking: boolean;
  puzzle: { name: string; index: number } | null; // active endgame challenge
  puzzleSolved: boolean;
}

// Default initial state
const initialState: GameState = {
  fen: 'rnbakabnr/9/1c5c1/p1p1p1p1p/9/9/P1P1P1P1P/1C5C1/9/RNBAKABNR w - - 0 1',
  turn: 'w',
  mode: 'pvp',
  aiDifficulty: 'medium',
  aiColor: 'b',
  status: 'playing',
  winner: null,
  history: [],
  selectedSquare: null,
  validMoves: [],
  lastMove: null,
  hint: null,
  flipBoard: true,
  isThinking: false,
  hintThinking: false,
  puzzle: null,
  puzzleSolved: false,
};

// Simple mutable ref to latest state (avoids subscribe during update)
let latestGameState: GameState | null = null;

// Create the chess instance
function createChess(fen?: string) {
  return new Chess(fen);
}

// Svelte store
export const gameStore = writable<GameState>(initialState);
let chessInstance = createChess();

// Derived stores
export const board = derived(gameStore, ($state) => {
  // Recreate chess instance if FEN changed
  if (chessInstance.fen() !== $state.fen) {
    chessInstance = createChess($state.fen);
  }
  return chessInstance;
});

export const boardConfig = writable<BoardConfig>({
  cellSize: 40,
  margin: 20,
  pieceRadius: 16,
});

// Helper to apply move and update state
function applyMove(chess: Chess, state: GameState, from: Square, to: Square) {
  try {
    const move = chess.move({ from, to });
    if (!move) return null;

    const newFen = chess.fen();
    const newTurn = chess.turn();
    const isCheck = chess.isCheck();
    const isCheckmate = chess.isCheckmate();
    const isStalemate = chess.isStalemate();
    const isDraw = chess.isDraw();

    let status: GameStatus = 'playing';
    let winner: Color | null = null;

    if (isCheckmate) {
      status = 'checkmate';
      winner = state.turn;
    } else if (isStalemate) {
      status = 'stalemate';
    } else if (isDraw) {
      status = 'draw';
    } else if (isCheck) {
      status = 'check';
    }

    // Sound cues: game result > check > capture > plain move.
    if (status === 'checkmate') playSound(winner === 'w' ? 'win_red' : 'win_black');
    else if (status === 'stalemate' || status === 'draw') playSound('draw');
    else if (status === 'check') playSound('check');
    else if (move.captured) playSound('capture');
    else playSound('move');

    // In puzzle mode the goal is to escape check (defend successfully).
    const puzzleSolved = !!(state.puzzle && !state.puzzleSolved && status !== 'check' && status !== 'checkmate');

    return {
      ...state,
      fen: newFen,
      turn: newTurn,
      status,
      winner,
      puzzleSolved: state.puzzleSolved || puzzleSolved,
      history: [...state.history, move],
      selectedSquare: null,
      validMoves: [],
      lastMove: { from, to },
      hint: null,
      isThinking: false,
    };
  } catch {
    return null;
  }
}

// Actions
export const gameActions = {
  newGame(mode: GameMode = 'pvp', aiDifficulty: AIDifficulty = 'medium', aiColor: Color = 'b') {
    gameStore.update((state) => {
      // flipBoard: true = red at bottom, false = black at bottom.
      // In AI mode, always put the human's colour at the bottom.
      const flip = mode === 'ai' ? aiColor === 'b' : true;
      latestGameState = { ...initialState, mode, aiDifficulty, aiColor, flipBoard: flip };
      return latestGameState!;
    });
    chessInstance = createChess();
  },

  selectSquare(square: Square) {
    unlockAudio(); // browsers only allow audio after a user gesture
    console.log('[selectSquare action]', square);
    gameStore.update((state) => {
      const chess = chessInstance;
      const piece = chess.get(square);
      console.log('[piece at square]', piece);

      // If a square is already selected and this is a valid move, make it
      if (state.selectedSquare && state.validMoves.includes(square)) {
        const newState = applyMove(chess, state, state.selectedSquare, square);
        if (newState) {
          latestGameState = newState;
          return newState;
        }
        // If move failed, fall through to deselect
      }

      // If clicking on own piece, select it
      if (piece && piece.color === state.turn) {
        playSound('select');
        const moves = chess.moves({ square, verbose: true }) as Move[];
        const validSquares = moves.map((m) => m.to);
        latestGameState = { ...state, selectedSquare: square, validMoves: validSquares };
        return latestGameState;
      }

      // Clicking elsewhere - deselect
      latestGameState = { ...state, selectedSquare: null, validMoves: [] };
      return latestGameState;
    });

    // Check if AI should move after the update
    queueMicrotask(() => {
      const state = latestGameState;
      if (state?.mode === 'ai' && !state.puzzle && state.turn === state.aiColor && (state.status === 'playing' || state.status === 'check')) {
        gameActions.makeAIMove();
      }
    });
  },

  makeMove(from: Square, to: Square) {
    // Programmatic move (used by AI). Apply directly instead of routing through
    // selectSquare: that method simulates a click and re-triggers the AI check
    // on every step, which caused both sides to move automatically in AI mode.
    gameStore.update((state) => {
      const newState = applyMove(chessInstance, state, from, to);
      if (newState) {
        latestGameState = newState;
        return newState;
      }
      return state;
    });
  },

  async makeAIMove() {
    const state = latestGameState ?? get(gameStore);
    if (!state || state.mode !== 'ai' || state.turn !== state.aiColor || (state.status !== 'playing' && state.status !== 'check')) return;

    gameStore.update((s) => {
      latestGameState = { ...s, isThinking: true };
      return latestGameState!;
    });

    try {
      const result = await getBestMove(state.fen, state.aiDifficulty);
      if (result) {
        gameActions.makeMove(result.from as Square, result.to as Square);
      } else {
        // Fallback to random move
        const chess = chessInstance;
        const allMoves = chess.moves({ verbose: true }) as Move[];
        if (allMoves.length > 0) {
          const move = allMoves[Math.floor(Math.random() * allMoves.length)];
          gameActions.makeMove(move.from, move.to);
        }
      }
    } catch (error) {
      console.error('AI move failed:', error);
      gameStore.update((s) => {
        latestGameState = { ...s, isThinking: false };
        return latestGameState!;
      });
    }
  },

  // Suggest a move for the side to play by running the AI on the current
  // position. The move is only highlighted on the board — it is NOT played,
  // so the human stays in control of the game.
  async showHint() {
    const state = latestGameState ?? get(gameStore);
    if (!state || (state.status !== 'playing' && state.status !== 'check') || state.hintThinking) return;
    gameStore.update((s) => {
      latestGameState = { ...s, hintThinking: true };
      return latestGameState!;
    });
    try {
      const result = await getBestMove(state.fen, state.aiDifficulty);
      gameStore.update((s) => {
        // Only show if position hasn't changed while we were thinking.
        const same = s.fen === state.fen;
        latestGameState = {
          ...s,
          hintThinking: false,
          hint: same && result ? { from: result.from as Square, to: result.to as Square } : s.hint,
        };
        return latestGameState!;
      });
    } catch (error) {
      console.error('hint failed:', error);
      gameStore.update((s) => {
        latestGameState = { ...s, hintThinking: false };
        return latestGameState!;
      });
    }
  },

  // The side to move resigns; the opponent wins.
  resign() {
    gameStore.update((state) => {
      if (state.status === 'checkmate' || state.status === 'stalemate' || state.status === 'draw') return state;
      const winner: Color = state.turn === 'w' ? 'b' : 'w';
      playSound(winner === 'w' ? 'win_red' : 'win_black');
      latestGameState = {
        ...state,
        status: 'checkmate',
        winner,
        hint: null,
        selectedSquare: null,
        validMoves: [],
        isThinking: false,
      };
      return latestGameState;
    });
  },

  undoMove() {
    gameStore.update((state) => {
      const chess = chessInstance;
      const move = chess.undo();
      if (!move) return state;

      // If AI mode and it was AI's turn, undo twice (human + AI)
      if (state.mode === 'ai' && state.turn !== state.aiColor) {
        chess.undo();
      }

      latestGameState = {
        ...state,
        fen: chess.fen(),
        turn: chess.turn(),
        status: 'playing',
        winner: null,
        history: state.history.slice(0, -1),
        lastMove: state.history.length > 1
          ? { from: state.history[state.history.length - 2].from, to: state.history[state.history.length - 2].to }
          : null,
        selectedSquare: null,
        validMoves: [],
        hint: null,
        isThinking: false,
      };
      return latestGameState;
    });
  },

  flipBoard() {
    gameStore.update((state) => {
      latestGameState = { ...state, flipBoard: !state.flipBoard };
      return latestGameState;
    });
  },

  setMode(mode: GameMode, aiDifficulty: AIDifficulty = 'medium', aiColor: Color = 'b') {
    gameActions.newGame(mode, aiDifficulty, aiColor);
  },

  setAIDifficulty(difficulty: AIDifficulty) {
    gameStore.update((state) => {
      latestGameState = { ...state, aiDifficulty: difficulty };
      return latestGameState;
    });
  },

  // Start an endgame challenge: load a verified FEN where the player must
  // escape check. Status is derived from the position, puzzle flag set.
  newPuzzle(fen: string, name: string, index: number) {
    const loaded = createChess(fen);
    let status: GameStatus = 'playing';
    if (loaded.isCheckmate()) status = 'checkmate';
    else if (loaded.isStalemate()) status = 'stalemate';
    else if (loaded.isCheck()) status = 'check';
    gameStore.update((state) => {
      latestGameState = {
        ...initialState,
        fen,
        turn: fen.split(' ')[1] as Color,
        status,
        mode: 'pvp',
        flipBoard: true,
        puzzle: { name, index },
        puzzleSolved: false,
      };
      return latestGameState!;
    });
    chessInstance = createChess(fen);
  },
};

// Helper to get current FEN for sharing
export function getCurrentFEN(): string {
  return latestGameState?.fen ?? get(gameStore).fen;
}

// Helper to load from FEN
export function loadFromFEN(fen: string) {
  const validation = (Chess as any).validateFen?.(fen);
  if (validation && !validation.ok) return false;

  // Detect the real status from the loaded position (e.g. a check), otherwise
  // a shared FEN mid-check would be shown as 'playing' and confuse the UI.
  const loaded = createChess(fen);
  let loadedStatus: GameStatus = 'playing';
  if (loaded.isCheckmate()) loadedStatus = 'checkmate';
  else if (loaded.isStalemate()) loadedStatus = 'stalemate';
  else if (loaded.isDraw()) loadedStatus = 'draw';
  else if (loaded.isCheck()) loadedStatus = 'check';

  gameStore.update((state) => {
    latestGameState = {
      ...state,
      fen,
      turn: fen.split(' ')[1] as Color,
      status: loadedStatus,
      winner: null,
      history: [],
      selectedSquare: null,
      validMoves: [],
      lastMove: null,
      isThinking: false,
    };
    return latestGameState;
  });
  chessInstance = createChess(fen);
  return true;
}