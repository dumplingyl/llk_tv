// ================= 棋盘背景生成与缓存 =================
// 离屏原始底图（1280x800）与按当前棋盘尺寸缩放后的缓存底图
const bgCanvas = document.createElement('canvas');
const scaledBgCanvas = document.createElement('canvas');
let scaledBgKey = '';

// 使用代码绘制简约渐变 + 光点底纹（低开销，适合老电视）
function drawDefaultLevelPattern(g, lv, W, H) {
  g.save();
  const gr = g.createLinearGradient(0, 0, W, H);
  if (gameMode === 'infinite') {
    gr.addColorStop(0, '#0a1c36');
    gr.addColorStop(0.5, '#122240');
    gr.addColorStop(1, '#081529');
  } else {
    gr.addColorStop(0, '#081a13');
    gr.addColorStop(0.5, '#0e241b');
    gr.addColorStop(1, '#06130e');
  }
  g.fillStyle = gr;
  g.fillRect(0, 0, W, H);

  const hueBase = gameMode === 'infinite' ? 185 : 145;
  for (let i = 0; i < 70; i++) {
    const x = (i * 197 + 43) % W;
    const y = (i * 113 + 71) % H;
    const h = (gameMode === 'infinite' && i % 2 === 0) ? 210 : (hueBase + (i % 35));
    g.fillStyle = `hsla(${h}, 60%, 72%, ${(i % 4 + 1) * 0.05})`;
    g.beginPath();
    g.arc(x, y, (i % 3) + 1, 0, Math.PI * 2);
    g.fill();
  }
  g.restore();
}

// 加载指定关卡的棋盘背景（切换关卡时调用）
// 【日后美化扩展提示】：如果以后想改为加载外部背景图片（如 assets/bg/bg_0.jpg），
// 可以在这里先用 drawDefaultLevelPattern 兜底，再调用 loadImageWithFallback(path, (img) => {
//   const g = bgCanvas.getContext('2d');
//   g.drawImage(img, 0, 0, bgCanvas.width, bgCanvas.height);
//   scaledBgKey = ''; lastStaticKey = ''; if (inGame) renderStaticBoard();
// });
function loadLevelBg(lv) {
  const W = 1280, H = 800;
  bgCanvas.width = W;
  bgCanvas.height = H;
  scaledBgKey = '';
  drawDefaultLevelPattern(bgCanvas.getContext('2d'), lv, W, H);
}

// 确保按当前棋盘宽高缓存一份缩放后的背景图，避免每帧重缩放拖慢电视帧率
function ensureScaledBg() {
  const boardW = cols * tileW;
  const boardH = rows * tileH;
  const bgKey = `${gameMode}_${level}_${boardW}_${boardH}`;
  if (scaledBgKey !== bgKey && boardW > 0 && boardH > 0) {
    scaledBgCanvas.width = boardW;
    scaledBgCanvas.height = boardH;
    scaledBgCanvas.getContext('2d').drawImage(bgCanvas, 0, 0, boardW, boardH);
    scaledBgKey = bgKey;
  }
  return { boardW, boardH };
}