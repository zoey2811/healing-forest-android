import React, { useState } from 'react';
import { ACTIONS, BODY_PARTS } from '../core/actions-config.js';
import { getForestViewModel, getTodayStr } from '../core/forest-state.js';
import { getPatientRecords } from '../core/account-service.js';

export default function TrainHubPage({ user, onNavigate, onGoHome }) {
  const [part, setPart] = useState('all');
  const vm = getForestViewModel(user.id);
  const today = getTodayStr();
  const todayReps = getPatientRecords(user.id, 40)
    .filter((r) => r.date === today)
    .reduce((s, r) => s + Number(r.reps || 0), 0);

  const filtered = part === 'all' ? ACTIONS : ACTIONS.filter((a) => a.bodyPart === part);

  return (
    <div className="page-pad">
      {/* 顶部游戏化训练馆英雄卡（1:1 复刻 train-hub.wxml） */}
      <div className="card" style={{ background: 'linear-gradient(135deg,#14532d,#15803d)', color: '#fff', border: 'none' }}>
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', gap: 8 }}>
          <div>
            <div style={{ fontSize: 11, color: '#bbf7d0' }}>📷 全项支持摄像头 AI 识别 + 森林小游戏</div>
            <div style={{ fontSize: 19, fontWeight: 900, marginTop: 4 }}>🎯 森林魔法训练馆</div>
            <div style={{ fontSize: 11, color: '#d1fae5', marginTop: 2 }}>
              按身体部位挑选 10 大康复魔法，边玩边赚森林建造材料
            </div>
          </div>
          {onGoHome && (
            <button className="btn btn-sm" style={{ background: 'rgba(255,255,255,0.2)', color: '#fff', flexShrink: 0 }} onClick={onGoHome}>
              🌲 回森林
            </button>
          )}
        </div>

        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(3, 1fr)', gap: 8, marginTop: 12 }}>
          <div style={{ background: 'rgba(255,255,255,0.16)', borderRadius: 12, padding: '8px 4px', textAlign: 'center' }}>
            <div style={{ fontSize: 18, fontWeight: 900 }}>{ACTIONS.length}</div>
            <div style={{ fontSize: 10, color: '#d1fae5' }}>训练项目</div>
          </div>
          <div style={{ background: 'rgba(255,255,255,0.16)', borderRadius: 12, padding: '8px 4px', textAlign: 'center' }}>
            <div style={{ fontSize: 18, fontWeight: 900 }}>{todayReps}</div>
            <div style={{ fontSize: 10, color: '#d1fae5' }}>今日已练(次)</div>
          </div>
          <div style={{ background: 'rgba(255,255,255,0.16)', borderRadius: 12, padding: '8px 4px', textAlign: 'center' }}>
            <div style={{ fontSize: 18, fontWeight: 900 }}>{vm.state.streakDays}天</div>
            <div style={{ fontSize: 10, color: '#d1fae5' }}>连续坚持</div>
          </div>
        </div>
      </div>

      {/* 身体部位分类切换栏（带项目数徽章） */}
      <div style={{ display: 'flex', gap: 6, overflowX: 'auto', paddingBottom: 10, marginBottom: 6 }}>
        {BODY_PARTS.map((bp) => {
          const cnt = bp.id === 'all' ? ACTIONS.length : ACTIONS.filter((a) => a.bodyPart === bp.id).length;
          return (
            <button
              key={bp.id}
              className={`btn btn-sm ${part === bp.id ? 'btn-primary' : 'btn-secondary'}`}
              style={{ whiteSpace: 'nowrap' }}
              onClick={() => setPart(bp.id)}
            >
              {bp.icon} {bp.name} ({cnt})
            </button>
          );
        })}
      </div>

      {/* 10 项训练卡片（左侧彩色边框图标 + 中间大号具体名称/小号魔法名 + 右侧开练▶） */}
      {filtered.map((a) => (
        <div
          key={a.id}
          className="exercise-card"
          onClick={() => onNavigate('train', { actionId: a.id })}
        >
          <div style={{
            width: 48, height: 48, borderRadius: 14, flexShrink: 0,
            border: `2px solid ${a.forestMeta.themeColor || '#16a34a'}`,
            background: '#f8fdf9', display: 'flex', alignItems: 'center', justifyContent: 'center', fontSize: 24,
          }}>
            {a.forestMeta.magicIcon}
          </div>
          <div style={{ flex: 1 }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: 6, flexWrap: 'wrap' }}>
              <span className="ex-title-big">{a.name}</span>
              <span style={{ fontSize: 10, background: '#ecfdf5', color: '#15803d', padding: '1px 6px', borderRadius: 99, fontWeight: 700 }}>
                {a.bodyPartLabel}
              </span>
            </div>
            <div className="ex-magic-small">{a.forestMeta.magicName}</div>
            <div className="ex-desc">{a.forestMeta.magicSubtitle}</div>
            <div style={{ display: 'flex', flexWrap: 'wrap', gap: 5, marginTop: 6 }}>
              <span style={{ fontSize: 10, background: '#f0fdf4', color: '#15803d', padding: '2px 7px', borderRadius: 99, fontWeight: 700 }}>
                赚 {a.forestMeta.resourceIcon}{a.forestMeta.resourceName} +{a.forestMeta.rewardPerRep}/次
              </span>
              <span style={{ fontSize: 10, background: '#f1f5f9', color: '#475569', padding: '2px 7px', borderRadius: 99 }}>
                {a.repsPerSet}次/组
              </span>
              <span style={{ fontSize: 10, background: '#f1f5f9', color: '#475569', padding: '2px 7px', borderRadius: 99 }}>
                {a.facing === 'side' ? '侧身对镜头' : '面对镜头'}
              </span>
            </div>
          </div>
          <span style={{ fontSize: 12, fontWeight: 800, color: '#15803d', whiteSpace: 'nowrap' }}>开练 ▶</span>
        </div>
      ))}
    </div>
  );
}
