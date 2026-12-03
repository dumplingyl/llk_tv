// ================= 安卓电视鼠标直通 + 平板触屏精准响应 =================
// 注：电视鼠标右半屏兜底阈值请勿随意改动；触屏设备优先走 touchstart 精准坐标
let lastJsInputAt = 0;
let lastNativeTriggerAt = 0;
let lastNativeCanvasAt = 0;
let touchActive = false;
let lastTouchEndAt = 0;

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

// 通过视觉坐标兜底命中按钮（应对 WebView elementFromPoint 偏移或右半屏失灵）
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

// 确保单次按压只触发一次按钮 onclick（防止 mousedown + click + 原生补发重复执行）
function triggerButtonOnce(btn, evt) {
  if (!btn || btn.disabled || typeof btn.onclick !== 'function') return;
  const now = Date.now();
  if (btn._lastTriggeredAt && (now - btn._lastTriggeredAt < 260)) return;
  btn._lastTriggeredAt = now;
  btn._downAt = now;
  btn.onclick.call(btn, evt);
}

// 当有弹窗打开时，锁定操作范围在弹窗内部，防止穿透点击背景按钮
function getActiveModalScope(targetEl) {
  const openModals = document.querySelectorAll('.modal-mask.show');
  if (openModals.length === 0) return null;
  const hitModal = (targetEl && targetEl.closest) ? targetEl.closest('.modal-mask.show') : null;
  return hitModal || openModals[openModals.length - 1];
}

// 平板触屏：在 touchstart 瞬间直接用精准 clientX/clientY 处理，不走带延迟的 onNativePress
document.addEventListener('touchstart', (e) => {
  lastJsInputAt = Date.now();
  touchActive = true;
  if (!e.changedTouches || e.changedTouches.length === 0) return;
  if (e.touches && e.touches.length > 1) return; // 忽略多指误触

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

// 接收 MainActivity.java 传来的原生比例坐标（专用于电视鼠标右半屏兜底）
window.onNativePress = function(kind, rx, ry) {
  const now0 = Date.now();
  if (now0 - lastNativeTriggerAt < 150) return;
  lastNativeTriggerAt = now0;
  setTimeout(() => {
    if (touchActive || (Date.now() - lastTouchEndAt < 450)) return;
    if (Date.now() - lastJsInputAt > 95) {
      lastJsInputAt = Date.now();
      const cx = rx * window.innerWidth;
      const cy = ry * window.innerHeight;
      const el = document.elementFromPoint(cx, cy);

      const modalScope = getActiveModalScope(el);
      if (modalScope) {
        let btn = findButton(el);
        if (!btn) btn = findVisibleButtonByPos(cx, cy);
        if (btn && modalScope.contains(btn)) {
          triggerButtonOnce(btn);
        }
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

// 全局捕获 mousedown，加速鼠标按钮响应并屏蔽弹窗外点击
document.addEventListener('mousedown', (e) => {
  if (touchActive || (Date.now() - lastTouchEndAt < 450)) {
    if (!isInteractiveScrollOrSelect(e.target)) {
      e.stopImmediatePropagation();
      e.preventDefault();
    }
    return;
  }
  lastJsInputAt = Date.now();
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

// 全局捕获 click，拦截已被 mousedown 或原生直通处理过的重复点击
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

// ================= 棋盘画布点击与鼠标悬停 =================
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
  handleTileClick(r, c);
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