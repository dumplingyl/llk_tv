// ================= 荧光鼠标指针 & 炸弹准星绘制 =================
const cssCursorCache = {};
function buildCssCursor(style) {
  if (cssCursorCache[style]) return cssCursorCache[style];
  const sz = 32;
  const c = document.createElement('canvas');
  c.width = sz; c.height = sz;
  const g = c.getContext('2d');
  const s = sz / 100;
  g.lineJoin = 'round'; g.lineCap = 'round';

  const palettes = [
    { border: '#00872d', main: '#9bffaf', glow: '#e6ffeb' },
    { border: '#af7300', main: '#fff58c', glow: '#ffffd7' },
    { border: '#aa0050', main: '#ffa0cd', glow: '#ffe1f0' },
    { border: '#006ec8', main: '#96e6ff', glow: '#e1faff' }
  ];
  const pal = palettes[style] || palettes[0];

  function traceArrow(dx, dy) {
    g.beginPath();
    g.moveTo(6 * s + dx, 6 * s + dy);
    g.lineTo(6 * s + dx, 76 * s + dy);
    g.lineTo(24 * s + dx, 58 * s + dy);
    g.lineTo(39 * s + dx, 88 * s + dy);
    g.lineTo(50 * s + dx, 82 * s + dy);
    g.lineTo(35 * s + dx, 53 * s + dy);
    g.lineTo(62 * s + dx, 48 * s + dy);
    g.closePath();
  }

  traceArrow(2 * s, 2.5 * s);
  g.fillStyle = 'rgba(0, 0, 0, 0.32)';
  g.fill();

  traceArrow(0, 0);
  g.strokeStyle = pal.border;
  g.lineWidth = 7.5 * s;
  g.stroke();

  g.fillStyle = pal.main;
  g.fill();

  g.strokeStyle = pal.glow;
  g.lineWidth = 2 * s;
  g.beginPath();
  g.moveTo(11 * s, 14 * s);
  g.lineTo(11 * s, 68 * s);
  g.lineTo(23 * s, 56 * s);
  g.stroke();

  const hx = Math.max(0, Math.round(6 * s));
  const hy = Math.max(0, Math.round(6 * s));
  const res = `url("${c.toDataURL()}") ${hx} ${hy}, auto`;
  cssCursorCache[style] = res;
  return res;
}

// 同步网页 CSS 光标与安卓原生 PointerIcon
function applyCursorStyle(style) {
  cursorStyle = Math.max(0, Math.min(3, style | 0));
  document.body.style.cursor = buildCssCursor(cursorStyle);
  if (window.AndroidApp && typeof window.AndroidApp.setCursorStyle === 'function') {
    window.AndroidApp.setCursorStyle(cursorStyle);
  }
}

let crosshairCursorCache = null;
function buildCrosshairCursor() {
  if (crosshairCursorCache) return crosshairCursorCache;
  const sz = 32;
  const c = document.createElement('canvas');
  c.width = sz; c.height = sz;
  const g = c.getContext('2d');
  const cx = 16, cy = 16;

  g.lineCap = 'round';
  g.strokeStyle = 'rgba(0, 0, 0, 0.80)';
  g.lineWidth = 4.2;
  g.beginPath();
  g.arc(cx, cy, 10.5, 0, Math.PI * 2);
  g.moveTo(cx, 2); g.lineTo(cx, 8);
  g.moveTo(cx, 24); g.lineTo(cx, 30);
  g.moveTo(2, cy); g.lineTo(8, cy);
  g.moveTo(24, cy); g.lineTo(30, cy);
  g.stroke();

  g.strokeStyle = '#ff4d4f';
  g.lineWidth = 2.2;
  g.beginPath();
  g.arc(cx, cy, 10.5, 0, Math.PI * 2);
  g.moveTo(cx, 2); g.lineTo(cx, 8);
  g.moveTo(cx, 24); g.lineTo(cx, 30);
  g.moveTo(2, cy); g.lineTo(8, cy);
  g.moveTo(24, cy); g.lineTo(30, cy);
  g.stroke();

  g.fillStyle = '#fde047';
  g.strokeStyle = '#b91c1c';
  g.lineWidth = 1.2;
  g.beginPath();
  g.arc(cx, cy, 2.5, 0, Math.PI * 2);
  g.fill();
  g.stroke();

  crosshairCursorCache = `url("${c.toDataURL()}") 16 16, crosshair`;
  return crosshairCursorCache;
}

// 切换炸弹瞄准模式（1P 鼠标 / 2P 遥控器完全独立）
function setBombMode(on, player = 'p1') {
  if (player === 'all') {
    setBombMode(false, 'p1');
    setBombMode(false, 'p2');
    return;
  }
  const btn = document.getElementById('skill-btn-bomb');
  if (player === 'p2') {
    bombModeP2 = !!on;
    if (btn) btn.classList.toggle('active-target-p2', bombModeP2);
    lastFxRenderT = 0;
  } else {
    bombModeP1 = !!on;
    bombMode = bombModeP1;
    if (btn) btn.classList.toggle('active-target', bombModeP1);
    if (bombModeP1) {
      document.body.style.cursor = buildCrosshairCursor();
      if (window.AndroidApp && typeof window.AndroidApp.setCursorStyle === 'function') {
        window.AndroidApp.setCursorStyle(4);
      }
    } else {
      applyCursorStyle(cursorStyle);
    }
  }
  bombMode = bombModeP1 || bombModeP2;
}

// ================= 图案资源预加载与单格图标绘制 =================
function loadImageWithFallback(path, onOk, onErr) {
  const img = new Image();
  img.onload = () => onOk(img);
  img.onerror = () => {
    if (window.AndroidApp && typeof window.AndroidApp.readAssetBase64 === 'function') {
      try {
        const b64 = window.AndroidApp.readAssetBase64(path);
        if (b64) {
          const img2 = new Image();
          img2.onload = () => onOk(img2);
          img2.onerror = () => { if (onErr) onErr(); };
          img2.src = `data:image/png;base64,${b64}`;
          return;
        }
      } catch (e) {}
    }
    if (onErr) onErr();
  };
  img.src = path;
}

function preloadMasterTiles() {
  Object.keys(THEMES).forEach(key => {
    const t = THEMES[key];
    if (!t.file) return;
    loadImageWithFallback(t.file, (img) => {
      themeImgs[key] = img;
      renderThemePreviewIcon(key, img);
      if (inGame && currentTheme === key) {
        lastStaticKey = '';
        renderStaticBoard();
      }
    });
  });
}

function drawTileIcon(targetCtx, id, x, y, w, h) {
  const theme = THEMES[currentTheme] || THEMES.pokemon;
  const img = themeImgs[currentTheme] || themeImgs.pokemon;
  if (!img) return;

  const colsCnt = theme.cols || 7;
  const rowsCnt = theme.rows || 6;
  const idx = (id - 1) % (colsCnt * rowsCnt);
  const col = idx % colsCnt;
  const row = Math.floor(idx / colsCnt);

  const sw = img.width / colsCnt;
  const sh = img.height / rowsCnt;
  const sx = col * sw;
  const sy = row * sh;

  const pad = Math.max(2, Math.floor(Math.min(w, h) * 0.06));
  const availW = w - pad * 2, availH = h - pad * 2;
  const scale = Math.min(availW / sw, availH / sh);
  const drawW = Math.round(sw * scale), drawH = Math.round(sh * scale);
  const drawX = x + Math.round((w - drawW) / 2), drawY = y + Math.round((h - drawH) / 2);

  targetCtx.imageSmoothingEnabled = true;
  targetCtx.imageSmoothingQuality = 'high';
  targetCtx.drawImage(img, sx, sy, sw, sh, drawX, drawY, drawW, drawH);
}

// ================= 双层画布绘图引擎 =================
let drawCtx = bgCtx;
let lastStaticKey = '';
let lastFxRenderT = 0;
let fxWasActive = false;
let lastTimerScale = -1;
let lastDynamicBgT = 0;

function setTimerBarPct(pct) {
  const scale = Math.max(0, Math.min(1, pct / 100));
  if (Math.abs(scale - lastTimerScale) >= 0.0015 || scale === 0 || scale === 1) {
    lastTimerScale = scale;
    timerBarEl.style.transform = `scaleX(${scale})`;
  }
}

function computeStaticBoardKey() {
  let h = (level * 31 + diffIdx) * 131 + (paused ? 1 : 0) * 7 + (gameOver ? 13 : 0) + (gameMode === 'infinite' ? 97 : 0);
  h = ((h * 31 + bgCanvasEl.width) * 31 + bgCanvasEl.height) | 0;
  for (let r = 1; r <= rows; r++) {
    const gr = grid[r], sr = specialGrid[r];
    if (!gr || !sr) continue;
    for (let c = 1; c <= cols; c++) {
      h = ((h << 5) - h + gr[c] * 5 + sr[c]) | 0;
    }
  }
  const sel1 = selected ? `${selected.r},${selected.c}` : '-';
  const sel2 = selectedP2 ? `${selectedP2.r},${selectedP2.c}` : '-';
  return `${h}|${currentTheme}|${sel1}|${sel2}|${!!themeImgs[currentTheme]}`;
}

function resizeCanvas() {
  if (!inGame) return;
  const maxW = stageWrap.clientWidth - 252;
  const maxH = stageWrap.clientHeight - 16;
  const cellW = Math.floor(Math.max(220, maxW) / (cols + 1.16));
  const cellH = Math.floor(Math.max(180, maxH) / ((rows + 1.16) * 1.06));
  tileW = Math.max(26, Math.min(cellW, cellH, 128));
  tileH = Math.floor(tileW * 1.06);

  offsetX = Math.ceil(tileW * 0.56) + 4;
  offsetY = Math.ceil(tileH * 0.56) + 4;
  const cw = cols * tileW + offsetX * 2;
  const ch = rows * tileH + offsetY * 2;
  bgCanvasEl.width = cw;
  bgCanvasEl.height = ch;
  fxCanvasEl.width = cw;
  fxCanvasEl.height = ch;
  boardStage.style.width = cw + 'px';
  boardStage.style.height = ch + 'px';

  scaledBgKey = '';
  lastStaticKey = '';
}

function drawVectorStone(x, y, fw, fh, hoverPlayer = '') {
  drawCtx.save();
  const depth = Math.max(3, Math.floor(tileW * 0.07));

  let shadowCol = '#263238';
  if (hoverPlayer === 'p2') shadowCol = '#277296';
  else if (hoverPlayer === 'p1') shadowCol = '#9c8228';
  else if (hoverPlayer === 'both') shadowCol = '#5a7a64';

  drawCtx.fillStyle = shadowCol;
  drawCtx.fillRect(x + depth, y + depth, fw, fh);

  if (hoverPlayer === 'both') {
    const halfW = Math.floor(fw * 0.5);
    drawCtx.fillStyle = '#dec464';
    drawCtx.fillRect(x, y, halfW, fh);
    drawCtx.fillStyle = '#56b8e0';
    drawCtx.fillRect(x + halfW, y, fw - halfW, fh);
  } else {
    let faceCol = '#687782';
    if (hoverPlayer === 'p1') faceCol = '#dec464';
    else if (hoverPlayer === 'p2') faceCol = '#56b8e0';
    drawCtx.fillStyle = faceCol;
    drawCtx.fillRect(x, y, fw, fh);
  }

  drawCtx.strokeStyle = '#263238';
  drawCtx.lineWidth = 1.5;
  drawCtx.strokeRect(x + 1, y + 1, fw - 2, fh - 2);

  const cx = x + fw / 2, cy = y + fh / 2;
  const s = Math.min(fw, fh) / 78;
  drawCtx.translate(cx, cy);
  drawCtx.lineJoin = 'round';
  drawCtx.lineCap = 'round';

  function traceRockOutline(dx = 0, dy = 0) {
    drawCtx.beginPath();
    drawCtx.moveTo(-24 * s + dx, -14 * s + dy);
    drawCtx.lineTo(-12 * s + dx, -24 * s + dy);
    drawCtx.lineTo(6 * s + dx, -26 * s + dy);
    drawCtx.lineTo(20 * s + dx, -18 * s + dy);
    drawCtx.lineTo(28 * s + dx, -4 * s + dy);
    drawCtx.lineTo(26 * s + dx, 13 * s + dy);
    drawCtx.lineTo(14 * s + dx, 25 * s + dy);
    drawCtx.lineTo(-4 * s + dx, 26 * s + dy);
    drawCtx.lineTo(-20 * s + dx, 20 * s + dy);
    drawCtx.lineTo(-28 * s + dx, 5 * s + dy);
    drawCtx.lineTo(-27 * s + dx, -6 * s + dy);
    drawCtx.closePath();
  }

  // 1. 底部投影（让石块更立体地落在砖面上）
  traceRockOutline(2 * s, 3 * s);
  drawCtx.fillStyle = 'rgba(38, 50, 56, 0.35)';
  drawCtx.fill();

  // 2. 石块基础中灰底色
  traceRockOutline();
  drawCtx.fillStyle = '#90a4ae';
  drawCtx.fill();

  // 3. 受光面与背光面切块（先填色不描粗边）
  // 左上主受光面
  drawCtx.fillStyle = '#cfd8dc';
  drawCtx.beginPath();
  drawCtx.moveTo(-24 * s, -14 * s);
  drawCtx.lineTo(-12 * s, -24 * s);
  drawCtx.lineTo(6 * s, -26 * s);
  drawCtx.lineTo(8 * s, -13 * s);
  drawCtx.lineTo(-6 * s, -5 * s);
  drawCtx.lineTo(-19 * s, -5 * s);
  drawCtx.closePath();
  drawCtx.fill();

  // 左侧次受光面
  drawCtx.fillStyle = '#b0bec5';
  drawCtx.beginPath();
  drawCtx.moveTo(-27 * s, -6 * s);
  drawCtx.lineTo(-24 * s, -14 * s);
  drawCtx.lineTo(-19 * s, -5 * s);
  drawCtx.lineTo(-6 * s, -5 * s);
  drawCtx.lineTo(-14 * s, 7 * s);
  drawCtx.lineTo(-28 * s, 5 * s);
  drawCtx.closePath();
  drawCtx.fill();

  // 右下背光暗面
  drawCtx.fillStyle = '#546e7a';
  drawCtx.beginPath();
  drawCtx.moveTo(20 * s, -18 * s);
  drawCtx.lineTo(28 * s, -4 * s);
  drawCtx.lineTo(26 * s, 13 * s);
  drawCtx.lineTo(14 * s, 25 * s);
  drawCtx.lineTo(3 * s, 12 * s);
  drawCtx.lineTo(8 * s, -3 * s);
  drawCtx.closePath();
  drawCtx.fill();

  // 底部深暗面
  drawCtx.fillStyle = '#455a64';
  drawCtx.beginPath();
  drawCtx.moveTo(14 * s, 25 * s);
  drawCtx.lineTo(-4 * s, 26 * s);
  drawCtx.lineTo(-20 * s, 20 * s);
  drawCtx.lineTo(-14 * s, 7 * s);
  drawCtx.lineTo(3 * s, 12 * s);
  drawCtx.closePath();
  drawCtx.fill();

  // 4. 内部棱线（细线）
  drawCtx.strokeStyle = '#263238';
  drawCtx.lineWidth = Math.max(0.85, 1.05 * s);
  drawCtx.beginPath();
  drawCtx.moveTo(-19 * s, -5 * s); drawCtx.lineTo(-6 * s, -5 * s); drawCtx.lineTo(8 * s, -13 * s); drawCtx.lineTo(6 * s, -26 * s);
  drawCtx.moveTo(8 * s, -13 * s); drawCtx.lineTo(20 * s, -18 * s);
  drawCtx.moveTo(-6 * s, -5 * s); drawCtx.lineTo(8 * s, -3 * s); drawCtx.lineTo(28 * s, -4 * s);
  drawCtx.moveTo(-14 * s, 7 * s); drawCtx.lineTo(3 * s, 12 * s); drawCtx.lineTo(14 * s, 25 * s);
  drawCtx.moveTo(8 * s, -3 * s); drawCtx.lineTo(3 * s, 12 * s);
  drawCtx.moveTo(-19 * s, -5 * s); drawCtx.lineTo(-14 * s, 7 * s); drawCtx.lineTo(-20 * s, 20 * s);
  drawCtx.stroke();

  // 5. 岩石细裂纹（更细）
  drawCtx.lineWidth = Math.max(0.65, 0.8 * s);
  drawCtx.beginPath();
  drawCtx.moveTo(3 * s, 12 * s); drawCtx.lineTo(-5 * s, 19 * s);
  drawCtx.moveTo(-2 * s, 16 * s); drawCtx.lineTo(-9 * s, 15 * s);
  drawCtx.moveTo(-12 * s, -15 * s); drawCtx.lineTo(-7 * s, -11 * s);
  drawCtx.moveTo(14 * s, 4 * s); drawCtx.lineTo(20 * s, 7 * s);
  drawCtx.stroke();

  // 6. 外部轮廓描边（粗线，最后绘制以保证外粗内细）
  traceRockOutline();
  drawCtx.strokeStyle = '#212121';
  drawCtx.lineWidth = Math.max(2.2, 2.8 * s);
  drawCtx.stroke();

  drawCtx.restore();
}

// 金色加分牌：右上角三角形覆盖金色 + 醒目加粗 "3X"
function drawGoldBonusCorner(x, y, fw, fh) {
  drawCtx.save();
  const rSize = Math.max(22, Math.floor(fw * 0.44));

  // 右上角三角形区域覆盖金色
  drawCtx.beginPath();
  drawCtx.moveTo(x + fw - rSize, y);
  drawCtx.lineTo(x + fw, y);
  drawCtx.lineTo(x + fw, y + rSize);
  drawCtx.closePath();
  const grad = drawCtx.createLinearGradient(x + fw - rSize, y, x + fw, y + rSize);
  grad.addColorStop(0, '#fde047');
  grad.addColorStop(1, '#f59e0b');
  drawCtx.fillStyle = grad;
  drawCtx.fill();

  // 斜边细金棕描边，让三角角标与牌面边界更清晰
  drawCtx.strokeStyle = '#b45309';
  drawCtx.lineWidth = 1.4;
  drawCtx.beginPath();
  drawCtx.moveTo(x + fw - rSize, y);
  drawCtx.lineTo(x + fw, y + rSize);
  drawCtx.stroke();

  // 加粗 "3X"（深棕褐色，在金色底上对比度高）
  const fontSize = Math.max(9, Math.round(rSize * 0.35));
  drawCtx.font = `900 ${fontSize}px "Microsoft YaHei", Arial, sans-serif`;
  drawCtx.textAlign = 'center';
  drawCtx.textBaseline = 'middle';
  drawCtx.fillStyle = '#4a1800';
  drawCtx.fillText('3X', x + fw - rSize * 0.31, y + rSize * 0.32);
  drawCtx.restore();
}

// 神秘礼盒牌：右上角粉色三角 + 缎带 + 双圈双尾蝴蝶结
function drawGiftRibbon(x, y, fw, fh) {
  drawCtx.save();
  const rSize = Math.max(16, Math.floor(fw * 0.36));
  const rw = Math.max(5, Math.round(fw * 0.095));
  const s = Math.max(0.7, fw / 72);

  // 1. 缎带围起来的右上角三角形覆盖一层粉色
  drawCtx.beginPath();
  drawCtx.moveTo(x + fw - rSize, y);
  drawCtx.lineTo(x + fw, y);
  drawCtx.lineTo(x + fw, y + rSize);
  drawCtx.closePath();
  drawCtx.fillStyle = '#ffa6c9';
  drawCtx.fill();

  // 2. 斜向红金缎带
  drawCtx.beginPath();
  drawCtx.moveTo(x + fw - rSize, y);
  drawCtx.lineTo(x + fw, y + rSize);
  drawCtx.lineTo(x + fw, y + rSize + rw);
  drawCtx.lineTo(x + fw - rSize - rw, y);
  drawCtx.closePath();
  drawCtx.fillStyle = '#ff1744';
  drawCtx.fill();
  drawCtx.strokeStyle = '#ffd700';
  drawCtx.lineWidth = Math.max(1.2, 1.4 * s);
  drawCtx.stroke();

  // 3. 明显的蝴蝶形状蝴蝶结（两个镂空圈 + 两条燕尾尾巴）
  const bx = x + fw - (rSize + rw * 0.5) * 0.5;
  const by = y + (rSize + rw * 0.5) * 0.5;
  drawCtx.translate(bx, by);
  drawCtx.rotate(Math.PI / 4);
  drawCtx.lineJoin = 'round';
  drawCtx.lineCap = 'round';

  // 两条飘带尾巴（向牌面内侧垂下）
  drawCtx.fillStyle = '#ff1744';
  drawCtx.strokeStyle = '#ffffff';
  drawCtx.lineWidth = Math.max(1.0, 1.1 * s);

  drawCtx.beginPath();
  drawCtx.moveTo(-0.8 * s, 1.5 * s);
  drawCtx.lineTo(-6.4 * s, 10.6 * s);
  drawCtx.lineTo(-3.6 * s, 9.2 * s);
  drawCtx.lineTo(-2.0 * s, 12.0 * s);
  drawCtx.lineTo(-0.2 * s, 2.4 * s);
  drawCtx.closePath();
  drawCtx.fill();
  drawCtx.stroke();

  drawCtx.beginPath();
  drawCtx.moveTo(0.8 * s, 1.5 * s);
  drawCtx.lineTo(6.4 * s, 10.6 * s);
  drawCtx.lineTo(3.6 * s, 9.2 * s);
  drawCtx.lineTo(2.0 * s, 12.0 * s);
  drawCtx.lineTo(0.2 * s, 2.4 * s);
  drawCtx.closePath();
  drawCtx.fill();
  drawCtx.stroke();

  // 左翼大圈 + 内圈镂空阴影
  drawCtx.fillStyle = '#ff3355';
  drawCtx.strokeStyle = '#ffffff';
  drawCtx.lineWidth = Math.max(1.1, 1.25 * s);
  drawCtx.beginPath();
  drawCtx.moveTo(0, 0);
  drawCtx.bezierCurveTo(-4.0 * s, -6.6 * s, -11.4 * s, -7.2 * s, -11.4 * s, -0.4 * s);
  drawCtx.bezierCurveTo(-11.4 * s, 5.4 * s, -4.4 * s, 4.4 * s, 0, 0);
  drawCtx.closePath();
  drawCtx.fill();
  drawCtx.stroke();

  drawCtx.fillStyle = '#9b0f26';
  drawCtx.beginPath();
  drawCtx.moveTo(-2.4 * s, -0.2 * s);
  drawCtx.bezierCurveTo(-4.8 * s, -3.2 * s, -8.4 * s, -3.4 * s, -8.4 * s, -0.3 * s);
  drawCtx.bezierCurveTo(-8.4 * s, 2.4 * s, -4.8 * s, 2.0 * s, -2.4 * s, -0.2 * s);
  drawCtx.closePath();
  drawCtx.fill();

  // 右翼大圈 + 内圈镂空阴影
  drawCtx.fillStyle = '#ff3355';
  drawCtx.strokeStyle = '#ffffff';
  drawCtx.beginPath();
  drawCtx.moveTo(0, 0);
  drawCtx.bezierCurveTo(4.0 * s, -6.6 * s, 11.4 * s, -7.2 * s, 11.4 * s, -0.4 * s);
  drawCtx.bezierCurveTo(11.4 * s, 5.4 * s, 4.4 * s, 4.4 * s, 0, 0);
  drawCtx.closePath();
  drawCtx.fill();
  drawCtx.stroke();

  drawCtx.fillStyle = '#9b0f26';
  drawCtx.beginPath();
  drawCtx.moveTo(2.4 * s, -0.2 * s);
  drawCtx.bezierCurveTo(4.8 * s, -3.2 * s, 8.4 * s, -3.4 * s, 8.4 * s, -0.3 * s);
  drawCtx.bezierCurveTo(8.4 * s, 2.4 * s, 4.8 * s, 2.0 * s, 2.4 * s, -0.2 * s);
  drawCtx.closePath();
  drawCtx.fill();

  // 中心金色结扣
  drawCtx.fillStyle = '#ffd700';
  drawCtx.strokeStyle = '#ffffff';
  drawCtx.lineWidth = Math.max(0.9, 1.0 * s);
  drawCtx.beginPath();
  drawCtx.arc(0, 0, 2.7 * s, 0, Math.PI * 2);
  drawCtx.fill();
  drawCtx.stroke();

  drawCtx.restore();
}

// 绘制单个立体方块（悬停=上浮+各自色系深底色；选中=高亮粗边框）
function drawSingleTile(rPos, cPos, val, sval, isSel, isHintBlink, pal, waveScale = 1, alphaMod = 1, extraShake = { x: 0, y: 0 }, opts = null) {
  if (waveScale <= 0 || alphaMod <= 0) return;
  const isSel2P = !!(opts && opts.isSel2P);
  const hoverPlayer = (opts && opts.hoverPlayer) || ''; // '' | 'p1' | 'p2' | 'both'
  const isHover = !!hoverPlayer;

  const x = Math.round(offsetX + (cPos - 1) * tileW + extraShake.x);
  let y = Math.round(offsetY + (rPos - 1) * tileH + extraShake.y);
  if (isHover && !isSel && !isSel2P) y -= 2; // 未选中悬停上浮 2px

  const depth = Math.max(3, Math.floor(tileW * 0.07));
  const fw = tileW - depth;
  const fh = tileH - depth;

  if (alphaMod < 1) {
    drawCtx.save();
    drawCtx.globalAlpha = Math.max(0, alphaMod);
  }

  if (sval === 3) {
    drawVectorStone(x, y, fw, fh, hoverPlayer);
    if (alphaMod < 1) drawCtx.restore();
    return;
  }

  const eyePhase = isHintBlink ? (Math.floor(performance.now() / 240) % 2) : 0;
  const hiBg = eyePhase === 0 ? '#00d8c8' : '#ffe46b';
  const hiShadow = eyePhase === 0 ? '#007a74' : '#b89600';
  const hiShadowEdge = eyePhase === 0 ? '#004d49' : '#6b5500';

  let shadowCol = pal.shadow;
  let shadowEdgeCol = pal.shadowEdge;
  if (isHintBlink) {
    shadowCol = hiShadow;
    shadowEdgeCol = hiShadowEdge;
  } else if (!isSel && !isSel2P && isHover) {
    if (hoverPlayer === 'p2') { shadowCol = '#277296'; shadowEdgeCol = '#144259'; }
    else if (hoverPlayer === 'p1') { shadowCol = '#9c8228'; shadowEdgeCol = '#5c4b10'; }
    else { shadowCol = '#5a7a64'; shadowEdgeCol = '#2b4032'; }
  }

  drawCtx.fillStyle = shadowCol;
  drawCtx.fillRect(x + depth, y + depth, fw, fh);
  drawCtx.strokeStyle = shadowEdgeCol;
  drawCtx.lineWidth = 1;
  drawCtx.strokeRect(x + depth, y + depth, fw, fh);

  let faceColor = pal.face;
  if (isSel) faceColor = '#9a9a9a';
  else if (isSel2P) faceColor = '#6e7f99';
  else if (isHintBlink) faceColor = hiBg;
  else if (hoverPlayer === 'p1') faceColor = '#dec464';
  else if (hoverPlayer === 'p2') faceColor = '#56b8e0';

  if (hoverPlayer === 'both' && !isSel && !isSel2P && !isHintBlink) {
    const halfW = Math.floor(fw * 0.5);
    drawCtx.fillStyle = '#dec464';
    drawCtx.fillRect(x, y, halfW, fh);
    drawCtx.fillStyle = '#56b8e0';
    drawCtx.fillRect(x + halfW, y, fw - halfW, fh);
  } else {
    drawCtx.fillStyle = faceColor;
    drawCtx.fillRect(x, y, fw, fh);
  }

  // 边框描边：平时/悬停保持普通框，选中时再高亮粗边框
  let strokeColor = '#ffffff';
  let strokeW = 2;
  if (isSel) { strokeColor = '#ff6600'; strokeW = 3.5; }
  else if (isSel2P) { strokeColor = '#ff4fd8'; strokeW = 3.5; }
  else if (isHintBlink) {
    strokeColor = eyePhase === 0 ? '#00ffff' : '#ffd700';
    strokeW = 3.5;
  }

  drawCtx.strokeStyle = strokeColor;
  drawCtx.lineWidth = strokeW;
  drawCtx.strokeRect(x + 1, y + 1, fw - 2, fh - 2);

  // 若 2P 遥控器正停在已选方块上，加一层细青内框标明光标仍在当前格
  if ((hoverPlayer === 'p2' || hoverPlayer === 'both') && (isSel || isSel2P)) {
    drawCtx.strokeStyle = '#38bdf8';
    drawCtx.lineWidth = 2;
    drawCtx.strokeRect(x + 4, y + 4, fw - 8, fh - 8);
  }

  drawTileIcon(drawCtx, val, x, y, fw, fh);

  if (sval === 1) {
    drawGoldBonusCorner(x, y, fw, fh);
  }
  if (sval === 2) {
    drawGiftRibbon(x, y, fw, fh);
  }

  if (alphaMod < 1) drawCtx.restore();
}

// 渲染底层静态棋盘（只在方块状态/选中发生变化时重画）
function renderStaticBoard() {
  const { boardW, boardH } = ensureScaledBg();
  bgCtx.clearRect(0, 0, bgCanvasEl.width, bgCanvasEl.height);

  if (paused && !gameOver) {
    bgCtx.fillStyle = '#0c1614';
    bgCtx.fillRect(offsetX, offsetY, boardW, boardH);
    bgCtx.strokeStyle = (gameMode === 'infinite') ? 'rgba(112, 178, 230, 0.28)' : 'rgba(94, 168, 125, 0.26)';
    bgCtx.lineWidth = 2;
    bgCtx.strokeRect(offsetX, offsetY, boardW, boardH);
    lastStaticKey = computeStaticBoardKey();
    return;
  }

  if (introLock) {
    bgCtx.fillStyle = (gameMode === 'infinite') ? '#061829' : '#061811';
    bgCtx.fillRect(offsetX, offsetY, boardW, boardH);
  } else {
    bgCtx.drawImage(scaledBgCanvas, offsetX, offsetY);
  }

  bgCtx.strokeStyle = (gameMode === 'infinite') ? 'rgba(112, 178, 230, 0.28)' : 'rgba(94, 168, 125, 0.26)';
  bgCtx.lineWidth = 2;
  bgCtx.strokeRect(offsetX - 1, offsetY - 1, boardW + 2, boardH + 2);

  const pal = getTilePalette(diffIdx, level);
  drawCtx = bgCtx;
  for (let r = 1; r <= rows; r++) {
    for (let c = 1; c <= cols; c++) {
      const val = grid[r][c];
      if (val === 0) continue;
      const isSel = selected && selected.r === r && selected.c === c;
      const isSel2P = selectedP2 && selectedP2.r === r && selectedP2.c === c;
      drawSingleTile(r, c, val, specialGrid[r][c], isSel, false, pal, 1, 1, { x: 0, y: 0 }, { isSel2P });
    }
  }
  lastStaticKey = computeStaticBoardKey();
}

// 渲染动态棋盘层（用于开局波浪入场、滑动位移、最后15秒紧急颤抖、魔棒/炸弹技能动画）
function renderDynamicBgLayer() {
  const { boardW, boardH } = ensureScaledBg();
  lastStaticKey = '';
  bgCtx.clearRect(0, 0, bgCanvasEl.width, bgCanvasEl.height);

  if (paused && !gameOver) {
    bgCtx.fillStyle = '#0c1614';
    bgCtx.fillRect(offsetX, offsetY, boardW, boardH);
    return;
  }

  if (introLock) {
    bgCtx.fillStyle = (gameMode === 'infinite') ? '#061829' : '#061811';
    bgCtx.fillRect(offsetX, offsetY, boardW, boardH);
  } else {
    bgCtx.drawImage(scaledBgCanvas, offsetX, offsetY);
  }
  
  bgCtx.strokeStyle = (gameMode === 'infinite') ? 'rgba(112, 178, 230, 0.28)' : 'rgba(94, 168, 125, 0.26)';
  bgCtx.lineWidth = 2;
  bgCtx.strokeRect(offsetX - 1, offsetY - 1, boardW + 2, boardH + 2);

  const pal = getTilePalette(diffIdx, level);
  const now = performance.now();
  const isUrgent = inGame && maxTime > 0 && !paused && !gameOver && ((timeLeft / maxTime <= 0.10) || timeLeft <= 15);
  let waveProgress = 1;
  if (introLock) waveProgress = Math.min(1, (now - introStartT) / 1000);

  drawCtx = bgCtx;
  if (activeShiftTiles) {
    const ease = activeShiftEase;
    for (let i = 0; i < activeShiftTiles.length; i++) {
      const item = activeShiftTiles[i];
      const curR = item.fromR + (item.toR - item.fromR) * ease;
      const curC = item.fromC + (item.toC - item.fromC) * ease;
      drawSingleTile(curR, curC, item.val, item.sval, false, false, pal, 1);
    }
  } else {
    for (let r = 1; r <= rows; r++) {
      for (let c = 1; c <= cols; c++) {
        const val = grid[r][c];
        if (val === 0) continue;

        let tileScale = 1;
        if (introLock) {
          const delay = (r + c) / (rows + cols) * 0.7;
          tileScale = Math.max(0, Math.min(1, (waveProgress - delay) / 0.3));
        }

        const isSel = selected && selected.r === r && selected.c === c;
        const isSel2P = selectedP2 && selectedP2.r === r && selectedP2.c === c;
        let isHintBlink = false;
        let shake = { x: 0, y: 0 };
        if (isUrgent) {
          shake.x = Math.sin(now * 0.018 + r * 1.5 + c * 2.0) * 0.75;
          shake.y = Math.cos(now * 0.018 + r * 2.0 + c * 1.5) * 0.75;
        }

        let alpha = 1;
        if (activeSkillAnim) {
          const prog = (now - activeSkillAnim.startT) / activeSkillAnim.duration;
          if (activeSkillAnim.type === 'match') {
            if ((activeSkillAnim.p1.r === r && activeSkillAnim.p1.c === c) ||
                (activeSkillAnim.p2.r === r && activeSkillAnim.p2.c === c)) {
              isHintBlink = true;
              alpha = Math.max(0, 1 - prog);
            }
          } else if (activeSkillAnim.type === 'bomb') {
            const hit = activeSkillAnim.targets.some(t => t.r === r && t.c === c);
            if (hit) {
              if (prog < 0.4) {
                shake.x += (Math.random() - 0.5) * 7;
                shake.y += (Math.random() - 0.5) * 7;
              } else {
                alpha = 0;
              }
            }
          }
        }

        drawSingleTile(r, c, val, specialGrid[r][c], isSel, isHintBlink, pal, tileScale, alpha, shake, { isSel2P });

        if (activeSkillAnim && activeSkillAnim.type === 'bomb') {
          const prog = (now - activeSkillAnim.startT) / activeSkillAnim.duration;
          const hit = activeSkillAnim.targets.some(t => t.r === r && t.c === c);
          if (hit && prog < 0.4) {
            const tx = offsetX + (c - 1) * tileW + shake.x;
            const ty = offsetY + (r - 1) * tileH + shake.y;
            bgCtx.fillStyle = `rgba(255, 255, 255, ${0.85 * (1 - prog / 0.4)})`;
            bgCtx.fillRect(tx, ty, tileW - 4, tileH - 4);
          }
        }
      }
    }
  }

  // 推进魔棒 / 炸弹技能动画结束结算
  if (activeSkillAnim) {
    const elapsed = now - activeSkillAnim.startT;
    const progress = Math.min(1, elapsed / activeSkillAnim.duration);
    const animPlayer = activeSkillAnim.player || 'p1';

    if (activeSkillAnim.type === 'match' && progress >= 1) {
      if (activeSkillAnim.undoSnap) undoStack.push(activeSkillAnim.undoSnap);
      const p1 = activeSkillAnim.p1, p2 = activeSkillAnim.p2;
      grid[p1.r][p1.c] = 0; specialGrid[p1.r][p1.c] = 0;
      grid[p2.r][p2.c] = 0; specialGrid[p2.r][p2.c] = 0;
      linkPath = null;
      activeSkillAnim = null;
      const lvFactor = (gameMode === 'infinite') ? (1 + level * 0.4) : (level + 1);
      addScore(Math.round(50 * lvFactor), offsetX + (p2.c - 0.5) * tileW, offsetY + (p2.r - 0.5) * tileH, [{ text: '神奇魔棒', color: '#93c5fd' }], animPlayer);
      updateHUD();
      updateSkillUI();
      if (countRemaining() === 0) onLevelClear();
      else runShiftWithAnimation(currentShiftMode, () => {
        checkDeadlock();
        if (typeof revalidateSelectionsAndCursor === 'function') revalidateSelectionsAndCursor();
        updateHUD();
        updateSkillUI();
        saveAutoProgress();
      });
    } else if (activeSkillAnim.type === 'bomb') {
      if (progress >= 0.4 && !activeSkillAnim.shattered) {
        activeSkillAnim.shattered = true;
        activeSkillAnim.targets.forEach(pt => {
          const cx = offsetX + (pt.c - 0.5) * tileW;
          const cy = offsetY + (pt.r - 0.5) * tileH;
          for (let k = 0; k < 8; k++) {
            const spd = 2 + Math.random() * 4;
            const a = Math.random() * Math.PI * 2;
            particles.push({
              x: cx, y: cy, vx: Math.cos(a) * spd, vy: Math.sin(a) * spd - 1.5,
              color: activeSkillAnim.isStone ? '#90a4ae' : '#ffcc00', alpha: 1, size: 3 + Math.random() * 3
            });
          }
        });
      }
      if (progress >= 1) {
        if (activeSkillAnim.undoSnap) undoStack.push(activeSkillAnim.undoSnap);
        const count = activeSkillAnim.targets.length;
        activeSkillAnim.targets.forEach(pt => { grid[pt.r][pt.c] = 0; specialGrid[pt.r][pt.c] = 0; });
        const lastPt = activeSkillAnim.targets[0] || { r: 1, c: 1 };
        activeSkillAnim = null;
        const lvFactor = (gameMode === 'infinite') ? (1 + level * 0.4) : (level + 1);
        addScore(Math.round(count * 25 * lvFactor), offsetX + (lastPt.c - 0.5) * tileW, offsetY + (lastPt.r - 0.5) * tileH, [{ text: '幸运炸弹', color: '#e5989b' }], animPlayer);
        updateHUD();
        updateSkillUI();
        if (countRemaining() === 0) onLevelClear();
        else runShiftWithAnimation(currentShiftMode, () => {
          checkDeadlock();
          if (typeof revalidateSelectionsAndCursor === 'function') revalidateSelectionsAndCursor();
          updateHUD();
          updateSkillUI();
          saveAutoProgress();
        });
      }
    }
  }
}

function clearFxLayer() {
  fxCtx.clearRect(0, 0, fxCanvasEl.width, fxCanvasEl.height);
  fxWasActive = false;
}

function drawRemoteCrosshair(ctx, r, c) {
  const depth = Math.max(3, Math.floor(tileW * 0.07));
  const fw = tileW - depth;
  const fh = tileH - depth;
  const cx = Math.round(offsetX + (c - 1) * tileW + fw * 0.5);
  const cy = Math.round(offsetY + (r - 1) * tileH + fh * 0.5) - 2;
  const rad = Math.max(9, Math.min(fw, fh) * 0.28);

  ctx.save();
  ctx.lineCap = 'round';
  ctx.strokeStyle = 'rgba(0, 0, 0, 0.85)';
  ctx.lineWidth = 4.5;
  ctx.beginPath();
  ctx.arc(cx, cy, rad, 0, Math.PI * 2);
  ctx.moveTo(cx, cy - rad - 5); ctx.lineTo(cx, cy - rad + 4);
  ctx.moveTo(cx, cy + rad - 4); ctx.lineTo(cx, cy + rad + 5);
  ctx.moveTo(cx - rad - 5, cy); ctx.lineTo(cx - rad + 4, cy);
  ctx.moveTo(cx + rad - 4, cy); ctx.lineTo(cx + rad + 5, cy);
  ctx.stroke();

  ctx.strokeStyle = '#ff4d4f';
  ctx.lineWidth = 2.4;
  ctx.beginPath();
  ctx.arc(cx, cy, rad, 0, Math.PI * 2);
  ctx.moveTo(cx, cy - rad - 5); ctx.lineTo(cx, cy - rad + 4);
  ctx.moveTo(cx, cy + rad - 4); ctx.lineTo(cx, cy + rad + 5);
  ctx.moveTo(cx - rad - 5, cy); ctx.lineTo(cx - rad + 4, cy);
  ctx.moveTo(cx + rad - 4, cy); ctx.lineTo(cx + rad + 5, cy);
  ctx.stroke();

  ctx.fillStyle = '#fde047';
  ctx.beginPath();
  ctx.arc(cx, cy, 3, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
}

// 渲染上层特效画布（透视闪烁、1P/2P悬停上浮、消除折线、粒子、飘字）
function renderFxLayer(dtStep, now) {
  fxCtx.clearRect(0, 0, fxCanvasEl.width, fxCanvasEl.height);
  if (paused && !gameOver) return;

  const pal = getTilePalette(diffIdx, level);

  if (hintPair && !activeShiftTiles) {
    const a = hintPair[0], b = hintPair[1];
    if (grid[a.r] && grid[a.r][a.c] > 0 && grid[b.r] && grid[b.r][b.c] > 0 && grid[a.r][a.c] === grid[b.r][b.c]) {
      drawCtx = fxCtx;
      drawSingleTile(a.r, a.c, grid[a.r][a.c], specialGrid[a.r][a.c], false, true, pal, 1);
      drawSingleTile(b.r, b.c, grid[b.r][b.c], specialGrid[b.r][b.c], false, true, pal, 1);
      drawCtx = bgCtx;
    }
  }

  const hasH1 = !activeShiftTiles && !activeSkillAnim &&
                hoverTile.r >= 1 && hoverTile.r <= rows && hoverTile.c >= 1 && hoverTile.c <= cols &&
                grid[hoverTile.r] && grid[hoverTile.r][hoverTile.c] > 0;
  const hasH2 = !activeShiftTiles && !activeSkillAnim && remoteActive && remoteFocusZone === 'board' &&
                remoteCursor.r >= 1 && remoteCursor.r <= rows && remoteCursor.c >= 1 && remoteCursor.c <= cols &&
                grid[remoteCursor.r] && grid[remoteCursor.r][remoteCursor.c] > 0;

  const sameCell = hasH1 && hasH2 && hoverTile.r === remoteCursor.r && hoverTile.c === remoteCursor.c;

  if (sameCell) {
    const r = hoverTile.r, c = hoverTile.c;
    const isSel1 = !!(selected && selected.r === r && selected.c === c);
    const isSel2 = !!(selectedP2 && selectedP2.r === r && selectedP2.c === c);
    drawCtx = fxCtx;
    drawSingleTile(r, c, grid[r][c], specialGrid[r][c], isSel1, false, pal, 1, 1, { x: 0, y: 0 }, {
      isSel2P: isSel2, hoverPlayer: 'both'
    });
    if (bombModeP2) drawRemoteCrosshair(fxCtx, r, c);
    drawCtx = bgCtx;
  } else {
    if (hasH1) {
      const r = hoverTile.r, c = hoverTile.c;
      const isSel1 = !!(selected && selected.r === r && selected.c === c);
      const isSel2 = !!(selectedP2 && selectedP2.r === r && selectedP2.c === c);
      if (!isSel1) {
        drawCtx = fxCtx;
        drawSingleTile(r, c, grid[r][c], specialGrid[r][c], isSel1, false, pal, 1, 1, { x: 0, y: 0 }, {
          isSel2P: isSel2, hoverPlayer: 'p1'
        });
        drawCtx = bgCtx;
      }
    }
    if (hasH2) {
      const r = remoteCursor.r, c = remoteCursor.c;
      const isSel1 = !!(selected && selected.r === r && selected.c === c);
      const isSel2 = !!(selectedP2 && selectedP2.r === r && selectedP2.c === c);
      drawCtx = fxCtx;
      drawSingleTile(r, c, grid[r][c], specialGrid[r][c], isSel1, false, pal, 1, 1, { x: 0, y: 0 }, {
        isSel2P: isSel2, hoverPlayer: 'p2'
      });
      if (bombModeP2) drawRemoteCrosshair(fxCtx, r, c);
      drawCtx = bgCtx;
    }
  }

  if (linkPath && linkPath.length >= 2) {
    fxCtx.save();
    fxCtx.strokeStyle = '#ff9900';
    fxCtx.lineWidth = Math.max(5, Math.floor(tileW * 0.11));
    fxCtx.lineCap = 'round';
    fxCtx.lineJoin = 'round';
    fxCtx.beginPath();
    linkPath.forEach((pt, idx) => {
      const px = offsetX + (pt.c - 0.5) * tileW;
      const py = offsetY + (pt.r - 0.5) * tileH;
      idx === 0 ? fxCtx.moveTo(px, py) : fxCtx.lineTo(px, py);
    });
    fxCtx.stroke();
    fxCtx.restore();
  }

  for (let i = particles.length - 1; i >= 0; i--) {
    const p = particles[i];
    p.x += p.vx * dtStep;
    p.y += p.vy * dtStep;
    p.vy += 0.12 * dtStep;
    p.alpha -= 0.028 * dtStep;
    if (p.alpha <= 0) { particles.splice(i, 1); continue; }
    fxCtx.fillStyle = p.color;
    fxCtx.globalAlpha = Math.max(0, p.alpha);
    fxCtx.fillRect(p.x - p.size * 0.5, p.y - p.size * 0.5, p.size, p.size);
  }

  if (floatingTexts.length > 0) {
    fxCtx.textAlign = 'center';
    const shadowCol = (gameMode === 'infinite') ? '#08182e' : '#082417';
    let lastIsMain = null;
    for (let i = floatingTexts.length - 1; i >= 0; i--) {
      const ft = floatingTexts[i];
      ft.y += ft.vy * dtStep;

      if (ft.wait > 0) {
        ft.wait -= dtStep;
        continue;
      }

      if (ft.delay > 0) {
        ft.delay -= dtStep;
      } else {
        ft.alpha -= 0.024 * dtStep;
      }
      if (ft.alpha <= 0) { floatingTexts.splice(i, 1); continue; }

      if (ft.isMain !== lastIsMain) {
        fxCtx.font = ft.isMain ? 'bold 26px "Microsoft YaHei", sans-serif' : 'bold 22px "Microsoft YaHei", sans-serif';
        lastIsMain = ft.isMain;
      }
      const tw = fxCtx.measureText(ft.text).width;
      const drawX = Math.max(tw * 0.5 + 8, Math.min(fxCanvasEl.width - tw * 0.5 - 8, ft.x));
      const drawY = Math.max(26, Math.min(fxCanvasEl.height - 8, ft.y));

      fxCtx.globalAlpha = Math.max(0, ft.alpha);
      fxCtx.fillStyle = shadowCol;
      fxCtx.fillText(ft.text, drawX + 2, drawY + 2);
      fxCtx.fillStyle = ft.color;
      fxCtx.fillText(ft.text, drawX, drawY);
    }
    fxCtx.textAlign = 'left';
  }
  fxCtx.globalAlpha = 1;
}

// 游戏主循环（推进倒计时，并按需刷新静态/动态/特效图层）
function gameLoop(now) {
  const dt = Math.min(0.1, Math.max(0, (now - lastTick) / 1000));
  lastTick = now;

  if (inGame && !paused && !gameOver) {
    if (introLock) {
      if (now - introStartT >= 1000) {
        introLock = false;
        lastStaticKey = '';
      }
    } else if (maxTime > 0) {
      timeLeft -= dt;
      if (timeLeft <= 0) {
        timeLeft = 0;
        updateHUD();
        triggerGameOver('时间到！');
      } else {
        setTimerBarPct((timeLeft / maxTime) * 100);
      }
    }

    const isUrgent = maxTime > 0 && ((timeLeft / maxTime <= 0.10) || timeLeft <= 15);
    if (introLock || activeSkillAnim) {
      renderDynamicBgLayer();
    } else if (isUrgent && !activeShiftTiles) {
      if (now - lastDynamicBgT >= 32) {
        lastDynamicBgT = now;
        renderDynamicBgLayer();
      }
    } else if (!activeShiftTiles) {
      const curStatic = computeStaticBoardKey();
      if (curStatic !== lastStaticKey) {
        renderStaticBoard();
      }
    }

    const hasHint = !!(hintPair && grid[hintPair[0].r] && grid[hintPair[0].r][hintPair[0].c] > 0 && grid[hintPair[1].r][hintPair[1].c] > 0);
    const hasHover = !activeShiftTiles && !activeSkillAnim &&
                     hoverTile.r >= 1 && hoverTile.r <= rows && hoverTile.c >= 1 && hoverTile.c <= cols &&
                     grid[hoverTile.r] && grid[hoverTile.r][hoverTile.c] > 0;
    const hasHover2P = !activeShiftTiles && !activeSkillAnim && remoteActive && remoteFocusZone === 'board' &&
                       remoteCursor.r >= 1 && remoteCursor.r <= rows && remoteCursor.c >= 1 && remoteCursor.c <= cols &&
                       grid[remoteCursor.r] && grid[remoteCursor.r][remoteCursor.c] > 0;
    const hasFx = hasHint || hasHover || hasHover2P || !!linkPath || particles.length > 0 || floatingTexts.length > 0;

    if (hasFx) {
      if (now - lastFxRenderT >= 32) {
        const fxDt = fxWasActive ? Math.min(4, Math.max(0.5, ((now - lastFxRenderT) / 1000) * 60)) : 2;
        lastFxRenderT = now;
        fxWasActive = true;
        renderFxLayer(fxDt, now);
      }
    } else if (fxWasActive) {
      clearFxLayer();
    }
  }
  requestAnimationFrame(gameLoop);
}