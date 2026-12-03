// ================= Web Audio 上下文与短音效管理 =================
let audioCtx = null;

// 获取或唤醒全局 AudioContext（音乐与音效共用）
function ensureAudioCtx() {
  if (!audioCtx) audioCtx = new (window.AudioContext || window.webkitAudioContext)();
  if (audioCtx.state === 'suspended') audioCtx.resume();
  return audioCtx;
}

// 简易单音合成（当外部 WAV 未加载成功时的保底音效）
function playTone(freq, dur, type = 'sine', vol = 0.15) {
  try {
    const c = ensureAudioCtx();
    const osc = c.createOscillator();
    const gain = c.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, c.currentTime);
    gain.gain.setValueAtTime(vol, c.currentTime);
    gain.gain.exponentialRampToValueAtTime(0.001, c.currentTime + dur);
    osc.connect(gain);
    gain.connect(c.destination);
    osc.start();
    osc.stop(c.currentTime + dur);
  } catch (e) {}
}

// 17 个内置音效文件名（位于 app/assets/assets/sounds/）
const SFX_NAMES = [
  'select', 'start', 'match', 'same_bad', 'bad', 'hint', 'shuffle', 'undo',
  'win1', 'win2', 'win3', 'lose', 'exit', 'pause', 'rank',
  'magic', 'bomb'
];
const sfxBuffers = {};
const wavFallback = {};

function dataUrlToArrayBuffer(dataUrl) {
  const b64 = dataUrl.split(',')[1] || '';
  const bin = atob(b64);
  const bytes = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i++) bytes[i] = bin.charCodeAt(i);
  return bytes.buffer;
}

// 预加载全部 WAV 音效：优先 fetch 解码为 WebAudio Buffer，失败则走安卓原生读取或 Audio 标签
function preloadWavSounds() {
  const c = ensureAudioCtx();
  if (window.EMBEDDED_WAVS) {
    Object.keys(window.EMBEDDED_WAVS).forEach(name => {
      const dataUrl = window.EMBEDDED_WAVS[name];
      try {
        const ab = dataUrlToArrayBuffer(dataUrl);
        c.decodeAudioData(
          ab,
          (decoded) => { sfxBuffers[name] = decoded; },
          () => { wavFallback[name] = new Audio(dataUrl); }
        );
      } catch (e) {}
    });
    return;
  }

  SFX_NAMES.forEach(name => {
    const path = `assets/sounds/${name}.wav`;

    const loadAudioTagFallback = () => {
      const a = new Audio(path);
      a.preload = 'auto';
      a.addEventListener('canplaythrough', () => {
        if (!wavFallback[name]) wavFallback[name] = a;
      }, { once: true });
    };

    const loadViaBridgeOrTag = () => {
      if (window.AndroidApp && typeof window.AndroidApp.readAssetBase64 === 'function') {
        try {
          const b64 = window.AndroidApp.readAssetBase64(path);
          if (b64) {
            const ab = dataUrlToArrayBuffer('data:audio/wav;base64,' + b64);
            c.decodeAudioData(ab, (decoded) => { sfxBuffers[name] = decoded; }, loadAudioTagFallback);
            return;
          }
        } catch (e) {}
      }
      loadAudioTagFallback();
    };

    // 电脑直接双击打开 (file://) 时，fetch 会被跨域拦截，直接走 <audio> 标签
    if (window.location && window.location.protocol === 'file:') {
      loadAudioTagFallback();
      return;
    }

    // 安卓 APK (https://appassets.local/) 或本地 HTTP 服务
    fetch(path)
      .then(res => { if (!res.ok) throw new Error('load fail'); return res.arrayBuffer(); })
      .then(ab => c.decodeAudioData(ab, (decoded) => { sfxBuffers[name] = decoded; }, loadViaBridgeOrTag))
      .catch(loadViaBridgeOrTag);
  });
}

// 播放指定音效（支持变调 pitchScale，优先低延迟 Buffer）
function playSFX(name, pitchScale = 1.0) {
  if (!sfxEnabled) return;
  if (sfxBuffers[name]) {
    try {
      const c = ensureAudioCtx();
      const src = c.createBufferSource();
      src.buffer = sfxBuffers[name];
      src.playbackRate.value = pitchScale;
      const g = c.createGain();
      g.gain.value = 0.85;
      src.connect(g);
      g.connect(c.destination);
      src.start(0);
      return;
    } catch (e) {}
  }
  if (wavFallback[name] && pitchScale === 1.0) {
    try { wavFallback[name].cloneNode().play().catch(() => {}); return; } catch (e) {}
  }

  // 保底合成音效
  switch (name) {
    case 'select':   playTone(520 * pitchScale, 0.06, 'triangle', 0.12); break;
    case 'start':    [523, 659, 784].forEach((f, i) => setTimeout(() => playTone(f, 0.14, 'triangle', 0.16), i * 70)); break;
    case 'hint':     playTone(620, 0.07, 'triangle', 0.12); break;
    case 'shuffle':  playTone(440, 0.08, 'triangle', 0.12); break;
    case 'undo':     playTone(660, 0.05, 'triangle', 0.13); setTimeout(() => playTone(494, 0.09, 'triangle', 0.13), 45); break;
    case 'match':    playTone(660 * pitchScale, 0.08, 'sine', 0.16); setTimeout(() => playTone(880 * pitchScale, 0.12, 'sine', 0.16), 55); break;
    case 'same_bad': playTone(310, 0.08, 'square', 0.10); setTimeout(() => playTone(210, 0.14, 'square', 0.11), 85); break;
    case 'bad':      playTone(180, 0.10, 'sawtooth', 0.09); break;
    case 'exit':     playTone(480, 0.07, 'sine', 0.13); setTimeout(() => playTone(340, 0.11, 'sine', 0.13), 65); break;
    case 'pause':    playTone(580, 0.05, 'sine', 0.12); setTimeout(() => playTone(580, 0.05, 'sine', 0.10), 75); break;
    case 'rank':     playTone(784, 0.08, 'sine', 0.13); setTimeout(() => playTone(988, 0.12, 'sine', 0.13), 60); break;
    case 'win1':     [523, 659, 784, 1046].forEach((f, i) => setTimeout(() => playTone(f, 0.16, 'triangle', 0.17), i * 90)); break;
    case 'win2':     [587, 740, 880, 1175].forEach((f, i) => setTimeout(() => playTone(f, 0.16, 'triangle', 0.17), i * 90)); break;
    case 'win3':     [523, 659, 784, 1046, 1318].forEach((f, i) => setTimeout(() => playTone(f, 0.22, 'triangle', 0.19), i * 95)); break;
    case 'lose':     [380, 320, 260, 180].forEach((f, i) => setTimeout(() => playTone(f, 0.22, 'sawtooth', 0.14), i * 130)); break;
    case 'magic':
      [523, 659, 784, 1046, 1318].forEach((f, i) => setTimeout(() => playTone(f, 0.20, 'sine', 0.16), i * 45));
      break;
    case 'bomb':
      playTone(130, 0.40, 'sawtooth', 0.35);
      setTimeout(() => playTone(70, 0.50, 'square', 0.30), 60);
      break;
  }
}