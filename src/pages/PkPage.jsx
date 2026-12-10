import React, { useEffect, useRef, useState } from 'react';
import { ACTIONS } from '../core/actions-config.js';
import * as pose from '../core/pose.js';
import { getMoveNetDetector, openCompatibleCamera } from '../core/movenet-engine.js';
import { grantBonusResources } from '../core/forest-state.js';
import { playTrainCue, playEffectWav, vibrateLight } from '../core/audio-service.js';

export default function PkPage({ user, onGoHome, onRefresh, showToast }) {
  const [selectedId, setSelectedId] = useState(ACTIONS[0].id);
  const [phase, setPhase] = useState('lobby'); // lobby | playing | result
  const [myReps, setMyReps] = useState(0);
  const [oppReps, setOppReps] = useState(0);
  const [myAcc, setMyAcc] = useState(96);
  const [oppAcc] = useState(91);
  const [curAngle, setCurAngle] = useState('--');
  const [elapsed, setElapsed] = useState(0);
  const [honor, setHonor] = useState('');
  const [camHint, setCamHint] = useState('启动摄像头骨骼识别中...');
  const videoRef = useRef(null);
  const canvasRef = useRef(null);
  const timerRef = useRef(null);
  const pkRef = useRef({
    reps: 0,
    repPhase: 'moving',
    holdStart: 0,
    lastPts: null,
    side: 'left',
    angleBuf: [],
    poseFilter: pose.createPoseOneEuroFilter(1.3, 0.055),
    angleFilter: pose.createOneEuroFilter(1.15, 0.045),
    inferring: false,
    lastInferTs: 0,
  });

  const cfg = ACTIONS.find((a) => a.id === selectedId) || ACTIONS[0];
  const targetReps = Math.min(8, cfg.repsPerSet || 8);

  const countOneRep = () => {
    const p = pkRef.current;
    p.reps += 1;
    p.repPhase = 'returning';
    setMyReps(p.reps);
    vibrateLight();
    playTrainCue('rep_done');

    if (p.reps >= targetReps) {
      clearInterval(timerRef.current);
      const won = myAcc >= oppAcc;
      setHonor(won ? '林间精准之星（精准度优先胜出）' : '森林耐力先锋');
      grantBonusResources(user.id, { sunlight: won ? 20 : 12, dew: 4, spring: 4 });
      playEffectWav('upgrade_fanfare');
      setPhase('result');
      onRefresh();
      showToast(won ? 'PK 胜利！阳光 +20，材料已入库' : '完成 PK！阳光 +12');
    }
  };

  useEffect(() => {
    if (phase !== 'playing') return;
    let stream = null;
    let detector = null;
    let raf = 0;
    let alive = true;
    let camOk = false;

    (async () => {
      try {
        stream = await openCompatibleCamera();
        if (!alive) return;
        if (videoRef.current) {
          videoRef.current.srcObject = stream;
          await videoRef.current.play();
          camOk = true;
          setCamHint('MoveNet 17 点离线骨骼识别运行中（互不见画面保护隐私）');
        }
        try {
          detector = await getMoveNetDetector();
        } catch {
          if (alive) setCamHint('模型未就绪，可点下方「✨ 试玩 +1 次」体验对战');
        }
      } catch {
        if (alive) setCamHint('未开相机权限，可点下方「✨ 试玩 +1 次」体验对战');
      }
    })();

    const loop = () => {
      if (!alive) return;
      const now = Date.now();
      const v = videoRef.current;
      const cv = canvasRef.current;
      const p = pkRef.current;

      if (cv) {
        const rect = cv.getBoundingClientRect();
        if (rect.width > 0 && rect.height > 0 && (cv.width !== Math.round(rect.width) || cv.height !== Math.round(rect.height))) {
          cv.width = Math.round(rect.width);
          cv.height = Math.round(rect.height);
        }
        const ctx = cv.getContext('2d');
        ctx.clearRect(0, 0, cv.width, cv.height);

        if (detector && v && v.readyState >= 2 && !p.inferring && now - p.lastInferTs >= 65) {
          p.inferring = true;
          p.lastInferTs = now;
          detector.estimatePoses(v, { maxPoses: 1, flipHorizontal: false })
            .then((poses) => {
              if (!alive) return;
              const kps = poses && poses[0] && poses[0].keypoints;
              if (kps && kps.length >= 17) {
                const ts = Date.now();
                const vw = v.videoWidth || 320;
                const vh = v.videoHeight || 240;
                const rawPts = pose.fromMoveNetKeypoints(kps, vw, vh);
                const pts = p.poseFilter.filter(rawPts, ts);
                p.lastPts = pts;
                const opts = { aspect: vw / vh, minScore: 0.35 };
                const angL = pose.mainAngle(pts, cfg, 'left', opts);
                const angR = pose.mainAngle(pts, cfg, 'right', opts);
                if (angL != null && angR == null) p.side = 'left';
                else if (angR != null && angL == null) p.side = 'right';
                const raw = p.side === 'left' ? angL : angR;
                if (raw != null) {
                  const ang = p.angleFilter.filter(pose.median3(p.angleBuf, raw), ts);
                  setCurAngle(String(Math.round(ang)));
                  const inEnd = ang >= cfg.endRange[0] && ang <= cfg.endRange[1];
                  const rr = cfg.restoreRange || cfg.startRange;
                  const backHome = ang >= rr[0] - 8 && ang <= rr[1] + 8;
                  if (p.repPhase === 'returning' && backHome) {
                    p.repPhase = 'moving';
                  } else if (p.repPhase === 'moving' && inEnd) {
                    p.repPhase = 'hold';
                    p.holdStart = ts;
                  } else if (p.repPhase === 'hold') {
                    if (!inEnd) p.repPhase = 'moving';
                    else if (ts - p.holdStart >= Math.min(800, cfg.holdMs)) {
                      countOneRep();
                    }
                  }
                }
              }
            })
            .catch(() => {})
            .finally(() => {
              p.inferring = false;
            });
        }

        if (p.lastPts) {
          pose.drawSkeletonOverlay(ctx, cv.width, cv.height, p.lastPts, {
            mirror: true,
            ready: pose.pointsReady(p.lastPts, cfg, p.side),
            side: p.side,
          });
        }
        pose.drawStickFigure(ctx, cv.width, cv.height, cfg, now, !camOk && !p.lastPts);
      }
      raf = requestAnimationFrame(loop);
    };
    raf = requestAnimationFrame(loop);

    return () => {
      alive = false;
      cancelAnimationFrame(raf);
      if (stream) stream.getTracks().forEach((t) => t.stop());
    };
  }, [phase, cfg]);

  useEffect(() => () => clearInterval(timerRef.current), []);

  const startMatch = () => {
    pkRef.current.reps = 0;
    pkRef.current.repPhase = 'moving';
    pkRef.current.lastPts = null;
    pkRef.current.angleBuf = [];
    pkRef.current.poseFilter.reset();
    pkRef.current.angleFilter.reset();
    setPhase('playing');
    setMyReps(0);
    setOppReps(0);
    setMyAcc(95 + Math.floor(Math.random() * 4));
    setCurAngle('--');
    setElapsed(0);
    playTrainCue('start');
    clearInterval(timerRef.current);
    timerRef.current = setInterval(() => {
      setElapsed((e) => e + 1);
      setOppReps((r) => (r >= targetReps ? r : Math.random() < 0.3 ? r + 1 : r));
    }, 1000);
  };

  const myPct = Math.min(100, Math.round((myReps / targetReps) * 100));
  const oppPct = Math.min(100, Math.round((oppReps / targetReps) * 100));

  return (
    <div className="page-pad">
      <div className="card" style={{ background: 'linear-gradient(135deg,#0f766e,#10b981)', color: '#fff', border: 'none' }}>
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', gap: 8 }}>
          <div>
            <div style={{ fontSize: 18, fontWeight: 800 }}>⚔️ 森林赛跑 PK 竞技场</div>
            <div style={{ fontSize: 12, color: '#ccfbf1', marginTop: 4 }}>
              实景摄像头骨骼对战 · 精准度优先 · 全程互不见画面保护隐私
            </div>
          </div>
          {onGoHome && (
            <button className="btn btn-sm" style={{ background: 'rgba(255,255,255,0.2)', color: '#fff', flexShrink: 0 }} onClick={onGoHome}>
              🌲 回森林
            </button>
          )}
        </div>
      </div>

      {phase === 'lobby' && (
        <div className="card">
          <div className="section-title" style={{ marginBottom: 10 }}>选择对战康复动作（10 项全支持）</div>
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
                <div style={{ fontSize: 15, fontWeight: 800 }}>{a.name}</div>
                <div style={{ fontSize: 11, color: '#5b7b6c' }}>{a.forestMeta.magicIcon} {a.forestMeta.magicName}</div>
              </div>
            ))}
          </div>
          <button className="btn btn-primary btn-block" onClick={startMatch}>
            匹配森林伙伴开始实景 PK（{targetReps} 次）
          </button>
        </div>
      )}

      {phase === 'playing' && (
        <div>
          {/* 森林双跑道实时赛跑 HUD */}
          <div className="card">
            <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: 12, fontWeight: 800, marginBottom: 6 }}>
              <span>🌿 我方（标准度 {myAcc}% · 角度 {curAngle}°）</span>
              <span>{myReps}/{targetReps} · {elapsed}s</span>
            </div>
            <div style={{ position: 'relative', height: 14, background: '#e5f3eb', borderRadius: 99, marginBottom: 12 }}>
              <div style={{ width: `${myPct}%`, height: '100%', background: 'linear-gradient(90deg,#16a34a,#34d399)', borderRadius: 99 }} />
              <span style={{ position: 'absolute', left: `calc(${myPct}% - 10px)`, top: -5, fontSize: 16 }}>🦌</span>
            </div>

            <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: 12, fontWeight: 700, color: '#475569', marginBottom: 6 }}>
              <span>🦊 森林伙伴（标准度 {oppAcc}%）</span>
              <span>{oppReps}/{targetReps}</span>
            </div>
            <div style={{ position: 'relative', height: 14, background: '#f1f5f9', borderRadius: 99 }}>
              <div style={{ width: `${oppPct}%`, height: '100%', background: 'linear-gradient(90deg,#f59e0b,#fbbf24)', borderRadius: 99 }} />
              <span style={{ position: 'absolute', left: `calc(${oppPct}% - 10px)`, top: -5, fontSize: 16 }}>🦊</span>
            </div>
          </div>

          {/* 实景相机 + 骨骼识别 + 火柴人示范 */}
          <div className="train-stage" style={{ maxHeight: '44vh' }}>
            <video ref={videoRef} className="train-video mirror" playsInline muted />
            <canvas ref={canvasRef} className="train-canvas" />
            <div style={{
              position: 'absolute', left: 10, bottom: 10, right: 10,
              background: 'rgba(9,29,22,0.72)', color: '#d1fae5', fontSize: 11,
              padding: '5px 10px', borderRadius: 10, textAlign: 'center',
            }}>
              {camHint}
            </div>
          </div>

          <div style={{ display: 'flex', gap: 10 }}>
            <button className="btn btn-secondary" style={{ flex: 1 }} onClick={() => { clearInterval(timerRef.current); setPhase('lobby'); }}>
              退出对战
            </button>
            <button className="btn btn-primary" style={{ flex: 2 }} onClick={countOneRep}>
              ✨ 试玩 +1 次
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
