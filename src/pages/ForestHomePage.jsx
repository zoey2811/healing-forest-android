import React, { useState } from 'react';
import {
  getForestViewModel,
  petAnimal,
  claimQuestReward,
  upgradeZone,
} from '../core/forest-state.js';
import { isImageAvatar, getTasksForPatient } from '../core/account-service.js';
import { playEffectWav } from '../core/audio-service.js';

export default function ForestHomePage({ user, onNavigate, onLogout, refreshKey, onRefresh, showToast }) {
  const [activeTab, setActiveTab] = useState('quests'); // quests | build | animals
  const [voiceOpen, setVoiceOpen] = useState(false);
  const [guideOpen, setGuideOpen] = useState(false);

  const vm = getForestViewModel(user.id);
  const res = vm.state.resources || {};
  const prescribedTasks = getTasksForPatient(user.id);
  const prosperityPct = Math.min(100, Math.round((vm.totalLevel / Math.max(1, vm.maxTotalLevel)) * 100));
  const visitor = vm.animals.find((a) => a.unlocked) || vm.animals[0];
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

  const handleUpgrade = (zoneId) => {
    const r = upgradeZone(user.id, zoneId);
    if (r.ok) playEffectWav('upgrade_fanfare');
    showToast(r.msg);
    onRefresh();
  };

  return (
    <div className="page-pad" data-refresh={refreshKey}>
      {/* 1. 顶部精简账号栏（与原小程序 1:1 一致） */}
      <div className="card" style={{ padding: '12px 14px', display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 8 }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: 10, cursor: 'pointer' }} onClick={() => onNavigate('profile')}>
          <div className="avatar-circle">
            {isImageAvatar(user.avatar) ? <img src={user.avatar} alt="" /> : (user.avatar || '🌿')}
          </div>
          <div>
            <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
              <span style={{ fontSize: 15, fontWeight: 800 }}>{user.name}</span>
              <span style={{ fontSize: 10, background: '#ecfdf5', color: '#15803d', padding: '2px 6px', borderRadius: 99, fontWeight: 700 }}>
                {user.id}
              </span>
            </div>
            <div
              style={{ fontSize: 11, color: '#5b7b6c', marginTop: 2 }}
              onClick={(e) => { e.stopPropagation(); onNavigate('friends'); }}
            >
              {user.therapistId ? `🩺 康复师 ${user.therapistId} · 查看` : '🔗 点击绑定康复师'}
            </div>
          </div>
        </div>
        <div style={{ display: 'flex', gap: 6 }}>
          <button className="btn btn-secondary btn-sm" onClick={() => setGuideOpen(true)}>❓ 玩法</button>
          <button className="btn btn-secondary btn-sm" onClick={onLogout}>切换</button>
        </div>
      </div>

      {/* 2. 森林守护者头部与繁荣度卡（1:1 复刻小程序翠绿晨曦渐变） */}
      <div className="hero-card-mp">
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start' }}>
          <div>
            <span style={{ fontSize: 11, background: 'rgba(255,255,255,0.18)', color: '#fef08a', padding: '3px 10px', borderRadius: 99, fontWeight: 700 }}>
              🌲 {vm.forestRank}
            </span>
            <div style={{ fontSize: 19, fontWeight: 900, marginTop: 6 }}>治愈森林 · 康复花园</div>
          </div>
          <div style={{ background: 'rgba(255,255,255,0.2)', border: '1px solid rgba(255,255,255,0.3)', borderRadius: 12, padding: '6px 11px', textAlign: 'center' }}>
            <div style={{ fontSize: 16, fontWeight: 900, color: '#fef08a' }}>☀️ {res.sunlight || 0}</div>
            <div style={{ fontSize: 10, color: '#ecfdf5' }}>阳光值</div>
          </div>
        </div>

        <div style={{ marginTop: 12 }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: 11, color: '#ecfdf5', marginBottom: 5 }}>
            <span style={{ fontWeight: 700 }}>森林繁荣度 Lv.{vm.totalLevel} / {vm.maxTotalLevel}</span>
            <span>已累计康复 {vm.state.totalReps} 次 · 伙伴 {vm.animals.filter((a) => a.unlocked).length}/{vm.animals.length}</span>
          </div>
          <div style={{ height: 8, background: 'rgba(0,0,0,0.18)', borderRadius: 99, overflow: 'hidden' }}>
            <div style={{ width: `${prosperityPct}%`, height: '100%', background: 'linear-gradient(90deg,#fde047,#fbbf24)', borderRadius: 99 }} />
          </div>
        </div>

        {/* 四大资源网格（点击直达对应动作） */}
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(4, 1fr)', gap: 6, marginTop: 12 }}>
          {[
            ['shoulder_abduction', '💧', res.dew || 0, '晨曦甘露'],
            ['elbow_flexion', '🌊', res.spring || 0, '森林清泉'],
            ['straight_leg_raise', '🪨', res.soil || 0, '生机沃土'],
            ['seated_knee_extension', '🪵', res.wood || 0, '千年灵木'],
          ].map(([aid, icon, val, lbl]) => (
            <div
              key={aid}
              onClick={() => onNavigate('train', { actionId: aid })}
              style={{
                background: 'rgba(255,255,255,0.18)', border: '1px solid rgba(255,255,255,0.22)',
                borderRadius: 10, padding: '7px 4px', textAlign: 'center', cursor: 'pointer',
              }}
            >
              <div style={{ fontSize: 15 }}>{icon}</div>
              <div style={{ fontSize: 13, fontWeight: 800 }}>{val}</div>
              <div style={{ fontSize: 10, color: '#dcfce7' }}>{lbl}</div>
            </div>
          ))}
        </div>
      </div>

      {/* 3. 独立醒目的匹配 PK 竞技场入口卡（暖金渐变 + 3D 橙色立体按钮） */}
      <div className="pk-entry-mp" onClick={() => onNavigate('pk')}>
        <div style={{ display: 'flex', alignItems: 'center', gap: 10, flex: 1, minWidth: 0 }}>
          <span style={{ fontSize: 26 }}>⚔️</span>
          <div>
            <div style={{ fontSize: 14, fontWeight: 800, color: '#92400e' }}>森林康复匹配 PK 竞技场</div>
            <div style={{ fontSize: 11, color: '#78350f', marginTop: 2 }}>
              自选或随机动作 · 精准度优先评判 · 隐私仅看进度
            </div>
          </div>
        </div>
        <button className="btn btn-amber btn-sm" style={{ borderRadius: 99, flexShrink: 0 }}>
          去匹配 ➔
        </button>
      </div>

      {/* 4. 轻量可折叠语音助手胶囊 */}
      <div className="card" style={{ padding: '10px 14px', marginBottom: 12 }}>
        <div
          onClick={() => setVoiceOpen((v) => !v)}
          style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', cursor: 'pointer', fontSize: 12 }}
        >
          <span>🎤 语音快捷口令：点击展开直达动作</span>
          <span style={{ color: '#15803d', fontWeight: 700, background: '#ecfdf5', padding: '2px 8px', borderRadius: 99 }}>
            {voiceOpen ? '收起 ▴' : '口令 ▾'}
          </span>
        </div>
        {voiceOpen && (
          <div style={{ display: 'flex', flexWrap: 'wrap', gap: 6, marginTop: 10 }}>
            {[
              ['shoulder_abduction', '🌤️ “侧平举”'],
              ['elbow_flexion', '🪣 “屈肘弯举”'],
              ['straight_leg_raise', '🌱 “直腿抬高”'],
              ['seated_knee_extension', '🌿 “坐姿伸膝”'],
            ].map(([aid, lbl]) => (
              <button key={aid} className="btn btn-secondary btn-sm" onClick={() => onNavigate('train', { actionId: aid })}>
                {lbl}
              </button>
            ))}
          </div>
        )}
      </div>

      {/* 5. 森林生态沙盘全景图（3 列 2 行 24 阶实景缩略图 + 动态漂浮效果 + 随行伙伴） */}
      <div className="forest-map-mp">
        <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: 14, padding: '0 6px', marginBottom: 4 }}>
          <span className="sky-cloud-float">☁️</span>
          <span className="sky-bird-float">🐦 ✨</span>
          <span className="sky-cloud-float" style={{ animationDelay: '1.5s' }}>🌤️</span>
        </div>
        <div style={{ textAlign: 'center', fontSize: 14, fontWeight: 800, color: '#143326', marginBottom: 10 }}>
          🗺️ 森林生态沙盘
        </div>
        <div className="zone-grid">
          {vm.zones.map((z) => (
            <div
              key={z.id}
              className={`zone-tile ${z.canUpgrade ? 'can-up' : ''}`}
              onClick={() => onNavigate('zone-scene', { zoneId: z.id, ownerId: user.id, readonly: false })}
            >
              <img src={z.thumb} alt={z.name} />
              <div className="zone-overlay">
                <span className={`zone-lv-tag ${z.canUpgrade ? 'up' : ''}`}>
                  {z.canUpgrade ? '✨可升级' : `Lv.${z.level}`}
                </span>
                <div>
                  <div className="zone-name">{z.name}</div>
                  <div className="zone-sub">{z.stageTitle}</div>
                </div>
              </div>
            </div>
          ))}
        </div>

        {visitor && (
          <div className="visitor-strip-mp">
            <span className="animal-bob" style={{ fontSize: 26 }}>{visitor.icon}</span>
            <div>
              <div style={{ fontSize: 12, fontWeight: 800, color: '#92400e' }}>
                {visitor.name} · 亲密度 Lv.{visitor.intimacy}（{visitor.skill}）
              </div>
              <div style={{ fontSize: 11, color: '#78350f', marginTop: 2 }}>“{visitor.quote}”</div>
            </div>
          </div>
        )}
      </div>

      {/* 6. 今日最推荐的一步：3D 立体游戏行动主按钮卡 */}
      {firstQuest && (
        <div className="play-cta-mp" onClick={() => onNavigate('train', { actionId: firstQuest.actionId })}>
          <div style={{ flex: 1, minWidth: 0 }}>
            <span style={{ fontSize: 10, background: 'rgba(255,255,255,0.88)', color: '#15803d', padding: '2px 8px', borderRadius: 99, fontWeight: 800 }}>
              ✨ 今日最推荐行动
            </span>
            <div style={{ fontSize: 16, fontWeight: 900, color: '#143326', marginTop: 4 }}>{firstQuest.actionName}</div>
            <div style={{ fontSize: 11, color: '#4b6b5c', marginTop: 2 }}>
              {firstQuest.magicIcon} {firstQuest.magicName} · 今日进度 {firstQuest.progress}/{firstQuest.targetReps}
            </div>
          </div>
          <button className="btn btn-primary btn-sm" style={{ padding: '10px 14px', flexShrink: 0 }}>
            立即开练 ▶
          </button>
        </div>
      )}

      {/* 7. 三大功能切换标签（与原小程序 1:1 一致） */}
      <div className="tabs-row">
        <div className={`tab-pill ${activeTab === 'quests' ? 'active' : ''}`} onClick={() => setActiveTab('quests')}>
          📜 康复魔法与委托
        </div>
        <div className={`tab-pill ${activeTab === 'build' ? 'active' : ''}`} onClick={() => setActiveTab('build')}>
          🏡 森林建造所
        </div>
        <div className={`tab-pill ${activeTab === 'animals' ? 'active' : ''}`} onClick={() => setActiveTab('animals')}>
          🦌 伙伴({vm.animals.filter((a) => a.unlocked).length}/{vm.animals.length})
        </div>
      </div>

      {activeTab === 'quests' && (
        <>
          {prescribedTasks.length > 0 && (
            <div className="card">
              <div className="section-head">
                <span className="section-title">🩺 康复师处方任务</span>
                <span className="section-sub">实时同步康复师</span>
              </div>
              {prescribedTasks.map((t) => (
                <div key={t.id} style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', padding: '10px 0', borderBottom: '1px solid #eef6f1', gap: 10 }}>
                  <div>
                    <div style={{ fontSize: 15, fontWeight: 800 }}>{t.actionName}</div>
                    <div style={{ fontSize: 11, color: '#5b7b6c' }}>医嘱：{t.note} · {t.progressReps}/{t.targetReps}</div>
                  </div>
                  <button className="btn btn-primary btn-sm" onClick={() => onNavigate('train', { actionId: t.actionId, targetReps: t.targetReps })}>
                    {t.status === 'completed' ? '已完成' : '去完成'}
                  </button>
                </div>
              ))}
            </div>
          )}

          <div className="card">
            <div className="section-head">
              <span className="section-title">📋 今日森林委托</span>
              <span className="section-sub">每日随机 4 项</span>
            </div>
            {(vm.state.dailyQuests || []).map((q) => {
              const done = q.progress >= q.targetReps;
              return (
                <div key={q.id} style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', padding: '10px 0', borderBottom: '1px solid #eef6f1', gap: 10 }}>
                  <div>
                    <div style={{ fontSize: 15, fontWeight: 800 }}>{q.actionName}</div>
                    <div style={{ fontSize: 12, color: '#15803d' }}>
                      {q.magicIcon} {q.magicName} · {q.progress}/{q.targetReps}
                    </div>
                  </div>
                  {q.claimed ? (
                    <span style={{ fontSize: 12, color: '#6b8b7b', fontWeight: 700 }}>已领取</span>
                  ) : done ? (
                    <button className="btn btn-primary btn-sm" onClick={() => handleClaimQuest(q.id)}>领 ☀️+{q.rewardSunlight}</button>
                  ) : (
                    <button className="btn btn-secondary btn-sm" onClick={() => onNavigate('train', { actionId: q.actionId })}>去训练</button>
                  )}
                </div>
              );
            })}
          </div>
        </>
      )}

      {activeTab === 'build' && (
        <div className="card">
          <div className="section-head">
            <span className="section-title">🏡 森林建造所</span>
            <span className="section-sub">消耗材料升级 24 阶实景</span>
          </div>
          {vm.zones.map((z) => {
            const costStr = z.nextCost
              ? Object.entries(z.nextCost).map(([k, v]) => `${({ dew: '💧', spring: '🌊', soil: '🪨', wood: '🪵', sunlight: '☀️' }[k] || k)}${v}`).join(' ')
              : '已满级';
            return (
              <div key={z.id} style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', padding: '10px 0', borderBottom: '1px solid #eef6f1', gap: 10 }}>
                <div>
                  <div style={{ fontSize: 14, fontWeight: 800 }}>{z.name} <span style={{ color: '#15803d' }}>Lv.{z.level}/3</span></div>
                  <div style={{ fontSize: 11, color: '#5b7b6c' }}>{z.isMax ? '繁茂满级形态' : `升级需要：${costStr}`}</div>
                </div>
                {!z.isMax ? (
                  <button className={`btn btn-sm ${z.canUpgrade ? 'btn-primary' : 'btn-secondary'}`} onClick={() => handleUpgrade(z.id)}>
                    升级
                  </button>
                ) : (
                  <span style={{ fontSize: 12, color: '#15803d', fontWeight: 700 }}>满级</span>
                )}
              </div>
            );
          })}
        </div>
      )}

      {activeTab === 'animals' && (
        <div className="card">
          <div className="section-head">
            <span className="section-title">🦌 森林动物伙伴图鉴</span>
          </div>
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(2, 1fr)', gap: 8 }}>
            {vm.animals.map((a) => (
              <div key={a.id} style={{ padding: 10, borderRadius: 12, background: a.unlocked ? '#f4fbf6' : '#f8fafc', border: `1px solid ${a.unlocked ? '#bbf7d0' : '#e2e8f0'}`, opacity: a.unlocked ? 1 : 0.65 }}>
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                  <span style={{ fontSize: 22 }}>{a.icon}</span>
                  {a.unlocked && (
                    <button className="btn btn-secondary btn-sm" style={{ padding: '4px 8px', fontSize: 11 }} onClick={() => handlePet(a.id)}>
                      {a.pettedToday ? '已抚摸' : '抚摸 +3☀️'}
                    </button>
                  )}
                </div>
                <div style={{ fontSize: 13, fontWeight: 800, marginTop: 4 }}>{a.name}</div>
                <div style={{ fontSize: 11, color: '#15803d', marginTop: 2 }}>{a.skill}</div>
                <div style={{ fontSize: 10, color: '#6b8b7b', marginTop: 2 }}>{a.unlocked ? `亲密度 Lv.${a.intimacy}` : a.unlockHint}</div>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* 玩法指南弹窗 */}
      {guideOpen && (
        <div className="modal-mask" onClick={() => setGuideOpen(false)}>
          <div className="modal-card" onClick={(e) => e.stopPropagation()}>
            <div className="section-title" style={{ marginBottom: 10 }}>🌿 3 步玩转治愈森林</div>
            <div style={{ fontSize: 13, lineHeight: 1.8, color: '#3d5f4f' }}>
              <div>1. 点击底部 <b>「🎯 训练」</b> 按部位挑选 10 大 AI 摄像头康复小游戏；</div>
              <div>2. 完成动作收集 💧甘露 / 🌊清泉 / 🪨沃土 / 🪵灵木 与 ☀️阳光；</div>
              <div>3. 点击 <b>「🗺️ 森林生态沙盘」</b> 进入 24 阶沉浸实景与音效并升级地块！</div>
            </div>
            <button className="btn btn-primary btn-block" style={{ marginTop: 14 }} onClick={() => setGuideOpen(false)}>
              我知道啦
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
