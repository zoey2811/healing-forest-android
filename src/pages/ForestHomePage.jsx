import React from 'react';
import {
  getForestViewModel,
  petAnimal,
  claimQuestReward,
} from '../core/forest-state.js';
import { isImageAvatar } from '../core/account-service.js';
import { playEffectWav } from '../core/audio-service.js';

export default function ForestHomePage({ user, onNavigate, refreshKey, onRefresh, showToast }) {
  const vm = getForestViewModel(user.id);
  const res = vm.state.resources || {};
  const firstQuest = (vm.state.dailyQuests || []).find((q) => !q.claimed) || vm.state.dailyQuests[0];

  const handlePet = (animalId) => {
    const r = petAnimal(user.id, animalId);
    if (r.ok) playEffectWav('pet_chirp');
    showToast(r.msg);
    onRefresh();
  };

  const handleClaimQuest = (questId) => {
    const r = claimQuestReward(user.id, questId);
    if (r.ok) playEffectWav('upgrade_fanfare');
    showToast(r.msg);
    onRefresh();
  };

  return (
    <div className="page-pad" data-refresh={refreshKey}>
      {/* 顶部用户信息卡片 */}
      <div className="card" style={{ background: 'linear-gradient(135deg,#15803d,#10b981)', color: '#fff', border: 'none' }}>
        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 10 }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
            <div className="avatar-circle" style={{ background: 'rgba(255,255,255,0.22)' }}>
              {isImageAvatar(user.avatar) ? <img src={user.avatar} alt="" /> : (user.avatar || '🌿')}
            </div>
            <div>
              <div style={{ fontSize: 16, fontWeight: 800 }}>{user.name}</div>
              <div style={{ fontSize: 11, color: '#d1fae5' }}>
                {vm.forestRank} · ID: {user.id} · 连续 {vm.state.streakDays} 天
              </div>
            </div>
          </div>
          <button
            className="btn btn-sm"
            style={{ background: 'rgba(255,255,255,0.2)', color: '#fff' }}
            onClick={() => onNavigate('analysis')}
          >
            健康报告
          </button>
        </div>
      </div>

      {/* 森林仓库资源条 */}
      <div className="res-strip">
        <span className="res-chip">☀️ 阳光 {res.sunlight || 0}</span>
        <span className="res-chip">💧 甘露 {res.dew || 0}</span>
        <span className="res-chip">🌊 清泉 {res.spring || 0}</span>
        <span className="res-chip">🪨 沃土 {res.soil || 0}</span>
        <span className="res-chip">🪵 灵木 {res.wood || 0}</span>
      </div>

      {/* 今日最推荐行动 CTA */}
      {firstQuest && (
        <div className="card" style={{ background: 'linear-gradient(135deg,#f0fdf4,#dcfce7)' }}>
          <div className="section-head" style={{ marginBottom: 6 }}>
            <span className="section-title">今日推荐训练</span>
            <span className="section-sub">{firstQuest.progress}/{firstQuest.targetReps} 次</span>
          </div>
          <div style={{ fontSize: 17, fontWeight: 800 }}>{firstQuest.actionName}</div>
          <div style={{ fontSize: 12, color: '#15803d', margin: '3px 0 10px' }}>
            {firstQuest.magicIcon} {firstQuest.magicName}
          </div>
          <button
            className="btn btn-primary btn-block"
            onClick={() => onNavigate('train', { actionId: firstQuest.actionId })}
          >
            立即开始摄像头训练
          </button>
        </div>
      )}

      {/* 6 大实景森林生态沙盘（24 阶独立画面） */}
      <div className="card">
        <div className="section-head">
          <span className="section-title">森林生态沙盘</span>
          <span className="section-sub">总等级 {vm.totalLevel}/{vm.maxTotalLevel}</span>
        </div>
        <div className="zone-grid">
          {vm.zones.map((z) => (
            <div
              key={z.id}
              className="zone-tile"
              onClick={() => onNavigate('zone-scene', { zoneId: z.id, ownerId: user.id, readonly: false })}
            >
              <img src={z.thumb} alt={z.name} />
              <div className="zone-overlay">
                <span className="zone-lv-tag">
                  Lv.{z.level}{z.canUpgrade ? ' · 可升级' : ''}
                </span>
                <div>
                  <div className="zone-name">{z.name}</div>
                  <div className="zone-sub">{z.subtitle}</div>
                </div>
              </div>
            </div>
          ))}
        </div>
      </div>

      {/* 今日森林委托（每日随机 4 项） */}
      <div className="card">
        <div className="section-head">
          <span className="section-title">今日森林委托</span>
          <span className="section-sub">每日随机 4 项</span>
        </div>
        {(vm.state.dailyQuests || []).map((q) => {
          const done = q.progress >= q.targetReps;
          return (
            <div
              key={q.id}
              style={{
                display: 'flex', alignItems: 'center', justifyContent: 'space-between',
                padding: '10px 0', borderBottom: '1px solid #eef6f1', gap: 10,
              }}
            >
              <div>
                <div style={{ fontSize: 15, fontWeight: 800 }}>{q.actionName}</div>
                <div style={{ fontSize: 12, color: '#15803d' }}>
                  {q.magicIcon} {q.magicName} · 进度 {q.progress}/{q.targetReps}
                </div>
              </div>
              {q.claimed ? (
                <span style={{ fontSize: 12, color: '#6b8b7b', fontWeight: 700 }}>已领取</span>
              ) : done ? (
                <button className="btn btn-primary btn-sm" onClick={() => handleClaimQuest(q.id)}>
                  领 ☀️+{q.rewardSunlight}
                </button>
              ) : (
                <button
                  className="btn btn-secondary btn-sm"
                  onClick={() => onNavigate('train', { actionId: q.actionId })}
                >
                  去训练
                </button>
              )}
            </div>
          );
        })}
      </div>

      {/* 3 步绘本玩法指南 */}
      <div className="card" style={{ background: '#f8fdf9' }}>
        <div className="section-title" style={{ marginBottom: 8 }}>3 步开启治愈森林之旅</div>
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(3, 1fr)', gap: 8, textAlign: 'center', fontSize: 11 }}>
          <div style={{ background: '#fff', borderRadius: 12, padding: 8, border: '1px solid #dcfce7' }}>
            <div style={{ fontSize: 20 }}>🎯</div>
            <div style={{ fontWeight: 800, marginTop: 3 }}>1. 选部位训练</div>
            <div style={{ color: '#5b7b6c', marginTop: 2 }}>10 项 AI 骨骼小游戏</div>
          </div>
          <div style={{ background: '#fff', borderRadius: 12, padding: 8, border: '1px solid #dcfce7' }}>
            <div style={{ fontSize: 20 }}>💧</div>
            <div style={{ fontWeight: 800, marginTop: 3 }}>2. 收获材料</div>
            <div style={{ color: '#5b7b6c', marginTop: 2 }}>甘露/清泉/灵木/沃土</div>
          </div>
          <div style={{ background: '#fff', borderRadius: 12, padding: 8, border: '1px solid #dcfce7' }}>
            <div style={{ fontSize: 20 }}>🌲</div>
            <div style={{ fontWeight: 800, marginTop: 3 }}>3. 升级实景</div>
            <div style={{ color: '#5b7b6c', marginTop: 2 }}>解锁 24 阶实景音效</div>
          </div>
        </div>
      </div>

      {/* 8 位森林动物伙伴 */}
      <div className="card">
        <div className="section-head">
          <span className="section-title">森林动物伙伴</span>
          <span className="section-sub">
            已解锁 {vm.animals.filter((a) => a.unlocked).length}/{vm.animals.length}
          </span>
        </div>
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(2, 1fr)', gap: 8 }}>
          {vm.animals.map((a) => (
            <div
              key={a.id}
              style={{
                padding: 10, borderRadius: 12,
                background: a.unlocked ? '#f4fbf6' : '#f8fafc',
                border: `1px solid ${a.unlocked ? '#bbf7d0' : '#e2e8f0'}`,
                opacity: a.unlocked ? 1 : 0.65,
              }}
            >
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                <span style={{ fontSize: 22 }}>{a.icon}</span>
                {a.unlocked && (
                  <button
                    className="btn btn-secondary btn-sm"
                    style={{ padding: '4px 8px', fontSize: 11 }}
                    onClick={() => handlePet(a.id)}
                  >
                    {a.pettedToday ? '已抚摸' : '抚摸 +3☀️'}
                  </button>
                )}
              </div>
              <div style={{ fontSize: 13, fontWeight: 800, marginTop: 4 }}>{a.name}</div>
              <div style={{ fontSize: 11, color: '#15803d', marginTop: 2 }}>{a.skill}</div>
              <div style={{ fontSize: 10, color: '#6b8b7b', marginTop: 2 }}>
                {a.unlocked ? `亲密度 Lv.${a.intimacy}` : a.unlockHint}
              </div>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}
