/**
 * 治愈森林养成状态机（Android / Web 独立离线版）
 * - 6 大生态地块 × Lv.0 ~ Lv.3（24 阶独立实景与缩略图）
 * - 8 位动物伙伴（含被动技能与每日抚摸亲密度）
 * - 每日随机 4 项森林委托（按日期从 10 项动作中不重复抽取）
 * - 荣誉成就与资源仓库（支持多账号独立存档）
 */
import { ACTIONS } from './actions-config.js';

const STORAGE_PREFIX = 'hf_android_forest_v1_';

export const ZONES = [
  {
    id: 'ancient_tree',
    name: '生命古树',
    subtitle: '枯木沉睡',
    stages: ['枯木沉睡', '新芽初绽', '华盖亭亭', '万灵神木'],
    sceneDesc: '森林的心脏，随您的康复历程生根发芽、参天蔽日。',
    costs: [
      { dew: 15, sunlight: 30 },
      { dew: 65, spring: 65, sunlight: 180 },
      { dew: 140, spring: 140, soil: 120, wood: 120, sunlight: 360 },
    ],
  },
  {
    id: 'flower_bed',
    name: '晨露花圃',
    subtitle: '干涸花畦',
    stages: ['干涸花畦', '雏菊点点', '绣球锦簇', '琉璃仙境'],
    sceneDesc: '通过「肩关节外展」召唤甘露，滋养四季繁花。',
    costs: [
      { dew: 20, sunlight: 25 },
      { dew: 85, sunlight: 120 },
      { dew: 180, spring: 40, sunlight: 240 },
    ],
  },
  {
    id: 'water_mill',
    name: '清泉水车',
    subtitle: '干涸古井',
    stages: ['干涸古井', '涓涓细流', '水车悠悠', '翡翠镜湖'],
    sceneDesc: '通过「屈肘弯举」从古井提水，让森林溪流欢快流淌。',
    costs: [
      { spring: 20, sunlight: 25 },
      { spring: 85, sunlight: 120 },
      { spring: 180, dew: 40, sunlight: 240 },
    ],
  },
  {
    id: 'pine_grove',
    name: '松果林地',
    subtitle: '荒芜沙地',
    stages: ['荒芜沙地', '青苔松苗', '松涛阵阵', '荧光秘林'],
    sceneDesc: '通过「直腿前抬高」注入大地能量，孕育苍翠松林。',
    costs: [
      { soil: 18, sunlight: 25 },
      { soil: 80, sunlight: 120 },
      { soil: 170, wood: 40, sunlight: 240 },
    ],
  },
  {
    id: 'vine_bridge',
    name: '溪流藤桥',
    subtitle: '断岸残桩',
    stages: ['断岸残桩', '青藤独木', '繁花木桥', '彩虹廊桥'],
    sceneDesc: '通过「坐姿伸膝」匀速伸展，催生跨越溪流的鲜花藤桥。',
    costs: [
      { wood: 20, sunlight: 25 },
      { wood: 85, sunlight: 120 },
      { wood: 180, soil: 40, sunlight: 240 },
    ],
  },
  {
    id: 'tree_house',
    name: '精灵树屋',
    subtitle: '林间空地',
    stages: ['林间空地', '温馨木帐', '童话木屋', '云端树堡'],
    sceneDesc: '汇聚四种自然资源打造的森林守护者与小动物之家。',
    costs: [
      { dew: 18, spring: 18, soil: 15, wood: 15, sunlight: 40 },
      { dew: 55, spring: 55, soil: 50, wood: 50, sunlight: 160 },
      { dew: 110, spring: 110, soil: 100, wood: 100, sunlight: 320 },
    ],
  },
];

export const ANIMALS = [
  { id: 'squirrel', name: '松果小松鼠', icon: '🐿️', skill: '基础材料产出 +15%', unlockHint: '初始陪伴伙伴', quote: '今天也要慢慢来，我会一直在枝头为你加油！' },
  { id: 'deer', name: '晨曦小鹿', icon: '🦌', skill: '晨曦甘露额外 +20%', unlockHint: '累计训练满 10 次', quote: '你的每一次抬手，都在唤醒森林的清晨。' },
  { id: 'fox', name: '灵韵赤狐', icon: '🦊', skill: '高精准训练阳光 +8', unlockHint: '单次训练标准度 >= 90%', quote: '动作非常稳健，林间微风都在为你喝彩！' },
  { id: 'owl', name: '智慧猫头鹰', icon: '🦉', skill: '语音口令训练阳光 +5', unlockHint: '累计训练满 25 次', quote: '规律与耐心，是最好的康复良药。' },
  { id: 'rabbit', name: '露珠垂耳兔', icon: '🐰', skill: '森林委托奖励 +20%', unlockHint: '完成 2 项今日委托', quote: '蹦蹦跳跳也要注意动作匀速哦～' },
  { id: 'bird', name: '青羽知更鸟', icon: '🐦', skill: '升级地块返还 3 阳光', unlockHint: '任意地块升至 Lv.2', quote: '听，花圃里的露珠正在为你歌唱！' },
  { id: 'panda', name: '竹林小熊猫', icon: '🐼', skill: '连签护盾（断签保护）', unlockHint: '累计训练满 50 次', quote: '累了就歇一歇，明天我们继续同行。' },
  { id: 'unicorn', name: '星辉灵鹿', icon: '🦄', skill: '全资源产出 +25%', unlockHint: '森林总等级达到 10 级', quote: '这片繁茂森林，见证了你所有的坚持！' },
];

export const ACHIEVEMENTS = [
  { id: 'first_rep', icon: '🌱', category: '启程', name: '初露锋芒', desc: '完成首次 AI 康复训练', check: (s) => s.totalReps >= 1 },
  { id: 'reps_30', icon: '🌿', category: '坚持', name: '持之以恒', desc: '累计完成 30 次康复动作', check: (s) => s.totalReps >= 30 },
  { id: 'reps_100', icon: '🌳', category: '坚持', name: '百炼成林', desc: '累计完成 100 次康复动作', check: (s) => s.totalReps >= 100 },
  { id: 'acc_90', icon: '🎯', category: '精准', name: '标准示范', desc: '单次训练标准度达到 90%', check: (s) => s.bestAccuracy >= 90 },
  { id: 'zone_lv2', icon: '🏡', category: '建设', name: '森林筑梦师', desc: '任意生态地块升至 Lv.2', check: (s) => Object.values(s.zones || {}).some((v) => v >= 2) },
  { id: 'zone_lv3', icon: '✨', category: '建设', name: '繁茂秘境', desc: '任意生态地块升至满级 Lv.3', check: (s) => Object.values(s.zones || {}).some((v) => v >= 3) },
  { id: 'animals_4', icon: '🦌', category: '伙伴', name: '林间挚友', desc: '解锁 4 位森林动物伙伴', check: (s) => (s.unlockedAnimals || []).length >= 4 },
  { id: 'streak_3', icon: '🔥', category: '习惯', name: '三日成习', desc: '连续康复打卡 3 天', check: (s) => s.streakDays >= 3 },
];

export function getTodayStr() {
  const d = new Date();
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${y}-${m}-${day}`;
}

function getDailyRandomActionIds(dateStr) {
  let seed = 0;
  for (let i = 0; i < dateStr.length; i++) {
    seed = (seed * 31 + dateStr.charCodeAt(i)) >>> 0;
  }
  const pool = ACTIONS.map((a) => a.id);
  for (let i = pool.length - 1; i > 0; i--) {
    seed = (seed * 1664525 + 1013904223) >>> 0;
    const j = seed % (i + 1);
    const tmp = pool[i];
    pool[i] = pool[j];
    pool[j] = tmp;
  }
  return pool.slice(0, 4);
}

export function createInitialForestState() {
  const today = getTodayStr();
  return {
    resources: { dew: 10, spring: 8, soil: 8, wood: 8, sunlight: 25 },
    zones: {
      ancient_tree: 1,
      flower_bed: 0,
      water_mill: 0,
      pine_grove: 0,
      vine_bridge: 0,
      tree_house: 0,
    },
    unlockedAnimals: ['squirrel'],
    animalIntimacy: { squirrel: 1 },
    pettedToday: {},
    pettedDate: today,
    streakDays: 1,
    lastTrainDate: '',
    totalReps: 0,
    bestAccuracy: 0,
    bestStability: 0,
    questDate: today,
    dailyQuests: buildDailyQuests(today),
  };
}

function buildDailyQuests(dateStr) {
  const ids = getDailyRandomActionIds(dateStr);
  return ids.map((aid) => {
    const act = ACTIONS.find((a) => a.id === aid) || ACTIONS[0];
    return {
      id: `q_${dateStr}_${act.id}`,
      actionId: act.id,
      actionName: act.name,
      magicName: act.forestMeta.magicName,
      magicIcon: act.forestMeta.magicIcon,
      targetReps: act.repsPerSet || 8,
      progress: 0,
      claimed: false,
      rewardSunlight: 15,
    };
  });
}

export function loadForestState(userId = 'P1001') {
  const key = STORAGE_PREFIX + String(userId || 'P1001').toUpperCase();
  let st = null;
  try {
    const raw = localStorage.getItem(key);
    if (raw) st = JSON.parse(raw);
  } catch {}
  if (!st || !st.zones || !st.resources) {
    st = createInitialForestState();
  }
  const today = getTodayStr();
  if (st.questDate !== today || !Array.isArray(st.dailyQuests) || st.dailyQuests.length !== 4) {
    st.questDate = today;
    st.dailyQuests = buildDailyQuests(today);
  }
  if (st.pettedDate !== today) {
    st.pettedDate = today;
    st.pettedToday = {};
  }
  // 读取时绝不反向覆盖云端 rehab_forest，仅缓存到本地
  saveForestState(userId, st, true);
  return st;
}

let cloudSaveHook = null;

export function setForestCloudSaveHook(fn) {
  cloudSaveHook = typeof fn === 'function' ? fn : null;
}

export function applyCloudForestState(userId, cloudState) {
  if (!userId || !cloudState || typeof cloudState !== 'object') return;
  const local = loadForestState(userId);
  const merged = {
    ...local,
    ...cloudState,
    resources: { ...(local.resources || {}), ...(cloudState.resources || {}) },
    zones: { ...(local.zones || {}), ...(cloudState.zones || {}) },
    unlockedAnimals: Array.isArray(cloudState.unlockedAnimals) && cloudState.unlockedAnimals.length > 0
      ? cloudState.unlockedAnimals
      : local.unlockedAnimals,
    totalReps: cloudState.totalReps != null ? Number(cloudState.totalReps) : Number(local.totalReps || 0),
    streakDays: cloudState.streakDays != null ? Number(cloudState.streakDays) : Number(local.streakDays || 1),
  };
  saveForestState(userId, merged, true);
}

export function saveForestState(userId, st, skipCloud = false) {
  const key = STORAGE_PREFIX + String(userId || 'P1001').toUpperCase();
  try {
    localStorage.setItem(key, JSON.stringify(st));
  } catch {}
  if (!skipCloud && cloudSaveHook && userId) {
    cloudSaveHook(String(userId).toUpperCase(), st);
  }
}

export function getZoneThumb(zoneId, level) {
  const lv = Math.max(0, Math.min(3, Number(level || 0)));
  return `./assets/zones_thumb/${zoneId}_lv${lv}.jpg`;
}

export function getZoneScene(zoneId, level) {
  const lv = Math.max(0, Math.min(3, Number(level || 0)));
  return `./assets/scenes/${zoneId}_lv${lv}.jpg`;
}

export function getForestViewModel(userId = 'P1001') {
  const st = loadForestState(userId);
  const totalLevel = Object.values(st.zones).reduce((s, v) => s + Number(v || 0), 0);
  const rank =
    totalLevel >= 15 ? '繁茂森林守护神'
      : totalLevel >= 10 ? '灵韵森语者'
        : totalLevel >= 5 ? '青林筑梦师'
          : '初芽守护者';

  const zones = ZONES.map((z) => {
    const lv = Number(st.zones[z.id] || 0);
    const isMax = lv >= 3;
    const nextCost = isMax ? null : z.costs[lv];
    const canUpgrade = !isMax && nextCost
      ? Object.keys(nextCost).every((k) => Number(st.resources[k] || 0) >= nextCost[k])
      : false;
    return {
      ...z,
      level: lv,
      stageTitle: (z.stages && z.stages[lv]) || z.subtitle,
      isMax,
      nextCost,
      canUpgrade,
      thumb: getZoneThumb(z.id, lv),
      scene: getZoneScene(z.id, lv),
    };
  });

  const animals = ANIMALS.map((a) => ({
    ...a,
    unlocked: st.unlockedAnimals.includes(a.id),
    intimacy: Number((st.animalIntimacy && st.animalIntimacy[a.id]) || 0),
    pettedToday: !!(st.pettedToday && st.pettedToday[a.id]),
  }));

  const achievements = ACHIEVEMENTS.map((ac) => ({
    ...ac,
    unlocked: !!ac.check(st),
  }));

  return {
    state: st,
    forestRank: rank,
    totalLevel,
    maxTotalLevel: ZONES.length * 3,
    zones,
    animals,
    achievements,
    unlockedAchievementCount: achievements.filter((a) => a.unlocked).length,
    totalAchievementCount: achievements.length,
  };
}

export function upgradeZone(userId, zoneId) {
  const st = loadForestState(userId);
  const z = ZONES.find((item) => item.id === zoneId);
  if (!z) return { ok: false, msg: '未找到该地块' };
  const lv = Number(st.zones[zoneId] || 0);
  if (lv >= 3) return { ok: false, msg: '该地块已达最高繁茂等级 Lv.3' };
  const cost = z.costs[lv];
  for (const k of Object.keys(cost)) {
    if (Number(st.resources[k] || 0) < cost[k]) {
      return { ok: false, msg: '森林材料不足，先去「训练」页面收集吧！' };
    }
  }
  for (const k of Object.keys(cost)) {
    st.resources[k] = Number(st.resources[k] || 0) - cost[k];
  }
  st.zones[zoneId] = lv + 1;
  if (st.unlockedAnimals.includes('bird')) {
    st.resources.sunlight = Number(st.resources.sunlight || 0) + 3;
  }
  checkAndUnlockAnimals(st);
  saveForestState(userId, st);
  return { ok: true, newLevel: lv + 1, msg: `${z.name} 已升级至 Lv.${lv + 1}！` };
}

export function petAnimal(userId, animalId) {
  const st = loadForestState(userId);
  if (!st.unlockedAnimals.includes(animalId)) {
    return { ok: false, msg: '该伙伴尚未解锁' };
  }
  if (st.pettedToday[animalId]) {
    return { ok: false, msg: '今天已经抚摸过这位伙伴啦，明天再来互动吧' };
  }
  st.pettedToday[animalId] = true;
  st.animalIntimacy[animalId] = Number(st.animalIntimacy[animalId] || 0) + 1;
  st.resources.sunlight = Number(st.resources.sunlight || 0) + 3;
  saveForestState(userId, st);
  const ani = ANIMALS.find((a) => a.id === animalId);
  return { ok: true, msg: `抚摸了${ani ? ani.name : '伙伴'}，亲密度 +1，获得阳光 +3！` };
}

export function claimQuestReward(userId, questId) {
  const st = loadForestState(userId);
  const q = (st.dailyQuests || []).find((item) => item.id === questId);
  if (!q) return { ok: false, msg: '委托不存在' };
  if (q.progress < q.targetReps) return { ok: false, msg: '尚未达到委托目标次数' };
  if (q.claimed) return { ok: false, msg: '已领取过该委托奖励' };
  q.claimed = true;
  const bonus = st.unlockedAnimals.includes('rabbit') ? Math.round(q.rewardSunlight * 1.2) : q.rewardSunlight;
  st.resources.sunlight = Number(st.resources.sunlight || 0) + bonus;
  saveForestState(userId, st);
  return { ok: true, msg: `委托达成！领取生机阳光 +${bonus}` };
}

export function recordTrainingSession(userId, { actionCfg, reps, accuracy, stability, completedSet }) {
  const st = loadForestState(userId);
  const today = getTodayStr();
  if (st.lastTrainDate !== today) {
    st.streakDays = (st.streakDays || 0) + 1;
    st.lastTrainDate = today;
  }
  st.totalReps = Number(st.totalReps || 0) + Number(reps || 0);
  st.bestAccuracy = Math.max(Number(st.bestAccuracy || 0), Number(accuracy || 0));
  st.bestStability = Math.max(Number(st.bestStability || 0), Number(stability || 0));

  const meta = actionCfg.forestMeta || {};
  const resKey = meta.resourceKey || 'dew';
  const baseGain = Number(reps || 0) * (meta.rewardPerRep || 1) + (completedSet ? (meta.bonusPerSet || 5) : 0);
  const mult = st.unlockedAnimals.includes('unicorn') ? 1.25 : (st.unlockedAnimals.includes('squirrel') ? 1.15 : 1);
  const finalResGain = Math.max(1, Math.round(baseGain * mult));
  let sunlightGain = completedSet ? (meta.sunlightPerSet || 10) : Math.max(2, Number(reps || 0));
  if (accuracy >= 90 && st.unlockedAnimals.includes('fox')) {
    sunlightGain += 8;
  }

  st.resources[resKey] = Number(st.resources[resKey] || 0) + finalResGain;
  st.resources.sunlight = Number(st.resources.sunlight || 0) + sunlightGain;

  (st.dailyQuests || []).forEach((q) => {
    if (q.actionId === actionCfg.id) {
      q.progress = Math.min(q.targetReps, Number(q.progress || 0) + Number(reps || 0));
    }
  });

  const newAnimals = checkAndUnlockAnimals(st);
  saveForestState(userId, st);

  return {
    reps,
    resourceKey: resKey,
    resourceName: meta.resourceName || '晨曦甘露',
    resourceIcon: meta.resourceIcon || '💧',
    resourceGain: finalResGain,
    sunlightGain,
    zoneName: meta.zoneName || '晨露花圃',
    newAnimals,
  };
}

export function grantBonusResources(userId, reward) {
  const st = loadForestState(userId);
  Object.keys(reward || {}).forEach((k) => {
    st.resources[k] = Number(st.resources[k] || 0) + Number(reward[k] || 0);
  });
  saveForestState(userId, st);
  return st;
}

function checkAndUnlockAnimals(st) {
  const newly = [];
  const totalLevel = Object.values(st.zones || {}).reduce((s, v) => s + Number(v || 0), 0);
  const rules = [
    ['deer', () => st.totalReps >= 10],
    ['fox', () => st.bestAccuracy >= 90],
    ['owl', () => st.totalReps >= 25],
    ['rabbit', () => (st.dailyQuests || []).filter((q) => q.progress >= q.targetReps).length >= 2],
    ['bird', () => Object.values(st.zones || {}).some((v) => v >= 2)],
    ['panda', () => st.totalReps >= 50],
    ['unicorn', () => totalLevel >= 10],
  ];
  for (const [id, fn] of rules) {
    if (!st.unlockedAnimals.includes(id) && fn()) {
      st.unlockedAnimals.push(id);
      st.animalIntimacy[id] = 1;
      const obj = ANIMALS.find((a) => a.id === id);
      if (obj) newly.push(obj);
    }
  }
  return newly;
}
