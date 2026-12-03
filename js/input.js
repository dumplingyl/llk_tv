// ================= 1P 鼠标触屏 + 2P 遥控器双输入独立控制 =================
let lastJsInputAt = 0;
let lastNativeTriggerAt = 0;
let lastNativeCanvasAt = 0;
let touchActive = false;
let lastTouchEndAt = 0;
let lastMousePos = { x: -1, y: -1 };

function markP1Active() {
  p1LastActiveAt = Date.now();
}

function isCoopBothActive() {
  return p1LastActiveAt > 0 && p2LastActiveAt > 0 && (Date.now() - p1LastActiveAt < 120000);
}

function findButton(el) {
  while (el && el.tagName !== 'BUTTON') el = el.parentNode;
  return (el && el.tagName === 'BUTTON') ? el : null;
}

function isInteractiveScrollOrSelect(el) {
  if (!el) return false;
  if (el.tagName === 'SELECT' || el.tagName === 'OPTION' || el.tagName === 'INPUT') return true;
  if (el.closest && el.closest('#rank-list')) return true;
  return false;
}

function findVisibleButtonByPos(cx, cy) {
  const btns = document.querySelectorAll('button');
  for (let i = btns.length - 1; i >= 0; i--) {
    const b = btns[i];
    if (b.disabled) continue;
    const r = b.getBoundingClientRect();
    if (r.width <= 0 || r.height <= 0) continue;
    if (cx >= r.left - 4 && cx <= r.right + 4 && cy >= r.top - 4 && cy <= r.bottom + 4) {
      return b;
    }
  }
  return null;
}

function triggerButtonOnce(btn, evt) {
  if (!btn || btn.disabled || typeof btn.onclick !== 'function') return;
  const now = Date.now();
  if (btn._lastTriggeredAt && (now - btn._lastTriggeredAt < 260)) return;
  btn._lastTriggeredAt = now;
  btn._downAt = now;
  btn.onclick.call(btn, evt);
}

function getActiveModalScope(targetEl) {
  const openModals = document.querySelectorAll('.modal-mask.show');
  if (openModals.length === 0) return null;
  const hitModal = (targetEl && targetEl.closest) ? targetEl.closest('.modal-mask.show') : null;
  return hitModal || openModals[openModals.length - 1];
}

// ================= 1P 触屏与鼠标逻辑 =================
document.addEventListener('touchstart', (e) => {
  lastJsInputAt = Date.now();
  markP1Active();
  touchActive = true;
  if (!e.changedTouches || e.changedTouches.length === 0) return;
  if (e.touches && e.touches.length > 1) return;

  const t = e.changedTouches[0];
  const cx = t.clientX;
  const cy = t.clientY;
  const target = document.elementFromPoint(cx, cy) || e.target;

  if (isInteractiveScrollOrSelect(target)) return;
  if (e.cancelable) e.preventDefault();

  const modalScope = getActiveModalScope(target);
  if (modalScope) {
    let btn = findButton(target);
    if (!btn) btn = findVisibleButtonByPos(cx, cy);
    if (btn && modalScope.contains(btn)) {
      triggerButtonOnce(btn, e);
    }
    return;
  }

  if (target === bgCanvasEl) {
    lastNativeCanvasAt = Date.now();
    markCanvasMouseDown();
    triggerCanvasAt(cx, cy);
    return;
  }

  let btn = findButton(target);
  if (!btn) btn = findVisibleButtonByPos(cx, cy);
  if (btn) triggerButtonOnce(btn, e);
}, { passive: false, capture: true });

function onTouchFinish() {
  touchActive = false;
  lastTouchEndAt = Date.now();
  lastJsInputAt = Date.now();
}
document.addEventListener('touchend', onTouchFinish, { passive: true, capture: true });
document.addEventListener('touchcancel', onTouchFinish, { passive: true, capture: true });

window.onNativePress = function(kind, rx, ry) {
  const now0 = Date.now();
  if (now0 - lastNativeTriggerAt < 150) return;
  lastNativeTriggerAt = now0;
  setTimeout(() => {
    if (touchActive || (Date.now() - lastTouchEndAt < 450)) return;
    if (Date.now() - lastJsInputAt > 95) {
      lastJsInputAt = Date.now();
      markP1Active();
      const cx = rx * window.innerWidth;
      const cy = ry * window.innerHeight;
      const el = document.elementFromPoint(cx, cy);

      const modalScope = getActiveModalScope(el);
      if (modalScope) {
        let btn = findButton(el);
        if (!btn) btn = findVisibleButtonByPos(cx, cy);
        if (btn && modalScope.contains(btn)) triggerButtonOnce(btn);
        return;
      }

      if (el === bgCanvasEl) {
        lastNativeCanvasAt = Date.now();
        markCanvasMouseDown();
        triggerCanvasAt(cx, cy);
      } else {
        let btn = findButton(el);
        if (!btn) btn = findVisibleButtonByPos(cx, cy);
        if (btn) triggerButtonOnce(btn);
      }
    }
  }, 70);
};

document.addEventListener('mousedown', (e) => {
  if (touchActive || (Date.now() - lastTouchEndAt < 450)) {
    if (!isInteractiveScrollOrSelect(e.target)) {
      e.stopImmediatePropagation();
      e.preventDefault();
    }
    return;
  }
  lastJsInputAt = Date.now();
  markP1Active();
  if (e.button !== 0) return;

  const modalScope = getActiveModalScope(e.target);
  if (modalScope) {
    let btn = findButton(e.target);
    if (!btn) btn = findVisibleButtonByPos(e.clientX, e.clientY);
    if (btn && modalScope.contains(btn)) {
      triggerButtonOnce(btn, e);
    } else {
      e.stopImmediatePropagation();
      e.preventDefault();
    }
    return;
  }

  if (e.target === bgCanvasEl) {
    if (Date.now() - lastNativeCanvasAt < 250) {
      markCanvasMouseDown();
      e.stopImmediatePropagation();
    }
    return;
  }
  let btn = findButton(e.target);
  if (!btn) btn = findVisibleButtonByPos(e.clientX, e.clientY);
  if (btn) triggerButtonOnce(btn, e);
}, true);

document.addEventListener('click', (e) => {
  if (touchActive || (Date.now() - lastTouchEndAt < 450)) {
    if (!isInteractiveScrollOrSelect(e.target)) {
      e.stopImmediatePropagation();
      e.preventDefault();
    }
    return;
  }
  lastJsInputAt = Date.now();

  const modalScope = getActiveModalScope(e.target);
  if (modalScope) {
    let btn = findButton(e.target);
    if (!btn) btn = findVisibleButtonByPos(e.clientX, e.clientY);
    if (!btn || !modalScope.contains(btn)) {
      e.stopImmediatePropagation();
      e.preventDefault();
      return;
    }
    if ((btn._downAt && (Date.now() - btn._downAt < 1500)) ||
        (btn._lastTriggeredAt && (Date.now() - btn._lastTriggeredAt < 260))) {
      btn._downAt = 0;
      e.stopImmediatePropagation();
      e.preventDefault();
    }
    return;
  }

  let btn = findButton(e.target);
  if (!btn && e.target !== bgCanvasEl) btn = findVisibleButtonByPos(e.clientX, e.clientY);
  if (btn) {
    if ((btn._downAt && (Date.now() - btn._downAt < 1500)) ||
        (btn._lastTriggeredAt && (Date.now() - btn._lastTriggeredAt < 260))) {
      btn._downAt = 0;
      e.stopImmediatePropagation();
      e.preventDefault();
    }
  }
}, true);

let canvasMouseDownHandled = false;
let canvasMouseDownTimer = null;

function markCanvasMouseDown() {
  canvasMouseDownHandled = true;
  clearTimeout(canvasMouseDownTimer);
  canvasMouseDownTimer = setTimeout(() => { canvasMouseDownHandled = false; }, 1500);
}

function triggerCanvasAt(clientX, clientY) {
  const rect = bgCanvasEl.getBoundingClientRect();
  const x = (clientX - rect.left) * (bgCanvasEl.width / rect.width) - offsetX;
  const y = (clientY - rect.top) * (bgCanvasEl.height / rect.height) - offsetY;
  const c = Math.floor(x / tileW) + 1;
  const r = Math.floor(y / tileH) + 1;
  handleTileClick(r, c, 'p1');
}

bgCanvasEl.addEventListener('mousedown', (e) => {
  if (touchActive || (Date.now() - lastTouchEndAt < 450)) return;
  if (e.button !== 0) return;
  markCanvasMouseDown();
  triggerCanvasAt(e.clientX, e.clientY);
});

bgCanvasEl.addEventListener('click', (e) => {
  if (touchActive || (Date.now() - lastTouchEndAt < 450)) return;
  if (canvasMouseDownHandled) {
    canvasMouseDownHandled = false;
    clearTimeout(canvasMouseDownTimer);
    return;
  }
  triggerCanvasAt(e.clientX, e.clientY);
});

bgCanvasEl.addEventListener('mousemove', (e) => {
  if (Math.abs(e.clientX - lastMousePos.x) > 3 || Math.abs(e.clientY - lastMousePos.y) > 3) {
    lastMousePos = { x: e.clientX, y: e.clientY };
    markP1Active();
  }
  if (!inGame || paused || gameOver) return;
  if (touchActive || (Date.now() - lastTouchEndAt < 450)) return;
  const rect = bgCanvasEl.getBoundingClientRect();
  const x = (e.clientX - rect.left) * (bgCanvasEl.width / rect.width) - offsetX;
  const y = (e.clientY - rect.top) * (bgCanvasEl.height / rect.height) - offsetY;
  const c = Math.floor(x / tileW) + 1;
  const r = Math.floor(y / tileH) + 1;

  if (r >= 1 && r <= rows && c >= 1 && c <= cols && grid[r] && grid[r][c] > 0) {
    if (hoverTile.r !== r || hoverTile.c !== c) {
      hoverTile = { r, c };
      lastFxRenderT = 0;
    }
  } else {
    if (hoverTile.r !== -1) {
      hoverTile = { r: -1, c: -1 };
      lastFxRenderT = 0;
    }
  }
});

bgCanvasEl.addEventListener('mouseleave', () => {
  if (hoverTile.r !== -1) {
    hoverTile = { r: -1, c: -1 };
    lastFxRenderT = 0;
  }
});

// ================= 2P 电视遥控器独立导航与棋盘跳空移动 =================
let remoteFocusedEl = null;

function setRemoteFocusedEl(el) {
  if (remoteFocusedEl && remoteFocusedEl !== el) {
    remoteFocusedEl.classList.remove('remote-focus');
  }
  remoteFocusedEl = el || null;
  if (remoteFocusedEl) {
    remoteFocusedEl.classList.add('remote-focus');
  }
}

function getVisibleButtons(containerSelector) {
  const root = containerSelector ? document.querySelector(containerSelector) : document;
  if (!root) return [];
  const all = root.querySelectorAll('button');
  const res = [];
  for (let i = 0; i < all.length; i++) {
    const b = all[i];
    const st = window.getComputedStyle(b);
    if (st.display === 'none' || st.visibility === 'hidden') continue;
    const r = b.getBoundingClientRect();
    if (r.width > 0 && r.height > 0) res.push(b);
  }
  return res;
}

function getTitleRows() {
  const rowsList = [];
  const otaBtn = document.getElementById('btn-ota-update');
  if (otaBtn && window.getComputedStyle(otaBtn).display !== 'none') {
    rowsList.push([otaBtn]);
  }
  const selectors = [
    '.mode-switch-row button',
    '#title-diff-opts button',
    '#title-time-opts button',
    '#title-theme-opts button',
    '#title-cursor-opts button',
    '#title-audio-opts button',
    '.title-actions button'
  ];
  for (let i = 0; i < selectors.length; i++) {
    const list = Array.from(document.querySelectorAll('#title-screen ' + selectors[i])).filter(b => {
      const st = window.getComputedStyle(b);
      return st.display !== 'none' && st.visibility !== 'hidden';
    });
    if (list.length) rowsList.push(list);
  }
  return rowsList;
}

function moveTitleFocus(dir) {
  const rowsList = getTitleRows();
  if (!rowsList.length) return;
  let rIdx = -1, cIdx = -1;
  for (let r = 0; r < rowsList.length; r++) {
    const idx = rowsList[r].indexOf(remoteFocusedEl);
    if (idx !== -1) { rIdx = r; cIdx = idx; break; }
  }
  if (rIdx === -1) {
    const startBtn = document.querySelector('#title-screen .big-start');
    setRemoteFocusedEl(startBtn || rowsList[0][0]);
    return;
  }

  if (dir === 'left') {
    if (cIdx > 0) setRemoteFocusedEl(rowsList[rIdx][cIdx - 1]);
    return;
  }
  if (dir === 'right') {
    if (cIdx < rowsList[rIdx].length - 1) setRemoteFocusedEl(rowsList[rIdx][cIdx + 1]);
    return;
  }

  const nextR = (dir === 'up') ? (rIdx - 1) : (rIdx + 1);
  if (nextR < 0 || nextR >= rowsList.length) return;

  const curRect = remoteFocusedEl.getBoundingClientRect();
  const curCx = curRect.left + curRect.width * 0.5;
  const targetRow = rowsList[nextR];
  let best = targetRow[0];
  let bestDist = Infinity;
  for (let i = 0; i < targetRow.length; i++) {
    const tr = targetRow[i].getBoundingClientRect();
    const d = Math.abs((tr.left + tr.width * 0.5) - curCx);
    if (d < bestDist) { bestDist = d; best = targetRow[i]; }
  }
  setRemoteFocusedEl(best);
}

function findNextBtnSpatial(buttons, curBtn, dir) {
  if (!buttons.length) return null;
  if (!curBtn || buttons.indexOf(curBtn) === -1) return buttons[0];
  const cr = curBtn.getBoundingClientRect();
  const cx = cr.left + cr.width * 0.5;
  const cy = cr.top + cr.height * 0.5;

  let best = null;
  let bestScore = Infinity;
  for (let i = 0; i < buttons.length; i++) {
    const b = buttons[i];
    if (b === curBtn) continue;
    const br = b.getBoundingClientRect();
    const bx = br.left + br.width * 0.5;
    const by = br.top + br.height * 0.5;
    const dx = bx - cx;
    const dy = by - cy;

    let primary = 0, cross = 0;
    if (dir === 'left')       { if (dx >= -4) continue; primary = -dx; cross = Math.abs(dy); }
    else if (dir === 'right') { if (dx <= 4)  continue; primary = dx;  cross = Math.abs(dy); }
    else if (dir === 'up')    { if (dy >= -4) continue; primary = -dy; cross = Math.abs(dx); }
    else if (dir === 'down')  { if (dy <= 4)  continue; primary = dy;  cross = Math.abs(dx); }

    const score = primary + cross * 2.2;
    if (score < bestScore) {
      bestScore = score;
      best = b;
    }
  }
  return best || curBtn;
}

function isTileCellOccupied(r, c) {
  return r >= 1 && r <= rows && c >= 1 && c <= cols && grid[r] && grid[r][c] > 0;
}

function resetRemoteCursorToBoard() {
  remoteFocusZone = 'board';
  remoteCursor = { r: -1, c: -1 };
  setRemoteFocusedEl(null);
  ensureValidRemoteCursor();
}

function ensureValidRemoteCursor() {
  if (!inGame || !grid || !grid.length) return;
  if (isTileCellOccupied(remoteCursor.r, remoteCursor.c)) return;
  // 从原位置附近螺旋/曼哈顿距离找最近的非空格
  const sr = (remoteCursor.r >= 1 && remoteCursor.r <= rows) ? remoteCursor.r : 1;
  const sc = (remoteCursor.c >= 1 && remoteCursor.c <= cols) ? remoteCursor.c : 1;
  let best = null;
  let bestD = Infinity;
  for (let r = 1; r <= rows; r++) {
    for (let c = 1; c <= cols; c++) {
      if (isTileCellOccupied(r, c)) {
        const d = Math.abs(r - sr) * 1.1 + Math.abs(c - sc);
        if (d < bestD) { bestD = d; best = { r, c }; }
      }
    }
  }
  remoteCursor = best || { r: -1, c: -1 };
  lastFxRenderT = 0;
}

function getVisibleSkillButtons() {
  const res = [];
  for (let i = 0; i < SKILL_KEYS.length; i++) {
    const k = SKILL_KEYS[i];
    const btn = document.getElementById(`skill-btn-${k}`);
    if (btn && btn.style.display !== 'none') res.push({ key: k, btn });
  }
  return res;
}

function getVisibleLeftButtons() {
  return getVisibleButtons('#left-controls');
}

function enterRemoteZone(zone) {
  remoteFocusZone = zone;
  if (zone === 'board') {
    setRemoteFocusedEl(null);
    ensureValidRemoteCursor();
  } else if (zone === 'right') {
    const list = getVisibleSkillButtons();
    if (!list.length) { enterRemoteZone('board'); return; }
    remoteSkillIdx = Math.max(0, Math.min(list.length - 1, remoteSkillIdx));
    setRemoteFocusedEl(list[remoteSkillIdx].btn);
  } else if (zone === 'left') {
    const list = getVisibleLeftButtons();
    if (!list.length) { enterRemoteZone('board'); return; }
    remoteLeftIdx = Math.max(0, Math.min(list.length - 1, remoteLeftIdx));
    setRemoteFocusedEl(list[remoteLeftIdx]);
  }
  lastFxRenderT = 0;
}

// 棋盘移动：严格限制在棋盘内，空格跳过，到达右/左边缘则环绕跳到对侧边缘
function moveRemoteOnBoard(dir) {
  ensureValidRemoteCursor();
  const r = remoteCursor.r, c = remoteCursor.c;
  if (r < 1 || c < 1) return;

  if (dir === 'right') {
    for (let cc = c + 1; cc <= cols; cc++) {
      if (isTileCellOccupied(r, cc)) { remoteCursor = { r, c: cc }; lastFxRenderT = 0; return; }
    }
    for (let cc = c + 1; cc <= cols; cc++) {
      let bestR = -1, bestDist = Infinity;
      for (let rr = 1; rr <= rows; rr++) {
        if (isTileCellOccupied(rr, cc) && Math.abs(rr - r) < bestDist) {
          bestDist = Math.abs(rr - r); bestR = rr;
        }
      }
      if (bestR !== -1) { remoteCursor = { r: bestR, c: cc }; lastFxRenderT = 0; return; }
    }
    // 到达最右边缘 -> 环绕跳到最左边缘（优先同行）
    for (let cc = 1; cc <= c; cc++) {
      if (isTileCellOccupied(r, cc)) { remoteCursor = { r, c: cc }; lastFxRenderT = 0; return; }
    }
    for (let cc = 1; cc <= cols; cc++) {
      let bestR = -1, bestDist = Infinity;
      for (let rr = 1; rr <= rows; rr++) {
        if (isTileCellOccupied(rr, cc) && Math.abs(rr - r) < bestDist) {
          bestDist = Math.abs(rr - r); bestR = rr;
        }
      }
      if (bestR !== -1) { remoteCursor = { r: bestR, c: cc }; lastFxRenderT = 0; return; }
    }
  } else if (dir === 'left') {
    for (let cc = c - 1; cc >= 1; cc--) {
      if (isTileCellOccupied(r, cc)) { remoteCursor = { r, c: cc }; lastFxRenderT = 0; return; }
    }
    for (let cc = c - 1; cc >= 1; cc--) {
      let bestR = -1, bestDist = Infinity;
      for (let rr = 1; rr <= rows; rr++) {
        if (isTileCellOccupied(rr, cc) && Math.abs(rr - r) < bestDist) {
          bestDist = Math.abs(rr - r); bestR = rr;
        }
      }
      if (bestR !== -1) { remoteCursor = { r: bestR, c: cc }; lastFxRenderT = 0; return; }
    }
    // 到达最左边缘 -> 环绕跳到最右边缘（优先同行）
    for (let cc = cols; cc >= c; cc--) {
      if (isTileCellOccupied(r, cc)) { remoteCursor = { r, c: cc }; lastFxRenderT = 0; return; }
    }
    for (let cc = cols; cc >= 1; cc--) {
      let bestR = -1, bestDist = Infinity;
      for (let rr = 1; rr <= rows; rr++) {
        if (isTileCellOccupied(rr, cc) && Math.abs(rr - r) < bestDist) {
          bestDist = Math.abs(rr - r); bestR = rr;
        }
      }
      if (bestR !== -1) { remoteCursor = { r: bestR, c: cc }; lastFxRenderT = 0; return; }
    }
  } else if (dir === 'down') {
    for (let rr = r + 1; rr <= rows; rr++) {
      if (isTileCellOccupied(rr, c)) { remoteCursor = { r: rr, c }; lastFxRenderT = 0; return; }
    }
    for (let rr = r + 1; rr <= rows; rr++) {
      let bestC = -1, bestDist = Infinity;
      for (let cc = 1; cc <= cols; cc++) {
        if (isTileCellOccupied(rr, cc) && Math.abs(cc - c) < bestDist) {
          bestDist = Math.abs(cc - c); bestC = cc;
        }
      }
      if (bestC !== -1) { remoteCursor = { r: rr, c: bestC }; lastFxRenderT = 0; return; }
    }
    // 到达最下边缘 -> 环绕跳到最上边缘（优先同列）
    for (let rr = 1; rr <= r; rr++) {
      if (isTileCellOccupied(rr, c)) { remoteCursor = { r: rr, c }; lastFxRenderT = 0; return; }
    }
    for (let rr = 1; rr <= rows; rr++) {
      let bestC = -1, bestDist = Infinity;
      for (let cc = 1; cc <= cols; cc++) {
        if (isTileCellOccupied(rr, cc) && Math.abs(cc - c) < bestDist) {
          bestDist = Math.abs(cc - c); bestC = cc;
        }
      }
      if (bestC !== -1) { remoteCursor = { r: rr, c: bestC }; lastFxRenderT = 0; return; }
    }
  } else if (dir === 'up') {
    for (let rr = r - 1; rr >= 1; rr--) {
      if (isTileCellOccupied(rr, c)) { remoteCursor = { r: rr, c }; lastFxRenderT = 0; return; }
    }
    for (let rr = r - 1; rr >= 1; rr--) {
      let bestC = -1, bestDist = Infinity;
      for (let cc = 1; cc <= cols; cc++) {
        if (isTileCellOccupied(rr, cc) && Math.abs(cc - c) < bestDist) {
          bestDist = Math.abs(cc - c); bestC = cc;
        }
      }
      if (bestC !== -1) { remoteCursor = { r: rr, c: bestC }; lastFxRenderT = 0; return; }
    }
    // 到达最上边缘 -> 环绕跳到最下边缘（优先同列）
    for (let rr = rows; rr >= r; rr--) {
      if (isTileCellOccupied(rr, c)) { remoteCursor = { r: rr, c }; lastFxRenderT = 0; return; }
    }
    for (let rr = rows; rr >= 1; rr--) {
      let bestC = -1, bestDist = Infinity;
      for (let cc = 1; cc <= cols; cc++) {
        if (isTileCellOccupied(rr, cc) && Math.abs(cc - c) < bestDist) {
          bestDist = Math.abs(cc - c); bestC = cc;
        }
      }
      if (bestC !== -1) { remoteCursor = { r: rr, c: bestC }; lastFxRenderT = 0; return; }
    }
  }
}

window.onRemoteKey = function(key, isRepeat) {
  remoteActive = true;
  p2LastActiveAt = Date.now();
  document.body.classList.add('remote-mode');
  if (typeof ensureAudioCtx === 'function') ensureAudioCtx();

  // 1. 已打开弹窗处理
  const openModal = getActiveModalScope(null);
  if (openModal) {
    if (key === 'back') {
      if (isCoopBothActive()) return;
      if (openModal.id === 'modal-rank') { playSFX('exit'); closeModal('modal-rank'); return; }
      if (openModal.id === 'modal-update') {
        if (typeof otaState !== 'undefined' && (otaState === 'downloading' || otaState === 'verifying')) return;
        playSFX('exit'); closeOtaModal(); return;
      }
      const cancelBtn = document.getElementById('msg-cancel');
      if (cancelBtn && cancelBtn.style.display !== 'none') { playSFX('exit'); closeMsgCancel(); }
      else { closeMsgOk(); }
      return;
    }
    const modalBtns = Array.from(openModal.querySelectorAll('button')).filter(b => {
      const st = window.getComputedStyle(b);
      return st.display !== 'none' && !b.disabled;
    });
    if (openModal.id === 'modal-rank' && (key === 'up' || key === 'down')) {
      const rl = document.getElementById('rank-list');
      if (rl) rl.scrollTop += (key === 'down' ? 60 : -60);
    }
    if (!modalBtns.length) return;
    if (!remoteFocusedEl || modalBtns.indexOf(remoteFocusedEl) === -1) {
      setRemoteFocusedEl(modalBtns[0]);
      if (key === 'ok') triggerButtonOnce(modalBtns[0]);
      return;
    }
    if (key === 'ok') {
      triggerButtonOnce(remoteFocusedEl);
      setTimeout(() => {
        if (inGame && !paused && !getActiveModalScope(null)) enterRemoteZone('board');
      }, 20);
    } else if (key === 'left' || key === 'right' || key === 'up' || key === 'down') {
      moveTitleFocus(key);
    }
    return;
  }

  // 2. 标题画面导航
  if (!inGame) {
    const titleBtns = getVisibleButtons('#title-screen');
    if (!titleBtns.length) return;
    if (key === 'back') {
      if (isCoopBothActive()) return;
      playSFX('exit');
      showMessage('退出游戏', '确定要退出连连看电视版吗？', '退出', () => exitApplication(), true, null, '取消');
      return;
    }
    if (key === 'menu') {
      const otaBtn = document.getElementById('btn-ota-update');
      const startBtn = document.querySelector('#title-screen .big-start');
      const target = (otaBtn && otaBtn.style.display !== 'none' && remoteFocusedEl !== otaBtn) ? otaBtn : startBtn;
      if (target) setRemoteFocusedEl(target);
      return;
    }
    if (!remoteFocusedEl || titleBtns.indexOf(remoteFocusedEl) === -1) {
      const startBtn = document.querySelector('#title-screen .big-start') || titleBtns[0];
      setRemoteFocusedEl(startBtn);
      return;
    }
    if (key === 'ok') {
      triggerButtonOnce(remoteFocusedEl);
      if (inGame) enterRemoteZone('board');
    } else if (key === 'left' || key === 'right' || key === 'up' || key === 'down') {
      setRemoteFocusedEl(findNextBtnSpatial(titleBtns, remoteFocusedEl, key));
    }
    return;
  }

  // 3. 游戏局内：三键各司其职（方向键=棋盘，菜单键=技能栏循环，返回键=左侧菜单栏循环）
  if (paused || gameOver) return;

  // 菜单键：只在右侧技能栏内循环移动，不跳回棋盘
  if (key === 'menu') {
    const skillList = getVisibleSkillButtons();
    if (!skillList.length) return;
    if (remoteFocusZone !== 'right') {
      remoteSkillIdx = 0;
    } else {
      remoteSkillIdx = (remoteSkillIdx + 1) % skillList.length;
    }
    enterRemoteZone('right');
    return;
  }

  // 返回键：炸弹瞄准中优先取消炸弹；否则只在左侧菜单栏内循环（双人同在时禁用）
  if (key === 'back') {
    if (bombModeP2) {
      setBombMode(false, 'p2');
      showToast('已取消炸弹瞄准', 'p2');
      return;
    }
    if (isCoopBothActive()) return;
    const leftList = getVisibleLeftButtons();
    if (!leftList.length) return;
    if (remoteFocusZone !== 'left') {
      remoteLeftIdx = 0;
    } else {
      remoteLeftIdx = (remoteLeftIdx + 1) % leftList.length;
    }
    enterRemoteZone('left');
    return;
  }

  // 方向键：无论当前焦点在技能栏还是菜单栏，按方向键立刻回到棋盘移动
  if (key === 'up' || key === 'down' || key === 'left' || key === 'right') {
    if (introLock || activeSkillAnim) return;
    if (remoteFocusZone !== 'board') {
      enterRemoteZone('board');
    }
    moveRemoteOnBoard(key);
    return;
  }

  // 确认键：执行当前所在区域的高亮目标
  if (key === 'ok') {
    if (remoteFocusZone === 'right') {
      const skillList = getVisibleSkillButtons();
      const item = skillList[remoteSkillIdx];
      if (!item) { enterRemoteZone('board'); return; }
      const ok = useSkillByKey(item.key, 'p2');
      if (ok) enterRemoteZone('board');
      return;
    }
    if (remoteFocusZone === 'left') {
      const leftList = getVisibleLeftButtons();
      const btn = leftList[remoteLeftIdx];
      if (btn) triggerButtonOnce(btn);
      if (!paused && !getActiveModalScope(null)) enterRemoteZone('board');
      return;
    }
    if (introLock || activeSkillAnim) return;
    ensureValidRemoteCursor();
    if (remoteCursor.r >= 1 && remoteCursor.c >= 1) {
      handleTileClick(remoteCursor.r, remoteCursor.c, 'p2');
    }
  }
};