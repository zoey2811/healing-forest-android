import React, { useEffect, useRef, useState } from 'react';
import { ZONES, getForestViewModel, upgradeZone, petAnimal } from '../core/forest-state.js';
import { isMuted, setMuted, playZoneAmbient, stopZoneAmbient, playEffectWav } from '../core/audio-service.js';

const HEALING_QUOTES = [
  '每一次规律伸展，都在为这片森林注入新生机。',
  '慢慢来，不着急，身体正一天天变得更有力量。',
  '微风拂过林梢，今天的你已经比昨天更稳健。',
  '阳光穿过树叶洒下，坚持本身就是最美的奇迹。',
];

export default function ZoneScenePage({ zoneId, ownerId, readonly, onBack, onRefresh, showToast }) {
  const [curZoneId, setCurZoneId] = useState(zoneId || 'ancient_tree');
  const [muted, setMutedState] = useState(isMuted());
  const [quote, setQuote] = useState('');
  const [, setTick] = useState(0);
  const canvasRef = useRef(null);
  const particlesRef = useRef([]);

  const vm = getForestViewModel(ownerId);
  const zoneIdx = Math.max(0, ZONES.findIndex((z) => z.id === curZoneId));
  const zone = vm.zones[zoneIdx] || vm.zones[0];

  useEffect(() => {
    playZoneAmbient(curZoneId);
    return () => stopZoneAmbient();
  }, [curZoneId]);

  useEffect(() => {
    let raf = 0;
    const render = () => {
      const cv = canvasRef.current;
      if (cv) {
        const rect = cv.getBoundingClientRect();
        if (cv.width !== rect.width || cv.height !== rect.height) {
          cv.width = rect.width;
          cv.height = rect.height;
        }
        const ctx = cv.getContext('2d');
        ctx.clearRect(0, 0, cv.width, cv.height);
        const list = particlesRef.current;
        for (let i = list.length - 1; i >= 0; i--) {
          const p = list[i];
          p.x += p.vx;
          p.y += p.vy;
          p.alpha -= 0.018;
          if (p.alpha <= 0) {
            list.splice(i, 1);
            continue;
          }
          ctx.fillStyle = `rgba(${p.rgb},${p.alpha.toFixed(2)})`;
          ctx.beginPath();
          ctx.arc(p.x, p.y, p.r, 0, Math.PI * 2);
          ctx.fill();
        }
      }
      raf = requestAnimationFrame(render);
    };
    raf = requestAnimationFrame(render);
    return () => cancelAnimationFrame(raf);
  }, []);

  const handleTapScene = (e) => {
    const rect = e.currentTarget.getBoundingClientRect();
    const x = e.clientX - rect.left;
    const y = e.clientY - rect.top;
    const colors = ['110,231,183', '253,224,71', '255,255,255', '56,189,248'];
    for (let i = 0; i < 16; i++) {
      const ang = (Math.PI * 2 * i) / 16 + Math.random() * 0.4;
      const spd = 1.2 + Math.random() * 2.8;
      particlesRef.current.push({
        x,
        y,
        vx: Math.cos(ang) * spd,
        vy: Math.sin(ang) * spd - 0.8,
        r: 2.5 + Math.random() * 3.5,
        alpha: 1,
        rgb: colors[i % colors.length],
      });
    }
    playEffectWav('pet_chirp');
    setQuote(HEALING_QUOTES[Math.floor(Math.random() * HEALING_QUOTES.length)]);
  };

  const handleToggleMute = () => {
    const next = !muted;
    setMuted(next);
    setMutedState(next);
    if (!next) playZoneAmbient(curZoneId);
  };

  const handleSwitchZone = (delta) => {
    const nextIdx = (zoneIdx + delta + ZONES.length) % ZONES.length;
    setCurZoneId(ZONES[nextIdx].id);
    setQuote('');
  };

  const handleUpgrade = () => {
    const r = upgradeZone(ownerId, zone.id);
    if (r.ok) {
      playEffectWav('upgrade_fanfare');
      onRefresh();
      setTick((t) => t + 1);
    }
    showToast(r.msg);
  };

  const costText = zone.nextCost
    ? Object.entries(zone.nextCost)
        .map(([k, v]) => {
          const map = { dew: '💧', spring: '🌊', soil: '🪨', wood: '🪵', sunlight: '☀️' };
          return `${map[k] || k}${v}`;
        })
        .join(' ')
    : '已达最高繁茂等级';

  return (
    <div className="scene-screen">
      <div className="scene-stage" onClick={handleTapScene}>
        <img className="scene-bg-img" src={zone.scene} alt={zone.name} />
        <canvas ref={canvasRef} className="scene-canvas" />

        <div className="scene-top-bar" onClick={(e) => e.stopPropagation()}>
          <button className="scene-pill-btn" onClick={onBack}>← 返回森林</button>
          <div style={{ display: 'flex', gap: 8 }}>
            <button className="scene-pill-btn" onClick={() => handleSwitchZone(-1)}>◀</button>
            <button className="scene-pill-btn" onClick={() => handleSwitchZone(1)}>▶</button>
            <button className="scene-pill-btn" onClick={handleToggleMute}>
              {muted ? '🔇 静音' : '🔊 音效'}
            </button>
          </div>
        </div>

        {/* 场景内常驻森林小动物互动气泡 */}
        {(() => {
          const unlocked = vm.animals.filter((a) => a.unlocked);
          const visitor = unlocked[zoneIdx % Math.max(1, unlocked.length)] || vm.animals[0];
          if (!visitor) return null;
          return (
            <div
              onClick={(e) => {
                e.stopPropagation();
                playEffectWav('pet_chirp');
                if (!readonly) {
                  const r = petAnimal(ownerId, visitor.id);
                  if (r.ok) {
                    onRefresh();
                    setTick((t) => t + 1);
                  }
                  showToast(r.msg);
                }
                setQuote(`${visitor.icon} ${visitor.name}：「${visitor.quote}」`);
              }}
              style={{
                position: 'absolute', right: 16, bottom: quote ? 76 : 22,
                background: 'rgba(9,29,22,0.78)', border: '1.5px solid rgba(110,231,183,0.55)',
                borderRadius: 99, padding: '8px 14px', color: '#ecfdf5',
                display: 'flex', alignItems: 'center', gap: 6, cursor: 'pointer', fontSize: 13, fontWeight: 700,
              }}
            >
              <span style={{ fontSize: 20 }}>{visitor.icon}</span>
              <span>点我互动</span>
            </div>
          );
        })()}

        {quote && (
          <div style={{
            position: 'absolute', left: 16, right: 16, bottom: 18,
            background: 'rgba(9,29,22,0.78)', color: '#d1fae5',
            padding: '10px 14px', borderRadius: 14, fontSize: 13, textAlign: 'center',
          }}>
            {quote}
          </div>
        )}
      </div>

      <div className="scene-bottom-panel">
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
          <div>
            <div style={{ fontSize: 18, fontWeight: 800 }}>
              {zone.name} <span style={{ fontSize: 13, color: '#6ee7b7' }}>Lv.{zone.level} / Lv.3</span>
            </div>
            <div style={{ fontSize: 12, color: '#a7f3d0', marginTop: 3 }}>{zone.sceneDesc}</div>
          </div>
        </div>

        {!readonly && (
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginTop: 12, gap: 10 }}>
            <div style={{ fontSize: 12, color: '#fde68a' }}>
              {zone.isMax ? '已达满级繁茂形态' : `升级消耗：${costText}`}
            </div>
            {!zone.isMax && (
              <button className="btn btn-primary btn-sm" onClick={handleUpgrade}>
                升级至 Lv.{zone.level + 1}
              </button>
            )}
          </div>
        )}
      </div>
    </div>
  );
}
