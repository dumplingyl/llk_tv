// ================= 标题画面图标预览 =================
// 把每套图集第 1 个图案画进“方块图案”按钮左侧的 <canvas> 预览框里
function renderThemePreviewIcon(key, img) {
  const cvs = document.querySelector(`#title-theme-opts .theme-preview-icon[data-theme="${key}"]`);
  if (!cvs || !img) return;
  const t = THEMES[key] || {};
  const colsCnt = t.cols || 7;
  const rowsCnt = t.rows || 6;
  const idx = (typeof t.previewIdx === 'number') ? t.previewIdx : 0;
  const col = idx % colsCnt;
  const row = Math.floor(idx / colsCnt);

  const sw = img.width / colsCnt;
  const sh = img.height / rowsCnt;
  const sx = col * sw;
  const sy = row * sh;

  const ctx = cvs.getContext('2d');
  ctx.clearRect(0, 0, cvs.width, cvs.height);
  const scale = Math.min(cvs.width / sw, cvs.height / sh);
  const dw = Math.round(sw * scale);
  const dh = Math.round(sh * scale);
  const dx = Math.round((cvs.width - dw) / 2);
  const dy = Math.round((cvs.height - dh) / 2);
  ctx.drawImage(img, sx, sy, sw, sh, dx, dy, dw, dh);
}

// ================= 标题画面选项联动 =================
function setActiveBtn(groupId, idx) {
  const btns = document.getElementById(groupId).children;
  for (let i = 0; i < btns.length; i++) btns[i].classList.toggle('active', i === idx);
}

function ensureTitleMusicPlaying() {
  if (bgmEnabled && !inGame && !midiIsPlaying) playTitleBgm();
}

// 切换“经典模式 / 无限模式”并同步 body 主题类名
function setTitleGameMode(mode, silent = false) {
  gameMode = (mode === 'infinite') ? 'infinite' : 'classic';
  document.body.classList.toggle('mode-infinite', gameMode === 'infinite');
  document.body.classList.toggle('mode-classic', gameMode === 'classic');

  document.getElementById('btn-mode-classic').className =
    'mode-card-btn' + (gameMode === 'classic' ? ' active-classic' : '');
  document.getElementById('btn-mode-infinite').className =
    'mode-card-btn' + (gameMode === 'infinite' ? ' active-infinite' : '');

  if (!silent) { playSFX('select'); ensureTitleMusicPlaying(); }
}

function setTitleDiff(idx) {
  diffIdx = idx;
  setActiveBtn('title-diff-opts', idx);
  playSFX('select');
  ensureTitleMusicPlaying();
}

function setTitleTime(idx) {
  timeOptionIdx = idx;
  setActiveBtn('title-time-opts', idx);
  playSFX('select');
  ensureTitleMusicPlaying();
}

function setTitleTheme(t) {
  currentTheme = t;
  setActiveBtn('title-theme-opts', THEME_ORDER.indexOf(t));
  playSFX('select');
  ensureTitleMusicPlaying();
}

function setTitleCursor(idx, silent = false) {
  setActiveBtn('title-cursor-opts', idx);
  applyCursorStyle(idx);
  try { localStorage.setItem('zzllk_cursor', String(cursorStyle)); } catch (e) {}
  if (!silent) { playSFX('select'); ensureTitleMusicPlaying(); }
}

function setTitleBgm(on) {
  bgmEnabled = on;
  document.getElementById('btn-bgm-on').classList.toggle('active', on);
  document.getElementById('btn-bgm-off').classList.toggle('active', !on);
  if (on) playTitleBgm(); else stopTitleBgm();
  playSFX('select');
}

function setTitleSfx(on) {
  sfxEnabled = on;
  document.getElementById('btn-sfx-on').classList.toggle('active', on);
  document.getElementById('btn-sfx-off').classList.toggle('active', !on);
  if (on) playSFX('select');
  ensureTitleMusicPlaying();
}

function applyGameScreenTheme() {
  document.body.classList.toggle('mode-infinite', gameMode === 'infinite');
  document.body.classList.toggle('mode-classic', gameMode === 'classic');
  const swBtn = document.getElementById('btn-switch-bgm');
  if (swBtn) swBtn.style.display = bgmEnabled ? 'flex' : 'none';
}

// ================= 画面切换（进局、退回标题、退出 App） =================
function enterGameFresh() {
  clearAutoSave(gameMode);
  playSFX('start');
  stopTitleBgm();
  document.getElementById('title-screen').style.display = 'none';
  document.getElementById('game-screen').style.display = 'flex';
  applyGameScreenTheme();
  inGame = true;
  startNewGame();
}

function enterGame() {
  const saved = loadAutoSave(gameMode);
  if (saved) {
    promptResumeSave(saved, () => enterGameFresh(), '重新开始');
    return;
  }
  enterGameFresh();
}

function confirmExitToTitle() {
  if (gameOver) { backToTitle(); return; }
  const wasPaused = paused;
  setBombMode(false);
  paused = true;
  stopSynthBgm();
  renderStaticBoard();
  clearFxLayer();
  showMessage('退出本局', '确定要结束当前游戏并返回标题画面吗？（当前进度会自动保存）', '确定', () => {
    backToTitle();
  }, true, () => {
    paused = wasPaused;
    lastStaticKey = '';
    renderStaticBoard();
    if (!paused && bgmEnabled && inGame && !gameOver) startSynthBgm(currentBgmId);
  }, '取消');
}

function backToTitle() {
  if (inGame && !gameOver) saveAutoProgress();
  shiftAnimToken++;
  activeShiftTiles = null;
  linkAnimating = false;
  activeSkillAnim = null;
  inGame = false;
  paused = true;
  stopGameBgm();
  document.getElementById('game-screen').style.display = 'none';
  document.getElementById('title-screen').style.display = 'flex';
  if (bgmEnabled) playTitleBgm();
}

function exitApplication() {
  if (window.AndroidApp && typeof window.AndroidApp.exitApp === 'function') {
    window.AndroidApp.exitApp();
  } else {
    showMessage('退出提示', '当前为电脑调试模式，请直接关闭窗口。<br>在安卓电视 APK 上点击此按钮会直接退出程序。', '确定');
  }
}

// ================= 本机排行榜 =================
function getRanks() {
  try { return JSON.parse(localStorage.getItem('zzllk_ranks') || '[]'); } catch { return []; }
}

function saveRank(sc, diffName, stage, mode = 'classic') {
  if (sc <= 0) return;
  const list = getRanks();
  const d = new Date();
  const dateStr = `${d.getMonth() + 1}/${d.getDate()} ${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')}`;
  list.push({ score: sc, diff: diffName, stage, mode, date: dateStr });
  list.sort((a, b) => b.score - a.score);
  localStorage.setItem('zzllk_ranks', JSON.stringify(list.slice(0, 12)));
}

function openRankModal() {
  const list = getRanks();
  const box = document.getElementById('rank-list');
  const scoreCol = (gameMode === 'infinite') ? '#78bef7' : '#e4c665';
  box.innerHTML = list.length ? list.map((r, i) =>
    `<div class="rank-row"><span>#${i + 1} [${r.diff}] ${r.stage} (${r.date})</span><b style="color:${scoreCol}">${r.score} 分</b></div>`
  ).join('') : '<div style="text-align:center;color:#888;padding:24px;">暂无记录</div>';
  document.getElementById('modal-rank').classList.add('show');
}

function clearRanks() {
  localStorage.removeItem('zzllk_ranks');
  openRankModal();
}

// ================= OTA 远程更新 UI 控制器 =================
let otaUpdateInfo = null;
let otaState = 'idle'; // idle | ready | downloading | verifying | done | cancelled | error

function initOtaVersionBadge() {
  const tag = document.getElementById('title-version-tag');
  if (!tag) return;
  if (window.AndroidApp && typeof window.AndroidApp.getVersionInfo === 'function') {
    try {
      const info = JSON.parse(window.AndroidApp.getVersionInfo());
      tag.textContent = `V${info.versionName}` + (info.isOta ? ' (已热更)' : ' (内置)');
      const logo = document.querySelector('.title-logo');
      if (logo) logo.textContent = `连连看电视版 V${info.versionName}`;
    } catch (e) {}
  }
}

window.onOtaUpdateAvailable = function(info) {
  if (!info) return;
  otaUpdateInfo = info;
  otaState = 'ready';
  const btn = document.getElementById('btn-ota-update');
  const lbl = document.getElementById('ota-btn-label');
  if (lbl) lbl.textContent = `发现新版 V${info.versionName}`;
  if (btn) btn.style.display = 'flex';
};

function renderOtaModalUI(state, payload = {}) {
  otaState = state;
  const titleEl = document.getElementById('ota-modal-title');
  const descEl = document.getElementById('ota-modal-desc');
  const progWrap = document.getElementById('ota-progress-wrap');
  const progFill = document.getElementById('ota-progress-fill');
  const progText = document.getElementById('ota-progress-text');

  const btnStart = document.getElementById('ota-btn-start');
  const btnLater = document.getElementById('ota-btn-later');
  const btnCancel = document.getElementById('ota-btn-cancel');
  const btnReload = document.getElementById('ota-btn-reload');

  const curVer = otaUpdateInfo ? otaUpdateInfo.currentVersionName : '1.0';
  const newVer = (payload.versionName || (otaUpdateInfo && otaUpdateInfo.versionName) || '新版');
  const note = (otaUpdateInfo && otaUpdateInfo.note) ? otaUpdateInfo.note : '优化体验与资源更新';

  btnStart.style.display = 'none';
  btnLater.style.display = 'none';
  btnCancel.style.display = 'none';
  btnReload.style.display = 'none';
  progWrap.style.display = 'none';

  if (state === 'ready') {
    titleEl.textContent = `发现新版本 V${newVer}`;
    descEl.innerHTML = `当前版本：V${curVer} &rarr; 最新版本：<b style="color:#ffd700">V${newVer}</b><br>更新说明：${note}`;
    btnStart.textContent = '立即更新';
    btnLater.textContent = '暂不更新';
    btnStart.style.display = 'inline-block';
    btnLater.style.display = 'inline-block';
  } else if (state === 'downloading' || state === 'verifying') {
    titleEl.textContent = `正在更新至 V${newVer}`;
    descEl.textContent = '正在从 GitHub Pages 拉取最新文件，网络卡顿时可随时取消';
    progWrap.style.display = 'block';
    const pct = Math.max(0, Math.min(100, payload.percent || 0));
    progFill.style.transform = `scaleX(${pct / 100})`;
    if (state === 'verifying') {
      progText.textContent = payload.message || '正在校验并切换版本...';
    } else if (payload.totalFiles > 0) {
      progText.textContent = `${pct}% (${payload.doneFiles}/${payload.totalFiles}) · ${payload.currentFile || ''}`;
    } else {
      progText.textContent = `${pct}% 准备资源...`;
    }
    btnCancel.style.display = 'inline-block';
  } else if (state === 'done') {
    titleEl.textContent = '更新完成';
    descEl.innerHTML = `已成功下载 <b style="color:#4ade80">V${newVer}</b>！<br>点击“立即生效”刷新游戏，或稍后重开应用生效。`;
    progWrap.style.display = 'block';
    progFill.style.transform = 'scaleX(1)';
    progText.textContent = '100% 校验通过';
    btnReload.style.display = 'inline-block';
    btnLater.textContent = '稍后生效';
    btnLater.style.display = 'inline-block';
    const btn = document.getElementById('btn-ota-update');
    if (btn) btn.style.display = 'none';
  } else if (state === 'cancelled') {
    titleEl.textContent = '已取消更新';
    descEl.textContent = '本次更新已取消，当前本地版本完全不受影响。';
    btnStart.textContent = '重新更新';
    btnLater.textContent = '关闭';
    btnStart.style.display = 'inline-block';
    btnLater.style.display = 'inline-block';
  } else if (state === 'error') {
    titleEl.textContent = '更新失败';
    descEl.innerHTML = `失败原因：${payload.message || '网络超时或连接中断'}<br>本地游戏版本不受影响，可稍后重试。`;
    btnStart.textContent = '重试更新';
    btnLater.textContent = '关闭';
    btnStart.style.display = 'inline-block';
    btnLater.style.display = 'inline-block';
  }
}

function openOtaModal() {
  if (!otaUpdateInfo) return;
  if (otaState === 'idle' || otaState === 'cancelled' || otaState === 'error') {
    renderOtaModalUI('ready');
  } else {
    renderOtaModalUI(otaState);
  }
  document.getElementById('modal-update').classList.add('show');
}

function closeOtaModal() {
  document.getElementById('modal-update').classList.remove('show');
}

function startOtaUpdate() {
  if (!window.AndroidApp || typeof window.AndroidApp.startOtaUpdate !== 'function') return;
  renderOtaModalUI('downloading', { percent: 0, doneFiles: 0, totalFiles: 0 });
  window.AndroidApp.startOtaUpdate();
}

function cancelOtaUpdate() {
  if (window.AndroidApp && typeof window.AndroidApp.cancelOtaUpdate === 'function') {
    const progText = document.getElementById('ota-progress-text');
    if (progText) progText.textContent = '正在中断连接并清理临时文件...';
    window.AndroidApp.cancelOtaUpdate();
  }
}

function applyOtaReload() {
  if (window.AndroidApp && typeof window.AndroidApp.applyOtaReload === 'function') {
    window.AndroidApp.applyOtaReload();
  } else {
    location.reload();
  }
}

window.onOtaProgress = function(payload) {
  if (!payload || !payload.status) return;
  renderOtaModalUI(payload.status, payload);
};