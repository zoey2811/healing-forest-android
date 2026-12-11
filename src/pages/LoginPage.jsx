import React, { useEffect, useRef, useState } from 'react';
import {
  loginWithIdOrEmailAsync,
  sendEmailCodeAsync,
  registerAccountWithCodeAsync,
  resetPasswordByEmailAsync,
} from '../core/account-service.js';

/**
 * 防 Android WebView 输入丢失组件：
 * 使用非受控 DOM + ref，绝不在重渲染或切换输入框焦点时回写覆盖用户输入
 */
function SafeInput({ fieldKey, inputRef, type = 'text', placeholder, maxLength, defaultVal = '', onValueChange }) {
  const innerRef = useRef(null);
  const refToUse = inputRef || innerRef;
  const isEmail = type === 'email';

  const sync = (e) => {
    const val = (e && e.target && e.target.value) || '';
    onValueChange && onValueChange(val);
  };

  return (
    <input
      key={fieldKey}
      ref={refToUse}
      className="input-box"
      type={type}
      inputMode={isEmail ? 'email' : undefined}
      autoComplete="off"
      autoCorrect="off"
      autoCapitalize="none"
      spellCheck={false}
      maxLength={maxLength}
      defaultValue={defaultVal}
      onInput={sync}
      onChange={sync}
      onBlur={sync}
      onCompositionEnd={sync}
      placeholder={placeholder}
    />
  );
}

export default function LoginPage({ onLoginSuccess, showToast }) {
  const [role, setRole] = useState('patient');
  const [tab, setTab] = useState('login'); // login | register | recover
  const [method, setMethod] = useState('id'); // id | email
  const [regCooldown, setRegCooldown] = useState(0);
  const [regHintCode, setRegHintCode] = useState('');
  const [recCooldown, setRecCooldown] = useState(0);
  const [recHintCode, setRecHintCode] = useState('');
  const [formResetKey, setFormResetKey] = useState(0);

  // 所有输入值同时保存在 ref 中，切换输入框或触发 Toast 时绝不丢失
  const valsRef = useRef({
    accountId: '',
    loginEmail: '',
    password: '',
    confirmPwd: '',
    name: '',
    regEmail: '',
    regCode: '',
    recEmail: '',
    recCode: '',
    recNewPwd: '',
    recConfirmPwd: '',
  });
  const regEmailDomRef = useRef(null);
  const recEmailDomRef = useRef(null);
  const timersRef = useRef({});

  useEffect(() => () => {
    clearInterval(timersRef.current.reg);
    clearInterval(timersRef.current.rec);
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

  const handleLogin = async () => {
    const v = valsRef.current;
    showToast('正在连接云端登录...');
    const res = await loginWithIdOrEmailAsync({
      role,
      method,
      accountId: v.accountId,
      email: v.loginEmail,
      password: v.password,
    });
    if (!res.ok) return showToast(res.msg);
    showToast(`欢迎回来：${res.user.id}${res.fromCloud ? '（云端已同步）' : ''}`);
    onLoginSuccess(res.user);
  };

  const handleSendRegCode = async () => {
    if (regCooldown > 0) return;
    const rawEmail = String((regEmailDomRef.current && regEmailDomRef.current.value) || valsRef.current.regEmail || '').trim();
    valsRef.current.regEmail = rawEmail;
    const res = await sendEmailCodeAsync({ email: rawEmail, purpose: 'register' });
    showToast(res.msg);
    if (res.ok) {
      startTimer('reg', setRegCooldown);
      setRegHintCode(res.offlineCode || '');
    }
  };

  const handleRegister = async () => {
    const v = valsRef.current;
    const rawEmail = String((regEmailDomRef.current && regEmailDomRef.current.value) || v.regEmail || '').trim();
    if (v.password !== v.confirmPwd) return showToast('两次输入的密码不一致');
    showToast('正在验证邮箱并创建账号...');
    const res = await registerAccountWithCodeAsync({
      role,
      name: v.name,
      email: rawEmail,
      emailCode: v.regCode,
      password: v.password,
    });
    if (!res.ok) return showToast(res.msg);
    showToast(`注册成功！您的专属 ID 为：${res.user.id}`);
    onLoginSuccess(res.user);
  };

  const handleSendRecCode = async () => {
    if (recCooldown > 0) return;
    const rawEmail = String((recEmailDomRef.current && recEmailDomRef.current.value) || valsRef.current.recEmail || '').trim();
    valsRef.current.recEmail = rawEmail;
    const res = await sendEmailCodeAsync({ email: rawEmail, purpose: 'reset' });
    showToast(res.msg);
    if (res.ok) {
      startTimer('rec', setRecCooldown);
      setRecHintCode(res.offlineCode || '');
    }
  };

  const handleRecover = async () => {
    const v = valsRef.current;
    const rawEmail = String((recEmailDomRef.current && recEmailDomRef.current.value) || v.recEmail || '').trim();
    if (v.recNewPwd !== v.recConfirmPwd) return showToast('两次输入的新密码不一致');
    const res = await resetPasswordByEmailAsync(rawEmail, v.recCode, v.recNewPwd);
    if (!res.ok) return showToast(res.msg);
    showToast(res.msg);
    setRole(res.role || role);
    valsRef.current.accountId = res.recoveredId || '';
    valsRef.current.password = '';
    setMethod('id');
    setTab('login');
    setFormResetKey((k) => k + 1);
  };

  const handleQuickDemo = async (demoRole) => {
    const res = await loginWithIdOrEmailAsync({
      role: demoRole,
      method: 'id',
      accountId: demoRole === 'therapist' ? 'T2001' : 'P1001',
      password: '123456',
    });
    if (res.ok) {
      showToast(`欢迎体验：${res.user.name}`);
      onLoginSuccess(res.user);
    }
  };

  return (
    <div className="page-pad">
      <div style={{ textAlign: 'center', margin: '16px 0 20px' }}>
        <div style={{
          width: 72, height: 72, margin: '0 auto 10px', borderRadius: 20,
          background: 'linear-gradient(145deg,#16a34a,#10b981)',
          display: 'flex', alignItems: 'center', justifyContent: 'center', fontSize: 42,
          boxShadow: '0 10px 24px rgba(22,163,74,0.25)',
        }}>🌲</div>
        <div style={{ fontSize: 21, fontWeight: 800 }}>治愈森林 · 智能康复系统</div>
        <div style={{ fontSize: 12, color: '#5b7b6c', marginTop: 4 }}>
          AI 骨骼动作识别 · 语音交互 · 医患协同康复
        </div>
      </div>

      <div className="section-sub" style={{ fontWeight: 700, marginBottom: 8 }}>第一步：请选择您的身份</div>
      <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 10, marginBottom: 14 }}>
        <div
          className="card"
          style={{
            marginBottom: 0, textAlign: 'center', cursor: 'pointer',
            borderColor: role === 'patient' ? '#16a34a' : undefined,
            background: role === 'patient' ? 'linear-gradient(155deg,#f0fdf4,#dcfce7)' : '#fff',
          }}
          onClick={() => setRole('patient')}
        >
          <div style={{ fontSize: 28 }}>🌿</div>
          <div style={{ fontWeight: 800, marginTop: 4 }}>我是患者</div>
          <div style={{ fontSize: 11, color: '#5b7b6c', marginTop: 3 }}>森林游戏康复训练、接收处方任务、实时上传数据</div>
        </div>
        <div
          className="card"
          style={{
            marginBottom: 0, textAlign: 'center', cursor: 'pointer',
            borderColor: role === 'therapist' ? '#16a34a' : undefined,
            background: role === 'therapist' ? 'linear-gradient(155deg,#f0fdf4,#dcfce7)' : '#fff',
          }}
          onClick={() => setRole('therapist')}
        >
          <div style={{ fontSize: 28 }}>🩺</div>
          <div style={{ fontWeight: 800, marginTop: 4 }}>我是康复师</div>
          <div style={{ fontSize: 11, color: '#5b7b6c', marginTop: 3 }}>绑定患者 ID、发布训练任务、多维健康分析图</div>
        </div>
      </div>

      <div className="tabs-row">
        <div className={`tab-pill ${tab === 'login' ? 'active' : ''}`} onClick={() => setTab('login')}>
          🔑 已有账号登录
        </div>
        <div className={`tab-pill ${tab === 'register' ? 'active' : ''}`} onClick={() => setTab('register')}>
          ✨ 注册新账号
        </div>
      </div>

      {tab === 'login' && (
        <div className="card">
          <div style={{ fontSize: 16, fontWeight: 800, marginBottom: 12 }}>
            {role === 'therapist' ? '🩺 康复师账号登录' : '🌿 患者账号登录'}
          </div>
          <div className="tabs-row" style={{ marginBottom: 12 }}>
            <div className={`tab-pill ${method === 'id' ? 'active' : ''}`} onClick={() => setMethod('id')}>
              🆔 专属 ID 登录
            </div>
            <div className={`tab-pill ${method === 'email' ? 'active' : ''}`} onClick={() => setMethod('email')}>
              📧 邮箱登录
            </div>
          </div>

          {method === 'id' ? (
            <div className="input-group">
              <label className="input-label">专属账号 ID</label>
              <SafeInput
                fieldKey={`login_id_${formResetKey}`}
                defaultVal={valsRef.current.accountId}
                onValueChange={(val) => { valsRef.current.accountId = val; }}
                placeholder={role === 'therapist' ? '请输入康复师 ID，如：T2001' : '请输入患者 ID，如：P1001'}
              />
            </div>
          ) : (
            <div className="input-group">
              <label className="input-label">已绑定的安全邮箱</label>
              <SafeInput
                fieldKey={`login_email_${formResetKey}`}
                type="email"
                defaultVal={valsRef.current.loginEmail}
                onValueChange={(val) => { valsRef.current.loginEmail = val; }}
                placeholder="请输入注册或绑定的邮箱（如 name@qq.com）"
              />
            </div>
          )}

          <div className="input-group">
            <label className="input-label">登录密码</label>
            <SafeInput
              fieldKey={`login_pwd_${formResetKey}`}
              type="password"
              defaultVal={valsRef.current.password}
              onValueChange={(val) => { valsRef.current.password = val; }}
              placeholder="请输入登录密码"
            />
          </div>

          <button className="btn btn-primary btn-block" onClick={handleLogin}>
            立即登录进入
          </button>

          <div style={{ display: 'flex', justifyContent: 'space-between', marginTop: 14, fontSize: 12, color: '#15803d', fontWeight: 700 }}>
            <span style={{ cursor: 'pointer' }} onClick={() => setTab('recover')}>🔑 忘记密码 / 找回 ID？</span>
            <span style={{ cursor: 'pointer' }} onClick={() => setTab('register')}>注册新账号 ➔</span>
          </div>

          <div style={{ display: 'flex', gap: 8, marginTop: 14 }}>
            <button className="btn btn-secondary btn-sm" style={{ flex: 1 }} onClick={() => handleQuickDemo('patient')}>
              🌿 体验患者 P1001
            </button>
            <button className="btn btn-secondary btn-sm" style={{ flex: 1 }} onClick={() => handleQuickDemo('therapist')}>
              🩺 体验康复师 T2001
            </button>
          </div>
        </div>
      )}

      {tab === 'register' && (
        <div className="card">
          <div style={{ fontSize: 16, fontWeight: 800, marginBottom: 12 }}>
            {role === 'therapist' ? '🩺 注册新康复师账号' : '🌿 注册新患者账号'}
          </div>
          <div className="input-group">
            <label className="input-label">您的姓名 / 昵称（留空将自动生成）</label>
            <SafeInput
              fieldKey="reg_name"
              defaultVal={valsRef.current.name}
              onValueChange={(val) => { valsRef.current.name = val; }}
              placeholder={role === 'therapist' ? '例如：张医生' : '例如：王小明'}
            />
          </div>
          <div className="input-group">
            <label className="input-label">绑定安全邮箱（用于改密及找回密码）</label>
            <SafeInput
              fieldKey="reg_email"
              inputRef={regEmailDomRef}
              type="email"
              defaultVal={valsRef.current.regEmail}
              onValueChange={(val) => { valsRef.current.regEmail = val; }}
              placeholder="输入安全邮箱（如 name@qq.com）"
            />
          </div>
          <div className="input-group">
            <label className="input-label">6 位邮箱验证码</label>
            <div style={{ display: 'flex', gap: 8 }}>
              <SafeInput
                fieldKey="reg_code"
                maxLength={6}
                defaultVal={valsRef.current.regCode}
                onValueChange={(val) => { valsRef.current.regCode = val; }}
                placeholder="输入 6 位邮箱验证码"
              />
              <button
                className="btn btn-secondary btn-sm"
                style={{ flexShrink: 0, opacity: regCooldown > 0 ? 0.6 : 1 }}
                onClick={handleSendRegCode}
              >
                {regCooldown > 0 ? `${regCooldown}s后重发` : '获取验证码'}
              </button>
            </div>
            {regHintCode && (
              <div style={{ fontSize: 11, color: '#15803d', marginTop: 4 }}>
                离线模式模拟验证码：<b>{regHintCode}</b>（接入云端后将发送真实邮件）
              </div>
            )}
          </div>
          <div className="input-group">
            <label className="input-label">设置登录密码（至少 4 位字符）</label>
            <SafeInput
              fieldKey="reg_pwd"
              type="password"
              defaultVal={valsRef.current.password}
              onValueChange={(val) => { valsRef.current.password = val; }}
              placeholder="请设置登录密码"
            />
          </div>
          <div className="input-group">
            <label className="input-label">确认登录密码</label>
            <SafeInput
              fieldKey="reg_confirm"
              type="password"
              defaultVal={valsRef.current.confirmPwd}
              onValueChange={(val) => { valsRef.current.confirmPwd = val; }}
              placeholder="请再次输入密码确认"
            />
          </div>
          <button className="btn btn-primary btn-block" onClick={handleRegister}>
            验证邮箱并创建账号
          </button>
          <div style={{ textAlign: 'center', marginTop: 12, fontSize: 12, color: '#15803d', fontWeight: 700, cursor: 'pointer' }} onClick={() => setTab('login')}>
            已有专属 ID？点击切换「已有账号登录」➔
          </div>
        </div>
      )}

      {tab === 'recover' && (
        <div className="card">
          <div style={{ fontSize: 16, fontWeight: 800, marginBottom: 6 }}>📧 邮箱找回专属 ID 与重置密码</div>
          <div style={{ fontSize: 11, color: '#5b7b6c', marginBottom: 12 }}>
            输入已绑定的安全邮箱即可自动识别所属患者/康复师账号，验证后重置登录密码
          </div>
          <div className="input-group">
            <label className="input-label">绑定的安全邮箱</label>
            <SafeInput
              fieldKey="rec_email"
              inputRef={recEmailDomRef}
              type="email"
              defaultVal={valsRef.current.recEmail}
              onValueChange={(val) => { valsRef.current.recEmail = val; }}
              placeholder="输入已绑定的安全邮箱"
            />
          </div>
          <div className="input-group">
            <label className="input-label">6 位邮箱验证码</label>
            <div style={{ display: 'flex', gap: 8 }}>
              <SafeInput
                fieldKey="rec_code"
                maxLength={6}
                defaultVal={valsRef.current.recCode}
                onValueChange={(val) => { valsRef.current.recCode = val; }}
                placeholder="请输入 6 位验证码"
              />
              <button
                className="btn btn-secondary btn-sm"
                style={{ flexShrink: 0, opacity: recCooldown > 0 ? 0.6 : 1 }}
                onClick={handleSendRecCode}
              >
                {recCooldown > 0 ? `${recCooldown}s后重发` : '获取验证码'}
              </button>
            </div>
            {recHintCode && (
              <div style={{ fontSize: 11, color: '#15803d', marginTop: 4 }}>
                离线模式模拟验证码：<b>{recHintCode}</b>
              </div>
            )}
          </div>
          <div className="input-group">
            <label className="input-label">设置新登录密码（至少 4 位）</label>
            <SafeInput
              fieldKey="rec_pwd"
              type="password"
              defaultVal={valsRef.current.recNewPwd}
              onValueChange={(val) => { valsRef.current.recNewPwd = val; }}
              placeholder="请输入新密码"
            />
          </div>
          <div className="input-group">
            <label className="input-label">确认新密码</label>
            <SafeInput
              fieldKey="rec_confirm"
              type="password"
              defaultVal={valsRef.current.recConfirmPwd}
              onValueChange={(val) => { valsRef.current.recConfirmPwd = val; }}
              placeholder="再次输入新密码"
            />
          </div>
          <button className="btn btn-primary btn-block" onClick={handleRecover}>
            验证并重置密码
          </button>
          <div style={{ textAlign: 'center', marginTop: 12, fontSize: 12, color: '#15803d', fontWeight: 700, cursor: 'pointer' }} onClick={() => setTab('login')}>
            ← 返回「已有账号登录」
          </div>
        </div>
      )}
    </div>
  );
}
