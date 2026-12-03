// ================= HUD、浮条提示、弹窗与暂停 =================
function updateHUD() {
  document.getElementById('ui-diff').textContent = DIFFICULTIES[diffIdx].roman;
  document.getElementById('ui-level').textContent = level;
  document.getElementById('ui-gamemode').textContent = (gameMode === 'infinite') ? '无限模式' : '经典模式';
  document.getElementById('ui-score').textContent = score;

  const pct = maxTime === 0 ? 100 : Math.max(0, Math.min(100, (timeLeft / maxTime) * 100));
  setTimerBarPct(pct);
}

let toastTimerP1 = null;
let toastTimerP2 = null;
function showToast(msg, player = 'p1') {
  if (player === 'p2') {
    const el2 = document.getElementById('toast-p2');
    if (!el2) return;
    el2.textContent = msg;
    el2.style.display = 'block';
    clearTimeout(toastTimerP2);
    toastTimerP2 = setTimeout(() => { el2.style.display = 'none'; }, 2500);
    return;
  }

  const el = document.getElementById('toast');
  if (!el) return;
  el.textContent = msg;
  el.style.display = 'block';
  clearTimeout(toastTimerP1);
  toastTimerP1 = setTimeout(() => { el.style.display = 'none'; }, 2500);
}

let msgOkCb = null, msgCancelCb = null;
function showMessage(title, body, okText, okCb = null, showCancel = false, cancelCb = null, cancelText = '取消') {
  document.getElementById('msg-title').textContent = title;
  document.getElementById('msg-body').innerHTML = body;
  document.getElementById('msg-ok').textContent = okText;
  const cBtn = document.getElementById('msg-cancel');
  cBtn.style.display = showCancel ? 'inline-flex' : 'none';
  cBtn.textContent = cancelText;
  msgOkCb = okCb;
  msgCancelCb = cancelCb;
  document.getElementById('modal-msg').classList.add('show');
}
function closeMsgOk() { closeModal('modal-msg'); if (msgOkCb) { const fn = msgOkCb; msgOkCb = null; fn(); } }
function closeMsgCancel() { closeModal('modal-msg'); if (msgCancelCb) { const fn = msgCancelCb; msgCancelCb = null; fn(); } }
function closeModal(id) { document.getElementById(id).classList.remove('show'); }

function togglePause() {
  if (gameOver) return;
  paused = !paused;
  setBombMode(false, 'all');
  lastStaticKey = '';
  renderStaticBoard();
  clearFxLayer();
  if (paused) {
    stopSynthBgm();
    showMessage('游戏暂停', '时间已暂停，牌面已隐藏。', '继续游戏', () => {
      paused = false;
      lastStaticKey = '';
      renderStaticBoard();
      if (bgmEnabled && inGame && !gameOver) startSynthBgm(currentBgmId);
    });
  }
}

// ================= 技能解锁、上限与 UI 刷新 =================
function calcSkillCap() {
  const cleared = (gameMode === 'infinite') ? Math.max(0, level - 1) : level;
  return Math.min(9, 3 + Math.floor(cleared / 2));
}

function isSkillUnlocked(key) {
  if (gameMode === 'infinite') return true;
  if (key === 'undo' || key === 'eye') return true;
  if (key === 'shuffle') return level >= 1;
  if (key === 'match') return level >= 3;
  if (key === 'bomb') return level >= 5;
  return false;
}

function updateSkillUI() {
  skillCap = calcSkillCap();
  SKILL_KEYS.forEach(k => {
    const btn = document.getElementById(`skill-btn-${k}`);
    const badge = document.getElementById(`skill-badge-${k}`);
    if (!btn || !badge) return;
    const unlocked = isSkillUnlocked(k);
    btn.style.display = unlocked ? 'flex' : 'none';
    if (!unlocked) return;

    const count = skills[k] || 0;
    const price = SKILL_META[k].price;
    if (count > 0) {
      btn.classList.remove('buy-mode');
      btn.disabled = false;
      badge.textContent = count;
    } else {
      btn.classList.add('buy-mode');
      badge.textContent = `${price}分`;
      btn.disabled = (score < price);
    }
  });
}

// ================= 技能释放逻辑 =================
function consumeSkillOrBuy(key) {
  const count = skills[key] || 0;
  if (count > 0) {
    skills[key]--;
    updateSkillUI();
    return { paid: false, cost: 0 };
  }
  const price = SKILL_META[key].price;
  if (score >= price) {
    score -= price;
    updateHUD();
    updateSkillUI();
    return { paid: true, cost: price };
  }
  showToast(`${SKILL_META[key].name}次数不足，需 ${price} 分购买`);
  return null;
}

function useSkillByKey(key, player = 'p1') {
  if (key === 'undo') return useSkillUndo(player);
  if (key === 'eye') return useSkillEye(player);
  if (key === 'shuffle') return useSkillShuffle(player);
  if (key === 'match') return useSkillMatch(player);
  if (key === 'bomb') return useSkillBomb(player);
  return false;
}

function useSkillEye(player = 'p1') {
  if (paused || gameOver || linkAnimating || introLock || activeSkillAnim) return false;
  if (hintPair && grid[hintPair[0].r][hintPair[0].c] > 0 && grid[hintPair[1].r][hintPair[1].c] > 0) {
    showToast('当前已有透视高亮对', player);
    return true;
  }
  const pair = findAnyValidPair();
  if (!pair) { showToast('当前暂无可消方块', player); return false; }

  const res = consumeSkillOrBuy('eye', player);
  if (!res) return false;

  setBombMode(false, player);
  hintPair = pair;
  if (player === 'p2') selectedP2 = null;
  else selected = null;
  playSFX('hint');
  showToast(res.paid ? `消耗 ${res.cost} 分发动【透视之眼】！` : '透视之眼发动！已高亮一对可消方块', player);
  saveAutoProgress();
  return true;
}

function useSkillShuffle(player = 'p1') {
  if (paused || gameOver || linkAnimating || introLock || activeSkillAnim) return false;
  const res = consumeSkillOrBuy('shuffle', player);
  if (!res) return false;

  setBombMode(false, player);
  selected = null;
  selectedP2 = null;
  hintPair = null;
  initBoard(true);
  if (typeof ensureValidRemoteCursor === 'function') ensureValidRemoteCursor();
  playSFX('shuffle');
  lastStaticKey = '';
  renderStaticBoard();
  showToast(res.paid ? `消耗 ${res.cost} 分发动【妙手洗牌】！` : '妙手洗牌成功！已重排全部方块', player);
  saveAutoProgress();
  return true;
}

function useSkillUndo(player = 'p1') {
  if (paused || gameOver || linkAnimating || introLock || activeSkillAnim) return false;
  if (undoStack.length === 0) {
    playSFX('bad');
    showToast('已回到本关最初状态，无需消耗', player);
    return false;
  }
  const res = consumeSkillOrBuy('undo', player);
  if (!res) return false;

  setBombMode(false, player);
  const prev = undoStack.pop();
  grid = prev.grid;
  specialGrid = prev.specialGrid;
  score = Math.max(0, prev.score - res.cost);
  combo = prev.combo;

  const currentUndoCount = skills.undo;
  if (prev.skills) {
    skills = { ...prev.skills, undo: currentUndoCount };
  }
  selected = null;
  selectedP2 = null;
  hintPair = null;
  if (typeof ensureValidRemoteCursor === 'function') ensureValidRemoteCursor();
  playSFX('undo');
  updateHUD();
  updateSkillUI();
  lastStaticKey = '';
  renderStaticBoard();
  showToast(res.paid ? `消耗 ${res.cost} 分发动【时光倒流】！` : '时光倒流成功！已回退一步', player);
  saveAutoProgress();
  return true;
}

function useSkillMatch(player = 'p1') {
  if (paused || gameOver || linkAnimating || introLock || activeSkillAnim) return false;
  const pair = findAnyValidPair();
  if (!pair) { showToast('当前暂无可消方块', player); return false; }

  const undoSnap = {
    grid: grid.map(row => row.slice()),
    specialGrid: specialGrid.map(row => row.slice()),
    score, combo,
    skills: { ...skills }
  };

  const res = consumeSkillOrBuy('match', player);
  if (!res) return false;

  setBombMode(false, player);
  playSFX('magic');

  const p1 = pair[0], p2 = pair[1];
  const realPath = findPath(p1.r, p1.c, p2.r, p2.c);
  linkPath = realPath || [{ r: p1.r, c: p1.c }, { r: p2.r, c: p2.c }];
  if (hintPair) hintPair = null;

  activeSkillAnim = {
    type: 'match',
    player,
    startT: performance.now(),
    duration: 900,
    p1, p2,
    undoSnap
  };
  showToast(res.paid ? `消耗 ${res.cost} 分发动【神奇魔棒】！` : '神奇魔棒发动！已自动消除一对方块', player);
  return true;
}

function useSkillBomb(player = 'p1') {
  if (paused || gameOver || linkAnimating || introLock || activeSkillAnim) return false;
  if ((skills.bomb || 0) <= 0 && score < SKILL_META.bomb.price) {
    showToast(`幸运炸弹次数不足，需 ${SKILL_META.bomb.price} 分购买`, player);
    return false;
  }
  const cur = (player === 'p2') ? bombModeP2 : bombModeP1;
  setBombMode(!cur, player);
  const nowOn = (player === 'p2') ? bombModeP2 : bombModeP1;
  if (nowOn) {
    const needBuy = (skills.bomb || 0) <= 0;
    showToast(needBuy ? `炸弹就绪（引爆扣 ${SKILL_META.bomb.price} 分）！请选目标` : '炸弹就绪！请选目标方块或石块引爆', player);
  }
  return true;
}

function executeBombAt(r, c, player = 'p1') {
  setBombMode(false, player);

  const undoSnap = {
    grid: grid.map(row => row.slice()),
    specialGrid: specialGrid.map(row => row.slice()),
    score, combo,
    skills: { ...skills }
  };

  const res = consumeSkillOrBuy('bomb', player);
  if (!res) return;

  const isStone = specialGrid[r][c] === 3;
  const targetVal = grid[r][c];
  playSFX('bomb');

  const targets = [];
  if (isStone) {
    targets.push({ r, c });
  } else {
    for (let rr = 1; rr <= rows; rr++) {
      for (let cc = 1; cc <= cols; cc++) {
        if (specialGrid[rr][cc] !== 3 && grid[rr][cc] === targetVal) targets.push({ r: rr, c: cc });
      }
    }
  }

  hintPair = null;
  if (player === 'p2') selectedP2 = null;
  else selected = null;
  activeSkillAnim = {
    type: 'bomb',
    player,
    startT: performance.now(),
    duration: 900,
    targets,
    isStone,
    shattered: false,
    undoSnap
  };
  showToast(`轰！引爆 ${targets.length} 个${isStone ? '障碍石块' : '方块'}`, player);
}

// ================= 游戏主流程：开局、点击消块、计分与过关结算 =================
function startNewGame() {
  level = (gameMode === 'infinite') ? 1 : 0;
  score = 0;
  skillCap = 3;
  if (gameMode === 'infinite') {
    skills = { eye: 3, shuffle: 2, undo: 2, match: 1, bomb: 1 };
  } else {
    skills = { undo: 2, eye: 3, shuffle: 0, match: 0, bomb: 0 };
  }
  gameOver = false;
  paused = false;
  startLevel();
}

function startLevel() {
  shiftAnimToken++;
  activeShiftTiles = null;
  activeSkillAnim = null;

  const prevCap = skillCap;
  skillCap = calcSkillCap();

  if (gameMode === 'classic') {
    maxTime = CLASSIC_TIME_OPTS[timeOptionIdx] || 0;
    timeLeft = maxTime;
    if (level === 1 && skills.shuffle === 0) skills.shuffle = 2;
    if (level === 3 && skills.match === 0) skills.match = 1;
    if (level === 5 && skills.bomb === 0) skills.bomb = 1;
  } else {
    const prof = getInfiniteLevelProfile(level);
    maxTime = prof.levelTime;
    timeLeft = maxTime;
  }

  setBombMode(false, 'all');
  combo = 0;
  maxLevelCombo = 0;
  undoStack = [];
  selected = null; selectedP2 = null; hintPair = null; linkPath = null; linkAnimating = false;
  pendingTileClickP1 = null; pendingTileClickP2 = null;
  particles = []; floatingTexts = [];

  loadLevelBg(level);
  initBoard(false);
  if (typeof resetRemoteCursorToBoard === 'function') resetRemoteCursorToBoard();
  resizeCanvas();
  updateHUD();
  updateSkillUI();
  pickRandomBgmForLevel();
  saveAutoProgress();

  triggerLevelIntro(skillCap > prevCap);
  syncDebugSelectors();
}

let introBannerTimer = null;
function triggerLevelIntro(capRaised = false) {
  introLock = true;
  introStartT = performance.now();

  let titleStr = `第 ${level} 关`;
  let descStr = '';
  let extraTip = '';

  if (gameMode === 'classic') {
    descStr = `模式：${LEVEL_MODES[level]}`;
    if (level === 1) extraTip = ' · 【妙手洗牌】技能已解锁！';
    else if (level === 2) extraTip = ' · ★【金色幸运牌】首次登场！';
    else if (level === 3) extraTip = ' · 【神奇魔棒】技能已解锁！';
    else if (level === 4) extraTip = ' · 【神秘礼盒牌】首次登场！';
    else if (level === 5) extraTip = ' · 【幸运炸弹】技能已解锁！';
    else if (level === 6 && diffIdx >= 1) extraTip = ' · 【障碍石块牌】首次登场！';
    else if (level === 9 && diffIdx >= 2) extraTip = ' · 【障碍石块牌】增至 4 个！';
  } else {
    const prof = getInfiniteLevelProfile(level);
    const formName = INF_FORMATIONS[prof.formIdx].name;
    const shiftName = LEVEL_MODES[prof.shiftMode];
    let waveTag = '';
    if (prof.isGoldenWave) waveTag = ' · ★黄金福利局';
    else if (prof.isMilestone) waveTag = ' · ★里程碑关卡';
    descStr = `${formName} · ${shiftName}${waveTag}`;
  }

  if (capRaised) extraTip += ` · 技能上限升至 ${skillCap} 次`;

  const banner = document.getElementById('intro-banner');
  document.getElementById('intro-title').textContent = titleStr;
  document.getElementById('intro-desc').textContent = descStr + extraTip;
  banner.classList.add('show');

  clearTimeout(introBannerTimer);
  setTimeout(() => { introLock = false; }, 1050);
  introBannerTimer = setTimeout(() => {
    banner.classList.remove('show');
  }, 2500);
}

// 累加分数并生成逐行上浮渐隐飘字（1P 金/天蓝，2P 霓虹樱桃粉）
function addScore(pts, x, y, subLines = [], player = 'p1') {
  score += pts;
  const isP2 = (player === 'p2');
  const mainCol = isP2 ? '#ff7ae5' : ((gameMode === 'infinite') ? '#7dd3fc' : '#edd168');
  const lineGap = 30;
  const maxStartY = Math.max(30, fxCanvasEl.height - 14 - subLines.length * lineGap);
  const baseY = Math.max(30, Math.min(maxStartY, y));

  floatingTexts.push({
    x, y: baseY, text: `+${pts}`, color: mainCol,
    alpha: 1, vy: -1.05, wait: 0, delay: 16, isMain: true
  });

  for (let i = 0; i < subLines.length; i++) {
    const item = subLines[i];
    floatingTexts.push({
      x,
      y: baseY + (i + 1) * lineGap,
      text: item.text,
      color: isP2 ? '#67e8f9' : item.color,
      alpha: 1,
      vy: -1.05,
      wait: (i + 1) * 12,
      delay: 24,
      isMain: false
    });
  }
}

function revalidateSelectionsAndCursor() {
  if (selected && (!grid[selected.r] || grid[selected.r][selected.c] === 0 ||
      (selected.val && grid[selected.r][selected.c] !== selected.val))) {
    selected = null;
  }
  if (selectedP2 && (!grid[selectedP2.r] || grid[selectedP2.r][selectedP2.c] === 0 ||
      (selectedP2.val && grid[selectedP2.r][selectedP2.c] !== selectedP2.val))) {
    selectedP2 = null;
  }
  if (typeof ensureValidRemoteCursor === 'function') ensureValidRemoteCursor();
}

function spawnBurstParticles(cx, cy, color = '#ffea00') {
  for (let i = 0; i < 8; i++) {
    const a = Math.random() * Math.PI * 2;
    const spd = 1.4 + Math.random() * 3.0;
    particles.push({
      x: cx, y: cy, vx: Math.cos(a) * spd, vy: Math.sin(a) * spd,
      color, alpha: 1, size: 2.5 + Math.random() * 3.0
    });
  }
}

// 处理玩家点击棋盘格（player = 'p1' 鼠标触屏 | 'p2' 遥控器，互不影响）
function handleTileClick(r, c, player = 'p1') {
  if (paused || gameOver || introLock || activeSkillAnim) return;
  if (r < 1 || r > rows || c < 1 || c > cols || grid[r][c] === 0) return;

  const isP2 = (player === 'p2');
  const isBomb = isP2 ? bombModeP2 : bombModeP1;

  if (linkAnimating) {
    if (!isBomb && specialGrid[r][c] !== 3) {
      if (isP2) pendingTileClickP2 = { r, c };
      else pendingTileClickP1 = { r, c };
    }
    return;
  }

  if (isBomb) { executeBombAt(r, c, player); return; }

  if (specialGrid[r][c] === 3) {
    playSFX('bad');
    showToast('障碍石块无法直接消除，可用【幸运炸弹】炸碎', player);
    return;
  }

  let curSel = isP2 ? selectedP2 : selected;
  if (curSel && (!grid[curSel.r] || grid[curSel.r][curSel.c] === 0 ||
      (curSel.val && grid[curSel.r][curSel.c] !== curSel.val))) {
    curSel = null;
    if (isP2) selectedP2 = null; else selected = null;
  }

  const setSel = (v) => {
    if (isP2) selectedP2 = v;
    else selected = v;
    lastStaticKey = '';
  };

  if (!curSel) {
    setSel({ r, c, val: grid[r][c] });
    playSFX('select');
    return;
  }
  if (curSel.r === r && curSel.c === c) {
    setSel(null);
    return;
  }

  const sameIcon = grid[curSel.r][curSel.c] === grid[r][c];
  const path = findPath(curSel.r, curSel.c, r, c);
  if (path) {
    const now = performance.now();
    if (now - lastMatchTime <= 3500) combo++;
    else combo = 1;
    lastMatchTime = now;
    maxLevelCombo = Math.max(maxLevelCombo, combo);

    playSFX('match');
    if (combo >= 5) showToast(`★ 干得漂亮！连击 ×${combo}`, player);

    if (hintPair) {
      const p1 = curSel, p2 = { r, c };
      const matchHint =
        (hintPair[0].r === p1.r && hintPair[0].c === p1.c) ||
        (hintPair[0].r === p2.r && hintPair[0].c === p2.c) ||
        (hintPair[1].r === p1.r && hintPair[1].c === p1.c) ||
        (hintPair[1].r === p2.r && hintPair[1].c === p2.c);
      if (matchHint) hintPair = null;
    }

    const p1 = curSel, p2 = { r, c };
    setSel(null);
    if (isP2) pendingTileClickP2 = null;
    else pendingTileClickP1 = null;
    linkPath = path;
    linkAnimating = true;

    const x1 = offsetX + (p1.c - 0.5) * tileW, y1 = offsetY + (p1.r - 0.5) * tileH;
    const x2 = offsetX + (p2.c - 0.5) * tileW, y2 = offsetY + (p2.r - 0.5) * tileH;
    const burstColor = isP2 ? '#67e8f9' : '#ffea00';
    spawnBurstParticles(x1, y1, burstColor);
    spawnBurstParticles(x2, y2, burstColor);

    setTimeout(() => {
      if (!inGame || gameOver) {
        linkPath = null; linkAnimating = false;
        pendingTileClickP1 = null; pendingTileClickP2 = null;
        return;
      }

      undoStack.push({
        grid: grid.map(row => row.slice()),
        specialGrid: specialGrid.map(row => row.slice()),
        score, combo,
        skills: { ...skills }
      });

      const lvFactor = (gameMode === 'infinite') ? (1 + level * 0.4) : (level + 1);
      const baseGain = 10 * lvFactor + 10;
      let multiplier = 1 + (combo - 1) * 0.2;

      const subLines = [];
      if (combo > 1) {
        subLines.push({
          text: `连击 ×${combo}`,
          color: (gameMode === 'infinite') ? '#6ed6ce' : '#7ae0a5'
        });
      }

      const turns = Math.max(0, path.length - 2);
      if (turns === 1) {
        multiplier *= 1.2;
        subLines.push({ text: '一折 +20%', color: '#93c5fd' });
      } else if (turns >= 2) {
        multiplier *= 1.5;
        subLines.push({ text: '二折 +50%', color: '#67e8f9' });
      }

      if (specialGrid[p1.r][p1.c] === 1 || specialGrid[p2.r][p2.c] === 1) {
        multiplier *= 3;
        subLines.push({ text: '金色 3倍', color: '#f5be41' });
        if (maxTime > 0) timeLeft = Math.min(maxTime, timeLeft + 5);
      }
      if (specialGrid[p1.r][p1.c] === 2 || specialGrid[p2.r][p2.c] === 2) {
        triggerGiftBoxReward(player);
      }

      const totalGain = Math.round(baseGain * multiplier);
      addScore(totalGain, x2, y2 - 12, subLines, player);

      grid[p1.r][p1.c] = 0; specialGrid[p1.r][p1.c] = 0;
      grid[p2.r][p2.c] = 0; specialGrid[p2.r][p2.c] = 0;
      linkPath = null;
      if (maxTime > 0) timeLeft = Math.min(maxTime, timeLeft + 2);
      updateHUD();
      updateSkillUI();

      if (countRemaining() === 0) {
        pendingTileClickP1 = null;
        pendingTileClickP2 = null;
        linkAnimating = false;
        onLevelClear();
      } else {
        runShiftWithAnimation(currentShiftMode, () => {
          linkAnimating = false;
          if (hintPair && (grid[hintPair[0].r][hintPair[0].c] === 0 || grid[hintPair[1].r][hintPair[1].c] === 0 ||
              grid[hintPair[0].r][hintPair[0].c] !== grid[hintPair[1].r][hintPair[1].c])) {
            hintPair = null;
          }
          checkDeadlock();
          revalidateSelectionsAndCursor();
          updateHUD();
          updateSkillUI();
          saveAutoProgress();
          if (pendingTileClickP1 && !paused && !gameOver && !introLock && !activeSkillAnim) {
            const pt1 = pendingTileClickP1; pendingTileClickP1 = null;
            handleTileClick(pt1.r, pt1.c, 'p1');
          } else {
            pendingTileClickP1 = null;
          }
          if (pendingTileClickP2 && !paused && !gameOver && !introLock && !activeSkillAnim) {
            const pt2 = pendingTileClickP2; pendingTileClickP2 = null;
            handleTileClick(pt2.r, pt2.c, 'p2');
          } else {
            pendingTileClickP2 = null;
          }
        });
      }
    }, 145);
  } else {
    playSFX(sameIcon ? 'same_bad' : 'bad');
    setSel({ r, c, val: grid[r][c] });
  }
}

function triggerGiftBoxReward(player = 'p1') {
  const pool = ['skill', 'score'];
  if (maxTime > 0) pool.push('time');
  const g = pool[Math.floor(Math.random() * pool.length)];
  let txt = '';
  if (g === 'time') {
    timeLeft = Math.min(maxTime, timeLeft + 12);
    txt = '★ 礼盒奖励：时间 +12秒';
  } else if (g === 'skill') {
    const unlocked = SKILL_KEYS.filter(k => isSkillUnlocked(k));
    const s = unlocked[Math.floor(Math.random() * unlocked.length)] || 'eye';
    skills[s] = Math.min(skillCap, (skills[s] || 0) + 1);
    txt = `★ 礼盒奖励：${SKILL_META[s].name} +1`;
    updateSkillUI();
  } else {
    score += 300;
    txt = '★ 礼盒奖励：分数 +300';
  }
  showToast(txt, player);
  updateHUD();
  updateSkillUI();
}

function checkDeadlock() {
  if (findAnyValidPair()) return;
  initBoard(true);
  playSFX('shuffle');
  lastStaticKey = '';
  renderStaticBoard();
  showToast('当前已无解，系统自动免费洗牌！', 'system');
}

function onLevelClear() {
  let winSfx = 'win2';
  if (gameMode === 'classic') {
    if (level >= 10) winSfx = 'win3';
    else winSfx = (level % 2 === 1) ? 'win1' : 'win2';
  } else {
    if (level % 5 === 0) winSfx = 'win3';
    else winSfx = (level % 2 === 1) ? 'win1' : 'win2';
  }
  playSFX(winSfx);

  const lvScale = (gameMode === 'infinite') ? level : (level + 1);
  const clearBonus = lvScale * 200;
  const timeBonus = maxTime === 0 ? 100 * lvScale : Math.floor(timeLeft) * lvScale;
  score += clearBonus + timeBonus;

  let stars = 1;
  const timeRatio = maxTime > 0 ? (timeLeft / maxTime) : 0.6;
  if (timeRatio >= 0.35 || maxLevelCombo >= 3) stars = 2;
  if (timeRatio >= 0.55 && maxLevelCombo >= 4) stars = 3;

  let starStr = '★☆☆ 良好';
  let extraGift = '';
  if (stars === 2) starStr = '★★☆ 优秀';
  if (stars === 3) {
    starStr = '★★★ 完美！';
    const unlocked = SKILL_KEYS.filter(k => isSkillUnlocked(k));
    const rewardKey = unlocked[Math.floor(Math.random() * unlocked.length)] || 'eye';
    skills[rewardKey] = Math.min(skillCap, (skills[rewardKey] || 0) + 1);
    score += 200;
    extraGift = `<br><b style="color:#edd168">★ 3 星大礼包：${SKILL_META[rewardKey].name}+1、分数+200！</b>`;
  }

  if (gameMode === 'classic' && level >= 10) {
    updateSkillUI();
    saveRank(score, DIFFICULTIES[diffIdx].name, '经典-全部通关', 'classic');
    triggerGameOver(`恭喜通关全部 11 关！评星：${starStr}${extraGift}<br>最终总分：${score}`, true);
    return;
  }

  let supplyText = '';
  if (gameMode === 'classic') {
    const basicKey = (level % 2 === 0) ? 'eye' : 'shuffle';
    skills[basicKey] = Math.min(skillCap, (skills[basicKey] || 0) + 1);
    supplyText = `过关补给：${SKILL_META[basicKey].name} +1`;
    if (level === 0) supplyText += '（下关解锁【妙手洗牌】！）';
    else if (level === 2) supplyText += '（下关解锁【神奇魔棒】！）';
    else if (level === 4) supplyText += '（下关解锁【幸运炸弹】！）';
  } else {
    const prof = getInfiniteLevelProfile(level);
    if (prof.isMilestone) {
      const sKey = SKILL_KEYS[Math.floor(Math.random() * SKILL_KEYS.length)];
      skills[sKey] = Math.min(skillCap, (skills[sKey] || 0) + 1);
      score += 300;
      supplyText = `<b style="color:#7dd3fc">里程碑补给：${SKILL_META[sKey].name} +1、分数 +300！</b>`;
    } else {
      const bKey = (level % 2 === 1) ? 'eye' : 'shuffle';
      skills[bKey] = Math.min(skillCap, (skills[bKey] || 0) + 1);
      supplyText = `过关补给：${SKILL_META[bKey].name} +1`;
    }
  }

  updateSkillUI();
  updateHUD();
  paused = true;
  showMessage(
    `第 ${level} 关过关！`,
    `本关评级：<b style="color:#edd168;font-size:23px;">${starStr}</b>${extraGift}<br>` +
    `过关奖励 +${clearBonus}，时间加分 +${timeBonus}<br>${supplyText}`,
    '进入下一关',
    () => { level++; paused = false; startLevel(); }
  );
}

function triggerGameOver(reason, isWin = false) {
  gameOver = true;
  paused = true;
  setBombMode(false, 'all');
  clearAutoSave();
  if (!isWin) {
    playSFX('lose');
    const modeTag = gameMode === 'infinite' ? '无限' : '经典';
    saveRank(score, DIFFICULTIES[diffIdx].name, `${modeTag}-第${level}关`, gameMode);
  }
  updateHUD();
  showMessage(isWin ? '全部通关！' : '游戏结束', `${reason}<br>本次最终分数：<b>${score}</b>`, '再来一局', () => {
    startNewGame();
  }, true, () => {
    backToTitle();
  }, '返回标题');
}

// ================= 自动存档与读取（经典 / 无限双档独立） =================
function getAutoSaveKey(mode = gameMode) {
  return mode === 'infinite' ? 'zzllk_autosave_v5_infinite' : 'zzllk_autosave_v5_classic';
}

function saveAutoProgress() {
  if (!inGame || gameOver) return;
  try {
    let rem = 0;
    for (let r = 1; r <= rows; r++) {
      for (let c = 1; c <= cols; c++) {
        if (grid[r] && grid[r][c] > 0 && specialGrid[r][c] !== 3) rem++;
      }
    }
    if (rem <= 0) return;
    const data = {
      v: 5,
      gameMode,
      diffIdx,
      currentTheme,
      timeOptionIdx,
      level,
      currentShiftMode,
      currentFormationIdx,
      score,
      maxTime,
      timeLeft,
      combo,
      maxLevelCombo,
      skillCap,
      skills: { ...skills },
      grid: grid.map(r => r.slice()),
      specialGrid: specialGrid.map(r => r.slice()),
      undoStack: undoStack.slice(-6),
      savedAt: Date.now()
    };
    localStorage.setItem(getAutoSaveKey(gameMode), JSON.stringify(data));
  } catch (e) {}
}

function clearAutoSave(mode = gameMode) {
  try { localStorage.removeItem(getAutoSaveKey(mode)); } catch (e) {}
}

function loadAutoSave(mode = gameMode) {
  try {
    const raw = localStorage.getItem(getAutoSaveKey(mode));
    if (!raw) return null;
    const d = JSON.parse(raw);
    const cfg = DIFFICULTIES[d.diffIdx];
    if (!d || d.v !== 5 || d.gameMode !== mode || !cfg || !Array.isArray(d.grid) || d.grid.length !== cfg.rows + 2) return null;
    if (d.maxTime > 0 && d.timeLeft <= 0) return null;
    let rem = 0;
    for (let r = 1; r <= cfg.rows; r++) {
      for (let c = 1; c <= cfg.cols; c++) {
        if (d.grid[r][c] > 0 && d.specialGrid[r][c] !== 3) rem++;
      }
    }
    if (rem <= 0) return null;
    return d;
  } catch (e) {
    return null;
  }
}

function loadLatestAutoSave() {
  const c = loadAutoSave('classic');
  const inf = loadAutoSave('infinite');
  if (c && inf) return (inf.savedAt || 0) >= (c.savedAt || 0) ? inf : c;
  return c || inf || null;
}

function resumeAutoSave(d) {
  gameMode = d.gameMode === 'infinite' ? 'infinite' : 'classic';
  diffIdx = d.diffIdx;
  currentTheme = THEMES[d.currentTheme] ? d.currentTheme : 'pokemon';
  timeOptionIdx = (d.timeOptionIdx >= 0 && d.timeOptionIdx <= 3) ? d.timeOptionIdx : 0;

  setTitleGameMode(gameMode, true);
  setActiveBtn('title-diff-opts', diffIdx);
  setActiveBtn('title-time-opts', timeOptionIdx);
  setActiveBtn('title-theme-opts', THEME_ORDER.indexOf(currentTheme));

  const cfg = DIFFICULTIES[diffIdx];
  cols = cfg.cols;
  rows = cfg.rows;
  level = d.level;
  currentShiftMode = d.currentShiftMode || 0;
  currentFormationIdx = d.currentFormationIdx || 0;
  score = d.score;
  maxTime = d.maxTime;
  timeLeft = d.maxTime > 0 ? Math.max(3, d.timeLeft) : 0;
  combo = d.combo || 0;
  maxLevelCombo = d.maxLevelCombo || 0;
  lastMatchTime = 0;
  skillCap = d.skillCap || calcSkillCap();
  skills = d.skills ? { ...d.skills } : { undo: 2, eye: 3, shuffle: 0, match: 0, bomb: 0 };
  grid = d.grid.map(r => r.slice());
  specialGrid = d.specialGrid.map(r => r.slice());
  undoStack = Array.isArray(d.undoStack) ? d.undoStack : [];

  gameOver = false;
  paused = false;
  setBombMode(false, 'all');
  selected = null;
  selectedP2 = null;
  hintPair = null;
  linkPath = null;
  linkAnimating = false;
  pendingTileClickP1 = null;
  pendingTileClickP2 = null;
  shiftAnimToken++;
  activeShiftTiles = null;
  activeSkillAnim = null;
  particles = [];
  floatingTexts = [];
  introLock = false;
  if (typeof resetRemoteCursorToBoard === 'function') resetRemoteCursorToBoard();

  playSFX('start');
  stopTitleBgm();
  document.getElementById('title-screen').style.display = 'none';
  document.getElementById('game-screen').style.display = 'flex';
  applyGameScreenTheme();
  inGame = true;

  loadLevelBg(level);
  resizeCanvas();
  updateHUD();
  updateSkillUI();
  pickRandomBgmForLevel();
  lastTick = performance.now();
  lastStaticKey = '';
  renderStaticBoard();
  clearFxLayer();
  showToast(`已恢复${gameMode === 'infinite' ? '无限模式' : '经典模式'}进度：第 ${level} 关`, 'system');
}

function promptResumeSave(saved, onDiscard = null, discardText = '放弃存档') {
  const cfg = DIFFICULTIES[saved.diffIdx] || DIFFICULTIES[0];
  const mName = saved.gameMode === 'infinite' ? '无限模式' : '经典模式';
  let timeStr = '';
  if (saved.savedAt) {
    const dt = new Date(saved.savedAt);
    timeStr = `${dt.getMonth() + 1}/${dt.getDate()} ${String(dt.getHours()).padStart(2, '0')}:${String(dt.getMinutes()).padStart(2, '0')}`;
  }
  const leftSecStr = saved.maxTime > 0 ? ` | 剩余时间：<b>${Math.ceil(saved.timeLeft)}秒</b>` : ' | 不限时';
  showMessage(
    '发现上次未完成的存档',
    `存档时间：${timeStr}<br>模式：<b>${mName}</b> | 难度：<b>${cfg.roman} ${cfg.name}</b> | 第 <b>${saved.level}</b> 关 | 分数：<b>${saved.score}</b>${leftSecStr}<br>是否读取存档继续游戏？`,
    '读取存档',
    () => { resumeAutoSave(saved); },
    true,
    () => { clearAutoSave(saved.gameMode); if (onDiscard) onDiscard(); },
    discardText
  );
}

// ================= 安卓切后台静音 + 自动存档与暂停 =================
let appInBackground = false;

window.onAppPause = function() {
  if (appInBackground) return;
  appInBackground = true;

  // 1. 停止背景音乐并立刻挂起 Web Audio（彻底消音，零延迟）
  if (typeof stopTitleBgm === 'function') stopTitleBgm();
  if (typeof stopGameBgm === 'function') stopGameBgm();
  if (audioCtx && audioCtx.state === 'running') {
    try { audioCtx.suspend(); } catch (e) {}
  }

  // 2. 局内切后台：自动存档 + 自动暂停并隐藏牌面
  if (inGame && !gameOver) {
    saveAutoProgress();

    const hasOpenModal = document.querySelector('.modal-mask.show');
    if (!paused && !hasOpenModal) {
      paused = true;
      setBombMode(false, 'all');
      lastStaticKey = '';
      renderStaticBoard();
      clearFxLayer();
      showMessage('游戏暂停', '应用切到后台，时间已自动暂停。', '继续游戏', () => {
        paused = false;
        lastTick = performance.now();
        lastStaticKey = '';
        renderStaticBoard();
        if (bgmEnabled && inGame && !gameOver) startSynthBgm(currentBgmId);
      });
    } else if (!paused) {
      paused = true;
    }
  }
};

window.onAppResume = function() {
  if (!appInBackground) return;
  appInBackground = false;

  lastTick = performance.now();

  if (audioCtx && audioCtx.state === 'suspended') {
    try { audioCtx.resume(); } catch (e) {}
  }

  // 在标题画面且开启了音乐时恢复标题音乐；在局内则保持暂停等待玩家点击“继续游戏”
  if (!inGame && bgmEnabled && typeof playTitleBgm === 'function') {
    playTitleBgm();
  }
};