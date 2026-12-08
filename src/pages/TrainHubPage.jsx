import React, { useState } from 'react';
import { ACTIONS, BODY_PARTS } from '../core/actions-config.js';
import { getTasksForPatient } from '../core/account-service.js';

export default function TrainHubPage({ user, onNavigate }) {
  const [part, setPart] = useState('all');
  const pendingTasks = getTasksForPatient(user.id).filter((t) => t.status !== 'completed');
  const filtered = part === 'all' ? ACTIONS : ACTIONS.filter((a) => a.bodyPart === part);

  return (
    <div className="page-pad">
      <div className="card" style={{ background: 'linear-gradient(135deg,#14532d,#15803d)', color: '#fff', border: 'none' }}>
        <div style={{ fontSize: 18, fontWeight: 800 }}>森林魔法训练馆</div>
        <div style={{ fontSize: 12, color: '#d1fae5', marginTop: 4 }}>
          按身体部位分类收录全部 10 项 AI 摄像头康复小游戏，支持高精度重力/零点校准
        </div>
      </div>

      {pendingTasks.length > 0 && (
        <div className="card" style={{ background: '#fffbeb', borderColor: '#fde68a' }}>
          <div className="section-head" style={{ marginBottom: 6 }}>
            <span className="section-title" style={{ fontSize: 14 }}>🩺 康复师处方任务</span>
            <span className="section-sub">{pendingTasks.length} 项待完成</span>
          </div>
          {pendingTasks.map((t) => (
            <div
              key={t.id}
              style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', padding: '6px 0', gap: 8 }}
            >
              <div>
                <div style={{ fontSize: 14, fontWeight: 800 }}>{t.actionName}</div>
                <div style={{ fontSize: 11, color: '#92400e' }}>
                  进度 {t.progressReps}/{t.targetReps} · {t.note}
                </div>
              </div>
              <button
                className="btn btn-primary btn-sm"
                onClick={() => onNavigate('train', { actionId: t.actionId, targetReps: t.targetReps })}
              >
                开始
              </button>
            </div>
          ))}
        </div>
      )}

      {/* 身体部位筛选标签 */}
      <div style={{ display: 'flex', gap: 6, overflowX: 'auto', paddingBottom: 10, marginBottom: 6 }}>
        {BODY_PARTS.map((bp) => (
          <button
            key={bp.id}
            className={`btn btn-sm ${part === bp.id ? 'btn-primary' : 'btn-secondary'}`}
            style={{ whiteSpace: 'nowrap' }}
            onClick={() => setPart(bp.id)}
          >
            {bp.icon} {bp.name}
          </button>
        ))}
      </div>

      {/* 10 项训练列表：具体项目名称大号粗体，魔法主题小号副标题 */}
      {filtered.map((a) => (
        <div
          key={a.id}
          className="exercise-card"
          onClick={() => onNavigate('train', { actionId: a.id })}
        >
          <div style={{ flex: 1 }}>
            <div className="ex-title-big">{a.name}</div>
            <div className="ex-magic-small">
              {a.forestMeta.magicIcon} {a.forestMeta.magicName} · 产出 {a.forestMeta.resourceIcon} {a.forestMeta.resourceName}
            </div>
            <div className="ex-desc">
              {a.bodyPartLabel} · {a.facing === 'side' ? '侧身拍摄' : '正面拍摄'} · 每组 {a.repsPerSet} 次
            </div>
          </div>
          <button className="btn btn-primary btn-sm">开练</button>
        </div>
      ))}
    </div>
  );
}
