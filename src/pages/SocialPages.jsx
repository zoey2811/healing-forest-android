import React, { useEffect, useState } from 'react';
import {
  getFriendsOverview,
  getSocialOverviewAsync,
  addFriendByIdAsync,
  getMessages,
  getMessagesAsync,
  markMessagesReadAsync,
  sendMessageAsync,
  pkCreateInviteRoomAsync,
  getOrStartPact,
  checkInPact,
  waterFriendForestAsync,
  getUserById,
} from '../core/account-service.js';
import { getForestViewModel } from '../core/forest-state.js';
import { ACTIONS } from '../core/actions-config.js';
import { playEffectWav } from '../core/audio-service.js';

export function FriendsPage({ user, onNavigate, onGoHome, showToast }) {
  const [targetId, setTargetId] = useState('');
  const [overview, setOverview] = useState(() => {
    const ov = getFriendsOverview(user.id);
    return { therapist: ov.therapist, friends: ov.friends || [] };
  });
  const [pkTarget, setPkTarget] = useState(null);
  const [pkActionId, setPkActionId] = useState(ACTIONS[0].id);

  const loadOverview = () => {
    getSocialOverviewAsync(user.id).then((ov) => {
      if (ov && ov.ok) {
        setOverview({
          therapist: ov.therapist || null,
          friends: ov.friends || [],
        });
      }
    });
  };

  useEffect(() => {
    loadOverview();
    const timer = setInterval(loadOverview, 8000);
    return () => clearInterval(timer);
  }, [user.id]);

  const handleAdd = async () => {
    const r = await addFriendByIdAsync(user.id, targetId);
    showToast(r.msg);
    if (r.ok) {
      setTargetId('');
      loadOverview();
    }
  };

  const handleSendQuickPk = async () => {
    if (!pkTarget) return;
    const act = ACTIONS.find((a) => a.id === pkActionId) || ACTIONS[0];
    const targetReps = Math.min(8, act.repsPerSet || 8);
    const res = await pkCreateInviteRoomAsync({
      user,
      actionId: act.id,
      targetReps,
      friendId: pkTarget.id,
    });
    if (!res || !res.ok || !res.room) {
      showToast((res && res.msg) || '发起好友 PK 失败，请检查网络连接');
      return;
    }
    await sendMessageAsync({
      fromUser: user,
      toId: pkTarget.id,
      type: 'pk_invite',
      text: `⚔️ 向你发起【${act.name}】好友定向 PK（${targetReps}次）`,
      payload: {
        roomId: res.room._id,
        actionId: act.id,
        actionName: act.name,
        magicIcon: act.forestMeta.magicIcon,
        targetReps,
      },
    });
    const targetFriend = pkTarget;
    setPkTarget(null);
    showToast(`已向「${targetFriend.name}」发送 PK 战书，正在进入对战房间！`);
    onNavigate('pk', {
      inviteRoomId: res.room._id,
      actionId: act.id,
      roleInRoom: 'host',
      friendName: targetFriend.name,
    });
  };

  const therapist = overview.therapist;
  const friends = overview.friends || [];

  return (
    <div className="page-pad">
      <div className="card">
        <div className="section-head">
          <span className="section-title">添加病友或绑定康复师</span>
          {onGoHome && <button className="btn btn-secondary btn-sm" onClick={onGoHome}>🌲 回森林</button>}
        </div>
        <div style={{ display: 'flex', gap: 8 }}>
          <input
            className="input-box"
            value={targetId}
            onChange={(e) => setTargetId(e.target.value)}
            placeholder="输入专属 ID（如 P1002 或 T2001）"
          />
          <button className="btn btn-primary" style={{ flexShrink: 0 }} onClick={handleAdd}>添加</button>
        </div>
      </div>

      {therapist && (
        <div className="card">
          <div className="section-title" style={{ marginBottom: 10 }}>🩺 我的主治康复师</div>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 8 }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: 10, minWidth: 0 }}>
              <div className="avatar-circle">{therapist.avatar || '🩺'}</div>
              <div style={{ minWidth: 0 }}>
                <div style={{ fontWeight: 800, display: 'flex', alignItems: 'center', gap: 6 }}>
                  <span>{therapist.name}</span>
                  {Number(therapist.unreadCount || 0) > 0 && (
                    <span className="unread-dot-badge">{therapist.unreadCount}</span>
                  )}
                </div>
                <div style={{ fontSize: 12, color: '#5b7b6c', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                  {therapist.lastMsgText || `ID: ${therapist.id}`}
                </div>
              </div>
            </div>
            <button className="btn btn-primary btn-sm" style={{ flexShrink: 0 }} onClick={() => onNavigate('chat', { peerId: therapist.id })}>
              发消息
            </button>
          </div>
        </div>
      )}

      <div className="card">
        <div className="section-head">
          <span className="section-title">🌿 康复病友列表</span>
          <span className="section-sub">{friends.length} 位</span>
        </div>
        {friends.length === 0 ? (
          <div style={{ fontSize: 13, color: '#6b8b7b', textAlign: 'center', padding: 14 }}>
            暂无病友，输入专属 ID 即可添加同行伙伴
          </div>
        ) : (
          friends.map((f) => (
            <div
              key={f.id}
              style={{
                display: 'flex', justifyContent: 'space-between', alignItems: 'center',
                padding: '10px 0', borderBottom: '1px solid #eef6f1', gap: 8,
              }}
            >
              <div style={{ display: 'flex', alignItems: 'center', gap: 10, minWidth: 0, flex: 1 }}>
                <div className="avatar-circle">{f.avatar || '🌿'}</div>
                <div style={{ minWidth: 0, flex: 1 }}>
                  <div style={{ fontWeight: 800, display: 'flex', alignItems: 'center', gap: 6 }}>
                    <span>{f.name}</span>
                    {Number(f.unreadCount || 0) > 0 && (
                      <span className="unread-dot-badge">{f.unreadCount}</span>
                    )}
                  </div>
                  <div style={{ fontSize: 11, color: '#5b7b6c', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                    {f.lastMsgText || `ID: ${f.id}`}
                  </div>
                </div>
              </div>
              <div style={{ display: 'flex', gap: 5, flexShrink: 0 }}>
                <button className="btn btn-amber btn-sm" style={{ padding: '6px 9px' }} onClick={() => setPkTarget(f)}>
                  ⚔️ PK
                </button>
                <button className="btn btn-secondary btn-sm" style={{ padding: '6px 9px' }} onClick={() => onNavigate('visit-forest', { friendId: f.id })}>
                  串门
                </button>
                <button className="btn btn-primary btn-sm" style={{ padding: '6px 9px' }} onClick={() => onNavigate('chat', { peerId: f.id })}>
                  聊天
                </button>
              </div>
            </div>
          ))
        )}
      </div>

      {pkTarget && (
        <div className="modal-mask" onClick={() => setPkTarget(null)}>
          <div className="modal-card" onClick={(e) => e.stopPropagation()}>
            <div className="section-title" style={{ marginBottom: 6 }}>⚔️ 向「{pkTarget.name}」发起好友 PK</div>
            <div style={{ fontSize: 12, color: '#5b7b6c', marginBottom: 12 }}>
              选择挑战动作后将自动发送 PK 战书卡片到双方聊天室，点击即可同房对战！
            </div>
            <div className="input-group">
              <label className="input-label">选择对战动作</label>
              <select className="input-box" value={pkActionId} onChange={(e) => setPkActionId(e.target.value)}>
                {ACTIONS.map((a) => <option key={a.id} value={a.id}>{a.name}</option>)}
              </select>
            </div>
            <div style={{ display: 'flex', gap: 10 }}>
              <button className="btn btn-secondary" style={{ flex: 1 }} onClick={() => setPkTarget(null)}>取消</button>
              <button className="btn btn-primary" style={{ flex: 1 }} onClick={handleSendQuickPk}>发送战书并开房</button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

export function ChatPage({ user, peerId, onNavigate, onBack, showToast }) {
  const peer = getUserById(peerId);
  const [text, setText] = useState('');
  const [rxOpen, setRxOpen] = useState(false);
  const [rxAction, setRxAction] = useState(ACTIONS[0].id);
  const [rxReps, setRxReps] = useState(10);
  const [rxAngle, setRxAngle] = useState(85);
  const [, setTick] = useState(0);

  const [messages, setMessages] = useState(() => (peer ? getMessages(user.id, peer.id) : []));
  const isPeerPatient = peer && peer.role === 'patient' && user.role === 'patient';
  const pact = isPeerPatient ? getOrStartPact(user.id, peer.id, false) : null;

  useEffect(() => {
    if (!peer) return;
    let alive = true;
    markMessagesReadAsync(user.id, peer.id);
    const poll = () => {
      getMessagesAsync(user.id, peer.id).then((list) => {
        if (alive && Array.isArray(list)) {
          setMessages(list);
          markMessagesReadAsync(user.id, peer.id);
        }
      });
    };
    poll();
    const timer = setInterval(poll, 2500);
    return () => {
      alive = false;
      clearInterval(timer);
    };
  }, [user.id, peer && peer.id]);

  if (!peer) {
    return (
      <div className="page-pad">
        <button className="btn btn-secondary" onClick={onBack}>← 返回</button>
        <div className="card" style={{ marginTop: 12 }}>未找到对话用户</div>
      </div>
    );
  }

  const handleSend = async () => {
    if (!text.trim()) return;
    await sendMessageAsync({ fromUser: user, toId: peer.id, type: 'text', text: text.trim() });
    setText('');
    const list = await getMessagesAsync(user.id, peer.id);
    setMessages(list);
  };

  const handlePetCheer = async () => {
    await sendMessageAsync({
      fromUser: user,
      toId: peer.id,
      type: 'pet_cheer',
      text: '🐿️ 我派【松果小松鼠】来给你打气加油啦，今天一起完成康复目标！',
    });
    playEffectWav('pet_chirp');
    const list = await getMessagesAsync(user.id, peer.id);
    setMessages(list);
  };

  const handleSendRx = async () => {
    const act = ACTIONS.find((a) => a.id === rxAction) || ACTIONS[0];
    await sendMessageAsync({
      fromUser: user,
      toId: peer.id,
      type: 'rx_action',
      text: `处方卡片：${act.name}（目标 ${rxReps} 次，角度 ${rxAngle}°）`,
      payload: { actionId: act.id, actionName: act.name, targetReps: Number(rxReps), targetAngle: Number(rxAngle) },
    });
    setRxOpen(false);
    showToast('已发送定制康复处方卡片');
    const list = await getMessagesAsync(user.id, peer.id);
    setMessages(list);
  };

  const handlePactCheckIn = () => {
    if (!pact) {
      getOrStartPact(user.id, peer.id, true);
      showToast('已开启 7 天康复同行契约！');
    } else {
      const r = checkInPact(user.id, peer.id);
      showToast(r.msg);
    }
    setTick((t) => t + 1);
  };

  return (
    <div style={{ display: 'flex', flexDirection: 'column', minHeight: '100vh' }}>
      <div className="top-bar">
        <button className="btn btn-secondary btn-sm" onClick={onBack}>← 返回</button>
        <span className="top-bar-title">{peer.name}</span>
        {isPeerPatient ? (
          <button className="btn btn-secondary btn-sm" onClick={handlePactCheckIn}>
            {pact ? `契约 ${pact.progressDays}/7` : '开7天契约'}
          </button>
        ) : (
          <span style={{ fontSize: 12, color: '#15803d', fontWeight: 700 }}>{peer.id}</span>
        )}
      </div>

      <div className="page-pad" style={{ flex: 1 }}>
        {messages.map((m) => {
          const mine = m.fromId === user.id;
          return (
            <div key={m.id} style={{ display: 'flex', justifyContent: mine ? 'flex-end' : 'flex-start', marginBottom: 10 }}>
              <div style={{
                maxWidth: '80%',
                background: mine ? '#dcfce7' : '#fff',
                border: '1px solid rgba(22,163,74,0.16)',
                borderRadius: 14,
                padding: '10px 12px',
                fontSize: 13,
              }}>
                <div style={{ fontSize: 11, color: '#5b7b6c', marginBottom: 3 }}>{m.fromName}</div>
                <div>{m.text}</div>
                {m.type === 'pk_invite' && m.payload && (
                  <button
                    className="btn btn-amber btn-sm"
                    style={{ marginTop: 8 }}
                    onClick={() =>
                      onNavigate('pk', {
                        inviteRoomId: m.payload.roomId,
                        actionId: m.payload.actionId,
                        roleInRoom: mine ? 'host' : 'guest',
                        friendName: peer.name,
                      })
                    }
                  >
                    {mine ? '⚔️ 进入我发起的 PK 房间' : '⚔️ 接受战书应战'}
                  </button>
                )}
                {m.type === 'rx_action' && user.role === 'patient' && (
                  <button
                    className="btn btn-primary btn-sm"
                    style={{ marginTop: 8 }}
                    onClick={() =>
                      onNavigate('train', {
                        actionId: m.payload.actionId,
                        targetReps: m.payload.targetReps,
                        targetAngle: m.payload.targetAngle,
                        replyTo: m.fromId,
                      })
                    }
                  >
                    一键开始处方训练
                  </button>
                )}
              </div>
            </div>
          );
        })}
      </div>

      <div style={{ padding: '10px 12px 16px', background: '#fff', borderTop: '1px solid #e2efe7' }}>
        <div style={{ display: 'flex', gap: 6, marginBottom: 8 }}>
          <button className="btn btn-secondary btn-sm" onClick={handlePetCheer}>🐿️ 动物打气</button>
          {user.role === 'therapist' && (
            <button className="btn btn-secondary btn-sm" onClick={() => setRxOpen(true)}>🩺 发处方卡片</button>
          )}
        </div>
        <div style={{ display: 'flex', gap: 8 }}>
          <input
            className="input-box"
            value={text}
            onChange={(e) => setText(e.target.value)}
            placeholder="输入鼓励或康复交流消息..."
          />
          <button className="btn btn-primary" style={{ flexShrink: 0 }} onClick={handleSend}>发送</button>
        </div>
      </div>

      {rxOpen && (
        <div className="modal-mask">
          <div className="modal-card">
            <div className="section-title" style={{ marginBottom: 10 }}>发送定制角度处方卡片</div>
            <div className="input-group">
              <label className="input-label">训练动作</label>
              <select className="input-box" value={rxAction} onChange={(e) => setRxAction(e.target.value)}>
                {ACTIONS.map((a) => <option key={a.id} value={a.id}>{a.name}</option>)}
              </select>
            </div>
            <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 8 }}>
              <div className="input-group">
                <label className="input-label">目标次数</label>
                <input className="input-box" type="number" value={rxReps} onChange={(e) => setRxReps(e.target.value)} />
              </div>
              <div className="input-group">
                <label className="input-label">目标角度(°)</label>
                <input className="input-box" type="number" value={rxAngle} onChange={(e) => setRxAngle(e.target.value)} />
              </div>
            </div>
            <div style={{ display: 'flex', gap: 8 }}>
              <button className="btn btn-secondary" style={{ flex: 1 }} onClick={() => setRxOpen(false)}>取消</button>
              <button className="btn btn-primary" style={{ flex: 1 }} onClick={handleSendRx}>发送处方</button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

export function VisitForestPage({ user, friendId, onNavigate, onBack, onRefresh, showToast }) {
  const friend = getUserById(friendId);
  if (!friend) {
    return (
      <div className="page-pad">
        <button className="btn btn-secondary" onClick={onBack}>← 返回</button>
        <div className="card" style={{ marginTop: 12 }}>未找到该好友</div>
      </div>
    );
  }
  const vm = getForestViewModel(friend.id);

  const handleWater = async () => {
    const r = await waterFriendForestAsync(user.id, friend.id);
    if (r.ok) {
      playEffectWav('pet_chirp');
      onRefresh();
    }
    showToast(r.msg);
  };

  return (
    <div>
      <div className="top-bar">
        <button className="btn btn-secondary btn-sm" onClick={onBack}>← 返回</button>
        <span className="top-bar-title">{friend.name} 的森林</span>
        <button className="btn btn-primary btn-sm" onClick={handleWater}>送晨露 +5☀️</button>
      </div>
      <div className="page-pad">
        <div className="card">
          <div className="section-head">
            <span className="section-title">只读实景漫步（{vm.forestRank}）</span>
            <span className="section-sub">总等级 {vm.totalLevel}/{vm.maxTotalLevel}</span>
          </div>
          <div className="zone-grid">
            {vm.zones.map((z) => (
              <div
                key={z.id}
                className="zone-tile"
                onClick={() => onNavigate('zone-scene', { zoneId: z.id, ownerId: friend.id, readonly: true })}
              >
                <img src={z.thumb} alt={z.name} />
                <div className="zone-overlay">
                  <span className="zone-lv-tag">Lv.{z.level}</span>
                  <div>
                    <div className="zone-name">{z.name}</div>
                    <div className="zone-sub">点击实景漫步</div>
                  </div>
                </div>
              </div>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
}
