# 田芯象棋（xiangqi-h5）

一个纯前端的中国象棋 H5 网页游戏。手机和电脑浏览器直接打开就能下棋，支持**人人对战**和**人机对战**（AI 三档难度）。无需后端、无需安装，静态托管即可运行。

## 🌐 在线试玩

**https://4208178.github.io/xiangqi-h5/**

手机、电脑浏览器直接打开即可，无需安装，联网就能玩。可"添加到主屏幕"当 App 用。

> 部署方式：GitHub Pages，从本仓库 `gh-pages` 分支提供静态文件。每次更新代码后需重新构建并把 `dist/` 内容发布到 `gh-pages` 分支。

## 功能

- **棋盘**：Canvas 绘制，含楚河汉界、九宫格、坐标标注；选中高亮、合法着法提示、最后一步标记
- **规则**：走棋、将军、将死、和棋判定（基于 `@weshell/xiangqi.js`）
- **对战模式**：人人对战（同设备轮流）/ 人机对战（可选执红执黑，难度 easy / medium / hard）
- **AI**：纯 JavaScript minimax 搜索 + 材质/位置评估，三档难度（无需外部引擎或 WASM）
- **残局挑战**：10 关"解将"残局（红方被将，走一步化解过关），难度递进，🏯 按钮进入
- **提示**：💡 按钮让 AI 推荐一步（紫色箭头高亮），仅供参考、不替你走
- **认输**：认输按钮直接判负、结束本局
- **背景音乐**：16 秒古风循环（锣+二胡+竖琴），独立开关与音量，首次点击自动播放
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
| AI | 纯 JS minimax（项目内实现，无外部引擎） |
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
- 落子音效 `public/move.wav` — 取自 [tjlstar/Chinese-Chess](https://github.com/tjlstar/Chinese-Chess) 的 `audio/click.wav`，该项目采用 Apache License 2.0，版权归原作者所有
- 将军播报 `public/check_m.wav`（男声 云希 YunxiNeural）/ `check_f.wav`（女声 晓晓 XiaoxiaoNeural）— 由 Microsoft Edge 神经网络语音合成，文本用同音字"姜军"强制读动词音 jiāng jūn（象棋术语，非名词 jiàng jūn），语速 -12%，设置里可选音色
- 背景音乐 `public/bgm.wav` — 16 秒古风循环，由 [sfxbrew](https://github.com/2365836149-sketch/sfxbrew) 的 CC0 乐器样本（二胡/笛/竖琴/锣/鼓）拼接，可自由使用
- 胜负播报 `public/win_red.wav` / `win_black.wav` / `draw.wav` — 由 Microsoft Edge 神经网络语音（晓晓 zh-CN-XiaoxiaoNeural）合成"红方胜！"/"黑方胜！"/"和棋"

AI 部分为项目内自主实现的纯 JavaScript minimax 搜索，不依赖外部引擎。选中音效由 Web Audio 实时合成。

## 说明

本项目最初为个人兴趣与学习目的开发，采用纯前端架构，便于跨平台运行。
