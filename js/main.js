// ================= 画面等比缩放自适应（内容锁定 1280×720 居中，周围由背景填充） =================
function updateViewportScale() {
  const vp = document.getElementById('app-viewport');
  if (!vp) return;
  const designW = 1280;
  const designH = 720;
  const winW = window.innerWidth || document.documentElement.clientWidth || designW;
  const winH = window.innerHeight || document.documentElement.clientHeight || designH;
  const scale = Math.min(winW / designW, winH / designH);
  const vpX = Math.round((winW - designW * scale) / 2);
  const vpY = Math.round((winH - designH * scale) / 2);
  vp.style.width = designW + 'px';
  vp.style.height = designH + 'px';
  vp.style.transform = 'translate(' + vpX + 'px, ' + vpY + 'px) scale(' + scale + ')';
}
updateViewportScale();

// 同步 body 背景状态（区分标题画面与局内画面）
function syncBodyBgState() {
  const gs = document.getElementById('game-screen');
  if (!gs) return;
  const isShown = window.getComputedStyle(gs).display !== 'none';
  document.body.classList.toggle('in-game-bg', isShown);
}
syncBodyBgState();
const _gsEl = document.getElementById('game-screen');
if (_gsEl && typeof MutationObserver === 'function') {
  new MutationObserver(syncBodyBgState).observe(_gsEl, { attributes: true, attributeFilter: ['style'] });
}

// ================= 全局生命周期与窗口监听 =================
function handleViewportResize() {
  updateViewportScale();
  resizeCanvas();
  if (inGame && !paused && !gameOver) {
    renderStaticBoard();
    clearFxLayer();
  }
}
window.addEventListener('load', handleViewportResize);
window.addEventListener('resize', handleViewportResize);
window.addEventListener('orientationchange', () => {
  handleViewportResize();
  setTimeout(handleViewportResize, 150);
});

// 电脑浏览器首次交互时自动解锁 AudioContext 并续播标题音乐
['pointerdown', 'mousedown', 'keydown'].forEach(evt => {
  document.addEventListener(evt, () => {
    ensureAudioCtx();
    if (bgmEnabled && !inGame && !midiIsPlaying) playTitleBgm();
  }, { once: true });
});

// 页面关闭或切后台时自动存档/静音
window.addEventListener('beforeunload', saveAutoProgress);
window.addEventListener('pagehide', () => { window.onAppPause(); });
document.addEventListener('visibilitychange', () => {
  if (document.hidden) {
    window.onAppPause();
  } else {
    window.onAppResume();
  }
});

// ================= 启动初始化序列 =================
// 1. 恢复上次选用的鼠标荧光指针样式
try {
  const savedCur = parseInt(localStorage.getItem('zzllk_cursor') || '0', 10);
  setTitleCursor(isNaN(savedCur) ? 0 : Math.max(0, Math.min(3, savedCur)), true);
} catch (e) {
  setTitleCursor(0, true);
}

// 2. 初始化标题主题（经典黄绿）并同步调试下拉框
setTitleGameMode('classic', true);
syncDebugSelectors();
document.getElementById('debug-panel').style.display = ENABLE_DEBUG ? '' : 'none';

// 3. 预加载 4 套方块图集与 17 个 WAV 音效
preloadMasterTiles();
preloadWavSounds();

// 4. 播放标题背景音乐并启动主循环
playTitleBgm();
requestAnimationFrame(gameLoop);

// 5. 清理旧版单档键，并检查是否有上次未完成的局内进度
try { localStorage.removeItem('zzllk_autosave_v5'); } catch (e) {}
const _startupSave = loadLatestAutoSave();
if (_startupSave) {
  setTimeout(() => {
    if (!inGame) promptResumeSave(_startupSave, null, '放弃存档');
  }, 150);
}

// 6. 刷新标题版本号角标，并通知安卓原生启动成功（解除看门狗）
initOtaVersionBadge();
if (window.AndroidApp && typeof window.AndroidApp.onPageReady === 'function') {
  window.AndroidApp.onPageReady();
}