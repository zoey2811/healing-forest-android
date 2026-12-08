/**
 * 安卓/Web 音频与语音交互服务
 * - 8 组森林实景与互动 WAV 音效（内置离线）
 * - 训练反馈提示音（Web Audio API 零延迟合成）
 * - 系统中文语音播报（SpeechSynthesis）与语音口令监听（SpeechRecognition）
 */

const MUTE_KEY = 'forest_audio_muted_v1';

let ambientAudio = null;
let sfxAudio = null;
let audioCtx = null;

export function isMuted() {
  try {
    return localStorage.getItem(MUTE_KEY) === '1';
  } catch {
    return false;
  }
}

export function setMuted(flag) {
  try {
    localStorage.setItem(MUTE_KEY, flag ? '1' : '0');
  } catch {}
  if (flag && ambientAudio) {
    ambientAudio.pause();
  }
}

export function playZoneAmbient(zoneId) {
  stopZoneAmbient();
  if (isMuted() || !zoneId) return;
  try {
    ambientAudio = new Audio(`./assets/audio/${zoneId}.wav`);
    ambientAudio.loop = true;
    ambientAudio.volume = 0.55;
    ambientAudio.play().catch(() => {});
  } catch {}
}

export function stopZoneAmbient() {
  if (ambientAudio) {
    try {
      ambientAudio.pause();
      ambientAudio.currentTime = 0;
    } catch {}
    ambientAudio = null;
  }
}

export function playEffectWav(name) {
  if (isMuted()) return;
  try {
    if (sfxAudio) {
      sfxAudio.pause();
    }
    sfxAudio = new Audio(`./assets/audio/${name}.wav`);
    sfxAudio.volume = 0.8;
    sfxAudio.play().catch(() => {});
  } catch {}
}

function getAudioCtx() {
  if (!audioCtx && typeof window !== 'undefined') {
    const Ctx = window.AudioContext || window.webkitAudioContext;
    if (Ctx) audioCtx = new Ctx();
  }
  return audioCtx;
}

export function playTrainCue(type) {
  if (isMuted()) return;
  try {
    const ctx = getAudioCtx();
    if (!ctx) return;
    if (ctx.state === 'suspended') ctx.resume();
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.connect(gain);
    gain.connect(ctx.destination);
    const now = ctx.currentTime;
    const map = {
      start: [523.25, 0.14],
      hold: [659.25, 0.12],
      rep_done: [783.99, 0.18],
      set_done: [1046.5, 0.35],
      warn: [330, 0.16],
    };
    const [freq, dur] = map[type] || [523.25, 0.12];
    osc.type = type === 'warn' ? 'triangle' : 'sine';
    osc.frequency.setValueAtTime(freq, now);
    gain.gain.setValueAtTime(0.12, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + dur);
    osc.start(now);
    osc.stop(now + dur);
  } catch {}
}

export function speakText(text) {
  if (isMuted() || !text || typeof window === 'undefined' || !window.speechSynthesis) return;
  try {
    window.speechSynthesis.cancel();
    const u = new SpeechSynthesisUtterance(text);
    u.lang = 'zh-CN';
    u.rate = 1.05;
    window.speechSynthesis.speak(u);
  } catch {}
}

export function vibrateLight() {
  try {
    if (navigator.vibrate) navigator.vibrate(25);
  } catch {}
}

export function createVoiceCommandListener(onCommand, onStatus) {
  const SR = typeof window !== 'undefined' && (window.SpeechRecognition || window.webkitSpeechRecognition);
  if (!SR) {
    return {
      supported: false,
      start() {
        onStatus && onStatus('点击下方快捷口令或直接按钮操作');
      },
      stop() {},
    };
  }
  let rec = null;
  let running = false;

  const parse = (raw) => {
    const t = String(raw || '').trim();
    if (!t) return;
    if (t.includes('开始')) onCommand({ cmd: 'start', raw: t });
    else if (t.includes('暂停') || t.includes('停一下')) onCommand({ cmd: 'pause', raw: t });
    else if (t.includes('继续')) onCommand({ cmd: 'resume', raw: t });
    else if (t.includes('再来') || t.includes('重来')) onCommand({ cmd: 'restart', raw: t });
    else if (t.includes('返回') || t.includes('回森林')) onCommand({ cmd: 'exit', raw: t });
    else if (t.includes('镜像')) onCommand({ cmd: 'mirror', raw: t });
  };

  return {
    supported: true,
    start() {
      if (running) return;
      running = true;
      try {
        rec = new SR();
        rec.lang = 'zh-CN';
        rec.continuous = true;
        rec.interimResults = false;
        rec.onstart = () => onStatus && onStatus('语音监听中：可说“开始 / 暂停 / 再来一组”');
        rec.onresult = (e) => {
          const last = e.results[e.results.length - 1];
          if (last && last[0]) parse(last[0].transcript);
        };
        rec.onerror = () => {};
        rec.onend = () => {
          if (running) {
            setTimeout(() => {
              if (running && rec) {
                try { rec.start(); } catch {}
              }
            }, 600);
          }
        };
        rec.start();
      } catch {
        running = false;
      }
    },
    stop() {
      running = false;
      if (rec) {
        try { rec.stop(); } catch {}
        rec = null;
      }
    },
  };
}
