import React, { useEffect, useRef, useState } from 'react';
import {
  analyzePatientHealth,
  getPatientRecords,
  getTherapistPatients,
  getTherapistAlerts,
  bindPatientAsync,
  publishTaskAsync,
  updateProfileAsync,
  sendEmailCodeAsync,
  bindEmailWithCodeAsync,
  changePasswordWithCodeAsync,
  deleteAccountAsync,
  getCloudEndpoint,
  setCloudEndpoint,
  isCloudOnline,
  isImageAvatar,
  maskEmail,
} from '../core/account-service.js';
import { getForestViewModel } from '../core/forest-state.js';
import { ACTIONS } from '../core/actions-config.js';

function RadarChart({ dimensions }) {
  const cx = 110;
  const cy = 105;
  const r = 72;
  const n = dimensions.length;
  const pointAt = (idx, ratio) => {
    const ang = -Math.PI / 2 + (idx * 2 * Math.PI) / n;
    return [cx + Math.cos(ang) * r * ratio, cy + Math.sin(ang) * r * ratio];
  };
  const dataPoints = dimensions.map((d, i) => pointAt(i, Math.max(0.15, d.value / 100)).join(',')).join(' ');
  return (
    <svg viewBox="0 0 220 215" style={{ width: '100%', maxWidth: 260, display: 'block', margin: '0 auto' }}>
      {[0.33, 0.66, 1].map((lv) => (
        <polygon
          key={lv}
          points={dimensions.map((_, i) => pointAt(i, lv).join(',')).join(' ')}
          fill="none"
          stroke="#d1e7da"
          strokeWidth="1"
        />
      ))}
      <polygon points={dataPoints} fill="rgba(22,163,74,0.24)" stroke="#15803d" strokeWidth="2" />
      {dimensions.map((d, i) => {
        const [lx, ly] = pointAt(i, 1.2);
        return (
          <text key={d.label} x={lx} y={ly} textAnchor="middle" fontSize="10" fill="#143326" fontWeight="700">
            {d.label}({d.value})
          </text>
        );
      })}
    </svg>
  );
}

export function AnalysisPage({ patientId, onBack, backLabel }) {
  const report = analyzePatientHealth(patientId);
  const maxTrend = Math.max(10, ...report.trend7Days.map((t) => t.reps));

  return (
    <div>
      {onBack && (
        <div className="top-bar">
          <button className="btn btn-secondary btn-sm" onClick={onBack}>{backLabel || '🌲 返回森林'}</button>
          <span className="top-bar-title">多维康复健康报告</span>
          <span style={{ fontSize: 12, color: '#15803d', fontWeight: 700 }}>{patientId}</span>
        </div>
      )}
      <div className="page-pad">
        <div className="card" style={{ background: 'linear-gradient(135deg,#15803d,#10b981)', color: '#fff', border: 'none' }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
            <div>
              <div style={{ fontSize: 12, color: '#d1fae5' }}>综合康复评分</div>
              <div style={{ fontSize: 34, fontWeight: 900 }}>{report.overallScore}</div>
              <div style={{ fontSize: 12 }}>评估等级：{report.healthLevel}</div>
            </div>
            <div style={{ textAlign: 'right', fontSize: 12, lineHeight: 1.8 }}>
              <div>累计动作：{report.totalReps} 次</div>
              <div>平均标准度：{report.avgAccuracy}%</div>
              <div>平均稳定度：{report.avgStability}%</div>
            </div>
          </div>
        </div>

        <div className="card">
          <div className="section-title" style={{ marginBottom: 8 }}>五维康复能力雷达图</div>
          <RadarChart dimensions={report.dimensions} />
        </div>

        <div className="card">
          <div className="section-title" style={{ marginBottom: 10 }}>近 7 日训练次数趋势</div>
          <div style={{ display: 'flex', alignItems: 'flex-end', justifyContent: 'space-between', height: 110, gap: 6 }}>
            {report.trend7Days.map((t) => (
              <div key={t.date} style={{ flex: 1, textAlign: 'center' }}>
                <div style={{ fontSize: 10, color: '#15803d', fontWeight: 700 }}>{t.reps || ''}</div>
                <div style={{
                  height: Math.max(6, Math.round((t.reps / maxTrend) * 76)),
                  background: t.reps > 0 ? 'linear-gradient(180deg,#16a34a,#10b981)' : '#e2efe7',
                  borderRadius: '6px 6px 2px 2px',
                  margin: '4px 0',
                }} />
                <div style={{ fontSize: 10, color: '#6b8b7b' }}>{t.date}</div>
              </div>
            ))}
          </div>
        </div>

        <div className="card">
          <div className="section-title" style={{ marginBottom: 8 }}>动作训练分布与临床建议</div>
          {report.actionBreakdown.map((b) => (
            <div key={b.id} style={{ display: 'flex', justifyContent: 'space-between', fontSize: 13, padding: '6px 0', borderBottom: '1px solid #eef6f1' }}>
              <span>{b.label}</span>
              <span style={{ color: '#15803d', fontWeight: 700 }}>{b.reps} 次 · {b.avgAccuracy}%</span>
            </div>
          ))}
          <div style={{ marginTop: 10, fontSize: 12, color: '#3d5f4f', lineHeight: 1.6 }}>
            {report.insights.map((ins, i) => <div key={i}>• {ins}</div>)}
          </div>
        </div>
      </div>
    </div>
  );
}

export function TherapistPage({ user, onNavigate, onLogout, showToast }) {
  const [bindId, setBindId] = useState('');
  const [selectedPid, setSelectedPid] = useState('');
  const [taskAction, setTaskAction] = useState(ACTIONS[0].id);
  const [taskReps, setTaskReps] = useState(10);
  const [taskNote, setTaskNote] = useState('');
  const [, setTick] = useState(0);

  const patients = getTherapistPatients(user.id);
  const alerts = getTherapistAlerts(user.id);
  const activePid = selectedPid || (patients[0] && patients[0].id) || '';

  const handleBind = async () => {
    const r = await bindPatientAsync(user.id, bindId);
    showToast(r.msg);
    if (r.ok) {
      setBindId('');
      setTick((t) => t + 1);
    }
  };

  const handlePublish = async () => {
    if (!activePid) return showToast('请先绑定并选择患者');
    const r = await publishTaskAsync({
      therapistId: user.id,
      patientId: activePid,
      actionId: taskAction,
      targetReps: taskReps,
      note: taskNote,
    });
    if (r.ok) {
      setTaskNote('');
      showToast('处方任务已同步下发至患者端');
    }
  };

  return (
    <div className="page-pad">
      <div className="card" style={{ background: 'linear-gradient(135deg,#143326,#15803d)', color: '#fff', border: 'none' }}>
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
          <div>
            <div style={{ fontSize: 17, fontWeight: 800 }}>🩺 {user.name}</div>
            <div style={{ fontSize: 12, color: '#a7f3d0', marginTop: 2 }}>
              康复师工作台 · ID: {user.id} · 绑定患者 {patients.length} 人
            </div>
          </div>
          <div style={{ display: 'flex', gap: 6 }}>
            <button className="btn btn-sm" style={{ background: 'rgba(255,255,255,0.2)', color: '#fff' }} onClick={() => onNavigate('profile')}>
              设置
            </button>
            <button className="btn btn-sm" style={{ background: 'rgba(255,255,255,0.16)', color: '#fff' }} onClick={onLogout}>
              切换
            </button>
          </div>
        </div>
      </div>

      {/* 临床异常预警看板 */}
      <div className="card">
        <div className="section-head">
          <span className="section-title">临床异常预警看板</span>
          <span className="section-sub">{alerts.length} 条提醒</span>
        </div>
        {alerts.length === 0 ? (
          <div style={{ fontSize: 12, color: '#6b8b7b' }}>当前名下患者均无异常预警。</div>
        ) : (
          alerts.map((al) => (
            <div
              key={al.id}
              onClick={() => onNavigate('chat', { peerId: al.patientId })}
              style={{
                padding: '10px 12px', borderRadius: 12, marginBottom: 8, cursor: 'pointer',
                background: al.level === 'danger' ? '#fef2f2' : '#fffbeb',
                border: `1px solid ${al.level === 'danger' ? '#fecaca' : '#fde68a'}`,
                fontSize: 12,
              }}
            >
              <b style={{ color: al.level === 'danger' ? '#b91c1c' : '#92400e' }}>[{al.tag}]</b> {al.text}
            </div>
          ))
        )}
      </div>

      {/* 绑定患者与患者切换 */}
      <div className="card">
        <div className="section-title" style={{ marginBottom: 8 }}>名下绑定患者</div>
        <div style={{ display: 'flex', gap: 8, marginBottom: 12 }}>
          <input className="input-box" value={bindId} onChange={(e) => setBindId(e.target.value)} placeholder="输入患者专属 ID（如 P1001）" />
          <button className="btn btn-primary" style={{ flexShrink: 0 }} onClick={handleBind}>绑定</button>
        </div>
        {patients.map((p) => (
          <div
            key={p.id}
            style={{
              display: 'flex', justifyContent: 'space-between', alignItems: 'center',
              padding: '10px', borderRadius: 12, marginBottom: 6,
              background: activePid === p.id ? '#f0fdf4' : '#f8fafc',
              border: `1px solid ${activePid === p.id ? '#16a34a' : '#e2e8f0'}`,
            }}
            onClick={() => setSelectedPid(p.id)}
          >
            <div>
              <div style={{ fontWeight: 800, fontSize: 14 }}>{p.name}</div>
              <div style={{ fontSize: 11, color: '#5b7b6c' }}>ID: {p.id}</div>
            </div>
            <div style={{ display: 'flex', gap: 6 }}>
              <button className="btn btn-secondary btn-sm" onClick={(e) => { e.stopPropagation(); onNavigate('analysis', { patientId: p.id }); }}>
                报告
              </button>
              <button className="btn btn-primary btn-sm" onClick={(e) => { e.stopPropagation(); onNavigate('chat', { peerId: p.id }); }}>
                对话/处方
              </button>
            </div>
          </div>
        ))}
      </div>

      {/* 选中患者的实时训练记录明细 */}
      {activePid && (
        <div className="card">
          <div className="section-head">
            <span className="section-title">患者实时训练记录（{activePid}）</span>
            <span className="section-sub">最近 8 次</span>
          </div>
          {getPatientRecords(activePid, 8).length === 0 ? (
            <div style={{ fontSize: 12, color: '#6b8b7b' }}>该患者暂无训练记录。</div>
          ) : (
            getPatientRecords(activePid, 8).map((r) => (
              <div
                key={r.id}
                style={{
                  display: 'flex', justifyContent: 'space-between', alignItems: 'center',
                  padding: '8px 0', borderBottom: '1px solid #eef6f1', fontSize: 12, gap: 8,
                }}
              >
                <div>
                  <div style={{ fontWeight: 800 }}>{r.actionName}</div>
                  <div style={{ fontSize: 11, color: '#5b7b6c' }}>
                    {r.date} · {r.reps}次 · 峰值 {r.peakAngle || '--'}° · 标准度 {r.accuracy || 0}%
                  </div>
                </div>
                <span style={{
                  fontSize: 11, fontWeight: 700, padding: '2px 8px', borderRadius: 99,
                  background: Number(r.painLevel || 0) >= 6 ? '#fee2e2' : '#ecfdf5',
                  color: Number(r.painLevel || 0) >= 6 ? '#b91c1c' : '#15803d',
                  whiteSpace: 'nowrap',
                }}>
                  {r.painLabel || '无痛反馈'}
                </span>
              </div>
            ))
          )}
        </div>
      )}

      {/* 发布结构化处方任务 */}
      <div className="card">
        <div className="section-title" style={{ marginBottom: 10 }}>下发结构化训练任务</div>
        <div className="input-group">
          <label className="input-label">选择 10 项动作之一</label>
          <select className="input-box" value={taskAction} onChange={(e) => setTaskAction(e.target.value)}>
            {ACTIONS.map((a) => <option key={a.id} value={a.id}>{a.name}</option>)}
          </select>
        </div>
        <div className="input-group">
          <label className="input-label">目标次数</label>
          <input className="input-box" type="number" value={taskReps} onChange={(e) => setTaskReps(e.target.value)} />
        </div>
        <div className="input-group">
          <label className="input-label">康复医嘱备注</label>
          <input className="input-box" value={taskNote} onChange={(e) => setTaskNote(e.target.value)} placeholder="如：保持肩平举 1 秒，切勿耸肩" />
        </div>
        <button className="btn btn-primary btn-block" onClick={handlePublish}>
          发送任务给当前选中患者（{activePid || '未选'}）
        </button>
      </div>
    </div>
  );
}

const PRESETS = ['🌿', '🦊', '🐿️', '🦉', '🦌', '🐦', '🐰', '🐼', '🌟', '🩺'];

export function ProfilePage({ user, onUserUpdated, onLogout, onBack, showToast }) {
  const [tab, setTab] = useState(user.role === 'therapist' ? 'settings' : 'achievements');
  const [name, setName] = useState(user.name || '');
  const [email, setEmail] = useState('');
  const [emailCode, setEmailCode] = useState('');
  const [emailCooldown, setEmailCooldown] = useState(0);
  const [emailHintCode, setEmailHintCode] = useState('');
  const [oldPwd, setOldPwd] = useState('');
  const [pwdCode, setPwdCode] = useState('');
  const [pwdCooldown, setPwdCooldown] = useState(0);
  const [pwdHintCode, setPwdHintCode] = useState('');
  const [newPwd, setNewPwd] = useState('');
  const [confirmPwd, setConfirmPwd] = useState('');
  const [delPwd, setDelPwd] = useState('');
  const [cloudUrl, setCloudUrl] = useState(getCloudEndpoint());
  const timersRef = useRef({});

  useEffect(() => () => {
    clearInterval(timersRef.current.email);
    clearInterval(timersRef.current.pwd);
  }, []);

  const startTimer = (key, setter) => {
    clearInterval(timersRef.current[key]);
    setter(60);
    timersRef.current[key] = setInterval(() => {
      setter((v) => {
        if (v <= 1) {
          clearInterval(timersRef.current[key]);
          return 0;
        }
        return v - 1;
      });
    }, 1000);
  };

  const vm = user.role === 'patient' ? getForestViewModel(user.id) : null;

  const handleSaveName = async () => {
    const r = await updateProfileAsync(user.id, { name });
    if (r.ok) {
      onUserUpdated(r.user);
      showToast('昵称已同步更新');
    }
  };

  const handleAvatar = async (av) => {
    const r = await updateProfileAsync(user.id, { avatar: av });
    if (r.ok) {
      onUserUpdated(r.user);
      showToast('头像已同步更新');
    }
  };

  const handleUploadAlbumAvatar = (e) => {
    const file = e.target.files && e.target.files[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      const img = new Image();
      img.onload = () => {
        const cv = document.createElement('canvas');
        cv.width = 160;
        cv.height = 160;
        const ctx = cv.getContext('2d');
        const minSide = Math.min(img.width, img.height);
        const sx = (img.width - minSide) / 2;
        const sy = (img.height - minSide) / 2;
        ctx.drawImage(img, sx, sy, minSide, minSide, 0, 0, 160, 160);
        handleAvatar(cv.toDataURL('image/jpeg', 0.78));
      };
      img.src = reader.result;
    };
    reader.readAsDataURL(file);
  };

  const handleSendBindEmailCode = async () => {
    if (emailCooldown > 0) return;
    const res = await sendEmailCodeAsync({ email, purpose: 'bind', userId: user.id });
    showToast(res.msg);
    if (res.ok) {
      startTimer('email', setEmailCooldown);
      if (res.offlineCode) setEmailHintCode(res.offlineCode);
    }
  };

  const handleBindEmail = async () => {
    const r = await bindEmailWithCodeAsync(user.id, email, emailCode);
    showToast(r.msg);
    if (!r.ok) return;
    onUserUpdated(r.user);
    setEmail('');
    setEmailCode('');
    setEmailHintCode('');
  };

  const handleSendPwdCode = async () => {
    if (pwdCooldown > 0) return;
    const res = await sendEmailCodeAsync({ purpose: 'change_pwd', userId: user.id });
    showToast(res.msg);
    if (res.ok) {
      startTimer('pwd', setPwdCooldown);
      if (res.offlineCode) setPwdHintCode(res.offlineCode);
    }
  };

  const handleChangePwd = async () => {
    if (newPwd !== confirmPwd) return showToast('两次输入的新密码不一致');
    const r = await changePasswordWithCodeAsync(user.id, oldPwd, pwdCode, newPwd);
    showToast(r.msg);
    if (r.ok) {
      setOldPwd('');
      setPwdCode('');
      setNewPwd('');
      setConfirmPwd('');
      setPwdHintCode('');
    }
  };

  const handleSaveCloud = () => {
    setCloudEndpoint(cloudUrl);
    showToast(cloudUrl.trim() ? '已保存云端联机地址' : '已切换为纯离线模式');
  };

  const handleDelete = async () => {
    if (!window.confirm(`确认彻底注销账号 ${user.id}？此操作不可恢复！`)) return;
    const r = await deleteAccountAsync(user.id, delPwd);
    showToast(r.msg);
    if (r.ok) onLogout();
  };

  return (
    <div className="page-pad">
      <div className="card" style={{ background: 'linear-gradient(135deg,#15803d,#10b981)', color: '#fff', border: 'none' }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
          <div className="avatar-circle" style={{ width: 56, height: 56, fontSize: 28, background: 'rgba(255,255,255,0.22)' }}>
            {isImageAvatar(user.avatar) ? <img src={user.avatar} alt="" /> : (user.avatar || '🌿')}
          </div>
          <div>
            <div style={{ fontSize: 17, fontWeight: 800 }}>{user.name}</div>
            <div style={{ fontSize: 12, color: '#d1fae5' }}>
              专属 ID：{user.id} · {user.role === 'therapist' ? '认证康复师' : vm.forestRank}
            </div>
          </div>
        </div>
      </div>

      {user.role === 'patient' && (
        <div className="tabs-row">
          <div className={`tab-pill ${tab === 'achievements' ? 'active' : ''}`} onClick={() => setTab('achievements')}>
            🏅 康复荣誉墙
          </div>
          <div className={`tab-pill ${tab === 'settings' ? 'active' : ''}`} onClick={() => setTab('settings')}>
            ⚙️ 账号与安全设置
          </div>
        </div>
      )}

      {tab === 'achievements' && vm ? (
        <div className="card">
          <div className="section-head">
            <span className="section-title">荣誉成就（{vm.unlockedAchievementCount}/{vm.totalAchievementCount}）</span>
          </div>
          <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 8 }}>
            {vm.achievements.map((ac) => (
              <div
                key={ac.id}
                style={{
                  padding: 10, borderRadius: 12,
                  background: ac.unlocked ? '#f0fdf4' : '#f8fafc',
                  border: `1px solid ${ac.unlocked ? '#86efac' : '#e2e8f0'}`,
                  opacity: ac.unlocked ? 1 : 0.6,
                }}
              >
                <div style={{ fontSize: 22 }}>{ac.icon}</div>
                <div style={{ fontWeight: 800, fontSize: 13, marginTop: 4 }}>{ac.name}</div>
                <div style={{ fontSize: 11, color: '#5b7b6c', marginTop: 2 }}>{ac.desc}</div>
              </div>
            ))}
          </div>
        </div>
      ) : (
        <>
          <div className="card">
            <div className="section-head">
              <span className="section-title">头像与昵称</span>
              <label className="btn btn-secondary btn-sm" style={{ cursor: 'pointer' }}>
                📷 相册上传
                <input type="file" accept="image/*" style={{ display: 'none' }} onChange={handleUploadAlbumAvatar} />
              </label>
            </div>
            <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8, marginBottom: 12 }}>
              {PRESETS.map((av) => (
                <button
                  key={av}
                  className={`btn btn-sm ${user.avatar === av ? 'btn-primary' : 'btn-secondary'}`}
                  style={{ width: 42, height: 42, borderRadius: '50%', fontSize: 20, padding: 0 }}
                  onClick={() => handleAvatar(av)}
                >
                  {av}
                </button>
              ))}
            </div>
            <div style={{ display: 'flex', gap: 8 }}>
              <input className="input-box" value={name} onChange={(e) => setName(e.target.value)} />
              <button className="btn btn-primary" style={{ flexShrink: 0 }} onClick={handleSaveName}>保存</button>
            </div>
          </div>

          <div className="card">
            <div className="section-title" style={{ marginBottom: 6 }}>📧 安全邮箱绑定与管理</div>
            <div style={{ fontSize: 12, color: '#15803d', background: '#f4f9f6', padding: '8px 10px', borderRadius: 10, marginBottom: 10 }}>
              ✉️ 当前安全邮箱：{user.email ? maskEmail(user.email) : '未绑定（用于修改密码与找回账号）'}
            </div>
            <div className="input-group">
              <input
                className="input-box"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder={user.email ? '输入要换绑的新安全邮箱' : '输入安全邮箱（如 name@qq.com）'}
              />
            </div>
            <div style={{ display: 'flex', gap: 8, marginBottom: 8 }}>
              <input
                className="input-box"
                maxLength={6}
                value={emailCode}
                onChange={(e) => setEmailCode(e.target.value)}
                placeholder="输入 6 位邮箱验证码"
              />
              <button
                className="btn btn-secondary btn-sm"
                style={{ flexShrink: 0, opacity: emailCooldown > 0 ? 0.6 : 1 }}
                onClick={handleSendBindEmailCode}
              >
                {emailCooldown > 0 ? `${emailCooldown}s后重发` : '发送验证码'}
              </button>
            </div>
            {emailHintCode && (
              <div style={{ fontSize: 11, color: '#15803d', marginBottom: 8 }}>
                离线模拟验证码：<b>{emailHintCode}</b>
              </div>
            )}
            <button className="btn btn-primary btn-block btn-sm" onClick={handleBindEmail}>
              {user.email ? '验证并换绑安全邮箱' : '验证并绑定邮箱'}
            </button>
          </div>

          <div className="card">
            <div className="section-title" style={{ marginBottom: 6 }}>🔐 修改登录密码（需邮箱验证）</div>
            <div style={{ fontSize: 12, color: '#15803d', background: '#f4f9f6', padding: '8px 10px', borderRadius: 10, marginBottom: 10 }}>
              {user.email ? `✉️ 将向已绑定邮箱 ${maskEmail(user.email)} 发送验证码` : '⚠️ 请先在上方绑定安全邮箱后再修改密码'}
            </div>
            <div className="input-group">
              <input className="input-box" type="password" value={oldPwd} onChange={(e) => setOldPwd(e.target.value)} placeholder="输入原密码" />
            </div>
            <div style={{ display: 'flex', gap: 8, marginBottom: 8 }}>
              <input className="input-box" maxLength={6} value={pwdCode} onChange={(e) => setPwdCode(e.target.value)} placeholder="输入 6 位邮箱验证码" />
              <button
                className="btn btn-secondary btn-sm"
                style={{ flexShrink: 0, opacity: (pwdCooldown > 0 || !user.email) ? 0.6 : 1 }}
                onClick={handleSendPwdCode}
              >
                {pwdCooldown > 0 ? `${pwdCooldown}s后重发` : '获取验证码'}
              </button>
            </div>
            {pwdHintCode && (
              <div style={{ fontSize: 11, color: '#15803d', marginBottom: 8 }}>
                离线模拟验证码：<b>{pwdHintCode}</b>
              </div>
            )}
            <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 8, marginBottom: 10 }}>
              <input className="input-box" type="password" value={newPwd} onChange={(e) => setNewPwd(e.target.value)} placeholder="新密码(>=4位)" />
              <input className="input-box" type="password" value={confirmPwd} onChange={(e) => setConfirmPwd(e.target.value)} placeholder="确认新密码" />
            </div>
            <button className="btn btn-primary btn-block btn-sm" onClick={handleChangePwd}>验证并修改密码</button>
          </div>

          <div className="card">
            <div className="section-title" style={{ marginBottom: 6 }}>云端同步模式（预留接口）</div>
            <div style={{ fontSize: 11, color: '#5b7b6c', marginBottom: 8 }}>
              当前默认「独立离线版」；后续在微信云开发为 rehabCloud 开启 HTTP 访问后，填入 URL 即可与小程序实时互通。
            </div>
            <div style={{ display: 'flex', gap: 8 }}>
              <input className="input-box" value={cloudUrl} onChange={(e) => setCloudUrl(e.target.value)} placeholder="留空即离线模式，或填 https://..." />
              <button className="btn btn-secondary" style={{ flexShrink: 0 }} onClick={handleSaveCloud}>保存</button>
            </div>
          </div>

          <div className="card" style={{ borderColor: '#fecaca' }}>
            <div className="section-title" style={{ color: '#b91c1c', marginBottom: 8 }}>彻底注销当前账号</div>
            <div style={{ display: 'flex', gap: 8 }}>
              <input className="input-box" type="password" value={delPwd} onChange={(e) => setDelPwd(e.target.value)} placeholder="输入当前登录密码确认" />
              <button className="btn btn-danger" style={{ flexShrink: 0 }} onClick={handleDelete}>注销</button>
            </div>
          </div>
        </>
      )}

      <div style={{ display: 'flex', gap: 10 }}>
        {onBack && (
          <button className="btn btn-primary" style={{ flex: 1 }} onClick={onBack}>
            {user.role === 'therapist' ? '🩺 返回工作台' : '🌲 返回森林'}
          </button>
        )}
        <button className="btn btn-secondary" style={{ flex: 1 }} onClick={onLogout}>🔄 切换账号</button>
      </div>
    </div>
  );
}
