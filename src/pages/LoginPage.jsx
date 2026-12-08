import React, { useState } from 'react';
import { loginWithIdOrEmail, registerAccount } from '../core/account-service.js';

export default function LoginPage({ onLoginSuccess, showToast }) {
  const [role, setRole] = useState('patient');
  const [tab, setTab] = useState('login');
  const [method, setMethod] = useState('id');
  const [accountId, setAccountId] = useState('P1001');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('123456');
  const [name, setName] = useState('');
  const [confirmPwd, setConfirmPwd] = useState('');

  const switchRole = (r) => {
    setRole(r);
    if (tab === 'login' && method === 'id') {
      setAccountId(r === 'therapist' ? 'T2001' : 'P1001');
    }
  };

  const handleLogin = () => {
    const res = loginWithIdOrEmail({ role, method, accountId, email, password });
    if (!res.ok) {
      showToast(res.msg);
      return;
    }
    showToast(`欢迎回来：${res.user.name}`);
    onLoginSuccess(res.user);
  };

  const handleRegister = () => {
    if (password !== confirmPwd) {
      showToast('两次输入的密码不一致');
      return;
    }
    const res = registerAccount({ role, name, email, password });
    if (!res.ok) {
      showToast(res.msg);
      return;
    }
    showToast(`注册成功！专属 ID：${res.user.id}`);
    onLoginSuccess(res.user);
  };

  const handleQuickDemo = (demoRole) => {
    const res = loginWithIdOrEmail({
      role: demoRole,
      method: 'id',
      accountId: demoRole === 'therapist' ? 'T2001' : 'P1001',
      password: '123456',
    });
    if (res.ok) {
      showToast(`已进入示例${demoRole === 'therapist' ? '康复师' : '患者'}账号`);
      onLoginSuccess(res.user);
    }
  };

  return (
    <div className="page-pad">
      <div style={{ textAlign: 'center', margin: '18px 0 22px' }}>
        <div style={{
          width: 72, height: 72, margin: '0 auto 10px', borderRadius: 22,
          background: 'linear-gradient(145deg,#16a34a,#10b981)',
          display: 'flex', alignItems: 'center', justifyContent: 'center', fontSize: 40,
          boxShadow: '0 10px 24px rgba(22,163,74,0.25)',
        }}>🌲</div>
        <div style={{ fontSize: 22, fontWeight: 800 }}>治愈森林 · 智能康复系统</div>
        <div style={{ fontSize: 12, color: '#5b7b6c', marginTop: 4 }}>
          Android 独立离线版 · MediaPipe AI 骨骼识别 · 医患协同
        </div>
      </div>

      <div className="section-sub" style={{ fontWeight: 700, marginBottom: 8 }}>第一步：选择身份</div>
      <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 10, marginBottom: 14 }}>
        <div
          className="card"
          style={{
            marginBottom: 0, textAlign: 'center', cursor: 'pointer',
            borderColor: role === 'patient' ? '#16a34a' : undefined,
            background: role === 'patient' ? '#f0fdf4' : '#fff',
          }}
          onClick={() => switchRole('patient')}
        >
          <div style={{ fontSize: 28 }}>🌿</div>
          <div style={{ fontWeight: 800, marginTop: 4 }}>我是患者</div>
          <div style={{ fontSize: 11, color: '#5b7b6c', marginTop: 2 }}>10 项 AI 训练与森林养成</div>
        </div>
        <div
          className="card"
          style={{
            marginBottom: 0, textAlign: 'center', cursor: 'pointer',
            borderColor: role === 'therapist' ? '#16a34a' : undefined,
            background: role === 'therapist' ? '#f0fdf4' : '#fff',
          }}
          onClick={() => switchRole('therapist')}
        >
          <div style={{ fontSize: 28 }}>🩺</div>
          <div style={{ fontWeight: 800, marginTop: 4 }}>我是康复师</div>
          <div style={{ fontSize: 11, color: '#5b7b6c', marginTop: 2 }}>患者监控、预警与处方</div>
        </div>
      </div>

      <div className="tabs-row">
        <div className={`tab-pill ${tab === 'login' ? 'active' : ''}`} onClick={() => setTab('login')}>
          已有账号登录
        </div>
        <div className={`tab-pill ${tab === 'register' ? 'active' : ''}`} onClick={() => setTab('register')}>
          注册新账号
        </div>
      </div>

      {tab === 'login' ? (
        <div className="card">
          <div className="tabs-row" style={{ marginBottom: 12 }}>
            <div className={`tab-pill ${method === 'id' ? 'active' : ''}`} onClick={() => setMethod('id')}>
              专属 ID 登录
            </div>
            <div className={`tab-pill ${method === 'email' ? 'active' : ''}`} onClick={() => setMethod('email')}>
              邮箱登录
            </div>
          </div>

          {method === 'id' ? (
            <div className="input-group">
              <label className="input-label">专属账号 ID</label>
              <input
                className="input-box"
                value={accountId}
                onChange={(e) => setAccountId(e.target.value)}
                placeholder={role === 'therapist' ? '例如：T2001' : '例如：P1001'}
              />
            </div>
          ) : (
            <div className="input-group">
              <label className="input-label">绑定安全邮箱</label>
              <input
                className="input-box"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="例如：patient1@demo.local"
              />
            </div>
          )}

          <div className="input-group">
            <label className="input-label">登录密码</label>
            <input
              className="input-box"
              type="password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              placeholder="请输入登录密码"
            />
          </div>

          <button className="btn btn-primary btn-block" onClick={handleLogin}>
            立即登录进入
          </button>

          <div style={{ display: 'flex', gap: 8, marginTop: 12 }}>
            <button className="btn btn-secondary btn-sm" style={{ flex: 1 }} onClick={() => handleQuickDemo('patient')}>
              🌿 一键体验患者(P1001)
            </button>
            <button className="btn btn-secondary btn-sm" style={{ flex: 1 }} onClick={() => handleQuickDemo('therapist')}>
              🩺 一键体验康复师(T2001)
            </button>
          </div>
        </div>
      ) : (
        <div className="card">
          <div className="input-group">
            <label className="input-label">姓名 / 昵称（可留空自动生成）</label>
            <input className="input-box" value={name} onChange={(e) => setName(e.target.value)} placeholder="请输入昵称" />
          </div>
          <div className="input-group">
            <label className="input-label">安全邮箱（选填，全平台一邮一号）</label>
            <input className="input-box" value={email} onChange={(e) => setEmail(e.target.value)} placeholder="name@example.com" />
          </div>
          <div className="input-group">
            <label className="input-label">设置登录密码（至少 4 位）</label>
            <input className="input-box" type="password" value={password} onChange={(e) => setPassword(e.target.value)} placeholder="请输入密码" />
          </div>
          <div className="input-group">
            <label className="input-label">确认登录密码</label>
            <input className="input-box" type="password" value={confirmPwd} onChange={(e) => setConfirmPwd(e.target.value)} placeholder="再次输入密码" />
          </div>
          <button className="btn btn-primary btn-block" onClick={handleRegister}>
            创建新账号并进入
          </button>
        </div>
      )}
    </div>
  );
}
