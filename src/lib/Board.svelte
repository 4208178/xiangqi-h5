<script lang="ts">
  import { onMount, onDestroy } from 'svelte';
  import { get } from 'svelte/store';
  import { renderBoard, renderPieces, getCanvasSize, coordToSquare, type BoardConfig } from './board';
  import { gameStore, gameActions, boardConfig, board } from './gameStore';
  import type { GameState } from './gameStore';

  let canvas: HTMLCanvasElement;
  let ctx: CanvasRenderingContext2D;
  let animationFrame: number;
  let currentState: GameState;
  let currentChess: ReturnType<typeof get<typeof board>>;

  // Subscribe to state changes
  const unsubscribeGame = gameStore.subscribe((state) => {
    currentState = state;
  });

  const unsubscribeChess = board.subscribe((chess) => {
    currentChess = chess;
  });

  const unsubscribeConfig = boardConfig.subscribe((config) => {
    if (canvas && ctx) {
      const size = getCanvasSize(config);
      canvas.width = size.width * devicePixelRatio;
      canvas.height = size.height * devicePixelRatio;
      canvas.style.width = `${size.width}px`;
      canvas.style.height = `${size.height}px`;
      ctx.scale(devicePixelRatio, devicePixelRatio);
      draw();
    }
  });

  function draw() {
    if (!ctx || !currentState || !currentChess) return;

    const config = get(boardConfig);
    const { cellSize, margin, pieceRadius } = config;

    // Clear
    const size = getCanvasSize(config);
    ctx.clearRect(0, 0, size.width, size.height);

    // Render board and pieces
    renderBoard(ctx, config, currentState.flipBoard);
    renderPieces(
      ctx,
      currentChess,
      config,
      currentState.flipBoard,
      currentState.selectedSquare,
      currentState.lastMove,
      currentState.validMoves,
      currentState.hint
    );
  }

  function handleClick(event: MouseEvent) {
    if (!currentState || (currentState.status !== 'playing' && currentState.status !== 'check')) return;
    if (currentState.mode === 'ai' && currentState.turn === currentState.aiColor) return;

    const rect = canvas.getBoundingClientRect();
    const x = event.clientX - rect.left;
    const y = event.clientY - rect.top;

    const config = get(boardConfig);
    console.log('[click]', { x, y, flipBoard: currentState.flipBoard, config });
    
    const square = coordToSquare(x, y, config, currentState.flipBoard);
    console.log('[coordToSquare]', square);
    if (!square) return;

    const squareStr = `${['a','b','c','d','e','f','g','h','i'][square.file]}${square.rank}`;
    console.log('[selectSquare]', squareStr);
    gameActions.selectSquare(squareStr as any);
  }

  function handleTouchStart(event: TouchEvent) {
    if (event.touches.length !== 1) return;
    const touch = event.touches[0];
    const mockEvent = {
      clientX: touch.clientX,
      clientY: touch.clientY,
    } as MouseEvent;
    handleClick(mockEvent);
  }

  onMount(() => {
    if (!canvas) return;
    ctx = canvas.getContext('2d')!;
    const config = get(boardConfig);
    const size = getCanvasSize(config);
    canvas.width = size.width * devicePixelRatio;
    canvas.height = size.height * devicePixelRatio;
    canvas.style.width = `${size.width}px`;
    canvas.style.height = `${size.height}px`;
    ctx.scale(devicePixelRatio, devicePixelRatio);

    canvas.addEventListener('click', handleClick);
    canvas.addEventListener('touchstart', handleTouchStart, { passive: true });

    // Animation loop for thinking indicator
    function animate() {
      draw();
      animationFrame = requestAnimationFrame(animate);
    }
    animate();
  });

  onDestroy(() => {
    canvas.removeEventListener('click', handleClick);
    canvas.removeEventListener('touchstart', handleTouchStart);
    cancelAnimationFrame(animationFrame);
    unsubscribeGame();
    unsubscribeChess();
    unsubscribeConfig();
  });
</script>

<canvas
  bind:this={canvas}
  class="board-canvas"
  style="touch-action: none; user-select: none;"
></canvas>

<style>
  .board-canvas {
    display: block;
    max-width: 100%;
    height: auto;
    border-radius: 8px;
    box-shadow: 0 4px 12px rgba(0, 0, 0, 0.15);
  }
</style>