<script lang="ts">
  import { onMount } from 'svelte';
  import { gameStore, gameActions, boardConfig } from './lib/gameStore';
  import Board from './lib/Board.svelte';
  import { isSoundEnabled, setSoundEnabled, unlockAudio, getCheckStyle, setCheckStyle } from './lib/sound';
  import { isBgmEnabled, setBgmEnabled, startBgm } from './lib/bgm';
  import type { GameMode, AIDifficulty, GameStatus, Color } from './lib/gameStore';

  type Puzzle = { name: string; fen: string; hint: string; difficulty: string };

  // Status labels
  const statusLabels: Record<GameStatus, string> = {
    playing: '对弈中',
    check: '将军!',
    checkmate: '将死',
    stalemate: '和棋(困毙)',
    draw: '和棋',
  };

  const turnLabels: Record<Color, string> = {
    w: '红方',
    b: '黑方',
  };

  const modeLabels: Record<GameMode, string> = {
    pvp: '双人对战',
    ai: '人机对战',
  };

  const difficultyLabels: Record<AIDifficulty, string> = {
    easy: '入门',
    medium: '普通',
    hard: '大师',
  };

  let showSettings = false;
  let showHistory = false;
  let showPuzzles = false;
  let puzzles: Puzzle[] = [];
  let bgmOn = isBgmEnabled();
  let soundOn = isSoundEnabled();
  let checkStyle = getCheckStyle();

  // Responsive board size — fit by BOTH width and height so the bottom rank
  // is never cut off (no vertical scrolling needed to see/play the whole board).
  function getBoardSize() {
    const width = window.innerWidth;
    const height = window.innerHeight;
    let cellSize: number, margin: number, pieceRadius: number;
    if (width < 480) { cellSize = 32; margin = 16; pieceRadius = 13; }
    else if (width < 768) { cellSize = 38; margin = 18; pieceRadius = 15; }
    else { cellSize = 44; margin = 22; pieceRadius = 18; }

    // Reserve vertical room for title bar, status/action panel, padding & gaps.
    // Canvas height = margin*2 + cellSize*9, so solve for the largest cellSize
    // that still fits above that reserve.
    const reserved = width < 480 ? 250 : 270;
    const availH = height - reserved;
    const maxCell = Math.floor((availH - margin * 2) / 9);
    if (maxCell < cellSize) {
      cellSize = Math.max(24, maxCell);
      pieceRadius = Math.max(10, Math.round(cellSize * (width < 480 ? 0.4 : 0.41)));
    }
    return { cellSize, margin, pieceRadius };
  }

  function handleResize() {
    boardConfig.set(getBoardSize());
  }

  onMount(() => {
    handleResize();
    window.addEventListener('resize', handleResize);
    // Load endgame challenges (static JSON, relative to the deployed base).
    fetch(new URL('./puzzles.json', document.baseURI).href)
      .then((r) => r.ok ? r.json() : [])
      .then((data) => { puzzles = data; })
      .catch(() => {});
    // Browsers require a user gesture before audio; start music on first click.
    const firstGesture = () => { startBgm(); document.removeEventListener('click', firstGesture); };
    document.addEventListener('click', firstGesture);
    return () => {
      window.removeEventListener('resize', handleResize);
      document.removeEventListener('click', firstGesture);
    };
  });

  function startPuzzle(p: Puzzle, index: number) {
    unlockAudio();
    startBgm();
    gameActions.newPuzzle(p.fen, p.name, index);
    showPuzzles = false;
  }

  function nextPuzzle() {
    const cur = $gameStore.puzzle?.index ?? -1;
    if (cur >= 0 && cur + 1 < puzzles.length) startPuzzle(puzzles[cur + 1], cur + 1);
    else gameActions.newGame();
  }

  // Initialize with responsive config
  boardConfig.set(getBoardSize());
</script>

<div class="app">
  <header class="header">
    <h1>中国象棋</h1>
    <div class="header-controls">
      <button class="icon-btn sound-btn" on:click={() => { soundOn = !soundOn; setSoundEnabled(soundOn); if (soundOn) unlockAudio(); }} aria-label="音效开关" title="音效开/关">
        {soundOn ? '🔊' : '🔇'}
      </button>
      <button class="icon-btn sound-btn" on:click={() => { bgmOn = !bgmOn; setBgmEnabled(bgmOn); }} aria-label="背景音乐" title="背景音乐开/关">
        {bgmOn ? '🎵' : '🎶'}
      </button>
      <button class="icon-btn" on:click={() => (showPuzzles = !showPuzzles)} aria-label="残局挑战" title="残局挑战">🏯</button>
      <button class="icon-btn" on:click={() => (showSettings = !showSettings)} aria-label="设置">
        ⚙️
      </button>
      <button class="icon-btn" on:click={() => (showHistory = !showHistory)} aria-label="棋谱">
        📜
      </button>
    </div>
  </header>

  <main class="main">
    <div class="board-container">
      <Board />
    </div>

    <div class="info-panel">
      <div class="status-bar">
        <span class="turn-indicator" class:check={$gameStore.status === 'check'}>
          {turnLabels[$gameStore.turn]} 行棋
        </span>
        <span class="status-badge">{statusLabels[$gameStore.status]}</span>
      </div>

      <div class="mode-info">
        {#if $gameStore.puzzle}
          <span>🏯 残局: {$gameStore.puzzle.name}</span>
        {:else}
          <span>模式: {modeLabels[$gameStore.mode]}</span>
        {/if}
        {#if $gameStore.mode === 'ai' && !$gameStore.puzzle}
          <span>难度: {difficultyLabels[$gameStore.aiDifficulty]}</span>
          <span>你执: {$gameStore.aiColor === 'w' ? '黑棋' : '红棋'}</span>
        {/if}
      </div>

      <div class="actions">
        <button class="btn primary" on:click={gameActions.undoMove} disabled={$gameStore.history.length === 0 || $gameStore.isThinking}>
          {#if $gameStore.mode === 'ai' && $gameStore.history.length > 0}
            悔棋(2步)
          {:else}
            悔棋
          {/if}
        </button>
        <button class="btn secondary" on:click={() => gameActions.newGame($gameStore.mode, $gameStore.aiDifficulty, $gameStore.aiColor)}>
          新局
        </button>
        <button class="btn secondary" on:click={gameActions.flipBoard}>
          翻转棋盘
        </button>
        <button
          class="btn secondary"
          on:click={gameActions.showHint}
          disabled={$gameStore.hintThinking || $gameStore.isThinking || $gameStore.status === 'checkmate' || $gameStore.status === 'stalemate' || $gameStore.status === 'draw'}
          title="让 AI 给当前局面推荐一步，仅供参考，不会替你走"
        >
          {$gameStore.hintThinking ? '思考中…' : '💡 提示'}
        </button>
        <button
          class="btn secondary resign-btn"
          on:click={gameActions.resign}
          disabled={$gameStore.status === 'checkmate' || $gameStore.status === 'stalemate' || $gameStore.status === 'draw'}
          title="认输，本局判负"
        >
          认输
        </button>
      </div>

      {#if $gameStore.history.length > 0}
        <div class="move-count">
          总步数: {$gameStore.history.length}
        </div>
      {/if}
    </div>
  </main>

  {#if showSettings}
    <div 
      class="modal-overlay" 
      role="dialog" 
      aria-modal="true" 
      aria-labelledby="settings-title"
      on:click={() => (showSettings = false)}
      on:keydown={(e) => e.key === 'Escape' && (showSettings = false)}
    >
      <div class="modal" on:click|stopPropagation>
        <h3 id="settings-title">游戏设置</h3>
        <div class="setting-group">
          <label for="mode-group">游戏模式</label>
          <div class="radio-group" id="mode-group" role="radiogroup" aria-label="游戏模式">
            <label><input type="radio" name="mode" bind:group={$gameStore.mode} value="pvp" on:change={() => gameActions.setMode('pvp')} /> 双人对战</label>
            <label><input type="radio" name="mode" bind:group={$gameStore.mode} value="ai" on:change={() => gameActions.setMode('ai', $gameStore.aiDifficulty, $gameStore.aiColor)} /> 人机对战</label>
          </div>
        </div>

        {#if $gameStore.mode === 'ai'}
          <div class="setting-group">
            <label for="ai-difficulty">AI 难度</label>
            <select id="ai-difficulty" value={$gameStore.aiDifficulty} on:change={(e) => gameActions.setAIDifficulty(e.currentTarget.value as AIDifficulty)}>
              <option value="easy">入门</option>
              <option value="medium">普通</option>
              <option value="hard">大师</option>
            </select>
          </div>

          <div class="setting-group">
            <label for="color-group">你执棋颜色</label>
            <div class="radio-group" id="color-group" role="radiogroup" aria-label="执棋颜色">
              <label><input type="radio" name="color" bind:group={$gameStore.aiColor} value="b" on:change={() => gameActions.setMode('ai', $gameStore.aiDifficulty, 'b')} /> 红棋 (先行)</label>
              <label><input type="radio" name="color" bind:group={$gameStore.aiColor} value="w" on:change={() => gameActions.setMode('ai', $gameStore.aiDifficulty, 'w')} /> 黑棋 (后行)</label>
            </div>
          </div>
        {/if}

        <div class="setting-group">
          <label for="sound-toggle">音效</label>
          <label class="switch-row" for="sound-toggle">
            <input id="sound-toggle" type="checkbox" bind:checked={soundOn} on:change={() => { setSoundEnabled(soundOn); if (soundOn) unlockAudio(); }} />
            <span>{soundOn ? '开启' : '关闭'}</span>
          </label>
        </div>

        <div class="setting-group">
          <label for="bgm-toggle">背景音乐</label>
          <label class="switch-row" for="bgm-toggle">
            <input id="bgm-toggle" type="checkbox" bind:checked={bgmOn} on:change={() => setBgmEnabled(bgmOn)} />
            <span>{bgmOn ? '开启' : '关闭'}</span>
          </label>
        </div>

        <div class="setting-group">
          <label for="check-style">将军播报音色</label>
          <div class="radio-group" id="check-style" role="radiogroup" aria-label="将军播报音色">
            <label><input type="radio" name="checkstyle" value="male" bind:group={checkStyle} on:change={() => setCheckStyle('male')} /> 男声（普通话）</label>
            <label><input type="radio" name="checkstyle" value="female" bind:group={checkStyle} on:change={() => setCheckStyle('female')} /> 女声（普通话）</label>
          </div>
        </div>

        <button class="btn primary" on:click={() => (showSettings = false)}>完成</button>
      </div>
    </div>
  {/if}

  {#if showHistory}
    <div 
      class="modal-overlay" 
      role="dialog" 
      aria-modal="true" 
      aria-labelledby="history-title"
      on:click={() => (showHistory = false)}
      on:keydown={(e) => e.key === 'Escape' && (showHistory = false)}
    >
      <div class="modal history-modal" on:click|stopPropagation>
        <div class="modal-header">
          <h3 id="history-title">棋谱</h3>
          <button class="icon-btn" on:click={() => (showHistory = false)} aria-label="关闭">✕</button>
        </div>
        <div class="history-list" role="list">
          {#if $gameStore.history.length === 0}
            <p class="history-empty">暂无着法，走棋后会显示在这里</p>
          {/if}
          {#each $gameStore.history as move, i}
            <div class="history-move" role="listitem">
              <span class="move-number">{Math.floor(i / 2) + 1}.</span>
              <span class="move-text">{move.zh || move.lan}</span>
            </div>
          {/each}
        </div>
      </div>
    </div>
  {/if}

  {#if showPuzzles}
    <div class="modal-overlay" role="dialog" aria-modal="true" aria-labelledby="puzzles-title"
      on:click={() => (showPuzzles = false)} on:keydown={(e) => e.key === 'Escape' && (showPuzzles = false)}>
      <div class="modal puzzle-modal" on:click|stopPropagation>
        <div class="modal-header">
          <h3 id="puzzles-title">残局挑战 · 解将</h3>
          <button class="icon-btn" on:click={() => (showPuzzles = false)} aria-label="关闭">✕</button>
        </div>
        <p class="puzzle-intro">红方被将军，走一步化解即可过关。共 {puzzles.length} 关。</p>
        <div class="puzzle-list">
          {#each puzzles as p, i}
            <button class="puzzle-item" on:click={() => startPuzzle(p, i)}>
              <span class="puzzle-num">{i + 1}</span>
              <span class="puzzle-name">{p.name}</span>
              <span class="puzzle-tag">{p.hint}</span>
            </button>
          {/each}
        </div>
      </div>
    </div>
  {/if}

  {#if $gameStore.puzzle && $gameStore.puzzleSolved}
    <div class="modal-overlay" role="dialog" aria-modal="true">
      <div class="modal result-modal" on:click|stopPropagation>
        <h2>🎉 解将成功！</h2>
        <p class="result-message">{$gameStore.puzzle.name} 已过关</p>
        <div class="modal-actions">
          <button class="btn primary" on:click={nextPuzzle}>下一关</button>
          <button class="btn secondary" on:click={() => gameActions.newGame()}>返回对弈</button>
        </div>
      </div>
    </div>
  {/if}

  {#if $gameStore.status === 'checkmate' || $gameStore.status === 'stalemate' || $gameStore.status === 'draw'}
    <div 
      class="modal-overlay" 
      role="dialog" 
      aria-modal="true" 
      aria-labelledby="result-title"
    >
      <div class="modal result-modal" on:click|stopPropagation>
        <h2 id="result-title">{$gameStore.status === 'checkmate' ? '游戏结束' : '和棋'}</h2>
        <p class="result-message">
          {#if $gameStore.status === 'checkmate'}
            {turnLabels[$gameStore.winner!]} 获胜!
          {:else if $gameStore.status === 'stalemate'}
            困毙和棋
          {:else}
            平局
          {/if}
        </p>
        <div class="modal-actions">
          <button class="btn primary" on:click={() => gameActions.newGame($gameStore.mode, $gameStore.aiDifficulty, $gameStore.aiColor)}>
            再来一局
          </button>
          <button class="btn secondary" on:click={() => (showSettings = true)}>
            设置
          </button>
        </div>
      </div>
    </div>
  {/if}
</div>

<style>
  .app {
    min-height: 100vh;
    background: linear-gradient(135deg, #fdf6e3 0%, #f5e6c8 100%);
    font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', 'PingFang SC', 'Hiragino Sans GB', 'Microsoft YaHei', sans-serif;
    padding: 16px;
    box-sizing: border-box;
  }

  .header {
    display: flex;
    justify-content: space-between;
    align-items: center;
    margin-bottom: 16px;
  }

  .header h1 {
    margin: 0;
    font-size: 1.5rem;
    color: #8b4513;
    text-shadow: 1px 1px 2px rgba(0,0,0,0.1);
  }

  .header-controls {
    display: flex;
    gap: 8px;
  }

  .icon-btn {
    background: rgba(255,255,255,0.8);
    border: none;
    border-radius: 8px;
    padding: 10px 14px;
    font-size: 1.2rem;
    cursor: pointer;
    box-shadow: 0 2px 6px rgba(0,0,0,0.1);
    transition: transform 0.1s, box-shadow 0.1s;
  }

  .icon-btn:active {
    transform: scale(0.95);
  }

  .main {
    display: flex;
    flex-direction: column;
    align-items: center;
    gap: 16px;
    max-width: 500px;
    margin: 0 auto;
  }

  .board-container {
    width: 100%;
    display: flex;
    justify-content: center;
  }

  .info-panel {
    width: 100%;
    background: rgba(255,255,255,0.9);
    border-radius: 12px;
    padding: 16px;
    box-shadow: 0 2px 8px rgba(0,0,0,0.08);
  }

  .status-bar {
    display: flex;
    justify-content: space-between;
    align-items: center;
    margin-bottom: 12px;
    padding-bottom: 12px;
    border-bottom: 1px solid #eee;
  }

  .turn-indicator {
    font-size: 1.1rem;
    font-weight: 600;
    color: #8b4513;
  }

  .turn-indicator.check {
    color: #c00;
    animation: pulse 1s infinite;
  }

  @keyframes pulse {
    0%, 100% { opacity: 1; }
    50% { opacity: 0.6; }
  }

  .status-badge {
    background: #fff3e0;
    color: #e65100;
    padding: 4px 12px;
    border-radius: 20px;
    font-size: 0.85rem;
    font-weight: 600;
  }

  .mode-info {
    display: flex;
    flex-wrap: wrap;
    gap: 12px;
    margin-bottom: 16px;
    font-size: 0.9rem;
    color: #666;
  }

  .actions {
    display: flex;
    gap: 8px;
    flex-wrap: wrap;
  }

  .btn {
    flex: 1;
    min-width: 80px;
    padding: 12px 16px;
    border: none;
    border-radius: 8px;
    font-size: 1rem;
    font-weight: 600;
    cursor: pointer;
    transition: all 0.15s;
  }

  .btn:disabled {
    opacity: 0.5;
    cursor: not-allowed;
  }

  .btn.primary {
    background: linear-gradient(135deg, #c0392b 0%, #a93226 100%);
    color: white;
    box-shadow: 0 2px 6px rgba(192, 57, 43, 0.4);
  }

  .btn.primary:not(:disabled):active {
    transform: scale(0.98);
  }

  .btn.secondary {
    background: white;
    color: #8b4513;
    border: 1px solid #d4b896;
  }

  .btn.resign-btn {
    color: #b33;
    border-color: #e0b0b0;
  }

  .move-count {
    margin-top: 12px;
    text-align: center;
    color: #999;
    font-size: 0.85rem;
  }

  /* Modals */
  .modal-overlay {
    position: fixed;
    inset: 0;
    background: rgba(0,0,0,0.5);
    display: flex;
    align-items: center;
    justify-content: center;
    z-index: 100;
    padding: 16px;
  }

  .modal {
    background: white;
    border-radius: 16px;
    padding: 24px;
    max-width: 90vw;
    width: 100%;
    max-height: 80vh;
    overflow-y: auto;
    box-shadow: 0 10px 40px rgba(0,0,0,0.2);
  }

  .modal-header {
    display: flex;
    justify-content: space-between;
    align-items: center;
    margin-bottom: 16px;
  }

  .modal-header h3 {
    margin: 0;
    color: #8b4513;
  }

  .setting-group {
    margin-bottom: 20px;
  }

  .setting-group label {
    display: block;
    margin-bottom: 8px;
    font-weight: 600;
    color: #555;
  }

  .radio-group {
    display: flex;
    flex-direction: column;
    gap: 10px;
  }

  .radio-group label {
    display: flex;
    align-items: center;
    gap: 10px;
    font-weight: normal;
    cursor: pointer;
  }

  .radio-group input[type="radio"] {
    accent-color: #c0392b;
    width: 18px;
    height: 18px;
  }

  .setting-group select {
    width: 100%;
    padding: 12px;
    border: 1px solid #d4b896;
    border-radius: 8px;
    font-size: 1rem;
    background: white;
  }

  .switch-row {
    display: flex;
    align-items: center;
    gap: 10px;
    cursor: pointer;
    padding: 8px 0;
  }

  .switch-row input[type="checkbox"] {
    width: 20px;
    height: 20px;
    accent-color: #c0392b;
    cursor: pointer;
  }

  .puzzle-modal {
    max-height: 75vh;
    overflow-y: auto;
  }

  .puzzle-intro {
    font-size: 0.9rem;
    color: #666;
    margin: 8px 0 14px;
  }

  .puzzle-list {
    display: flex;
    flex-direction: column;
    gap: 8px;
  }

  .puzzle-item {
    display: flex;
    align-items: center;
    gap: 12px;
    width: 100%;
    padding: 12px 14px;
    border: 1px solid #d4b896;
    border-radius: 8px;
    background: white;
    cursor: pointer;
    text-align: left;
    font-size: 0.95rem;
    transition: background 0.15s, transform 0.1s;
  }

  .puzzle-item:hover { background: #fff6e8; transform: translateX(3px); }
  .puzzle-num {
    display: inline-flex;
    align-items: center;
    justify-content: center;
    width: 28px;
    height: 28px;
    background: #c0392b;
    color: white;
    border-radius: 50%;
    font-weight: bold;
    flex-shrink: 0;
  }
  .puzzle-name { flex: 1; font-weight: 500; }
  .puzzle-tag { font-size: 0.8rem; color: #999; }

  .header-controls .sound-btn {
    font-size: 1.2rem;
  }

  .history-modal {
    max-height: 70vh;
  }

  .history-empty {
    color: #999;
    font-size: 0.9rem;
    text-align: center;
    padding: 24px 8px;
  }

  .history-list {
    max-height: 400px;
    overflow-y: auto;
    display: flex;
    flex-direction: column;
    gap: 8px;
  }

  .history-move {
    display: flex;
    gap: 12px;
    padding: 8px 12px;
    background: #fdf6e3;
    border-radius: 8px;
    font-family: monospace;
  }

  .move-number {
    color: #999;
    min-width: 2.5em;
  }

  .move-text {
    color: #333;
  }

  .result-modal {
    text-align: center;
  }

  .result-message {
    font-size: 1.2rem;
    margin: 16px 0;
    color: #c0392b;
    font-weight: 600;
  }

  .modal-actions {
    display: flex;
    gap: 12px;
    margin-top: 8px;
  }

  @media (max-width: 480px) {
    .app {
      padding: 12px;
    }

    .header h1 {
      font-size: 1.3rem;
    }

    .btn {
      padding: 10px 12px;
      font-size: 0.9rem;
    }

    .modal {
      padding: 20px;
    }
  }
</style>