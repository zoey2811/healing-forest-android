import React, { useEffect, useRef, useState } from 'react';
import { ACTIONS } from '../core/actions-config.js';
import { drawStickFigure } from '../core/pose.js';
import { grantBonusResources } from '../core/forest-state.js';
import { playTrainCue, playEffectWav } from '../core/audio-service.js';

export default function PkPage({ user, onRefresh, showToast }) {
  const [selectedId, setSelectedId] = useState(ACTIONS[0].id);
  const [phase, setPhase] = useState('lobby'); // lobby | playing | result
  const [myReps, setMyReps] = useState(0);
  const [oppReps, setOppReps] = useState(0);
  const [myAcc, setMyAcc] = useState(96);
  const [oppAcc] = useState(91);
  const [elapsed, setElapsed] = useState(0);
  const [honor, setHonor] = useState('');
  const canvasRef = useRef(null);
  const timerRef = useRef(null);

  const cfg = ACTIONS.find((a) => a.id === selectedId) || ACTIONS[0];
  const targetReps = Math.min(8, cfg.repsPerSet || 8);

  useEffect(() => {
    if (phase !== 'playing') return;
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
        drawStickFigure(ctx, cv.width, cv.height, cfg, Date.now(), true);
      }
      raf = requestAnimationFrame(render);
    };
    raf = requestAnimationFrame(render);
    return () => cancelAnimationFrame(raf);
  }, [phase, cfg]);

  useEffect(() => () => clearInterval(timerRef.current), []);

  const startMatch = () => {
    setPhase('playing');
    setMyReps(0);
    setOppReps(0);
    setMyAcc(95 + Math.floor(Math.random() * 4));
    setElapsed(0);
    playTrainCue('start');
    clearInterval(timerRef.current);
    timerRef.current = setInterval(() => {
      setElapsed((e) => e + 1);
      setOppReps((r) => {
        if (r >= targetReps) return r;
        return Math.random() < 0.35 ? r + 1 : r;
      });
    }, 1000);
  };

  const handleMyRep = () => {
    if (phase !== 'playing') return;
    playTrainCue('rep_done');
    setMyReps((prev) => {
      const next = prev + 1;
      if (next >= targetReps) {
        clearInterval(timerRef.current);
        const won = myAcc >= oppAcc;
        setHonor(won ? '林间精准之星（精准度优先胜出）' : '森林耐力先锋');
        grantBonusResources(user.id, { sunlight: won ? 20 : 12, dew: 4, spring: 4 });
        playEffectWav('upgrade_fanfare');
        setPhase('result');
        onRefresh();
        showToast(won ? 'PK 胜利！阳光 +20，材料已入库' : '完成 PK！阳光 +12');
      }
      return next;
    });
  };

  return (
    <div className="page-pad">
      <div className="card" style={{ background: 'linear-gradient(135deg,#0f766e,#10b981)', color: '#fff', border: 'none' }}>
        <div style={{ fontSize: 18, fontWeight: 800 }}>森林赛跑 PK 竞技场</div>
        <div style={{ fontSize: 12, color: '#ccfbf1', marginTop: 4 }}>
          精准度优先、同分比用时 · 全程互不见画面保护隐私
        </div>
      </div>

      {phase === 'lobby' && (
        <div className="card">
          <div className="section-title" style={{ marginBottom: 10 }}>选择对战康复动作</div>
          <div style={{ display: 'flex', flexDirection: 'column', gap: 8, marginBottom: 14 }}>
            {ACTIONS.map((a) => (
              <div
                key={a.id}
                onClick={() => setSelectedId(a.id)}
                style={{
                  padding: '10px 12px', borderRadius: 12, cursor: 'pointer',
                  border: `1.5px solid ${selectedId === a.id ? '#16a34a' : '#e2e8f0'}`,
                  background: selectedId === a.id ? '#f0fdf4' : '#fff',
                }}
              >
                <div style={{ fontSize: 14, fontWeight: 800 }}>{a.name}</div>
                <div style={{ fontSize: 11, color: '#5b7b6c' }}>{a.forestMeta.magicIcon} {a.forestMeta.magicName}</div>
              </div>
            ))}
          </div>
          <button className="btn btn-primary btn-block" onClick={startMatch}>
            匹配森林伙伴开始 PK（{targetReps} 次）
          </button>
        </div>
      )}

      {phase === 'playing' && (
        <div>
          <div className="card">
            <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: 13, fontWeight: 800, marginBottom: 8 }}>
              <span>🌿 我方（标准度 {myAcc}%）</span>
              <span>{myReps}/{targetReps} · {elapsed}s</span>
            </div>
            <div style={{ height: 10, background: '#e5f3eb', borderRadius: 99, overflow: 'hidden', marginBottom: 12 }}>
              <div style={{ width: `${(myReps / targetReps) * 100}%`, height: '100%', background: '#16a34a' }} />
            </div>

            <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: 13, fontWeight: 700, color: '#475569', marginBottom: 8 }}>
              <span>🦊 森林伙伴（标准度 {oppAcc}%）</span>
              <span>{oppReps}/{targetReps}</span>
            </div>
            <div style={{ height: 10, background: '#f1f5f9', borderRadius: 99, overflow: 'hidden' }}>
              <div style={{ width: `${(oppReps / targetReps) * 100}%`, height: '100%', background: '#f59e0b' }} />
            </div>
          </div>

          <div style={{ height: 240, background: '#091d16', borderRadius: 16, overflow: 'hidden', marginBottom: 12 }}>
            <canvas ref={canvasRef} style={{ width: '100%', height: '100%' }} />
          </div>

          <div style={{ display: 'flex', gap: 10 }}>
            <button className="btn btn-secondary" style={{ flex: 1 }} onClick={() => { clearInterval(timerRef.current); setPhase('lobby'); }}>
              退出对战
            </button>
            <button className="btn btn-primary" style={{ flex: 2 }} onClick={handleMyRep}>
              完成 1 次标准动作（+1）
            </button>
          </div>
        </div>
      )}

      {phase === 'result' && (
        <div className="card" style={{ textAlign: 'center' }}>
          <div style={{ fontSize: 36 }}>🏆</div>
          <div style={{ fontSize: 18, fontWeight: 900, marginTop: 6 }}>{honor}</div>
          <div style={{ fontSize: 13, color: '#5b7b6c', margin: '8px 0 16px' }}>
            我方 {myReps} 次（标准度 {myAcc}%，用时 {elapsed}s） vs 伙伴 {oppReps} 次（标准度 {oppAcc}%）
          </div>
          <button className="btn btn-primary btn-block" onClick={() => setPhase('lobby')}>
            返回竞技大厅
          </button>
        </div>
      )}
    </div>
  );
}
