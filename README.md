# 田芯象棋（xiangqi-h5）

一个纯前端的中国象棋 H5 网页游戏。手机和电脑浏览器直接打开就能下棋，支持**人人对战**和**人机对战**（AI 三档难度）。无需后端、无需安装，静态托管即可运行。

## 功能

- **棋盘**：Canvas 绘制，含楚河汉界、九宫格、坐标标注；选中高亮、合法着法提示、最后一步标记
- **规则**：走棋、将军、将死、和棋判定（基于 `@weshell/xiangqi.js`）
- **对战模式**：人人对战（同设备轮流）/ 人机对战（可选执红执黑，难度 easy / medium / hard）
- **AI**：Fairy-Stockfish 引擎（`ffish` 编译为 WASM，base64 内嵌，无需额外加载文件）
- **操作**：悔棋（人机模式退 2 步）、新局、翻转棋盘
- **辅助**：设置面板、棋谱历史、胜负弹窗、FEN 导入导出
- **体验**：响应式布局适配手机，PWA manifest 可添加到主屏幕

## 技术栈

| 层 | 技术 |
|----|------|
| UI | Svelte 5 |
| 语言 | TypeScript |
| 构建 | Vite 8 |
| 规则引擎 | `@weshell/xiangqi.js` ^1.0.6 |
| AI 引擎 | `ffish` ^0.7.10（Fairy-Stockfish WASM） |
| 状态管理 | Svelte stores |

## 本地运行

需要 Node.js（Vite 8 要求较新版本）。

```bash
npm install       # 安装依赖
npm run dev       # 启动开发服务器
npm run build     # 构建到 dist/
npm run preview   # 本地预览构建产物
npm run check     # svelte-check + tsc 类型检查
```

构建产物在 `dist/`，纯静态文件，可直接部署到任意静态托管（GitHub Pages、Vercel、Netlify、Nginx 等），无需服务器。

## 项目结构

```
src/
  main.ts              入口
  App.svelte           主界面（设置/棋谱/结果面板、按钮）
  app.css              全局样式
  lib/
    gameStore.ts       游戏状态与走棋逻辑（Svelte stores）
    board.ts           Canvas 棋盘绘制
    pieces.ts          棋子符号与坐标换算
    ai.ts              ffish AI 接入与难度配置
    wasm-base64.ts     WASM 内联数据（由 scripts/gen-wasm-base64.cjs 生成）
    Board.svelte       棋盘组件
public/
  ffish/ffish.wasm     WASM 文件（备用）
scripts/
  gen-wasm-base64.cjs  生成 WASM base64 的脚本
```

## 第三方组件

本项目依赖以下开源库，版权归各自作者所有：

- `@weshell/xiangqi.js` — 中国象棋规则引擎
- `ffish` — Fairy-Stockfish 的 WASM 版本（GPL-3.0，国际象棋开源引擎项目）

## 说明

本项目最初为个人兴趣与学习目的开发，采用纯前端架构，便于跨平台运行。
