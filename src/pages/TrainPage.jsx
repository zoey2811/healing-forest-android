import React, { useEffect, useRef, useState } from 'react';
import { ACTIONS } from '../core/actions-config.js';
import * as pose from '../core/pose.js';
import { drawMagicEffect } from '../core/magic-fx.js';
import { getMoveNetDetector, openCompatibleCamera } from '../core/movenet-engine.js';
import { recordTrainingSession } from '../core/forest-state.js';
import { uploadRehabRecord, updateRecordPain, sendMessage } from '../core/account-service.js';
import {
  playTrainCue,
  speakText,
  vibrateLight,
  createVoiceCommandListener,
} from '../core/audio-service.js';

export default function TrainPage({ user, params, onBack, onRefresh, showToast }) {
  const baseCfg = ACTIONS.find((a) => a.id === (params && params.actionId)) || ACTIONS[0];
  const cfg = {
    ...baseCfg,
    repsPerSet: params && params.targetReps ? Number(params.targetReps) : baseCfg.repsPerSet,
    endRange:
      params && params.targetAngle
        ? [Math.max(20, Number(params.targetAngle) - 12), Math.min(175, Number(params.targetAngle) + 15)]
        : baseCfg.endRange,
  };
  const meta = cfg.forestMeta;

  const [started, setStarted] = useState(false);
  const [paused, setPaused] = useState(false);
  const [mirror, setMirror] = useState(true);
  const [precisionMode, setPrecisionMode] = useState(false);
  const [camStatus, setCamStatus] = useState('正在启动前置摄像头与离线 AI 骨骼引擎...');
  const [camReady, setCamReady] = useState(false);
  const [count, setCount] = useState(0);
  const [curAngle, setCurAngle] = useState('--');
  const [phaseText, setPhaseText] = useState('待开始');
  const [prompt, setPrompt] = useState(cfg.prompts.ready);
  const [calibrating, setCalibrating] = useState(false);
  const [calibPct, setCalibPct] = useState(0);
  const [phoneTilt, setPhoneTilt] = useState('0.0°');
  const [baselineText, setBaselineText] = useState('待校准');
  const [voiceText, setVoiceText] = useState('语音口令待命中');
  const [voiceChipsOpen, setVoiceChipsOpen] = useState(false);
  const [comboPopup, setComboPopup] = useState('');
  const [rewardModal, setRewardModal] = useState(null);
  const [selectedPain, setSelectedPain] = useState(-1);
  const [logCount, setLogCount] = useState(0);

  const videoRef = useRef(null);
  const canvasRef = useRef(null);
  const comboTimerRef = useRef(null);
  const stateRef = useRef({
    started: false,
    paused: false,
    mirror: true,
    precisionMode: false,
    repPhase: 'idle',
    holdStart: 0,
    countVal: 0,
    comboVal: 0,
    side: 'left',
    lastPts: null,
    curAngleVal: null,
    angleBuf: [],
    holdAngles: [],
    peakAngle: 0,
    warnings: 0,
    sessionId: `sess_${Date.now()}`,
    poseFilter: pose.createPoseOneEuroFilter(1.3, 0.055),
    angleFilter: pose.createOneEuroFilter(1.15, 0.045),
    boneGuard: pose.createBoneLengthGuard(),
    gravityVec: { gx: 0, gy: 1 },
    phoneTiltDeg: 0,
    baselineOffset: 0,
    baselineSamples: [],
    calibStartTs: 0,
    angleLog: [],
    particles: [],
    startTs: 0,
    inferring: false,
    lastInferTs: 0,
  });

  useEffect(() => { stateRef.current.paused = paused; }, [paused]);
  useEffect(() => { stateRef.current.mirror = mirror; }, [mirror]);
  useEffect(() => { stateRef.current.precisionMode = precisionMode; }, [precisionMode]);

  // 重力倾角监听
  useEffect(() => {
    let smooth = null;
    const onMotion = (e) => {
      const g = e.accelerationIncludingGravity;
      if (!g || g.x == null || g.y == null) return;
      const ax = Number(g.x || 0) / 9.8;
      const ay = Number(g.y || 0) / 9.8;
      const az = Number(g.z || 0) / 9.8;
      if (!smooth) smooth = { x: ax, y: ay, z: az };
      else {
        smooth.x = smooth.x * 0.85 + ax * 0.15;
        smooth.y = smooth.y * 0.85 + ay * 0.15;
        smooth.z = smooth.z * 0.85 + az * 0.15;
      }
      if (Math.hypot(smooth.x, smooth.y) > 0.35 && Math.abs(smooth.z) < 0.88) {
        let rad = Math.atan2(smooth.x, Math.abs(smooth.y));
        const maxRad = (25 * Math.PI) / 180;
        rad = Math.max(-maxRad, Math.min(maxRad, rad));
        stateRef.current.gravityVec = { gx: Math.sin(rad), gy: Math.cos(rad) };
        stateRef.current.phoneTiltDeg = +(rad * 180 / Math.PI).toFixed(1);
        setPhoneTilt(`${stateRef.current.phoneTiltDeg.toFixed(1)}°`);
      }
    };
    window.addEventListener('devicemotion', onMotion);
    return () => window.removeEventListener('devicemotion', onMotion);
  }, []);

  const triggerVoiceCmd = (cmd) => {
    if (cmd === 'start') handleStart();
    else if (cmd === 'pause') setPaused(true);
    else if (cmd === 'resume') setPaused(false);
    else if (cmd === 'restart') handleRestart();
    else if (cmd === 'exit') onBack();
  };

  useEffect(() => {
    const vc = createVoiceCommandListener(
      (cmdObj) => triggerVoiceCmd(cmdObj.cmd),
      (txt) => setVoiceText(txt)
    );
    vc.start();
    return () => vc.stop();
  }, []);

  const spawnBurst = () => {
    const s = stateRef.current;
    for (let i = 0; i < 16; i++) {
      s.particles.push({
        x: 0.25 + Math.random() * 0.5,
        y: 0.3 + Math.random() * 0.35,
        vx: (Math.random() - 0.5) * 0.012,
        vy: -0.006 - Math.random() * 0.01,
        r: 3 + Math.random() * 3.5,
        alpha: 1,
        color: meta.themeColor || '#34d399',
      });
    }
  };

  const finishRep = (angle) => {
    const s = stateRef.current;
    s.countVal += 1;
    s.comboVal += 1;
    s.holdAngles.push(angle);
    if (angle > s.peakAngle) s.peakAngle = angle;
    s.repPhase = 'returning';
    setCount(s.countVal);
    vibrateLight();
    spawnBurst();

    const gain = meta.rewardPerRep || 1;
    const pop = s.comboVal >= 2
      ? `+${gain} ${meta.resourceIcon}${meta.resourceName} · 🔥 ${s.comboVal}连击!`
      : `✨ +${gain} ${meta.resourceIcon}${meta.resourceName}`;
    setComboPopup(pop);
    clearTimeout(comboTimerRef.current);
    comboTimerRef.current = setTimeout(() => setComboPopup(''), 1150);

    const avgAngle = s.holdAngles.reduce((a, b) => a + b, 0) / Math.max(1, s.holdAngles.length);
    const accuracy = Math.max(68, Math.min(100, 98 - s.warnings * 3));
    const stability = Math.max(70, Math.min(100, 95 - s.warnings * 2));

    uploadRehabRecord({
      sessionId: s.sessionId,
      patientId: user.id,
      actionId: cfg.id,
      actionName: cfg.name,
      reps: s.countVal,
      deltaReps: 1,
      targetReps: cfg.repsPerSet,
      avgAngle: Math.round(avgAngle),
      peakAngle: Math.round(s.peakAngle),
      accuracy,
      stability,
      warnings: s.warnings,
    });

    if (s.countVal >= cfg.repsPerSet) {
      s.repPhase = 'done';
      setPhaseText('丰收完成');
      setPrompt('本组康复训练圆满完成！');
      playTrainCue('set_done');
      speakText('本组康复训练圆满完成');
      const summary = recordTrainingSession(user.id, {
        actionCfg: cfg,
        reps: s.countVal,
        accuracy,
        stability,
        completedSet: true,
      });
      if (params && params.replyTo) {
        sendMessage({
          fromUser: user,
          toId: params.replyTo,
          type: 'rx_report',
          text: `[训练回执] 已完成 ${cfg.name} ${s.countVal} 次（标准度 ${accuracy}%）`,
          payload: { actionName: cfg.name, reps: s.countVal, accuracy, peakAngle: Math.round(s.peakAngle) },
        });
      }
      setRewardModal(summary);
      setLogCount(s.angleLog.length);
      onRefresh();
    } else {
      playTrainCue('rep_done');
      setPrompt(`第 ${s.countVal} 次达标！收集 ${meta.resourceIcon} ${meta.resourceName}`);
      setPhaseText('缓慢还原');
    }
  };

  const runStateMachine = (angle, now) => {
    const s = stateRef.current;
    const eff = pose.getEffectiveRanges(cfg, s.precisionMode);
    const inEnd = angle >= eff.endRange[0] && angle <= eff.endRange[1];
    const rr = eff.restoreRange;
    const backHome = angle >= rr[0] - 8 && angle <= rr[1] + 8;

    if (s.repPhase === 'returning') {
      if (backHome) {
        s.repPhase = 'moving';
        setPhaseText('施展中');
        setPrompt(cfg.prompts.start);
      }
    } else if (s.repPhase === 'moving') {
      if (inEnd) {
        s.repPhase = 'hold';
        s.holdStart = now;
        setPhaseText('保持蓄力');
        setPrompt(`保持住，正在凝聚${meta.resourceName}...`);
        playTrainCue('hold');
      }
    } else if (s.repPhase === 'hold') {
      if (!inEnd) {
        s.repPhase = 'moving';
        setPhaseText('施展中');
        setPrompt(cfg.prompts.tooLow);
      } else if (now - s.holdStart >= cfg.holdMs) {
        finishRep(angle);
      }
    }
  };

  const getMagicProgress = (now) => {
    const s = stateRef.current;
    if (s.curAngleVal == null) {
      const t = (now % 4000) / 4000;
      return t < 0.5 ? t : 1 - t;
    }
    const startMid = (cfg.startRange[0] + cfg.startRange[1]) / 2;
    const endMid = (cfg.endRange[0] + cfg.endRange[1]) / 2;
    if (Math.abs(endMid - startMid) < 1) return 0.5;
    return Math.max(0, Math.min(1, (s.curAngleVal - startMid) / (endMid - startMid)));
  };

  // 低内存 320x240 摄像头（兼容手机前置 & 电视 USB 摄像头）+ 15 FPS 节流 MoveNet 17 点离线循环
  useEffect(() => {
    let stream = null;
    let detector = null;
    let raf = 0;
    let alive = true;
    let lastUi = 0;

    async function init() {
      try {
        stream = await openCompatibleCamera();
        if (!alive) return;
        if (videoRef.current) {
          videoRef.current.srcObject = stream;
          await videoRef.current.play();
          setCamReady(true);
          setCamStatus('摄像头已开启，正在加载 MoveNet 17 点离线模型...');
        }
        try {
          detector = await getMoveNetDetector();
          if (alive) setCamStatus('MoveNet 17 点离线骨骼引擎就绪（WASM 轻量加速）');
        } catch {
          if (alive) setCamStatus('骨骼模型初始化受限，可点「✨ 试玩+1」体验');
        }
      } catch {
        setCamStatus('未检测到摄像头或未开启权限，可点「✨ 试玩+1」体验');
      }
    }

    init();

    const loop = () => {
      if (!alive) return;
      const now = Date.now();
      const v = videoRef.current;
      const cv = canvasRef.current;
      const s = stateRef.current;

      if (cv) {
        const rect = cv.getBoundingClientRect();
        if (rect.width > 0 && rect.height > 0 && (cv.width !== Math.round(rect.width) || cv.height !== Math.round(rect.height))) {
          cv.width = Math.round(rect.width);
          cv.height = Math.round(rect.height);
        }
        const ctx = cv.getContext('2d');
        ctx.clearRect(0, 0, cv.width, cv.height);

        // 65ms (~15 FPS) 节流 + 单飞锁异步推理，手机/电视均流畅不闪退
        if (detector && v && v.readyState >= 2 && !s.paused && !s.inferring && now - s.lastInferTs >= 65) {
          s.inferring = true;
          s.lastInferTs = now;
          detector.estimatePoses(v, { maxPoses: 1, flipHorizontal: false })
            .then((poses) => {
              if (!alive) return;
              const kps = poses && poses[0] && poses[0].keypoints;
              if (kps && kps.length >= 17) {
                const ts = Date.now();
                const vw = v.videoWidth || 320;
                const vh = v.videoHeight || 240;
                const rawPts = pose.fromMoveNetKeypoints(kps, vw, vh);
                const pts = s.poseFilter.filter(rawPts, ts);
                s.lastPts = pts;
                const eff = pose.getEffectiveRanges(cfg, s.precisionMode);
                const opts = {
                  aspect: vw / vh,
                  gravityVec: s.gravityVec,
                  minScore: eff.minScore,
                };
                const angL = pose.mainAngle(pts, cfg, 'left', opts);
                const angR = pose.mainAngle(pts, cfg, 'right', opts);
                if (angL != null && angR == null) s.side = 'left';
                else if (angR != null && angL == null) s.side = 'right';
                const raw = s.side === 'left' ? angL : angR;

                if (raw != null && s.boneGuard.check(pts, cfg, s.side, opts.aspect)) {
                  const med = pose.median3(s.angleBuf, raw);
                  const flt = s.angleFilter.filter(med, ts);
                  if (s.repPhase === 'calibrating') {
                    s.baselineSamples.push(flt);
                  } else {
                    const cal = Math.max(0, Math.min(180, flt - s.baselineOffset));
                    s.curAngleVal = cal;
                    if (s.started && s.angleLog.length < 600) {
                      s.angleLog.push({
                        ts: ts - s.startTs,
                        raw: +raw.toFixed(1),
                        flt: +flt.toFixed(1),
                        cal: +cal.toFixed(1),
                        phase: s.repPhase,
                      });
                    }
                    if (ts - lastUi > 160) {
                      lastUi = ts;
                      setCurAngle(s.precisionMode ? cal.toFixed(1) : String(Math.round(cal)));
                      setLogCount(s.angleLog.length);
                    }
                    if (s.started && s.repPhase !== 'done') {
                      runStateMachine(cal, ts);
                    }
                  }
                }
              }
            })
            .catch(() => {})
            .finally(() => {
              s.inferring = false;
            });
        }

        // 1. 绘制 10 项专属 AR 森林魔法特效
        drawMagicEffect(ctx, cv.width, cv.height, cfg.id, getMagicProgress(now), now);

        // 2. 绘制庆祝爆发粒子
        for (let i = s.particles.length - 1; i >= 0; i--) {
          const pt = s.particles[i];
          pt.x += pt.vx;
          pt.y += pt.vy;
          pt.alpha -= 0.025;
          if (pt.alpha <= 0) {
            s.particles.splice(i, 1);
            continue;
          }
          ctx.save();
          ctx.globalAlpha = pt.alpha;
          ctx.fillStyle = pt.color;
          ctx.beginPath();
          ctx.arc(pt.x * cv.width, pt.y * cv.height, pt.r, 0, Math.PI * 2);
          ctx.fill();
          ctx.restore();
        }

        // 3. 绘制实时骨骼覆盖层 + 标准火柴人示范
        if (s.lastPts) {
          pose.drawSkeletonOverlay(ctx, cv.width, cv.height, s.lastPts, {
            mirror: s.mirror,
            ready: pose.pointsReady(s.lastPts, cfg, s.side),
            side: s.side,
          });
        }
        pose.drawStickFigure(ctx, cv.width, cv.height, cfg, now, !camReady && !s.lastPts);
      }
      raf = requestAnimationFrame(loop);
    };
    raf = requestAnimationFrame(loop);

    return () => {
      alive = false;
      cancelAnimationFrame(raf);
      clearTimeout(comboTimerRef.current);
      if (stream) stream.getTracks().forEach((t) => t.stop());
    };
  }, [camReady]);

  const handleStart = () => {
    const s = stateRef.current;
    if (s.started) return;
    s.started = true;
    s.startTs = Date.now();
    s.angleBuf = [];
    s.angleLog = [];
    s.baselineOffset = 0;
    s.baselineSamples = [];
    s.angleFilter.reset();
    s.boneGuard.reset();
    setStarted(true);
    setPaused(false);

    if (!camReady) {
      s.repPhase = 'moving';
      setPhaseText('施展中');
      setPrompt(cfg.prompts.start);
      setBaselineText('0.0°');
      playTrainCue('start');
      return;
    }

    s.repPhase = 'calibrating';
    s.calibStartTs = Date.now();
    setCalibrating(true);
    setCalibPct(0);
    setPhaseText('零点校准');
    setPrompt('请保持自然起始姿势，正在进行 1.5 秒零点校准...');
    const timer = setInterval(() => {
      const elapsed = Date.now() - s.calibStartTs;
      setCalibPct(Math.min(100, Math.round((elapsed / 1500) * 100)));
      if (elapsed >= 1500) {
        clearInterval(timer);
        let offset = 0;
        if (s.baselineSamples.length >= 4) {
          const sorted = s.baselineSamples.slice().sort((a, b) => a - b);
          const med = sorted[Math.floor(sorted.length / 2)];
          const ideal = cfg.main.type === 'axis' ? Math.min(8, cfg.startRange[0] + 5) : (cfg.startRange[0] + cfg.startRange[1]) / 2;
          const diff = med - ideal;
          if (Math.abs(diff) <= 14) offset = Math.max(-10, Math.min(10, +diff.toFixed(1)));
        }
        s.baselineOffset = offset;
        s.repPhase = 'moving';
        setCalibrating(false);
        setBaselineText(offset === 0 ? '0.0°' : `${offset > 0 ? '+' : ''}${offset.toFixed(1)}°`);
        setPhaseText('施展中');
        setPrompt(cfg.prompts.start);
        playTrainCue('start');
      }
    }, 100);
  };

  const handleSimRep = () => {
    const s = stateRef.current;
    if (!s.started) {
      s.started = true;
      s.startTs = Date.now();
      setStarted(true);
    }
    if (s.repPhase === 'done') return;
    const eff = pose.getEffectiveRanges(cfg, s.precisionMode);
    const mid = (eff.endRange[0] + eff.endRange[1]) / 2;
    s.curAngleVal = mid;
    setCurAngle(s.precisionMode ? mid.toFixed(1) : String(Math.round(mid)));
    finishRep(mid);
  };

  const handleRestart = () => {
    const s = stateRef.current;
    s.countVal = 0;
    s.comboVal = 0;
    s.holdAngles = [];
    s.peakAngle = 0;
    s.warnings = 0;
    s.angleLog = [];
    s.sessionId = `sess_${Date.now()}`;
    s.repPhase = 'moving';
    s.started = true;
    setCount(0);
    setRewardModal(null);
    setSelectedPain(-1);
    setPhaseText('施展中');
    setPrompt(cfg.prompts.start);
    playTrainCue('start');
  };

  const handleCopyLog = () => {
    const logs = stateRef.current.angleLog || [];
    if (!logs.length) {
      showToast('暂无摄像头采样角度日志');
      return;
    }
    const csv = [
      `action=${cfg.id},mode=${precisionMode ? 'precision' : 'standard'},tilt=${stateRef.current.phoneTiltDeg},baseline=${stateRef.current.baselineOffset}`,
      'ts_ms,raw_deg,filtered_deg,calibrated_deg,phase',
      ...logs.map((r) => `${r.ts},${r.raw},${r.flt},${r.cal},${r.phase}`),
    ].join('\n');
    navigator.clipboard?.writeText(csv).then(() => showToast(`已复制 ${logs.length} 帧 0.1° 角度 CSV 日志`)).catch(() => showToast('复制失败，请检查剪贴板权限'));
  };

  const handleSelectPain = (level, label) => {
    setSelectedPain(level);
    updateRecordPain(stateRef.current.sessionId, level, label);
    showToast(level >= 6 ? '已记录疼痛反馈并通知康复师预警' : `已记录感受：${label}`);
  };

  const eff = pose.getEffectiveRanges(cfg, precisionMode);
  const pct = Math.min(100, Math.round((count / Math.max(1, cfg.repsPerSet)) * 100));

  return (
    <div className="page-pad">
      <div className="train-layout-tv">
      <div className="train-stage">
        <video ref={videoRef} className={`train-video ${mirror ? 'mirror' : ''}`} playsInline muted />
        <canvas ref={canvasRef} className="train-canvas" />

        <div style={{
          position: 'absolute', left: 10, top: 10, background: 'rgba(9,29,22,0.72)',
          color: '#ecfdf5', padding: '6px 10px', borderRadius: 12, fontSize: 12,
        }}>
          <div style={{ fontWeight: 800 }}>{cfg.name}</div>
          <div style={{ fontSize: 11, color: '#6ee7b7' }}>{meta.magicIcon} {meta.magicName}</div>
        </div>

        <button
          className="btn btn-sm"
          style={{
            position: 'absolute', right: 10, top: 10,
            background: precisionMode ? 'rgba(21,128,61,0.92)' : 'rgba(15,23,42,0.62)',
            color: '#fff', border: '1px solid rgba(134,239,172,0.5)', borderRadius: 99,
          }}
          onClick={() => setPrecisionMode((v) => !v)}
        >
          {precisionMode ? '📐 高精度' : '🌿 康复模式'}
        </button>

        {/* 连击飘字弹窗 */}
        {comboPopup && (
          <div style={{
            position: 'absolute', left: '50%', top: '42%', transform: 'translateX(-50%)',
            background: 'linear-gradient(135deg,#16a34a,#10b981)', border: '2px solid #fef08a',
            color: '#fff', padding: '8px 18px', borderRadius: 99, fontWeight: 900, fontSize: 15,
            whiteSpace: 'nowrap', boxShadow: '0 8px 24px rgba(22,163,74,0.45)',
          }}>
            {comboPopup}
          </div>
        )}

        {calibrating && (
          <div style={{
            position: 'absolute', inset: 0, background: 'rgba(9,29,22,0.62)',
            display: 'flex', alignItems: 'center', justifyContent: 'center', padding: 20,
          }}>
            <div style={{ background: '#0c261c', color: '#ecfdf5', borderRadius: 16, padding: 18, width: '100%', textAlign: 'center' }}>
              <div style={{ fontWeight: 800 }}>📐 正在校准自然起始零点...</div>
              <div style={{ fontSize: 12, color: '#a7f3d0', marginTop: 6 }}>重力倾角补偿 {phoneTilt}</div>
              <div style={{ height: 8, background: 'rgba(255,255,255,0.16)', borderRadius: 99, marginTop: 12, overflow: 'hidden' }}>
                <div style={{ width: `${calibPct}%`, height: '100%', background: '#34d399' }} />
              </div>
            </div>
          </div>
        )}

        {!started && (
          <div style={{
            position: 'absolute', inset: 0, background: 'rgba(9,29,22,0.42)',
            display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'flex-end', padding: 18,
          }}>
            <button className="btn btn-primary btn-block" onClick={handleStart}>
              {meta.magicIcon} 开始训练「{cfg.name}」
            </button>
            <div style={{ fontSize: 11, color: '#d1fae5', marginTop: 8, textAlign: 'center' }}>{camStatus}</div>
          </div>
        )}
      </div>

      {/* 远距大字 HUD */}
      <div>
      <div className="card">
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
          <div>
            <div style={{ fontSize: 15, fontWeight: 800 }}>{cfg.name}</div>
            <div style={{ fontSize: 12, color: '#5b7b6c', marginTop: 2 }}>
              当前角度 <b>{curAngle}°</b> · 目标 {eff.endRange[0]}~{eff.endRange[1]}°
            </div>
          </div>
          <div style={{ textAlign: 'right' }}>
            <div style={{ fontSize: 26, fontWeight: 900, color: '#15803d', lineHeight: 1 }}>
              {count}/{cfg.repsPerSet}
            </div>
            <div style={{ fontSize: 11, color: '#15803d', fontWeight: 700, marginTop: 2 }}>{phaseText}</div>
          </div>
        </div>

        <div style={{ height: 8, background: '#e5f3eb', borderRadius: 99, overflow: 'hidden', marginTop: 10 }}>
          <div style={{ width: `${pct}%`, height: '100%', background: 'linear-gradient(90deg,#16a34a,#10b981)' }} />
        </div>

        {precisionMode && (
          <div style={{
            marginTop: 8, padding: '6px 10px', borderRadius: 10, background: '#ecfdf5',
            display: 'flex', justifyContent: 'space-between', alignItems: 'center', fontSize: 11, color: '#14532d',
          }}>
            <span>📐 倾角 {phoneTilt} · 零点 {baselineText} · 0.1°</span>
            <button className="btn btn-secondary btn-sm" style={{ padding: '2px 8px', fontSize: 11 }} onClick={handleCopyLog}>
              复制日志({logCount})
            </button>
          </div>
        )}

        <div style={{ marginTop: 8, fontSize: 12, color: '#14532d', background: '#f4fbf6', padding: '8px 10px', borderRadius: 10 }}>
          {prompt}
        </div>

        {/* 可折叠语音快捷口令条 */}
        <div style={{ marginTop: 8 }}>
          <div
            onClick={() => setVoiceChipsOpen((v) => !v)}
            style={{ display: 'flex', justifyContent: 'space-between', fontSize: 11, color: '#5b7b6c', cursor: 'pointer' }}
          >
            <span>🎤 {voiceText}</span>
            <span style={{ color: '#15803d', fontWeight: 700 }}>{voiceChipsOpen ? '收起口令 ▴' : '快捷口令 ▾'}</span>
          </div>
          {voiceChipsOpen && (
            <div style={{ display: 'flex', flexWrap: 'wrap', gap: 6, marginTop: 8 }}>
              {[
                ['start', '“开始”'],
                ['pause', '“暂停”'],
                ['resume', '“继续”'],
                ['restart', '“再来一组”'],
                ['exit', '“回森林”'],
              ].map(([c, lbl]) => (
                <button key={c} className="btn btn-secondary btn-sm" style={{ padding: '4px 10px', fontSize: 11 }} onClick={() => triggerVoiceCmd(c)}>
                  {lbl}
                </button>
              ))}
            </div>
          )}
        </div>
      </div>

      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(4, 1fr)', gap: 8 }}>
        <button className="btn btn-secondary btn-sm" onClick={onBack}>返回</button>
        <button className="btn btn-secondary btn-sm" onClick={() => setMirror((v) => !v)}>
          镜像{mirror ? '开' : '关'}
        </button>
        <button className="btn btn-secondary btn-sm" onClick={handleSimRep}>✨ 试玩+1</button>
        <button className="btn btn-primary btn-sm" onClick={() => setPaused((v) => !v)}>
          {paused ? '继续' : '暂停'}
        </button>
      </div>
      </div>
      </div>

      {rewardModal && (
        <div className="modal-mask">
          <div className="modal-card">
            <div style={{ textAlign: 'center' }}>
              <div style={{ fontSize: 13, fontWeight: 800, color: '#15803d' }}>森林魔法丰收</div>
              <div style={{ fontSize: 19, fontWeight: 900, marginTop: 4 }}>
                完成 {rewardModal.reps} 次「{cfg.name}」
              </div>
            </div>
            <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 10, margin: '14px 0' }}>
              <div style={{ background: '#f0fdf4', padding: 12, borderRadius: 14, textAlign: 'center' }}>
                <div style={{ fontSize: 22 }}>{rewardModal.resourceIcon}</div>
                <div style={{ fontSize: 12 }}>{rewardModal.resourceName}</div>
                <div style={{ fontSize: 18, fontWeight: 900, color: '#15803d' }}>+{rewardModal.resourceGain}</div>
              </div>
              <div style={{ background: '#fffbeb', padding: 12, borderRadius: 14, textAlign: 'center' }}>
                <div style={{ fontSize: 22 }}>☀️</div>
                <div style={{ fontSize: 12 }}>生机阳光</div>
                <div style={{ fontSize: 18, fontWeight: 900, color: '#d97706' }}>+{rewardModal.sunlightGain}</div>
              </div>
            </div>

            <div style={{ background: '#f8fafc', padding: 10, borderRadius: 12, marginBottom: 12 }}>
              <div style={{ fontSize: 12, fontWeight: 700, marginBottom: 8 }}>🩺 练完关节感受如何？（同步康复师）</div>
              <div style={{ display: 'flex', gap: 6 }}>
                {[[0, '轻松无痛'], [3, '轻微酸胀'], [7, '有点疼痛']].map(([lv, lbl]) => (
                  <button
                    key={lv}
                    className={`btn btn-sm ${selectedPain === lv ? 'btn-primary' : 'btn-secondary'}`}
                    style={{ flex: 1 }}
                    onClick={() => handleSelectPain(lv, lbl)}
                  >
                    {lbl}
                  </button>
                ))}
              </div>
            </div>

            {logCount > 0 && (
              <button className="btn btn-secondary btn-block btn-sm" style={{ marginBottom: 10 }} onClick={handleCopyLog}>
                📋 复制本组 0.1° 角度实验日志（{logCount} 帧）
              </button>
            )}

            <div style={{ display: 'flex', gap: 10 }}>
              <button className="btn btn-secondary" style={{ flex: 1 }} onClick={handleRestart}>再来一组</button>
              <button className="btn btn-primary" style={{ flex: 1 }} onClick={onBack}>回森林建造</button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
