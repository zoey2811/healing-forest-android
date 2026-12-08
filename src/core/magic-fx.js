/**
 * 10 项康复动作专属 AR 森林魔法 Canvas 2D 动态特效
 * 根据动作完成度 progress (0.0 ~ 1.0) 与当前时间 now 实时驱动画面反馈
 */

export function drawMagicEffect(ctx, W, H, actionId, progress, now) {
  const p = Math.max(0, Math.min(1, Number(progress || 0)));
  ctx.save();
  try {
    switch (actionId) {
      case 'shoulder_abduction': {
        // 唤雨凝露：左右双云向中央聚拢并洒下发光甘露
        const cxL = W * (0.14 + 0.28 * p);
        const cxR = W * (0.86 - 0.28 * p);
        const cy = H * 0.17;
        const drawCloud = (cx) => {
          ctx.fillStyle = 'rgba(224,242,254,0.82)';
          ctx.beginPath();
          ctx.arc(cx, cy, 20, 0, Math.PI * 2);
          ctx.arc(cx - 18, cy + 6, 15, 0, Math.PI * 2);
          ctx.arc(cx + 18, cy + 6, 15, 0, Math.PI * 2);
          ctx.fill();
        };
        drawCloud(cxL);
        drawCloud(cxR);
        if (p > 0.35) {
          ctx.fillStyle = 'rgba(56,189,248,0.88)';
          for (let i = 0; i < 8; i++) {
            const dx = W * 0.36 + (i / 7) * W * 0.28;
            const dy = cy + 16 + (((now * 0.14 + i * 29) % 100) / 100) * H * 0.34;
            ctx.beginPath();
            ctx.arc(dx, dy, 3.2, 0, Math.PI * 2);
            ctx.fill();
          }
        }
        break;
      }

      case 'shoulder_flexion': {
        // 采撷晨光：金红朝阳缓缓升空并洒下旋转光芒
        const sx = W * 0.5;
        const sy = H * (0.42 - 0.25 * p);
        const r = 18 + 14 * p;
        const grad = ctx.createRadialGradient(sx, sy, 4, sx, sy, r * 2.2);
        grad.addColorStop(0, 'rgba(254,240,138,0.95)');
        grad.addColorStop(0.5, 'rgba(251,191,36,0.55)');
        grad.addColorStop(1, 'rgba(251,191,36,0)');
        ctx.fillStyle = grad;
        ctx.beginPath();
        ctx.arc(sx, sy, r * 2.2, 0, Math.PI * 2);
        ctx.fill();
        ctx.strokeStyle = 'rgba(253,224,71,0.7)';
        ctx.lineWidth = 2.5;
        for (let i = 0; i < 8; i++) {
          const a = (i * Math.PI) / 4 + now * 0.0012;
          ctx.beginPath();
          ctx.moveTo(sx + Math.cos(a) * (r + 4), sy + Math.sin(a) * (r + 4));
          ctx.lineTo(sx + Math.cos(a) * (r + 16 * p + 6), sy + Math.sin(a) * (r + 16 * p + 6));
          ctx.stroke();
        }
        break;
      }

      case 'overhead_reach': {
        // 编织彩虹：天际架起七彩半圆长虹
        const colors = ['#f87171', '#fb923c', '#facc15', '#4ade80', '#38bdf8', '#818cf8', '#c084fc'];
        const endAng = Math.PI + Math.PI * Math.max(0.15, p);
        colors.forEach((c, idx) => {
          ctx.strokeStyle = c;
          ctx.globalAlpha = 0.72;
          ctx.lineWidth = 4;
          ctx.beginPath();
          ctx.arc(W * 0.5, H * 0.36, W * 0.36 - idx * 5, Math.PI, endAng);
          ctx.stroke();
        });
        break;
      }

      case 'elbow_flexion': {
        // 古井汲泉：木桶沿绳索稳步提拉并溅出清泉
        const bx = W * 0.2;
        const by = H * (0.72 - 0.38 * p);
        ctx.strokeStyle = 'rgba(253,230,138,0.85)';
        ctx.lineWidth = 2.5;
        ctx.beginPath();
        ctx.moveTo(bx, H * 0.14);
        ctx.lineTo(bx, by);
        ctx.stroke();
        ctx.fillStyle = '#b45309';
        ctx.fillRect(bx - 16, by, 32, 26);
        ctx.fillStyle = 'rgba(56,189,248,0.9)';
        ctx.fillRect(bx - 14, by + 2, 28, 7);
        break;
      }

      case 'overhead_triceps': {
        // 唤醒林风：森林风车随动作加速旋转
        const fx = W * 0.22;
        const fy = H * 0.3;
        ctx.strokeStyle = '#d1fae5';
        ctx.lineWidth = 4;
        ctx.beginPath();
        ctx.moveTo(fx, fy);
        ctx.lineTo(fx, fy + 70);
        ctx.stroke();
        const rot = now * (0.002 + p * 0.009);
        ctx.translate(fx, fy);
        ctx.rotate(rot);
        for (let i = 0; i < 4; i++) {
          ctx.rotate(Math.PI / 2);
          ctx.fillStyle = i % 2 === 0 ? 'rgba(52,211,153,0.9)' : 'rgba(167,243,208,0.9)';
          ctx.beginPath();
          ctx.moveTo(0, 0);
          ctx.lineTo(8, -28);
          ctx.lineTo(-4, -32);
          ctx.closePath();
          ctx.fill();
        }
        break;
      }

      case 'trunk_side_bend': {
        // 随风摇竹：两株翠竹随躯干侧屈轻柔摇摆
        const sway = Math.sin(now * 0.003) * 14 + p * 26;
        [W * 0.14, W * 0.86].forEach((bx, idx) => {
          const dir = idx === 0 ? 1 : -1;
          ctx.strokeStyle = '#34d399';
          ctx.lineWidth = 6;
          ctx.beginPath();
          ctx.moveTo(bx, H * 0.86);
          ctx.quadraticCurveTo(bx + sway * dir * 0.5, H * 0.55, bx + sway * dir, H * 0.25);
          ctx.stroke();
        });
        break;
      }

      case 'mini_squat': {
        // 采摘灵菇：草地冒出发光灵菇
        const count = 2 + Math.floor(p * 4);
        for (let i = 0; i < count; i++) {
          const mx = W * (0.16 + i * 0.16);
          const my = H * 0.84;
          const sc = 0.6 + p * 0.6;
          ctx.fillStyle = '#fef3c7';
          ctx.fillRect(mx - 4 * sc, my - 12 * sc, 8 * sc, 14 * sc);
          ctx.fillStyle = 'rgba(251,146,60,0.92)';
          ctx.beginPath();
          ctx.arc(mx, my - 12 * sc, 13 * sc, Math.PI, 0);
          ctx.fill();
        }
        break;
      }

      case 'straight_leg_raise': {
        // 唤醒大地：金色大地能量球升空
        const ox = W * 0.22;
        const oy = H * (0.8 - 0.45 * p);
        const r = 14 + 12 * p;
        const grad = ctx.createRadialGradient(ox, oy, 2, ox, oy, r * 2);
        grad.addColorStop(0, 'rgba(254,240,138,0.95)');
        grad.addColorStop(0.5, 'rgba(52,211,153,0.65)');
        grad.addColorStop(1, 'rgba(52,211,153,0)');
        ctx.fillStyle = grad;
        ctx.beginPath();
        ctx.arc(ox, oy, r * 2, 0, Math.PI * 2);
        ctx.fill();
        break;
      }

      case 'seated_knee_extension': {
        // 催生藤桥：青藤从左侧匀速跨越溪流架桥
        const endX = W * (0.12 + 0.76 * p);
        ctx.strokeStyle = '#4ade80';
        ctx.lineWidth = 6;
        ctx.beginPath();
        ctx.moveTo(W * 0.12, H * 0.78);
        ctx.quadraticCurveTo(W * 0.5, H * 0.68, endX, H * 0.78);
        ctx.stroke();
        break;
      }

      case 'hip_abduction': {
        // 轻盈蝶步：荧光蓝蝶展翅飞舞
        const flap = Math.abs(Math.sin(now * 0.012));
        for (let i = 0; i < 3; i++) {
          const bx = W * (0.2 + i * 0.28) + Math.sin(now * 0.003 + i) * 14;
          const by = H * (0.72 - p * 0.42 - i * 0.06);
          ctx.fillStyle = 'rgba(99,102,241,0.85)';
          ctx.beginPath();
          ctx.ellipse(bx - 7, by, 9 * (0.4 + 0.6 * flap), 6, -0.3, 0, Math.PI * 2);
          ctx.ellipse(bx + 7, by, 9 * (0.4 + 0.6 * flap), 6, 0.3, 0, Math.PI * 2);
          ctx.fill();
        }
        break;
      }

      default:
        break;
    }
  } finally {
    ctx.restore();
  }
}
