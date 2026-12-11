import React, { useEffect, useRef, useState } from 'react';
import { ACTIONS } from '../core/actions-config.js';
import * as pose from '../core/pose.js';
import { getMoveNetDetector, openCompatibleCamera } from '../core/movenet-engine.js';
import { grantBonusResources } from '../core/forest-state.js';
import {
  pkJoinOrCreateAsync,
  pkJoinInviteRoomAsync,
  pkGetRoomAsync,
  pkUpdateProgressAsync,
  pkCancelWaitingAsync,
} from '../core/account-service.js';
import { playTrainCue, playEffectWav, vibrateLight } from '../core/audio-service.js';

export default function PkPage({ user, inviteParams, onGoHome, onRefresh, showToast }) {
  const [selectedId, setSelectedId] = useState(ACTIONS[0].id);
  const [phase, setPhase] = useState('lobby'); // lobby | matching | playing | result
  const [isLiveCloud, setIsLiveCloud] = useState(false);
  const [opponent, setOpponent] = useState({ id: 'BOT', name: '森林伙伴小狐狸', avatar: '🦊' });
  const [myReps, setMyReps] = useState(0);
  const [oppReps, setOppReps] = useState(0);
  const [myAcc, setMyAcc] = useState(96);
  const [oppAcc, setOppAcc] = useState(91);
  const [oppDone, setOppDone] = useState(false);
  const [oppTimeSec, setOppTimeSec] = useState(0);
  const [myDone, setMyDone] = useState(false);
  const [myTimeSec, setMyTimeSec] = useState(0);
  const [curAngle, setCurAngle] = useState('--');
  const [elapsed, setElapsed] = useState(0);
  const [matchWaitSec, setMatchWaitSec] = useState(0);
  const [honor, setHonor] = useState('');
  const [camHint, setCamHint] = useState('启动摄像头骨骼识别中...');
  const videoRef = useRef(null);
  const canvasRef = useRef(null);
  const timerRef = useRef(null);
  const matchTimerRef = useRef(null);
  const cloudSyncTimerRef = useRef(null);

  const pkRef = useRef({
    reps: 0,
    myDone: false,
    myTimeSec: 0,
    oppDone: false,
    oppReps: 0,
    oppAcc: 91,
    oppTimeSec: 0,
    startTs: 0,
    repPhase: 'moving',
    holdStart: 0,
    lastPts: null,
    side: 'left',
    angleBuf: [],
    poseFilter: pose.createPoseOneEuroFilter(1.3, 0.055),
    angleFilter: pose.createOneEuroFilter(1.15, 0.045),
    inferring: false,
    lastInferTs: 0,
    cloudRoomId: '',
    roleInRoom: 'host',
    isLiveCloud: false,
    finished: false,
  });

  const cfg = ACTIONS.find((a) => a.id === selectedId) || ACTIONS[0];
  const targetReps = Math.min(8, cfg.repsPerSet || 8);

  const clearAllTimers = () => {
    clearInterval(timerRef.current);
    clearInterval(matchTimerRef.current);
    clearInterval(cloudSyncTimerRef.current);
  };

  const finalizeMatch = () => {
    const p = pkRef.current;
    if (p.finished) return;
    p.finished = true;
    clearAllTimers();
    const won =
      myAcc > p.oppAcc ||
      (myAcc === p.oppAcc && (p.myTimeSec || 999) <= (p.oppTimeSec || 999));
    setHonor(won ? '林间精准之星（精准度优先胜出）' : '森林耐力先锋');
    grantBonusResources(user.id, { sunlight: won ? 20 : 12, dew: 4, spring: 4 });
    playEffectWav('upgrade_fanfare');
    setPhase('result');
    onRefresh();
    showToast(won ? 'PK 胜利！阳光 +20，材料已入库' : '完成 PK！阳光 +12');
  };

  const countOneRep = () => {
    const p = pkRef.current;
    if (p.myDone || p.finished) return;
    p.reps += 1;
    p.repPhase = 'returning';
    setMyReps(p.reps);
    vibrateLight();
    playTrainCue('rep_done');

    if (p.reps >= targetReps) {
      const sec = Math.max(1, Math.round((Date.now() - (p.startTs || Date.now())) / 1000));
      p.myDone = true;
      p.myTimeSec = sec;
      setMyDone(true);
      setMyTimeSec(sec);

      if (p.isLiveCloud && p.cloudRoomId) {
        pkUpdateProgressAsync({
          roomId: p.cloudRoomId,
          roleInRoom: p.roleInRoom,
          reps: p.reps,
          accuracy: myAcc,
          done: true,
          timeSec: sec,
        }).then((res) => {
          const room = res && res.room;
          const oppSide = room && (p.roleInRoom === 'host' ? room.guest : room.host);
          if (oppSide && oppSide.done) {
            p.oppDone = true;
            p.oppAcc = Number(oppSide.accuracy || p.oppAcc);
            p.oppTimeSec = Number(oppSide.timeSec || 0);
            finalizeMatch();
          } else {
            showToast('你已完成！等待真人对手冲线...');
          }
        });
      } else {
        finalizeMatch();
      }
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

  useEffect(() => () => {
    clearAllTimers();
    if (pkRef.current.cloudRoomId && phase === 'matching') {
      pkCancelWaitingAsync(pkRef.current.cloudRoomId);
    }
  }, []);

  // 若从好友页/聊天室带着好友 PK 战书进入，自动进入专属房间等待或开战
  useEffect(() => {
    if (!inviteParams || !inviteParams.inviteRoomId) return;
    if (inviteParams.actionId) setSelectedId(inviteParams.actionId);
    const roomId = inviteParams.inviteRoomId;
    const roleInRoom = inviteParams.roleInRoom || 'guest';

    (async () => {
      clearAllTimers();
      setPhase('matching');
      setMatchWaitSec(0);
      if (roleInRoom === 'guest') {
        const j = await pkJoinInviteRoomAsync({ user, roomId });
        if (!j || !j.ok || !j.room) {
          showToast((j && j.msg) || '房间已结束或失效');
          setPhase('lobby');
          return;
        }
        const oppSide = j.room.host;
        enterPlaying({ liveCloud: true, oppObj: oppSide, roomId, roleInRoom: 'guest' });
        return;
      }

      pkRef.current.cloudRoomId = roomId;
      pkRef.current.roleInRoom = 'host';
      matchTimerRef.current = setInterval(async () => {
        setMatchWaitSec((s) => s + 1);
        const r = await pkGetRoomAsync(roomId);
        if (r && r.ok && r.room && r.room.status === 'playing' && r.room.guest && r.room.guest.id) {
          enterPlaying({ liveCloud: true, oppObj: r.room.guest, roomId, roleInRoom: 'host' });
        }
      }, 1200);
    })();
  }, [inviteParams && inviteParams.inviteRoomId]);

  const enterPlaying = ({ liveCloud, oppObj, roomId, roleInRoom }) => {
    clearAllTimers();
    const p = pkRef.current;
    p.reps = 0;
    p.myDone = false;
    p.myTimeSec = 0;
    p.oppDone = false;
    p.oppReps = 0;
    p.oppAcc = liveCloud ? 98 : 91;
    p.oppTimeSec = 0;
    p.startTs = Date.now();
    p.repPhase = 'moving';
    p.lastPts = null;
    p.angleBuf = [];
    p.poseFilter.reset();
    p.angleFilter.reset();
    p.cloudRoomId = roomId || '';
    p.roleInRoom = roleInRoom || 'host';
    p.isLiveCloud = !!liveCloud;
    p.finished = false;

    const nextAcc = 95 + Math.floor(Math.random() * 4);
    setIsLiveCloud(!!liveCloud);
    setOpponent(oppObj || { id: 'BOT', name: '森林伙伴小狐狸', avatar: '🦊' });
    setMyReps(0);
    setOppReps(0);
    setMyAcc(nextAcc);
    setOppAcc(liveCloud ? 98 : 91);
    setMyDone(false);
    setOppDone(false);
    setMyTimeSec(0);
    setOppTimeSec(0);
    setCurAngle('--');
    setElapsed(0);
    setPhase('playing');
    playTrainCue('start');

    timerRef.current = setInterval(() => {
      setElapsed((e) => e + 1);
      if (!liveCloud) {
        setOppReps((r) => {
          if (r >= targetReps) return r;
          const nxt = Math.random() < 0.3 ? r + 1 : r;
          p.oppReps = nxt;
          if (nxt >= targetReps) {
            p.oppDone = true;
            p.oppTimeSec = Math.max(1, Math.round((Date.now() - p.startTs) / 1000));
            setOppDone(true);
            setOppTimeSec(p.oppTimeSec);
          }
          return nxt;
        });
      }
    }, 1000);

    if (liveCloud && roomId) {
      cloudSyncTimerRef.current = setInterval(() => {
        if (p.finished) return;
        pkUpdateProgressAsync({
          roomId,
          roleInRoom: p.roleInRoom,
          reps: p.reps,
          accuracy: nextAcc,
          done: p.myDone,
          timeSec: p.myTimeSec,
        }).then((res) => {
          if (!res || !res.ok || !res.room || p.finished) return;
          const oppSide = p.roleInRoom === 'host' ? res.room.guest : res.room.host;
          if (!oppSide || !oppSide.id) return;
          const rReps = Number(oppSide.reps || 0);
          const rDone = !!oppSide.done || rReps >= targetReps;
          const rAcc = Number(oppSide.accuracy || 95);
          const rTime = Number(oppSide.timeSec || 0);
          p.oppReps = rReps;
          p.oppDone = rDone;
          p.oppAcc = rAcc;
          p.oppTimeSec = rTime;
          setOppReps(rReps);
          setOppDone(rDone);
          setOppAcc(rAcc);
          setOppTimeSec(rTime);
          if (rDone && p.myDone) {
            finalizeMatch();
          }
        });
      }, 1200);
    }
  };

  const handleStartBotMatch = () => {
    enterPlaying({ liveCloud: false });
  };

  const handleStartRealMatch = async () => {
    clearAllTimers();
    setPhase('matching');
    setMatchWaitSec(0);
    showToast('正在连接云端真人匹配池...');

    const joinRes = await pkJoinOrCreateAsync({ user, actionId: selectedId, targetReps });
    if (!joinRes || !joinRes.ok || !joinRes.room) {
      showToast((joinRes && joinRes.msg) || '当前无法连接云端匹配，已自动转入森林伙伴陪练');
      enterPlaying({ liveCloud: false });
      return;
    }

    let curRoomId = joinRes.room._id;
    let curRole = joinRes.roleInRoom || 'host';
    pkRef.current.cloudRoomId = curRoomId;
    pkRef.current.roleInRoom = curRole;

    if (joinRes.room.status === 'playing' && joinRes.room.guest && joinRes.room.guest.id) {
      const oppSide = curRole === 'host' ? joinRes.room.guest : joinRes.room.host;
      showToast(`已匹配到真人玩家：${oppSide.name}`);
      enterPlaying({ liveCloud: true, oppObj: oppSide, roomId: curRoomId, roleInRoom: curRole });
      return;
    }

    matchTimerRef.current = setInterval(async () => {
      setMatchWaitSec((s) => s + 1);
      const r = await pkGetRoomAsync(curRoomId);
      if (!r || !r.ok || !r.room) return;
      if (r.switchedRole) {
        curRole = r.switchedRole;
        curRoomId = r.room._id;
        pkRef.current.roleInRoom = curRole;
        pkRef.current.cloudRoomId = curRoomId;
      }
      if (r.room.status === 'playing' && r.room.guest && r.room.guest.id) {
        const oppSide = curRole === 'host' ? r.room.guest : r.room.host;
        showToast(`匹配成功！对手：${oppSide.name}`);
        enterPlaying({ liveCloud: true, oppObj: oppSide, roomId: curRoomId, roleInRoom: curRole });
      }
    }, 1200);
  };

  const handleCancelMatch = async () => {
    clearAllTimers();
    if (pkRef.current.cloudRoomId) {
      await pkCancelWaitingAsync(pkRef.current.cloudRoomId);
      pkRef.current.cloudRoomId = '';
    }
    setPhase('lobby');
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
              支持真人云端匹配 & 森林伙伴陪练 · 精准度优先 · 全程互不见画面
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
          <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
            <button className="btn btn-primary btn-block" onClick={handleStartRealMatch}>
              🌐 匹配真人玩家开始 PK（{targetReps} 次）
            </button>
            <button className="btn btn-secondary btn-block" onClick={handleStartBotMatch}>
              🦊 森林伙伴人机陪练（{targetReps} 次）
            </button>
          </div>
        </div>
      )}

      {phase === 'matching' && (
        <div className="card" style={{ textAlign: 'center', padding: '28px 18px' }}>
          <div style={{ fontSize: 42 }}>🌐</div>
          <div style={{ fontSize: 17, fontWeight: 900, marginTop: 10 }}>正在匹配同动作真人玩家...</div>
          <div style={{ fontSize: 12, color: '#5b7b6c', marginTop: 6 }}>
            动作：{cfg.name} · 已等待 {matchWaitSec} 秒（可与微信小程序或另一台安卓手机互配）
          </div>
          <div style={{ display: 'flex', gap: 10, marginTop: 20 }}>
            <button className="btn btn-secondary" style={{ flex: 1 }} onClick={handleCancelMatch}>
              取消匹配
            </button>
            <button
              className="btn btn-primary"
              style={{ flex: 1 }}
              onClick={async () => {
                if (pkRef.current.cloudRoomId) await pkCancelWaitingAsync(pkRef.current.cloudRoomId);
                handleStartBotMatch();
              }}
            >
              改练人机陪练
            </button>
          </div>
        </div>
      )}

      {phase === 'playing' && (
        <div>
          <div className="card">
            <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: 12, fontWeight: 800, marginBottom: 6 }}>
              <span>🌿 我方（标准度 {myAcc}% · 角度 {curAngle}°）</span>
              <span>{myReps}/{targetReps} · {myDone ? `${myTimeSec}s完赛` : `${elapsed}s`}</span>
            </div>
            <div style={{ position: 'relative', height: 14, background: '#e5f3eb', borderRadius: 99, marginBottom: 12 }}>
              <div style={{ width: `${myPct}%`, height: '100%', background: 'linear-gradient(90deg,#16a34a,#34d399)', borderRadius: 99 }} />
              <span style={{ position: 'absolute', left: `calc(${myPct}% - 10px)`, top: -5, fontSize: 16 }}>🦌</span>
            </div>

            <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: 12, fontWeight: 700, color: '#475569', marginBottom: 6 }}>
              <span>
                {isLiveCloud ? '🌐 真人对手：' : ''}{opponent.avatar || '🦊'} {opponent.name}（标准度 {oppAcc}%）
              </span>
              <span>{oppReps}/{targetReps}{oppDone ? ` · ${oppTimeSec}s完赛` : ''}</span>
            </div>
            <div style={{ position: 'relative', height: 14, background: '#f1f5f9', borderRadius: 99 }}>
              <div style={{ width: `${oppPct}%`, height: '100%', background: 'linear-gradient(90deg,#f59e0b,#fbbf24)', borderRadius: 99 }} />
              <span style={{ position: 'absolute', left: `calc(${oppPct}% - 10px)`, top: -5, fontSize: 16 }}>🦊</span>
            </div>
          </div>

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
            <button className="btn btn-secondary" style={{ flex: 1 }} onClick={() => { clearAllTimers(); setPhase('lobby'); }}>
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
            我方 {myReps} 次（标准度 {myAcc}%，用时 {myTimeSec || elapsed}s） vs {opponent.name} {oppReps} 次（标准度 {oppAcc}%）
          </div>
          <button className="btn btn-primary btn-block" onClick={() => setPhase('lobby')}>
            返回竞技大厅
          </button>
        </div>
      )}
    </div>
  );
}
