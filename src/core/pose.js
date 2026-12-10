/**
 * 姿态计算与高精度滤波引擎（Android / Web 版）
 * 包含：
 * 1. MediaPipe 33 关键点 -> COCO 17 核心点映射（完全兼容 10 项动作配置）
 * 2. 真实帧宽高比纠偏（消除竖屏 8°~15° 拉伸误差）
 * 3. 重力矢量倾角补偿（配合手机加速度计）
 * 4. One-Euro 自适应低通滤波（静止防抖 < ±1°，运动低延迟）
 * 5. 骨骼长度一致性离群帧守卫
 * 6. 高精度科研模式 / 宽松康复模式容差切换
 */

const MP_TO_COCO = [
  0,  // 0 nose
  2,  // 1 left_eye
  5,  // 2 right_eye
  7,  // 3 left_ear
  8,  // 4 right_ear
  11, // 5 left_shoulder
  12, // 6 right_shoulder
  13, // 7 left_elbow
  14, // 8 right_elbow
  15, // 9 left_wrist
  16, // 10 right_wrist
  23, // 11 left_hip
  24, // 12 right_hip
  25, // 13 left_knee
  26, // 14 right_knee
  27, // 15 left_ankle
  28, // 16 right_ankle
];

const MAP = {
  NOSE: [0, 0],
  EYE: [1, 2],
  EAR: [3, 4],
  SHOULDER: [5, 6],
  ELBOW: [7, 8],
  WRIST: [9, 10],
  HIP: [11, 12],
  KNEE: [13, 14],
  ANKLE: [15, 16],
};

let activeAspect = 0.75;

export function setFrameAspect(w, h) {
  if (w > 0 && h > 0) activeAspect = w / h;
}

export function getFrameAspect() {
  return activeAspect;
}

/** 将 MoveNet 17 个 COCO 关键点转换为规范 0~1 数组（与微信 VisionKit 点序 1:1 相同） */
export function fromMoveNetKeypoints(keypoints, frameW, frameH) {
  if (!keypoints || keypoints.length < 17) return null;
  const w = frameW > 0 ? frameW : 320;
  const h = frameH > 0 ? frameH : 240;
  activeAspect = w / h;
  return keypoints.slice(0, 17).map((kp) => {
    if (!kp) return { x: 0, y: 0, score: 0 };
    const x = Number(kp.x || 0) / w;
    const y = Number(kp.y || 0) / h;
    const s = typeof kp.score === 'number' ? kp.score : 0;
    const outOfBounds = x <= 0.008 || x >= 0.992 || y <= 0.008 || y >= 0.985;
    return { x, y, score: outOfBounds ? 0 : s };
  });
}

/** 将 MediaPipe PoseLandmarker 33 点转换为规范 COCO 17 点 */
export function fromMediaPipeLandmarks(landmarks, frameW, frameH) {
  if (!landmarks || landmarks.length < 29) return null;
  if (frameW > 0 && frameH > 0) activeAspect = frameW / frameH;
  const pts = MP_TO_COCO.map((mpIdx) => {
    const lm = landmarks[mpIdx];
    if (!lm) return { x: 0, y: 0, score: 0 };
    const x = Number(lm.x || 0);
    const y = Number(lm.y || 0);
    const vis = typeof lm.visibility === 'number' ? lm.visibility : 0.9;
    const outOfBounds = x <= 0.008 || x >= 0.992 || y <= 0.008 || y >= 0.985;
    return { x, y, score: outOfBounds ? 0 : vis };
  });
  return pts;
}

export function getPoint(pts, name, side) {
  if (!pts) return null;
  if (name === 'NECK') {
    const lSh = pts[MAP.SHOULDER[0]];
    const rSh = pts[MAP.SHOULDER[1]];
    if (lSh && rSh && lSh.score > 0.25 && rSh.score > 0.25) {
      return {
        x: (lSh.x + rSh.x) / 2,
        y: (lSh.y + rSh.y) / 2,
        score: Math.min(lSh.score, rSh.score),
      };
    }
    return null;
  }
  const pair = MAP[name];
  if (!pair) return null;
  return pts[pair[side === 'left' ? 0 : 1]] || null;
}

export function dist(a, b, aspect = 1) {
  const dx = (a.x - b.x) * aspect;
  const dy = a.y - b.y;
  return Math.sqrt(dx * dx + dy * dy);
}

/** 三点夹角（乘回帧宽高比） */
export function angle3(pa, pv, pb, opts) {
  if (!pa || !pv || !pb) return null;
  const minScore = opts && opts.minScore != null ? opts.minScore : 0.35;
  if (pa.score < minScore || pv.score < minScore || pb.score < minScore) return null;
  const aspect = opts && opts.aspect > 0 ? opts.aspect : (activeAspect || 1);
  const v1x = (pa.x - pv.x) * aspect;
  const v1y = pa.y - pv.y;
  const v2x = (pb.x - pv.x) * aspect;
  const v2y = pb.y - pv.y;
  if (Math.abs(v1x) + Math.abs(v1y) < 1e-6 || Math.abs(v2x) + Math.abs(v2y) < 1e-6) return null;
  const dot = v1x * v2x + v1y * v2y;
  const cross = v1x * v2y - v1y * v2x;
  return Math.abs(Math.atan2(cross, dot)) * 180 / Math.PI;
}

/** 肢体相对重力竖直向下矢量夹角 */
export function axisAngle(pa, pb, opts) {
  if (!pa || !pb) return null;
  const minScore = opts && opts.minScore != null ? opts.minScore : 0.35;
  if (pa.score < minScore || pb.score < minScore) return null;
  const aspect = opts && opts.aspect > 0 ? opts.aspect : (activeAspect || 1);
  const dx = (pb.x - pa.x) * aspect;
  const dy = pb.y - pa.y;
  const len = Math.sqrt(dx * dx + dy * dy);
  if (len < 1e-6) return null;
  let gx = 0;
  let gy = 1;
  if (opts && opts.gravityVec && typeof opts.gravityVec.gx === 'number') {
    const glen = Math.hypot(opts.gravityVec.gx, opts.gravityVec.gy);
    if (glen > 0.2) {
      gx = opts.gravityVec.gx / glen;
      gy = opts.gravityVec.gy / glen;
    }
  }
  const cos = Math.max(-1, Math.min(1, (dx * gx + dy * gy) / len));
  return Math.acos(cos) * 180 / Math.PI;
}

export function mainAngle(pts, cfg, side, opts) {
  const m = cfg && cfg.main;
  if (!m) return null;
  if (m.type === 'axis') {
    return axisAngle(getPoint(pts, m.from, side), getPoint(pts, m.to, side), opts);
  }
  return angle3(getPoint(pts, m.a, side), getPoint(pts, m.v, side), getPoint(pts, m.b, side), opts);
}

export function median3(buf, val) {
  buf.push(val);
  if (buf.length > 3) buf.shift();
  const s = buf.slice().sort((a, b) => a - b);
  return s[Math.floor(s.length / 2)];
}

export function createOneEuroFilter(minCutoff = 1.15, beta = 0.045, dCutoff = 1.0) {
  let xPrev = null;
  let dxPrev = 0;
  let tPrev = 0;
  const alpha = (cutoff, dt) => {
    const r = 2 * Math.PI * cutoff * dt;
    return r / (r + 1);
  };
  return {
    filter(x, tsMs = Date.now()) {
      if (x == null || Number.isNaN(x)) return xPrev;
      if (xPrev == null || !tPrev) {
        xPrev = x;
        dxPrev = 0;
        tPrev = tsMs;
        return x;
      }
      const dt = Math.max(0.01, Math.min(0.5, (tsMs - tPrev) / 1000));
      const dx = (x - xPrev) / dt;
      const aD = alpha(dCutoff, dt);
      const dxHat = aD * dx + (1 - aD) * dxPrev;
      const cutoff = minCutoff + beta * Math.abs(dxHat);
      const aX = alpha(cutoff, dt);
      const xHat = aX * x + (1 - aX) * xPrev;
      xPrev = xHat;
      dxPrev = dxHat;
      tPrev = tsMs;
      return xHat;
    },
    reset() {
      xPrev = null;
      dxPrev = 0;
      tPrev = 0;
    },
  };
}

export function createPoseOneEuroFilter(minCutoff = 1.3, beta = 0.055) {
  let filters = [];
  let lastOut = null;
  return {
    filter(pts, tsMs = Date.now()) {
      if (!pts || !pts.length) return lastOut;
      if (filters.length !== pts.length) {
        filters = pts.map(() => ({
          fx: createOneEuroFilter(minCutoff, beta, 1.0),
          fy: createOneEuroFilter(minCutoff, beta, 1.0),
        }));
      }
      const out = pts.map((cur, i) => {
        const prev = lastOut && lastOut[i];
        if (!cur || cur.score < 0.32) {
          filters[i].fx.reset();
          filters[i].fy.reset();
          return { x: prev ? prev.x : 0, y: prev ? prev.y : 0, score: 0 };
        }
        if (prev && prev.score >= 0.32 && Math.hypot(cur.x - prev.x, cur.y - prev.y) > 0.32) {
          filters[i].fx.reset();
          filters[i].fy.reset();
        }
        return {
          x: filters[i].fx.filter(cur.x, tsMs),
          y: filters[i].fy.filter(cur.y, tsMs),
          score: cur.score,
        };
      });
      lastOut = out;
      return out;
    },
    reset() {
      filters = [];
      lastOut = null;
    },
  };
}

export function createBoneLengthGuard() {
  const refLens = {};
  return {
    check(pts, cfg, side, aspect) {
      if (!pts || !cfg || !cfg.main) return true;
      const m = cfg.main;
      const ax = aspect || activeAspect || 1;
      const pairs = m.type === 'axis' ? [[m.from, m.to]] : [[m.a, m.v], [m.v, m.b]];
      for (const [pA, pB] of pairs) {
        const a = getPoint(pts, pA, side);
        const b = getPoint(pts, pB, side);
        if (!a || !b || a.score < 0.35 || b.score < 0.35) return false;
        const d = dist(a, b, ax);
        if (d < 0.025) return false;
        const key = `${side}_${pA}_${pB}`;
        if (refLens[key] == null) {
          refLens[key] = d;
        } else {
          const ratio = d / refLens[key];
          if (ratio < 0.58 || ratio > 1.48) return false;
          refLens[key] = refLens[key] * 0.92 + d * 0.08;
        }
      }
      return true;
    },
    reset() {
      Object.keys(refLens).forEach((k) => delete refLens[k]);
    },
  };
}

export function getEffectiveRanges(cfg, precisionMode) {
  if (!cfg) return null;
  if (!precisionMode) {
    return {
      startRange: cfg.startRange,
      endRange: cfg.endRange,
      restoreRange: cfg.restoreRange || cfg.startRange,
      minScore: 0.35,
    };
  }
  const e = cfg.endRange;
  const center = (e[0] + e[1]) / 2;
  const half = Math.max(8, ((e[1] - e[0]) / 2) * 0.65);
  return {
    startRange: cfg.startRange,
    endRange: [Math.round(center - half), Math.round(center + half)],
    restoreRange: cfg.restoreRange || cfg.startRange,
    minScore: 0.45,
  };
}

export function checkConstraint(c, pts, side, degPerSec, opts) {
  let ang = null;
  switch (c.type) {
    case 'joint': {
      const n = c.points;
      ang = angle3(getPoint(pts, n[0], side), getPoint(pts, n[1], side), getPoint(pts, n[2], side), opts);
      break;
    }
    case 'axis': {
      const n = c.points;
      ang = axisAngle(getPoint(pts, n[0], side), getPoint(pts, n[1], side), opts);
      break;
    }
    case 'shoulderTilt': {
      const r = getPoint(pts, 'SHOULDER', 'right');
      const l = getPoint(pts, 'SHOULDER', 'left');
      if (!r || !l || r.score < 0.35 || l.score < 0.35) return null;
      const aspect = opts && opts.aspect > 0 ? opts.aspect : (activeAspect || 1);
      ang = Math.abs(Math.atan2(l.y - r.y, (l.x - r.x) * aspect) * 180 / Math.PI) % 180;
      if (ang > 90) ang = 180 - ang;
      break;
    }
    case 'speed': {
      if (degPerSec != null && c.maxDegPerSec && degPerSec > c.maxDegPerSec) return c.prompt;
      return null;
    }
    default:
      return null;
  }
  if (ang == null) return null;
  if (c.min != null && ang < c.min) return c.prompt;
  if (c.max != null && ang > c.max) return c.prompt;
  return null;
}

export function pointsReady(pts, cfg, side) {
  if (!pts) return false;
  const need = cfg.needPoints || [];
  for (const nm of need) {
    const p = getPoint(pts, nm, side);
    if (!p || p.score < 0.4) return false;
  }
  return true;
}

export function skeletonEdges() {
  return [
    [0, 1], [0, 2], [1, 3], [2, 4],
    [5, 6], [11, 12],
    [5, 7], [7, 9], [6, 8], [8, 10],
    [5, 11], [6, 12],
    [11, 13], [13, 15], [12, 14], [14, 16],
  ];
}

export function drawSkeletonOverlay(ctx, W, H, pts, opts = {}) {
  if (!ctx || !pts) return;
  const mirror = opts.mirror !== false;
  const X = (x) => (mirror ? W - x * W : x * W);
  const ready = !!opts.ready;
  const side = opts.side || 'left';
  const trail = Array.isArray(opts.trail) ? opts.trail : null;

  ctx.save();
  ctx.strokeStyle = ready ? 'rgba(52,211,153,0.95)' : 'rgba(251,191,36,0.95)';
  ctx.lineWidth = 3.5;
  ctx.lineCap = 'round';
  ctx.beginPath();
  for (const [i1, i2] of skeletonEdges()) {
    const p1 = pts[i1];
    const p2 = pts[i2];
    if (!p1 || !p2 || p1.score < 0.35 || p2.score < 0.35) continue;
    ctx.moveTo(X(p1.x), p1.y * H);
    ctx.lineTo(X(p2.x), p2.y * H);
  }
  ctx.stroke();

  if (trail && trail.length > 2) {
    ctx.lineWidth = 3;
    for (let i = 1; i < trail.length; i++) {
      const a = 0.15 + 0.75 * (i / trail.length);
      ctx.strokeStyle = `rgba(253,230,138,${a.toFixed(2)})`;
      ctx.beginPath();
      ctx.moveTo(X(trail[i - 1].x), trail[i - 1].y * H);
      ctx.lineTo(X(trail[i].x), trail[i].y * H);
      ctx.stroke();
    }
  }

  for (let i = 0; i < pts.length; i++) {
    const p = pts[i];
    if (!p || p.score < 0.35) continue;
    ctx.fillStyle = 'rgba(255,255,255,0.95)';
    ctx.beginPath();
    ctx.arc(X(p.x), p.y * H, 4.5, 0, Math.PI * 2);
    ctx.fill();
  }

  const names = { SHOULDER: '肩', ELBOW: '肘', WRIST: '腕', HIP: '髋', KNEE: '膝', ANKLE: '踝' };
  ctx.font = 'bold 12px sans-serif';
  Object.keys(names).forEach((nm) => {
    const p = getPoint(pts, nm, side);
    if (!p || p.score < 0.35) return;
    const x = X(p.x);
    const y = p.y * H;
    ctx.fillStyle = 'rgba(9, 29, 22, 0.78)';
    ctx.fillRect(x + 6, y - 9, 20, 16);
    ctx.fillStyle = '#6EE7B7';
    ctx.fillText(names[nm], x + 10, y + 3);
  });
  ctx.restore();
}

export function drawStickFigure(ctx, W, H, cfg, now, isCenter = false) {
  if (!ctx || !cfg || !cfg.poseStart || !cfg.poseEnd) return;
  const period = 4000;
  const t = (now % period) / period;
  const ease = (v) => (v < 0.5 ? 2 * v * v : 1 - Math.pow(-2 * v + 2, 2) / 2);
  let p;
  if (t < 0.35) p = ease(t / 0.35);
  else if (t < 0.6) p = 1;
  else p = 1 - ease((t - 0.6) / 0.4);

  const boxSize = isCenter ? Math.min(W, H) * 0.54 : Math.min(W, H) * 0.28;
  const ox = isCenter ? (W - boxSize) / 2 : W - boxSize - 12;
  const oy = isCenter ? (H - boxSize) / 2 : Math.round(H * 0.22);

  ctx.save();
  if (!isCenter) {
    ctx.fillStyle = 'rgba(9, 29, 22, 0.72)';
    ctx.strokeStyle = 'rgba(52, 211, 153, 0.45)';
    ctx.lineWidth = 1.5;
    ctx.fillRect(ox - 6, oy - 6, boxSize + 12, boxSize + 24);
    ctx.strokeRect(ox - 6, oy - 6, boxSize + 12, boxSize + 24);
    ctx.fillStyle = '#A7F3D0';
    ctx.font = 'bold 11px sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText('标准示范', ox + boxSize / 2, oy + boxSize + 12);
  }

  const fig = [];
  for (let i = 0; i < 18; i++) {
    const a = cfg.poseStart[i];
    const b = cfg.poseEnd[i];
    fig.push([
      ox + (a[0] + (b[0] - a[0]) * p) * boxSize,
      oy + (a[1] + (b[1] - a[1]) * p) * boxSize,
    ]);
  }
  const edges = [
    [0, 1], [1, 2], [2, 3], [3, 4], [1, 5], [5, 6], [6, 7],
    [2, 8], [8, 9], [9, 10], [5, 11], [11, 12], [12, 13],
  ];
  ctx.strokeStyle = '#6EE7B7';
  ctx.lineWidth = isCenter ? 4 : 2.5;
  ctx.lineCap = 'round';
  ctx.beginPath();
  for (const [a, b] of edges) {
    ctx.moveTo(fig[a][0], fig[a][1]);
    ctx.lineTo(fig[b][0], fig[b][1]);
  }
  ctx.stroke();

  ctx.fillStyle = '#FFFFFF';
  ctx.beginPath();
  ctx.arc(fig[0][0], fig[0][1], isCenter ? 10 : 5, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
}
