/**
 * 账号、医患协同、任务、记录、社交聊天、契约与云端适配层（Android 独立离线版）
 * 架构预留 CloudBase HTTP 网关地址（setCloudEndpoint），后续一键填写即可与微信小程序实时同步。
 */
import { ACTIONS } from './actions-config.js';
import {
  getTodayStr,
  grantBonusResources,
  applyCloudForestState,
  setForestCloudSaveHook,
} from './forest-state.js';

const DB_KEY = 'hf_android_db_v1';
const SESSION_KEY = 'hf_android_session_v1';
const CLOUD_URL_KEY = 'hf_android_cloud_http_url_v1';
export const DEFAULT_CLOUD_HTTP_URL =
  'https://cloud1-d6gs0oljbb6143bef-1532928382.ap-shanghai.app.tcloudbase.com/rehabCloud';

let cloudOnlineFlag = false;

export const ACTION_NAMES = ACTIONS.reduce((acc, a) => {
  acc[a.id] = a.name;
  return acc;
}, {});

export function getCloudEndpoint() {
  try {
    const saved = localStorage.getItem(CLOUD_URL_KEY);
    if (saved === null) return DEFAULT_CLOUD_HTTP_URL;
    return saved;
  } catch {
    return DEFAULT_CLOUD_HTTP_URL;
  }
}

export function setCloudEndpoint(url) {
  try {
    localStorage.setItem(CLOUD_URL_KEY, String(url || '').trim());
  } catch {}
}

export function isCloudOnline() {
  return cloudOnlineFlag;
}

export async function callCloudOptional(action, payload) {
  const url = getCloudEndpoint();
  if (!url) {
    cloudOnlineFlag = false;
    return null;
  }
  try {
    const resp = await fetch(url, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ action, ...(payload || {}) }),
    });
    if (!resp.ok) {
      cloudOnlineFlag = false;
      return null;
    }
    const data = await resp.json();
    if (data && typeof data === 'object') {
      cloudOnlineFlag = true;
      return data;
    }
    return null;
  } catch {
    cloudOnlineFlag = false;
    return null;
  }
}

setForestCloudSaveHook((uid, st) => {
  callCloudOptional('saveForest', { userId: uid, state: st });
});

export function isValidEmail(email) {
  return /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(String(email || '').trim().toLowerCase());
}

export function maskEmail(email) {
  const e = String(email || '').trim().toLowerCase();
  if (!e || !e.includes('@')) return '';
  const [local, domain] = e.split('@');
  const head = local.length <= 2 ? local.slice(0, 1) : local.slice(0, 2);
  return `${head}***@${domain}`;
}

export function isImageAvatar(val) {
  if (!val || typeof val !== 'string') return false;
  return val.startsWith('http') || val.startsWith('data:') || val.startsWith('./') || val.startsWith('/');
}

export function makeConvId(a, b) {
  const arr = [String(a || '').toUpperCase(), String(b || '').toUpperCase()].sort();
  return `conv_${arr[0]}_${arr[1]}`;
}

export function makePactId(a, b) {
  const arr = [String(a || '').toUpperCase(), String(b || '').toUpperCase()].sort();
  return `pact_${arr[0]}_${arr[1]}`;
}

function getDateOffset(offsetDays) {
  const d = new Date();
  d.setDate(d.getDate() + offsetDays);
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${y}-${m}-${day}`;
}

function createSeedDB() {
  const now = Date.now();
  return {
    seqPatient: 1003,
    seqTherapist: 2002,
    users: {
      P1001: {
        id: 'P1001',
        role: 'patient',
        name: '林小安（示例患者）',
        avatar: '🌿',
        password: '123456',
        email: 'patient1@demo.local',
        therapistId: 'T2001',
        friends: ['P1002'],
        createdAt: now - 7 * 86400000,
      },
      P1002: {
        id: 'P1002',
        role: 'patient',
        name: '苏清风（病友）',
        avatar: '🦊',
        password: '123456',
        email: 'friend1@demo.local',
        therapistId: 'T2001',
        friends: ['P1001'],
        createdAt: now - 5 * 86400000,
      },
      T2001: {
        id: 'T2001',
        role: 'therapist',
        name: '陈明远（示例康复师）',
        avatar: '🩺',
        password: '123456',
        email: 'therapist1@demo.local',
        boundPatients: ['P1001', 'P1002'],
        createdAt: now - 10 * 86400000,
      },
    },
    tasks: [
      {
        id: 'task_seed_1',
        therapistId: 'T2001',
        therapistName: '陈明远（示例康复师）',
        patientId: 'P1001',
        actionId: 'shoulder_abduction',
        actionName: ACTION_NAMES.shoulder_abduction,
        targetReps: 10,
        progressReps: 4,
        note: '今日重点：保持肩部水平外展，抬至与肩齐平保持 1 秒。',
        status: 'pending',
        createdAt: now - 3600000,
      },
    ],
    records: [
      {
        id: 'rec_seed_1',
        patientId: 'P1001',
        actionId: 'shoulder_abduction',
        actionName: ACTION_NAMES.shoulder_abduction,
        reps: 10,
        targetReps: 10,
        avgAngle: 88,
        peakAngle: 95,
        accuracy: 92,
        stability: 89,
        avgSpeed: 30,
        warnings: 1,
        painLevel: 0,
        painLabel: '轻松无痛',
        date: getDateOffset(-3),
        ts: now - 3 * 86400000,
      },
      {
        id: 'rec_seed_2',
        patientId: 'P1001',
        actionId: 'elbow_flexion',
        actionName: ACTION_NAMES.elbow_flexion,
        reps: 10,
        targetReps: 10,
        avgAngle: 48,
        peakAngle: 44,
        accuracy: 88,
        stability: 86,
        avgSpeed: 34,
        warnings: 2,
        painLevel: 3,
        painLabel: '轻微酸胀',
        date: getDateOffset(-1),
        ts: now - 86400000,
      },
      {
        id: 'rec_seed_3',
        patientId: 'P1002',
        actionId: 'straight_leg_raise',
        actionName: ACTION_NAMES.straight_leg_raise,
        reps: 8,
        targetReps: 8,
        avgAngle: 44,
        peakAngle: 48,
        accuracy: 75,
        stability: 78,
        avgSpeed: 38,
        warnings: 5,
        painLevel: 7,
        painLabel: '有点疼痛',
        date: getDateOffset(-4),
        ts: now - 4 * 86400000,
      },
    ],
    messages: [
      {
        id: 'msg_seed_1',
        convId: makeConvId('P1001', 'T2001'),
        fromId: 'T2001',
        fromName: '陈明远（示例康复师）',
        fromAvatar: '🩺',
        toId: 'P1001',
        type: 'text',
        text: '小安你好，这周肩关节恢复很稳，记得练完点选一下关节痛感哦！',
        ts: now - 7200000,
      },
      {
        id: 'msg_seed_2',
        convId: makeConvId('P1001', 'P1002'),
        fromId: 'P1002',
        fromName: '苏清风（病友）',
        fromAvatar: '🦊',
        toId: 'P1001',
        type: 'pet_cheer',
        text: '🐿️ 我派【松果小松鼠】来给你打气啦，今天一起打卡！',
        ts: now - 5400000,
      },
    ],
    pacts: {},
    waterLogs: {},
  };
}

export function loadDB() {
  let db = null;
  try {
    const raw = localStorage.getItem(DB_KEY);
    if (raw) db = JSON.parse(raw);
  } catch {}
  if (!db || !db.users) {
    db = createSeedDB();
    saveDB(db);
  }
  return db;
}

export function saveDB(db) {
  try {
    localStorage.setItem(DB_KEY, JSON.stringify(db));
  } catch {}
}

export function getCurrentUser() {
  try {
    const uid = localStorage.getItem(SESSION_KEY) || '';
    if (!uid) return null;
    const db = loadDB();
    return db.users[uid] || null;
  } catch {
    return null;
  }
}

export function setCurrentUser(uid) {
  try {
    if (uid) localStorage.setItem(SESSION_KEY, uid);
    else localStorage.removeItem(SESSION_KEY);
  } catch {}
}

export function logout() {
  setCurrentUser('');
}

export function loginWithIdOrEmail({ role, method, accountId, email, password }) {
  const db = loadDB();
  let user = null;
  if (method === 'email') {
    const cleanEmail = String(email || '').trim().toLowerCase();
    user = Object.values(db.users).find((u) => (u.email || '').toLowerCase() === cleanEmail);
    if (!user) return { ok: false, msg: '未找到绑定该邮箱的账号' };
  } else {
    const cleanId = String(accountId || '').trim().toUpperCase();
    user = db.users[cleanId];
    if (!user) return { ok: false, msg: `未找到账号 ID：${cleanId}` };
  }
  if (user.role !== role) {
    return {
      ok: false,
      msg: `该账号身份为「${user.role === 'therapist' ? '康复师' : '患者'}」，请在上方切换对应身份登录`,
    };
  }
  if (user.password && user.password !== String(password || '').trim()) {
    return { ok: false, msg: '登录密码不正确' };
  }
  setCurrentUser(user.id);
  return { ok: true, user };
}

export function registerAccount({ role, name, email, password }) {
  const db = loadDB();
  const cleanEmail = String(email || '').trim().toLowerCase();
  if (cleanEmail) {
    if (!isValidEmail(cleanEmail)) return { ok: false, msg: '请输入正确的邮箱格式' };
    const conflict = Object.values(db.users).find((u) => (u.email || '').toLowerCase() === cleanEmail);
    if (conflict) return { ok: false, msg: `该邮箱已绑定账号（${conflict.id}），全平台一邮一号` };
  }
  if (String(password || '').trim().length < 4) {
    return { ok: false, msg: '登录密码至少需要 4 位字符' };
  }
  let newId = '';
  if (role === 'therapist') {
    db.seqTherapist = (db.seqTherapist || 2002) + 1;
    newId = `T${db.seqTherapist}`;
  } else {
    db.seqPatient = (db.seqPatient || 1003) + 1;
    newId = `P${db.seqPatient}`;
  }
  const user = {
    id: newId,
    role: role === 'therapist' ? 'therapist' : 'patient',
    name: String(name || '').trim() || (role === 'therapist' ? `康复师 ${newId}` : `森林守护者 ${newId}`),
    avatar: role === 'therapist' ? '🩺' : '🌿',
    password: String(password).trim(),
    email: cleanEmail,
    therapistId: role === 'patient' ? '' : undefined,
    boundPatients: role === 'therapist' ? [] : undefined,
    friends: [],
    createdAt: Date.now(),
  };
  db.users[newId] = user;
  saveDB(db);
  setCurrentUser(newId);
  return { ok: true, user };
}

export function updateProfile(userId, { name, avatar, email }) {
  const db = loadDB();
  const u = db.users[userId];
  if (!u) return { ok: false, msg: '账号不存在' };
  if (typeof name === 'string' && name.trim()) u.name = name.trim();
  if (typeof avatar === 'string' && avatar.trim()) u.avatar = avatar.trim();
  if (typeof email === 'string' && email.trim()) {
    const clean = email.trim().toLowerCase();
    if (!isValidEmail(clean)) return { ok: false, msg: '请输入正确的邮箱格式' };
    const conflict = Object.values(db.users).find((x) => x.id !== userId && (x.email || '').toLowerCase() === clean);
    if (conflict) return { ok: false, msg: `该邮箱已被 ${conflict.id} 占用` };
    u.email = clean;
  }
  saveDB(db);
  return { ok: true, user: u };
}

export function changePassword(userId, oldPwd, newPwd) {
  const db = loadDB();
  const u = db.users[userId];
  if (!u) return { ok: false, msg: '账号不存在' };
  if (u.password && u.password !== String(oldPwd || '').trim()) return { ok: false, msg: '原密码不正确' };
  if (String(newPwd || '').trim().length < 4) return { ok: false, msg: '新密码至少 4 位' };
  u.password = String(newPwd).trim();
  saveDB(db);
  return { ok: true, msg: '密码修改成功' };
}

export function deleteAccount(userId, pwd) {
  const db = loadDB();
  const u = db.users[userId];
  if (!u) return { ok: false, msg: '账号不存在' };
  if (u.password && u.password !== String(pwd || '').trim()) return { ok: false, msg: '登录密码不正确' };
  delete db.users[userId];
  Object.values(db.users).forEach((other) => {
    if (Array.isArray(other.friends)) other.friends = other.friends.filter((id) => id !== userId);
    if (Array.isArray(other.boundPatients)) other.boundPatients = other.boundPatients.filter((id) => id !== userId);
    if (other.therapistId === userId) other.therapistId = '';
  });
  db.tasks = (db.tasks || []).filter((t) => t.patientId !== userId && t.therapistId !== userId);
  db.records = (db.records || []).filter((r) => r.patientId !== userId);
  saveDB(db);
  logout();
  return { ok: true, msg: `账号 ${userId} 已彻底注销` };
}

export function uploadRehabRecord(rec) {
  const db = loadDB();
  const item = {
    id: rec.id || `rec_${Date.now()}_${Math.floor(Math.random() * 1000)}`,
    date: getTodayStr(),
    ts: Date.now(),
    ...rec,
  };
  const idx = (db.records || []).findIndex((r) => r.sessionId && rec.sessionId && r.sessionId === rec.sessionId);
  if (idx >= 0) db.records[idx] = { ...db.records[idx], ...item };
  else db.records.unshift(item);

  (db.tasks || []).forEach((t) => {
    if (t.patientId === rec.patientId && t.actionId === rec.actionId && t.status !== 'completed') {
      t.progressReps = Math.min(t.targetReps, Number(t.progressReps || 0) + Number(rec.deltaReps || 0));
      if (t.progressReps >= t.targetReps) t.status = 'completed';
    }
  });
  saveDB(db);
  callCloudOptional('uploadRecord', { record: item });
  return item;
}

export function updateRecordPain(sessionId, painLevel, painLabel) {
  const db = loadDB();
  const rec = (db.records || []).find((r) => r.sessionId === sessionId || r.id === sessionId);
  if (rec) {
    rec.painLevel = Number(painLevel || 0);
    rec.painLabel = String(painLabel || '');
    saveDB(db);
  }
}

export function getPatientRecords(patientId, limit = 60) {
  const db = loadDB();
  return (db.records || [])
    .filter((r) => r.patientId === patientId)
    .sort((a, b) => (b.ts || 0) - (a.ts || 0))
    .slice(0, limit);
}

export function getTasksForPatient(patientId) {
  const db = loadDB();
  return (db.tasks || []).filter((t) => t.patientId === patientId);
}

export function publishTask({ therapistId, patientId, actionId, targetReps, note }) {
  const db = loadDB();
  const therapist = db.users[therapistId];
  const patient = db.users[patientId];
  if (!therapist || !patient) return { ok: false, msg: '未找到对应患者或康复师' };
  const task = {
    id: `task_${Date.now()}`,
    therapistId,
    therapistName: therapist.name,
    patientId,
    actionId,
    actionName: ACTION_NAMES[actionId] || actionId,
    targetReps: Number(targetReps || 10),
    progressReps: 0,
    note: String(note || '').trim() || '请按标准示范匀速完成训练',
    status: 'pending',
    createdAt: Date.now(),
  };
  db.tasks.unshift(task);
  saveDB(db);
  return { ok: true, task };
}

export function bindPatient(therapistId, rawPatientId) {
  const db = loadDB();
  const pid = String(rawPatientId || '').trim().toUpperCase();
  const therapist = db.users[therapistId];
  const patient = db.users[pid];
  if (!therapist || therapist.role !== 'therapist') return { ok: false, msg: '当前账号不是康复师' };
  if (!patient || patient.role !== 'patient') return { ok: false, msg: `未找到患者 ID：${pid}` };
  if (!Array.isArray(therapist.boundPatients)) therapist.boundPatients = [];
  if (!therapist.boundPatients.includes(pid)) therapist.boundPatients.push(pid);
  patient.therapistId = therapistId;
  saveDB(db);
  return { ok: true, msg: `已成功绑定患者「${patient.name}」` };
}

export function getTherapistPatients(therapistId) {
  const db = loadDB();
  const t = db.users[therapistId];
  if (!t || !Array.isArray(t.boundPatients)) return [];
  return t.boundPatients.map((pid) => db.users[pid]).filter(Boolean);
}

export function getTherapistAlerts(therapistId) {
  const patients = getTherapistPatients(therapistId);
  const alerts = [];
  const now = Date.now();
  patients.forEach((p) => {
    const recs = getPatientRecords(p.id, 10);
    if (!recs.length) {
      alerts.push({ id: `al_none_${p.id}`, patientId: p.id, level: 'warn', tag: '尚未开练', text: `「${p.name}」(${p.id}) 绑定后暂无训练记录` });
      return;
    }
    const latest = recs[0];
    if (Number(latest.painLevel || 0) >= 6) {
      alerts.push({ id: `al_pain_${p.id}`, patientId: p.id, level: 'danger', tag: '疼痛预警', text: `「${p.name}」做「${latest.actionName}」反馈【${latest.painLabel || '有点疼痛'}】` });
    }
    if (Number(latest.accuracy || 100) < 78 || Number(latest.warnings || 0) >= 5) {
      alerts.push({ id: `al_acc_${p.id}`, patientId: p.id, level: 'warn', tag: '代偿偏多', text: `「${p.name}」最近标准度 ${latest.accuracy}%（纠偏 ${latest.warnings || 0} 次）` });
    }
    const daysIdle = Math.floor((now - (latest.ts || now)) / 86400000);
    if (daysIdle >= 3) {
      alerts.push({ id: `al_idle_${p.id}`, patientId: p.id, level: 'info', tag: '依从提醒', text: `「${p.name}」已连续 ${daysIdle} 天未打卡` });
    }
  });
  return alerts;
}

export function analyzePatientHealth(patientId) {
  const recs = getPatientRecords(patientId, 100);
  let totalReps = 0;
  let accSum = 0;
  let stabSum = 0;
  let upperReps = 0;
  let lowerReps = 0;
  const byAction = {};

  recs.forEach((r) => {
    const reps = Number(r.reps || 0);
    totalReps += reps;
    accSum += Number(r.accuracy || 85);
    stabSum += Number(r.stability || 85);
    const act = ACTIONS.find((a) => a.id === r.actionId);
    if (act && act.bodyPart === 'leg') lowerReps += reps;
    else upperReps += reps;
    if (!byAction[r.actionId]) {
      byAction[r.actionId] = { id: r.actionId, label: ACTION_NAMES[r.actionId] || r.actionName || r.actionId, reps: 0, accSum: 0, cnt: 0 };
    }
    byAction[r.actionId].reps += reps;
    byAction[r.actionId].accSum += Number(r.accuracy || 85);
    byAction[r.actionId].cnt += 1;
  });

  const cnt = recs.length;
  const avgAccuracy = cnt ? Math.round(accSum / cnt) : 85;
  const avgStability = cnt ? Math.round(stabSum / cnt) : 84;
  const compliance = Math.min(100, Math.round(55 + Math.min(45, cnt * 8)));
  const upperScore = Math.min(100, Math.round(62 + Math.min(38, upperReps * 1.4)));
  const lowerScore = Math.min(100, Math.round(60 + Math.min(40, lowerReps * 1.6)));
  const overallScore = Math.round((avgAccuracy + avgStability + compliance + upperScore + lowerScore) / 5);

  const trend7Days = [];
  for (let i = -6; i <= 0; i++) {
    const dStr = getDateOffset(i);
    const dayReps = recs.filter((r) => r.date === dStr).reduce((s, r) => s + Number(r.reps || 0), 0);
    trend7Days.push({ date: dStr.slice(5), reps: dayReps });
  }

  const actionBreakdown = Object.values(byAction).map((b) => ({
    id: b.id,
    label: b.label,
    reps: b.reps,
    avgAccuracy: b.cnt ? Math.round(b.accSum / b.cnt) : 0,
  }));

  const insights = [];
  if (upperScore >= lowerScore + 12) insights.push('上肢康复进度优于下肢，建议适当增加「直腿前抬高」或「坐姿伸膝」训练。');
  else if (lowerScore >= upperScore + 12) insights.push('下肢训练表现突出，建议搭配「肩关节外展」和「屈肘弯举」均衡恢复。');
  else insights.push('上下肢康复进展均衡，请继续保持规律训练节奏。');
  insights.push(avgStability >= 82 ? `动作控制平稳，平均标准度达 ${avgAccuracy}%。` : '动作稳定性偏低，发力时请注意匀速缓慢，避免代偿借力。');

  return {
    totalReps,
    sessionCount: cnt,
    overallScore,
    healthLevel: overallScore >= 88 ? '优秀' : overallScore >= 75 ? '良好' : '稳步提升中',
    avgAccuracy,
    avgStability,
    dimensions: [
      { label: '动作标准', value: avgAccuracy },
      { label: '控制稳定', value: avgStability },
      { label: '训练依从', value: compliance },
      { label: '上肢功能', value: upperScore },
      { label: '下肢功能', value: lowerScore },
    ],
    trend7Days,
    actionBreakdown,
    insights,
  };
}

export function getFriendsOverview(userId) {
  const db = loadDB();
  const me = db.users[userId];
  if (!me) return { therapist: null, friends: [] };
  const therapist = me.therapistId ? db.users[me.therapistId] || null : null;
  const friends = (me.friends || []).map((id) => db.users[id]).filter(Boolean);
  return { therapist, friends };
}

export function addFriendById(myId, targetId) {
  const db = loadDB();
  const tid = String(targetId || '').trim().toUpperCase();
  if (!tid || tid === myId) return { ok: false, msg: '请输入有效的好友专属 ID' };
  const me = db.users[myId];
  const peer = db.users[tid];
  if (!peer) return { ok: false, msg: `未找到账号 ${tid}` };
  if (peer.role === 'therapist') {
    me.therapistId = tid;
    if (!Array.isArray(peer.boundPatients)) peer.boundPatients = [];
    if (!peer.boundPatients.includes(myId)) peer.boundPatients.push(myId);
    saveDB(db);
    return { ok: true, msg: `已绑定康复师「${peer.name}」` };
  }
  if (!Array.isArray(me.friends)) me.friends = [];
  if (!Array.isArray(peer.friends)) peer.friends = [];
  if (!me.friends.includes(tid)) me.friends.push(tid);
  if (!peer.friends.includes(myId)) peer.friends.push(myId);
  saveDB(db);
  return { ok: true, msg: `已添加病友「${peer.name}」` };
}

export function getMessages(myId, peerId) {
  const db = loadDB();
  const convId = makeConvId(myId, peerId);
  return (db.messages || []).filter((m) => m.convId === convId).sort((a, b) => a.ts - b.ts);
}

export function sendMessage({ fromUser, toId, type = 'text', text, payload }) {
  const db = loadDB();
  const msg = {
    id: `msg_${Date.now()}_${Math.floor(Math.random() * 1000)}`,
    convId: makeConvId(fromUser.id, toId),
    fromId: fromUser.id,
    fromName: fromUser.name,
    fromAvatar: fromUser.avatar || '🌿',
    toId,
    type,
    text,
    payload: payload || {},
    ts: Date.now(),
  };
  db.messages.push(msg);
  saveDB(db);
  return msg;
}

export function getOrStartPact(myId, peerId, createIfMissing = false) {
  const db = loadDB();
  const pid = makePactId(myId, peerId);
  let pact = db.pacts && db.pacts[pid];
  if (!pact && createIfMissing) {
    pact = {
      id: pid,
      members: [myId, peerId].sort(),
      targetDays: 7,
      progressDays: 0,
      checkedDates: {},
      status: 'active',
    };
    db.pacts[pid] = pact;
    saveDB(db);
  }
  return pact || null;
}

export function checkInPact(myId, peerId) {
  const db = loadDB();
  const pid = makePactId(myId, peerId);
  const pact = db.pacts && db.pacts[pid];
  if (!pact) return { ok: false, msg: '请先开启 7 天同行契约' };
  const today = getTodayStr();
  if (!pact.checkedDates[today]) pact.checkedDates[today] = {};
  if (pact.checkedDates[today][myId]) return { ok: true, msg: '今天已经打卡过啦~', pact };
  pact.checkedDates[today][myId] = true;
  pact.progressDays = Math.min(7, Number(pact.progressDays || 0) + 1);
  if (pact.progressDays >= 7) pact.status = 'completed';
  saveDB(db);
  grantBonusResources(myId, { sunlight: 5 });
  return { ok: true, msg: `打卡成功！契约进度 ${pact.progressDays}/7 天（阳光 +5）`, pact };
}

export function waterFriendForest(myId, friendId) {
  const db = loadDB();
  const key = `${myId}_${friendId}_${getTodayStr()}`;
  if (db.waterLogs[key]) return { ok: false, msg: '今天已经为好友送过晨露啦，明天再来串门吧~' };
  db.waterLogs[key] = Date.now();
  saveDB(db);
  grantBonusResources(friendId, { sunlight: 5 });
  grantBonusResources(myId, { sunlight: 3 });
  return { ok: true, msg: '已派伙伴为好友送去 +5 阳光，你获得助人奖励 +3 阳光！' };
}

export function getUserById(uid) {
  const db = loadDB();
  return db.users[String(uid || '').toUpperCase()] || null;
}

/** ====== 6 位邮箱验证码系统（云端优先，离线兜底） ====== */
export async function sendEmailCodeAsync({ email, purpose, userId }) {
  let targetEmail = String(email || '').trim().toLowerCase();

  if (purpose !== 'change_pwd' && !isValidEmail(targetEmail)) {
    return { ok: false, msg: '请输入正确的安全邮箱地址' };
  }

  // 1. 优先请求云端 CloudBase 发送真实邮件（云端会校验一邮一号与已绑定账号）
  const cloudRes = await callCloudOptional('sendEmailCode', {
    email: targetEmail,
    purpose,
    userId,
  });
  if (cloudRes) return cloudRes;

  // 2. 仅在离线/无云端响应时走本地兜底校验
  const db = loadDB();
  if (!db.verifyCodes) db.verifyCodes = {};

  if (purpose === 'change_pwd') {
    const u = db.users[String(userId || '').toUpperCase()];
    if (!u || !u.email || u.email.includes('*')) {
      return { ok: false, msg: '当前账号尚未绑定安全邮箱或需联网验证' };
    }
    targetEmail = u.email.toLowerCase();
  }
  if (purpose === 'register' || purpose === 'bind') {
    const conflict = Object.values(db.users).find(
      (u) => u && u.id !== userId && (u.email || '').toLowerCase() === targetEmail
    );
    if (conflict) {
      return { ok: false, msg: `该邮箱已绑定账号（${conflict.id}），全平台一邮一号` };
    }
  }
  if (purpose === 'reset') {
    const found = Object.values(db.users).find((u) => u && (u.email || '').toLowerCase() === targetEmail);
    if (!found) return { ok: false, msg: '未找到绑定该邮箱的账号，请核对邮箱地址' };
  }

  const key = `${purpose}_${targetEmail}`;
  const now = Date.now();
  const prev = db.verifyCodes[key];
  if (prev && now - prev.sentAt < 60000) {
    const wait = Math.ceil((60000 - (now - prev.sentAt)) / 1000);
    return { ok: false, msg: `发送过于频繁，请 ${wait} 秒后再试` };
  }

  const code = String(Math.floor(100000 + Math.random() * 900000));
  db.verifyCodes[key] = {
    email: targetEmail,
    purpose,
    code,
    sentAt: now,
    expiresAt: now + 10 * 60 * 1000,
    attempts: 0,
  };
  saveDB(db);
  return {
    ok: true,
    offlineCode: code,
    msg: `验证码已发送至 ${maskEmail(targetEmail)}（离线模拟验证码：${code}）`,
  };
}

function verifyStoredCode(db, purpose, email, rawCode) {
  const cleanEmail = String(email || '').trim().toLowerCase();
  const code = String(rawCode || '').trim();
  if (!/^\d{6}$/.test(code)) return { ok: false, msg: '请输入 6 位数字验证码' };
  const key = `${purpose}_${cleanEmail}`;
  const rec = db.verifyCodes && db.verifyCodes[key];
  if (!rec) return { ok: false, msg: '请先获取邮箱验证码' };
  if (Date.now() > rec.expiresAt) {
    delete db.verifyCodes[key];
    saveDB(db);
    return { ok: false, msg: '验证码已过期，请重新获取' };
  }
  if (rec.attempts >= 5) {
    delete db.verifyCodes[key];
    saveDB(db);
    return { ok: false, msg: '验证码错误次数过多，请重新获取' };
  }
  if (String(rec.code) !== code) {
    rec.attempts += 1;
    saveDB(db);
    return { ok: false, msg: '邮箱验证码不正确' };
  }
  delete db.verifyCodes[key];
  return { ok: true, email: cleanEmail };
}

export function registerAccountWithCode({ role, name, email, emailCode, password }) {
  const db = loadDB();
  const cleanEmail = String(email || '').trim().toLowerCase();
  if (!isValidEmail(cleanEmail)) return { ok: false, msg: '请输入正确的安全邮箱' };
  const v = verifyStoredCode(db, 'register', cleanEmail, emailCode);
  if (!v.ok) return v;
  const conflict = Object.values(db.users).find((u) => (u.email || '').toLowerCase() === cleanEmail);
  if (conflict) return { ok: false, msg: `该邮箱已绑定账号（${conflict.id}），全平台一邮一号` };
  if (String(password || '').trim().length < 4) return { ok: false, msg: '登录密码至少需要 4 位字符' };

  let newId = '';
  if (role === 'therapist') {
    db.seqTherapist = (db.seqTherapist || 2002) + 1;
    newId = `T${db.seqTherapist}`;
  } else {
    db.seqPatient = (db.seqPatient || 1003) + 1;
    newId = `P${db.seqPatient}`;
  }
  const user = {
    id: newId,
    role: role === 'therapist' ? 'therapist' : 'patient',
    name: String(name || '').trim() || (role === 'therapist' ? `康复师 ${newId}` : `患者 ${newId}`),
    avatar: role === 'therapist' ? '🩺' : '🌿',
    password: String(password).trim(),
    email: cleanEmail,
    therapistId: role === 'patient' ? '' : undefined,
    boundPatients: role === 'therapist' ? [] : undefined,
    friends: [],
    createdAt: Date.now(),
  };
  db.users[newId] = user;
  saveDB(db);
  setCurrentUser(newId);
  return { ok: true, user };
}

export function bindEmailWithCode(userId, email, emailCode) {
  const db = loadDB();
  const u = db.users[String(userId || '').toUpperCase()];
  if (!u) return { ok: false, msg: '账号不存在' };
  const cleanEmail = String(email || '').trim().toLowerCase();
  if (!isValidEmail(cleanEmail)) return { ok: false, msg: '请输入正确的安全邮箱' };
  const v = verifyStoredCode(db, 'bind', cleanEmail, emailCode);
  if (!v.ok) return v;
  const conflict = Object.values(db.users).find((x) => x.id !== u.id && (x.email || '').toLowerCase() === cleanEmail);
  if (conflict) return { ok: false, msg: `该邮箱已绑定账号（${conflict.id}），请先释放原账号` };
  u.email = cleanEmail;
  saveDB(db);
  return { ok: true, user: u, msg: `已成功绑定安全邮箱：${maskEmail(cleanEmail)}` };
}

export function changePasswordWithCode(userId, oldPwd, emailCode, newPwd) {
  const db = loadDB();
  const u = db.users[String(userId || '').toUpperCase()];
  if (!u) return { ok: false, msg: '账号不存在' };
  if (!u.email) return { ok: false, msg: '请先绑定安全邮箱后再修改密码' };
  if (u.password && u.password !== String(oldPwd || '').trim()) return { ok: false, msg: '原密码不正确' };
  if (String(newPwd || '').trim().length < 4) return { ok: false, msg: '新密码至少 4 位字符' };
  const v = verifyStoredCode(db, 'change_pwd', u.email, emailCode);
  if (!v.ok) return v;
  u.password = String(newPwd).trim();
  saveDB(db);
  return { ok: true, msg: '密码修改成功' };
}

export function resetPasswordByEmail(email, code, newPwd) {
  const db = loadDB();
  const cleanEmail = String(email || '').trim().toLowerCase();
  if (!isValidEmail(cleanEmail)) return { ok: false, msg: '请输入正确的安全邮箱' };
  if (String(newPwd || '').trim().length < 4) return { ok: false, msg: '新密码至少 4 位字符' };
  const v = verifyStoredCode(db, 'reset', cleanEmail, code);
  if (!v.ok) return v;
  const target = Object.values(db.users).find((u) => (u.email || '').toLowerCase() === cleanEmail);
  if (!target) return { ok: false, msg: '未找到与该邮箱绑定的账号' };
  target.password = String(newPwd).trim();
  saveDB(db);
  return {
    ok: true,
    recoveredId: target.id,
    role: target.role,
    msg: `密码重置成功！已为您找回专属 ID：${target.id}`,
  };
}

/** ====== 云端联机优先异步接口（与微信小程序 rehabCloud 实时互通，断网自动回退本地） ====== */

function mergeCloudUser(u) {
  if (!u || !u.id) return null;
  const db = loadDB();
  const prev = db.users[u.id] || {};
  const merged = {
    ...prev,
    ...u,
    email: u.email || (u.hasEmail ? (u.maskedEmail || prev.email || '已绑定') : prev.email || ''),
  };
  db.users[u.id] = merged;
  saveDB(db);
  return merged;
}

export async function pingCloudAsync() {
  const res = await callCloudOptional('ping', {});
  return !!(res && res.ok);
}

export async function loginWithIdOrEmailAsync({ role, method, accountId, email, password }) {
  const payload = {
    role,
    password: String(password || '').trim(),
  };
  if (method === 'email') payload.loginEmail = String(email || '').trim().toLowerCase();
  else payload.accountId = String(accountId || '').trim().toUpperCase();

  const cloudRes = await callCloudOptional('loginOrRegister', payload);
  if (cloudRes) {
    if (!cloudRes.ok) return cloudRes;
    const u = mergeCloudUser(cloudRes.user);
    setCurrentUser(u.id);
    if (cloudRes.forestState) applyCloudForestState(u.id, cloudRes.forestState);
    return { ok: true, user: u, fromCloud: true };
  }
  return loginWithIdOrEmail({ role, method, accountId, email, password });
}

export async function registerAccountWithCodeAsync({ role, name, email, emailCode, password }) {
  const cloudRes = await callCloudOptional('loginOrRegister', {
    role,
    name: String(name || '').trim(),
    accountId: '',
    email: String(email || '').trim().toLowerCase(),
    emailCode: String(emailCode || '').trim(),
    password: String(password || '').trim(),
    requireEmailVerify: true,
  });
  if (cloudRes) {
    if (!cloudRes.ok) return cloudRes;
    const u = mergeCloudUser(cloudRes.user);
    setCurrentUser(u.id);
    return { ok: true, user: u, fromCloud: true };
  }
  return registerAccountWithCode({ role, name, email, emailCode, password });
}

export async function bindEmailWithCodeAsync(userId, email, emailCode) {
  const cloudRes = await callCloudOptional('bindSecurityContact', {
    userId,
    email: String(email || '').trim().toLowerCase(),
    emailCode: String(emailCode || '').trim(),
  });
  if (cloudRes) {
    if (!cloudRes.ok) return cloudRes;
    const u = mergeCloudUser(cloudRes.user);
    return { ok: true, user: u, msg: cloudRes.msg || '安全邮箱已绑定（云端同步）' };
  }
  return bindEmailWithCode(userId, email, emailCode);
}

export async function changePasswordWithCodeAsync(userId, oldPwd, emailCode, newPwd) {
  const cloudRes = await callCloudOptional('updatePassword', {
    userId,
    oldPassword: oldPwd,
    emailCode,
    newPassword: newPwd,
  });
  if (cloudRes) return cloudRes;
  return changePasswordWithCode(userId, oldPwd, emailCode, newPwd);
}

export async function resetPasswordByEmailAsync(email, code, newPwd) {
  const cloudRes = await callCloudOptional('resetPasswordByEmail', {
    email: String(email || '').trim().toLowerCase(),
    code: String(code || '').trim(),
    newPassword: String(newPwd || '').trim(),
  });
  if (cloudRes) return cloudRes;
  return resetPasswordByEmail(email, code, newPwd);
}

export async function deleteAccountAsync(userId, pwd) {
  const cloudRes = await callCloudOptional('deleteAccount', { userId, password: pwd });
  if (cloudRes) {
    if (!cloudRes.ok) return cloudRes;
    const db = loadDB();
    delete db.users[userId];
    saveDB(db);
    logout();
    return cloudRes;
  }
  return deleteAccount(userId, pwd);
}

export async function updateProfileAsync(userId, opts) {
  const cloudRes = await callCloudOptional('updateProfile', { userId, ...(opts || {}) });
  if (cloudRes && cloudRes.ok && cloudRes.user) {
    const u = mergeCloudUser(cloudRes.user);
    return { ok: true, user: u };
  }
  return updateProfile(userId, opts);
}

export async function refreshSnapshotAsync(userId) {
  const uid = String(userId || '').toUpperCase();
  if (!uid) return { ok: false };
  const res = await callCloudOptional('getSnapshot', { userId: uid });
  if (!res || !res.ok || !res.user) return { ok: false };

  const db = loadDB();
  db.users[res.user.id] = { ...(db.users[res.user.id] || {}), ...res.user };
  if (Array.isArray(res.users)) {
    res.users.forEach((u) => {
      if (u && u.id) db.users[u.id] = { ...(db.users[u.id] || {}), ...u };
    });
  }
  if (Array.isArray(res.tasks)) {
    const map = {};
    res.tasks.forEach((t) => { if (t && t.id) map[t.id] = t; });
    (db.tasks || []).forEach((t) => { if (t && t.id && !map[t.id] && t.patientId !== uid) map[t.id] = t; });
    db.tasks = Object.values(map).sort((a, b) => (b.createdAt || 0) - (a.createdAt || 0));
  }
  if (Array.isArray(res.records)) {
    const rmap = {};
    res.records.forEach((r) => { if (r && r.id) rmap[r.id] = r; });
    (db.records || []).forEach((r) => { if (r && r.id && !rmap[r.id]) rmap[r.id] = r; });
    db.records = Object.values(rmap).sort((a, b) => (b.ts || 0) - (a.ts || 0)).slice(0, 200);
  }
  saveDB(db);
  if (res.forestState) applyCloudForestState(res.user.id, res.forestState);
  return { ok: true, user: db.users[res.user.id], fromCloud: true };
}

export async function publishTaskAsync(opts) {
  const local = publishTask(opts);
  if (local.ok && local.task) {
    await callCloudOptional('publishTask', { task: local.task });
  }
  return local;
}

export async function bindPatientAsync(therapistId, rawPatientId) {
  const pid = String(rawPatientId || '').trim().toUpperCase();
  const cloudRes = await callCloudOptional('sendBindRequest', { therapistId, patientId: pid });
  if (cloudRes) return cloudRes;
  return bindPatient(therapistId, rawPatientId);
}

export async function addFriendByIdAsync(myId, targetId) {
  const tid = String(targetId || '').trim().toUpperCase();
  if (tid.startsWith('T')) {
    const cloudRes = await callCloudOptional('bindRelation', { patientId: myId, therapistId: tid });
    if (cloudRes) {
      if (cloudRes.patient) mergeCloudUser(cloudRes.patient);
      if (cloudRes.therapist) mergeCloudUser(cloudRes.therapist);
      return cloudRes;
    }
  } else {
    const cloudRes = await callCloudOptional('sendFriendRequest', { fromId: myId, toId: tid });
    if (cloudRes) return cloudRes;
  }
  return addFriendById(myId, targetId);
}

export async function getMessagesAsync(myId, peerId) {
  const cloudRes = await callCloudOptional('getMessages', { userId: myId, peerId });
  if (cloudRes && cloudRes.ok && Array.isArray(cloudRes.messages)) {
    return cloudRes.messages;
  }
  return getMessages(myId, peerId);
}

export async function sendMessageAsync({ fromUser, toId, type = 'text', text, payload }) {
  const cloudRes = await callCloudOptional('sendMessage', {
    fromId: fromUser.id,
    fromName: fromUser.name,
    fromAvatar: fromUser.avatar || '🌿',
    fromRole: fromUser.role,
    toId,
    type,
    text,
    payload: payload || {},
  });
  const localMsg = sendMessage({ fromUser, toId, type, text, payload });
  return (cloudRes && cloudRes.ok && cloudRes.message) ? cloudRes.message : localMsg;
}

export async function waterFriendForestAsync(myId, friendId) {
  const me = getUserById(myId);
  const cloudRes = await callCloudOptional('waterFriendForest', {
    fromId: myId,
    fromName: (me && me.name) || myId,
    fromAvatar: (me && me.avatar) || '🌿',
    targetId: friendId,
  });
  if (cloudRes) {
    if (cloudRes.ok) grantBonusResources(myId, { sunlight: cloudRes.selfSunlight || 3 });
    return cloudRes;
  }
  return waterFriendForest(myId, friendId);
}

export async function pkJoinOrCreateAsync({ user, actionId, targetReps }) {
  const res = await callCloudOptional('pkJoinOrCreate', {
    userId: user.id,
    name: user.name,
    avatar: user.avatar || '🌿',
    actionId,
    targetReps,
  });
  return res || { ok: false, offline: true };
}

export async function pkGetRoomAsync(roomId) {
  return (await callCloudOptional('pkGetRoom', { roomId })) || { ok: false };
}

export async function pkUpdateProgressAsync({ roomId, roleInRoom, reps, accuracy, done, timeSec }) {
  return (await callCloudOptional('pkUpdateProgress', { roomId, roleInRoom, reps, accuracy, done, timeSec })) || { ok: false };
}

export async function pkCancelWaitingAsync(roomId) {
  if (!roomId) return { ok: true };
  return (await callCloudOptional('pkCancelWaiting', { roomId })) || { ok: true };
}

export async function pkCreateInviteRoomAsync({ user, actionId, targetReps, friendId }) {
  const res = await callCloudOptional('pkCreateInviteRoom', {
    userId: user.id,
    name: user.name,
    avatar: user.avatar || '🌿',
    actionId,
    targetReps,
    friendId,
  });
  return res || { ok: false, msg: '发起好友定向 PK 需要联网连接云端服务' };
}

export async function pkJoinInviteRoomAsync({ user, roomId }) {
  const res = await callCloudOptional('pkJoinInviteRoom', {
    userId: user.id,
    name: user.name,
    avatar: user.avatar || '🌿',
    roomId,
  });
  return res || { ok: false, msg: '加入好友 PK 房间需要联网连接云端服务' };
}

export async function getSocialOverviewAsync(userId) {
  const res = await callCloudOptional('getSocialOverview', { userId });
  if (res && res.ok) return res;
  const ov = getFriendsOverview(userId);
  return {
    ok: true,
    therapist: ov.therapist ? { ...ov.therapist, unreadCount: 0, lastMsgText: '点击进入对话' } : null,
    friends: (ov.friends || []).map((f) => ({ ...f, unreadCount: 0, lastMsgText: '点击聊天或发起 PK' })),
    pendingRequests: [],
    totalUnread: 0,
  };
}

export async function markMessagesReadAsync(userId, peerId) {
  await callCloudOptional('markMessagesRead', { userId, peerId });
}
