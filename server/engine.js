// 学习引擎：FSRS 间隔记忆、队列、今日四环、地理阅读/练习/综合题、计划、学情画像、地理图谱、百日作战、地理快答
import {
  db, getUserPrefs, RECITE, RECITE_MAP, RECITE_KINDS, READINGS, READING_MAP, PLAYBOOKS, PLAYBOOK_MAP,
  ESSAY_PROMPTS, PROMPT_MAP, ESSAY_SAMPLES, SAMPLE_MAP, PRACTICE_SETS, SET_MAP, QUESTIONS, QUESTION_MAP,
  ARCADE, ARCADE_CATEGORIES, SYLLABUS, ATLAS, TRAVEL, QUOTES,
} from './db.js';
import { normalizeRegion, regionMeta, regionLabel, setAllowedForRegion, setOwnerRegion } from './regions.js';

/* ============================== 日期工具 ============================== */
export function dateStr(d = new Date()) {
  const y = d.getFullYear(); const m = String(d.getMonth() + 1).padStart(2, '0'); const day = String(d.getDate()).padStart(2, '0');
  return `${y}-${m}-${day}`;
}
export function shiftDate(ds, n) {
  const d = new Date(`${ds}T12:00:00`); d.setDate(d.getDate() + n); return dateStr(d);
}
export function dayDiff(a, b) {
  const x = new Date(`${a}T12:00:00`).getTime(); const y = new Date(`${b}T12:00:00`).getTime();
  return Math.round((x - y) / 86400000);
}
export function weekLabel(date) { return ['日', '一', '二', '三', '四', '五', '六'][new Date(`${date}T12:00:00`).getDay()]; }
export function todayStr() { return dateStr(new Date()); }
function mondayOf(date) {
  const d = new Date(`${date}T12:00:00`); const w = d.getDay(); const diff = w === 0 ? -6 : 1 - w; d.setDate(d.getDate() + diff); return dateStr(d);
}
export function daysLeftOf(examDate) {
  return Math.max(0, dayDiff(examDate || '2027-06-07', todayStr()));
}

/* ============================== FSRS 风格记忆模型 ============================== */
export const FSRS = { DECAY: -0.5, FACTOR: 19 / 81, TARGET_RETENTION: 0.9 };
const clamp = (x, lo, hi) => Math.max(lo, Math.min(hi, x));
const round = (x, n = 3) => Math.round(x * 10 ** n) / 10 ** n;

export function retrievability(stability, elapsedDays) {
  const s = Math.max(0.05, Number(stability) || 0.05);
  const t = Math.max(0, Number(elapsedDays) || 0);
  return Math.pow(1 + FSRS.FACTOR * t / s, FSRS.DECAY);
}
export function ebbinghaus(stability, elapsedDays) {
  const s = Math.max(0.05, Number(stability) || 0.05);
  return Math.pow(0.9, Math.max(0, elapsedDays) / s);
}
export function intervalForRetention(stability, retention = 0.9) {
  const s = Math.max(0.05, Number(stability) || 0.05);
  return Math.max(0.25, (s / FSRS.FACTOR) * (Math.pow(retention, 1 / FSRS.DECAY) - 1));
}
export function intervalLabel(days) {
  const d = Number(days) || 0;
  if (d <= 10 / 1440) return '10 分钟';
  if (d < 1 / 24) return `${Math.max(1, Math.round(d * 1440))} 分钟`;
  if (d < 1) return `${Math.max(1, Math.round(d * 24))} 小时`;
  if (d < 10) return `${(Math.round(d * 10) / 10).toFixed(1).replace(/\.0$/, '')} 天`;
  return `${Math.round(d)} 天`;
}

/** rating: 1 忘记 / 2 模糊 / 3 认识 / 4 秒答 */
export function schedule(mem, rating, now = new Date()) {
  const nowMs = now.getTime();
  const valid = rating >= 1 && rating <= 4 ? Math.round(rating) : 3;
  const isNew = !mem || !mem.reps;
  let S = isNew ? 0 : Number(mem.stability) || 0.4;
  let D = isNew ? 5 : Number(mem.difficulty) || 5;
  let reps = isNew ? 0 : Number(mem.reps) || 0;
  let lapses = isNew ? 0 : Number(mem.lapses) || 0;
  let R = 0;
  if (isNew) {
    S = [0.4, 1.2, 2.4, 4.5][valid - 1];
    D = clamp(5.5 - (valid - 3) * 1.3, 1, 10);
    reps = 1;
  } else {
    const lastMs = mem.last_review_at ? new Date(mem.last_review_at).getTime() : nowMs;
    const elapsed = Math.max(0, (nowMs - Math.max(lastMs, nowMs - 400 * 86400000)) / 86400000);
    R = retrievability(S, elapsed);
    reps += 1;
    if (valid === 1) {
      lapses += 1;
      D = clamp(D + 1.2, 1, 10);
      S = Math.max(0.25, S * 0.25);
    } else {
      const bonus = valid === 2 ? 0.9 : valid === 3 ? 1.3 : 1.9;
      const diffFactor = clamp((11 - D) / 6, 0.45, 1.6);
      const growth = 1 + bonus * Math.max(0.025, 1 - R) * 4 * diffFactor;
      S = clamp(S * growth, 0.3, 365);
      D = clamp(D + (valid === 2 ? 0.25 : valid === 4 ? -0.45 : 0), 1, 10);
    }
  }
  let intervalDays; let dueMs;
  if (valid === 1) { intervalDays = 10 / 1440; dueMs = nowMs + 10 * 60000; }
  else { intervalDays = Math.max(0.25, intervalForRetention(S, FSRS.TARGET_RETENTION)); dueMs = nowMs + intervalDays * 86400000; }
  const state = reps <= 1 ? 'learning' : (S >= 14 && reps >= 3 ? 'mastered' : 'review');
  return {
    state, stability: round(S), difficulty: round(D, 2), reps, lapses,
    intervalDays: round(intervalDays, 5), intervalLabel: valid === 1 ? '10 分钟' : intervalLabel(intervalDays),
    dueAt: new Date(dueMs).toISOString(), retrievabilityAtReview: round(R), rating: valid,
  };
}
export function previewRatings(mem) {
  const now = new Date(); const out = {};
  for (const r of [1, 2, 3, 4]) {
    const s = schedule(mem, r, now);
    out[r] = { label: s.intervalLabel, days: s.intervalDays, stability: s.stability, difficulty: s.difficulty };
  }
  return out;
}
export function memoryR(mem, nowMs = Date.now()) {
  if (!mem || !mem.reps) return 0;
  const last = mem.last_review_at ? new Date(mem.last_review_at).getTime() : nowMs;
  return retrievability(mem.stability, Math.max(0, (nowMs - last) / 86400000));
}

/* ============================== 每日记录与事件 ============================== */
const DAILY_FIELDS = new Set(['xp', 'rec_new', 'rec_review', 'readings', 'practice', 'essays', 'minutes', 'correct', 'total']);
export function bumpDaily(uid, patch, date = todayStr()) {
  db.prepare('INSERT OR IGNORE INTO daily(user_id,date) VALUES(?,?)').run(uid, date);
  const keys = Object.keys(patch).filter((k) => DAILY_FIELDS.has(k) && Number(patch[k]));
  if (!keys.length) return;
  const sets = keys.map((k) => `${k} = ${k} + ?`).join(', ');
  db.prepare(`UPDATE daily SET ${sets} WHERE user_id=? AND date=?`).run(...keys.map((k) => Math.round(Number(patch[k]))), uid, date);
}
export function getDaily(uid, date = todayStr()) {
  return db.prepare('SELECT * FROM daily WHERE user_id=? AND date=?').get(uid, date) || { user_id: uid, date, xp: 0, rec_new: 0, rec_review: 0, readings: 0, practice: 0, essays: 0, minutes: 0, correct: 0, total: 0 };
}
export function logActivity(uid, { kind, ref = '', correct = false, durationMs = 0, hour = new Date().getHours(), date = todayStr() }) {
  db.prepare('INSERT INTO activity(user_id,date,kind,ref,correct,duration_ms,hour,created_at) VALUES(?,?,?,?,?,?,?,?)')
    .run(uid, date, String(kind || 'study'), String(ref), correct ? 1 : 0, Math.max(0, Math.round(durationMs || 0)), Math.min(23, Math.max(0, hour)), new Date().toISOString());
}

/* ============================== 等级与连续学习 ============================== */
export function getTotalXp(uid) { return Number(db.prepare('SELECT COALESCE(SUM(xp),0) s FROM daily WHERE user_id=?').get(uid)?.s || 0); }
export function levelOf(xp) {
  const level = Math.floor(Math.sqrt(Math.max(0, xp) / 50)) + 1;
  return { level, nextLevelXp: 50 * level * level, prevLevelXp: 50 * (level - 1) * (level - 1) };
}
export function getStreakInfo(uid) {
  const dates = db.prepare(`SELECT date FROM daily WHERE user_id=? AND (xp>0 OR rec_new>0 OR rec_review>0 OR readings>0 OR practice>0) ORDER BY date ASC`).all(uid).map((r) => r.date);
  const set = new Set(dates); const today = todayStr();
  let cursor = set.has(today) ? today : shiftDate(today, -1); let current = 0;
  while (set.has(cursor)) { current += 1; cursor = shiftDate(cursor, -1); }
  let best = 0; let run = 0; let prev = null;
  for (const d of dates) { if (prev && dayDiff(d, prev) === 1) run += 1; else run = 1; if (run > best) best = run; prev = d; }
  const mon = mondayOf(today);
  const weeklyActive = dates.filter((d) => d >= mon && d <= today).length;
  return { streakDays: current, bestStreak: best, weeklyActive, weekGoal: 5, totalActiveDays: dates.length };
}

/* ============================== 背诵队列与统计 ============================== */
const KIND_ORDER = { earth: 0, atmos: 1, water: 2, landform: 3, biome: 4, human: 5, industry: 6, region: 7, env: 8, method: 9 };
export const RECITE_ORDERED = RECITE.slice().sort((a, b) => (KIND_ORDER[a.kind] ?? 9) - (KIND_ORDER[b.kind] ?? 9) || (b.frequency || 0) - (a.frequency || 0) || String(a.id).localeCompare(String(b.id)));

export function getMemoryRows(uid) { return db.prepare('SELECT * FROM item_memory WHERE user_id=?').all(uid); }
export function getMemoryRow(uid, itemId) { return db.prepare('SELECT * FROM item_memory WHERE user_id=? AND item_id=?').get(uid, itemId) || null; }
function itemState(row) { if (!row || !row.reps) return 'new'; return row.state || 'learning'; }
export function serializeMemory(row, nowMs = Date.now()) {
  if (!row) return null;
  return {
    state: itemState(row), stability: round(row.stability || 0), difficulty: round(row.difficulty || 5, 2), reps: row.reps || 0, lapses: row.lapses || 0,
    intervalDays: round(row.interval_days || 0, 3), intervalLabel: row.last_rating === 1 && row.interval_days < 0.02 ? '10 分钟' : intervalLabel(row.interval_days || 0),
    dueAt: row.due_at, lastReviewAt: row.last_review_at, lastRating: row.last_rating || 0, retrievability: round(memoryR(row, nowMs), 3),
  };
}

export function adaptNewTarget(uid, prefs, dueCount) {
  let base = clamp(Math.round(Number(prefs.new_per_day) || 8), 4, 16);
  const last7 = db.prepare('SELECT * FROM daily WHERE user_id=? AND date>=?').all(uid, shiftDate(todayStr(), -6));
  const total = last7.reduce((a, r) => a + (r.total || 0), 0);
  const correct = last7.reduce((a, r) => a + (r.correct || 0), 0);
  const acc = total >= 5 ? correct / total : null;
  if (dueCount >= 30) base = Math.min(base, 5);
  else if (dueCount >= 20) base = Math.min(base, 6);
  else if (dueCount <= 5) base += 1;
  if (acc !== null) { if (acc < 0.72) base -= 2; else if (acc > 0.86) base += 2; }
  if ((Number(prefs.daily_minutes) || 40) <= 20) base = Math.min(base, 6);
  return { target: clamp(base, 4, 16), reason: acc === null ? '首次使用，按默认节奏起步' : `近 7 天正确率 ${Math.round(acc * 100)}%，结合到期量与每日时长自动调节` };
}

export function getReciteCounts(uid) {
  const rows = getMemoryRows(uid); const now = Date.now();
  let due = 0; let mastered = 0; let learning = 0; let review = 0; let rSum = 0;
  const byKind = {};
  for (const k of RECITE_KINDS) byKind[k.id] = { total: 0, tracked: 0, mastered: 0, due: 0 };
  for (const it of RECITE) if (byKind[it.kind]) byKind[it.kind].total += 1;
  for (const r of rows) {
    const st = itemState(r);
    if (st === 'mastered') mastered += 1; else if (st === 'review') review += 1; else learning += 1;
    if (r.due_at && new Date(r.due_at).getTime() <= now) due += 1;
    rSum += memoryR(r, now);
    const it = RECITE_MAP.get(r.item_id);
    if (it && byKind[it.kind]) {
      byKind[it.kind].tracked += 1;
      if (st === 'mastered') byKind[it.kind].mastered += 1;
      if (r.due_at && new Date(r.due_at).getTime() <= now) byKind[it.kind].due += 1;
    }
  }
  return { tracked: rows.length, due, mastered, learning, review, total: RECITE.length, avgRetention: rows.length ? rSum / rows.length : 0, byKind };
}

export function buildQueue(uid, prefs, { mode = 'mixed', limit = 16, kind = '' } = {}) {
  const now = Date.now();
  const rows = getMemoryRows(uid); const byId = new Map(rows.map((r) => [r.item_id, r]));
  const matchKind = (id) => !kind || RECITE_MAP.get(id)?.kind === kind;
  const dueRows = rows.filter((r) => r.due_at && new Date(r.due_at).getTime() <= now && matchKind(r.item_id)).sort((a, b) => new Date(a.due_at).getTime() - new Date(b.due_at).getTime());
  const daily = getDaily(uid);
  const targetInfo = adaptNewTarget(uid, prefs, dueRows.length);
  const newRemaining = Math.max(0, targetInfo.target - (daily.rec_new || 0));
  const newIds = [];
  for (const it of RECITE_ORDERED) { if (!byId.has(it.id) && matchKind(it.id)) newIds.push(it.id); }
  const lim = clamp(Number(limit) || 16, 1, 40);
  let ids = [];
  if (mode === 'review') ids = dueRows.slice(0, lim).map((r) => r.item_id);
  else if (mode === 'new') ids = newIds.slice(0, Math.min(lim, Math.max(newRemaining, 1)));
  else {
    const duePart = dueRows.slice(0, lim).map((r) => r.item_id);
    ids = [...duePart, ...newIds.slice(0, Math.min(Math.max(0, lim - duePart.length), Math.max(newRemaining, 0)))];
    if (!ids.length) ids = [...dueRows.slice(0, 5).map((r) => r.item_id), ...newIds.slice(0, 3)];
  }
  const items = ids.map((id) => {
    const data = RECITE_MAP.get(id); if (!data) return null;
    const row = byId.get(id) || null;
    return { item: data, isNew: !row, memory: row ? serializeMemory(row, now) : null, preview: previewRatings(row) };
  }).filter(Boolean);
  return { items, counts: { due: dueRows.length, newRemaining, newTarget: targetInfo.target, targetReason: targetInfo.reason, recNewToday: daily.rec_new || 0, recReviewToday: daily.rec_review || 0, totalTracked: rows.length } };
}

export function studyItem(uid, itemId, { rating = 3, responseMs = 0, hour = new Date().getHours() } = {}) {
  const data = RECITE_MAP.get(itemId);
  if (!data) { const e = new Error('条目不存在'); e.status = 404; throw e; }
  const row = getMemoryRow(uid, itemId);
  const now = new Date(); const isNew = !row || !row.reps;
  const next = schedule(row, rating, now); const nowIso = now.toISOString();
  if (isNew) {
    db.prepare(`INSERT INTO item_memory(user_id,item_id,state,stability,difficulty,reps,lapses,interval_days,due_at,last_review_at,last_rating,created_at,updated_at)
      VALUES(?,?,?,?,?,?,?,?,?,?,?,?,?)`).run(uid, itemId, next.state, next.stability, next.difficulty, next.reps, next.lapses, next.intervalDays, next.dueAt, nowIso, next.rating, nowIso, nowIso);
  } else {
    db.prepare(`UPDATE item_memory SET state=?, stability=?, difficulty=?, reps=?, lapses=?, interval_days=?, due_at=?, last_review_at=?, last_rating=?, updated_at=? WHERE user_id=? AND item_id=?`)
      .run(next.state, next.stability, next.difficulty, next.reps, next.lapses, next.intervalDays, next.dueAt, nowIso, next.rating, nowIso, uid, itemId);
  }
  const good = next.rating >= 3;
  const xp = isNew ? (good ? 12 : 6) : (good ? 7 : 2);
  bumpDaily(uid, isNew ? { rec_new: 1, xp, correct: good ? 1 : 0, total: 1 } : { rec_review: 1, xp, correct: good ? 1 : 0, total: 1 });
  logActivity(uid, { kind: 'recite', ref: itemId, correct: good, durationMs: responseMs, hour });
  const saved = getMemoryRow(uid, itemId);
  return { memory: serializeMemory(saved, now.getTime()), preview: previewRatings(saved), result: next, xpEarned: xp, requeue: next.rating === 1, item: data };
}

export function pickTodayItem(uid) {
  const rows = getMemoryRows(uid); const byId = new Map(rows.map((r) => [r.item_id, r]));
  const fresh = RECITE_ORDERED.find((it) => !byId.has(it.id));
  if (fresh) return { ...fresh, progress: null };
  const now = Date.now();
  const weakest = rows.slice().sort((a, b) => memoryR(a, now) - memoryR(b, now))[0];
  if (weakest && RECITE_MAP.get(weakest.item_id)) return { ...RECITE_MAP.get(weakest.item_id), progress: serializeMemory(weakest, now) };
  const seed = Math.abs(dayDiff(todayStr(), '2026-01-01')) % RECITE_ORDERED.length;
  return { ...RECITE_ORDERED[seed], progress: null };
}

export function forecastDue(uid, days = 7, nowMs = Date.now()) {
  const today = todayStr(); const out = [];
  for (let i = 0; i < days; i += 1) {
    const date = shiftDate(today, i);
    out.push({ date, label: i === 0 ? '今天' : i === 1 ? '明天' : `周${weekLabel(date)}`, due: 0, isToday: i === 0 });
  }
  const rows = db.prepare('SELECT due_at FROM item_memory WHERE user_id=? AND reps>0').all(uid);
  const index = new Map(out.map((o, i) => [o.date, i]));
  for (const r of rows) {
    if (!r.due_at) continue;
    const dueMs = new Date(r.due_at).getTime();
    const ds = dueMs <= nowMs ? today : dateStr(new Date(dueMs));
    if (index.has(ds)) out[index.get(ds)].due += 1;
  }
  return out;
}

function pickByDate(list, salt = 0) {
  if (!list.length) return null;
  const idx = Math.abs(dayDiff(todayStr(), '2026-01-01') + salt) % list.length;
  return list[idx];
}

/** 地理主题覆盖：按 11 大地理主题统计背记卡掌握情况 */
export function timelineCoverage(uid, withDetails = false) {
  const rows = getMemoryRows(uid); const byId = new Map(rows.map((r) => [r.item_id, r]));
  const features = ATLAS.features || [];
  const byStage = {}; const details = [];
  let masteredStages = 0; let startedStages = 0;
  for (const f of features) {
    const items = RECITE.filter((it) => it.stage === f.stage);
    const states = items.map((it) => byId.get(it.id)).filter(Boolean);
    const mastered = states.filter((r) => r.state === 'mastered').length;
    const tracked = states.length;
    const total = items.length;
    const done = total > 0 && mastered / total >= 0.5;
    if (done) masteredStages += 1;
    if (tracked > 0) startedStages += 1;
    const rec = { stage: f.stage, range: f.range, total, tracked, mastered, done: done || tracked > 0 && mastered > 0, progress: total ? Math.round((mastered / total) * 100) : 0 };
    byStage[f.stage] = rec;
    if (withDetails) details.push(rec);
  }
  const out = { total: features.length, mastered: masteredStages, started: startedStages, byStage };
  if (withDetails) out.details = details;
  return out;
}

/* ============================== 今日学习 ============================== */
export function getToday(uid) {
  const prefs = getUserPrefs(uid);
  const today = todayStr();
  const daily = getDaily(uid, today);
  const rc = getReciteCounts(uid);
  const now = Date.now();
  const dueNow = db.prepare('SELECT COUNT(*) c FROM item_memory WHERE user_id=? AND reps>0 AND due_at<=?').get(uid, new Date(now).toISOString()).c;
  const targetInfo = adaptNewTarget(uid, prefs, dueNow);
  const totalXp = getTotalXp(uid); const lv = levelOf(totalXp); const streak = getStreakInfo(uid);
  const region = normalizeRegion(prefs.region);
  const regionInfoData = regionMeta(region);
  const stats = getStats(uid, region);
  const syllabus = getSyllabus(uid, region);
  const reading = pickByDate(READINGS, 0);
  const regionPlaybooks = PLAYBOOKS.filter((p) => { const rs = p.regions && p.regions.length ? p.regions : ['all']; return rs.includes('all') || rs.includes(region); });
  const playbook = pickByDate(regionPlaybooks.length ? regionPlaybooks : PLAYBOOKS, 2);
  const sample = pickByDate(ESSAY_SAMPLES, 4);
  const rings = [
    { kind: 'review', title: '间隔复习', done: daily.rec_review || 0, total: dueNow + (daily.rec_review || 0), minutes: Math.max(3, Math.round((dueNow + (daily.rec_review || 0)) * 0.45)), href: '/study?mode=review', cta: '开始复习', subtitle: '趁记忆还在，把快到期地貌、气候、区位与模板拉回来' },
    { kind: 'new', title: '图景新背', done: Math.min(daily.rec_new || 0, targetInfo.target), total: targetInfo.target, minutes: Math.round(targetInfo.target * 1.5), href: '/study?mode=new', cta: '学习新条目', subtitle: targetInfo.reason },
    { kind: 'reading', title: '地理阅读', done: (daily.readings || 0) > 0 ? 1 : 0, total: 1, minutes: reading?.minutes || 10, href: `/reading/${reading?.id || ''}`, cta: '开始阅读', subtitle: `今日推荐：${reading?.title || ''}` },
    { kind: 'practice', title: '每日一练', done: (daily.practice || 0) > 0 ? 1 : 0, total: 1, minutes: 14, href: '/practice/set-daily', cta: '去练一组', subtitle: `按${regionInfoData.label}结构组卷 · 10 题（选择/综合），即时解析与模板` },
  ];
  const active = rings.filter((r) => r.total > 0);
  const progress = active.length ? Math.round(100 * active.reduce((a, r) => a + Math.min(1, r.done / r.total), 0) / active.length) : 0;
  const dueList = db.prepare('SELECT * FROM item_memory WHERE user_id=? AND reps>0 AND due_at<=? ORDER BY due_at ASC LIMIT 30').all(uid, new Date(now).toISOString())
    .map((r) => ({ ...RECITE_MAP.get(r.item_id), progress: serializeMemory(r, now) })).filter((x) => x.id).sort((a, b) => a.progress.retrievability - b.progress.retrievability).slice(0, 4);
  const tl = timelineCoverage(uid);
  return {
    date: today,
    region: { id: region, ...regionInfoData },
    summary: {
      userName: prefs.user_name, examDate: prefs.exam_date, daysLeft: daysLeftOf(prefs.exam_date),
      streakDays: streak.streakDays, weeklyActive: streak.weeklyActive, weekGoal: streak.weekGoal,
      xp: totalXp, level: lv.level, nextLevelXp: lv.nextLevelXp, todayXp: daily.xp || 0,
      mastered: rc.mastered, tracked: rc.tracked, due: dueNow, newTarget: targetInfo.target, newRemaining: Math.max(0, targetInfo.target - (daily.rec_new || 0)),
      avgRetention: rc.avgRetention, estimated: stats.estimated, scoreLabel: stats.scoreLabel,
      reciteTotal: RECITE.length, readingTotal: READINGS.length, playbookTotal: PLAYBOOKS.length, sampleTotal: ESSAY_SAMPLES.length,
      region, regionLabel: regionInfoData.label, regionFull: regionInfoData.full, structureText: regionInfoData.structureText, reciteNote: regionInfoData.reciteNote,
      syllabusPassed: syllabus.summary.passed, syllabusTotal: syllabus.summary.totalActive,
      stagesMastered: tl.mastered, stagesTotal: tl.total, climatesTotal: (ATLAS.climates || []).length, landformsTotal: (ATLAS.landforms || []).length, routesTotal: (TRAVEL.routes || []).length, quoteTotal: QUOTES.length,
    },
    daily, rings, progress, target: targetInfo, dueList,
    todayItem: pickTodayItem(uid), todayReading: reading, todayPlaybook: playbook, todaySample: sample,
    forecast: forecastDue(uid, 7), prefs,
  };
}

/* ============================== 地理阅读 ============================== */
function publicReading(r) {
  return { ...r, quiz: (r.quiz || []).map((q) => ({ q: q.q, options: q.options })) };
}
export function getReadingList(uid) {
  const rows = db.prepare('SELECT * FROM reading_attempts WHERE user_id=? ORDER BY id DESC').all(uid);
  const byId = new Map();
  for (const r of rows) { if (!byId.has(r.reading_id)) byId.set(r.reading_id, []); byId.get(r.reading_id).push(r); }
  return READINGS.map((r) => {
    const list = byId.get(r.id) || [];
    const best = list.length ? Math.max(...list.map((x) => (x.total ? Math.round((x.score / x.total) * 100) : 0))) : null;
    return { id: r.id, category: r.category, title: r.title, author: r.author, subtitle: r.subtitle, minutes: r.minutes, tags: r.tags, lead: r.lead, palette: r.palette, scene: r.scene, quizCount: (r.quiz || []).length, attempts: list.length, best, lastAt: list[0]?.finished_at || null };
  });
}
export function getReading(uid, readingId) {
  const r = READING_MAP.get(readingId); if (!r) { const e = new Error('阅读篇目不存在'); e.status = 404; throw e; }
  const attempts = db.prepare('SELECT id, score, total, duration_ms, finished_at FROM reading_attempts WHERE user_id=? AND reading_id=? ORDER BY id DESC LIMIT 5').all(uid, readingId);
  return { reading: publicReading(r), attempts };
}
export function submitReading(uid, readingId, { answers = [], durationMs = 0, hour = new Date().getHours() } = {}) {
  const r = READING_MAP.get(readingId); if (!r) { const e = new Error('阅读篇目不存在'); e.status = 404; throw e; }
  const quiz = r.quiz || [];
  const detail = quiz.map((q, i) => {
    const picked = Number.isInteger(answers[i]) ? answers[i] : -1;
    return { q: q.q, options: q.options, picked, answer: q.answer, correct: picked === q.answer, explain: q.explain };
  });
  const score = detail.filter((d) => d.correct).length; const total = quiz.length;
  const nowIso = new Date().toISOString();
  db.prepare('INSERT INTO reading_attempts(user_id,reading_id,score,total,duration_ms,answers_json,finished_at) VALUES(?,?,?,?,?,?,?)')
    .run(uid, readingId, score, total, Math.max(0, Math.round(durationMs || 0)), JSON.stringify(answers), nowIso);
  const xp = 12 + score * 5;
  bumpDaily(uid, { readings: 1, xp, correct: score, total, minutes: Math.round((durationMs || 0) / 60000) });
  logActivity(uid, { kind: 'reading', ref: readingId, correct: score >= Math.ceil(total * 0.6), durationMs, hour });
  return { score, total, detail, xpEarned: xp };
}

/* ============================== 题型攻略 ============================== */
function pbRegionInfo(p, region) {
  const regions = p.regions && p.regions.length ? p.regions : ['all'];
  const isCommon = regions.includes('all');
  const ownerRegion = isCommon ? '' : regions[0];
  return {
    regions, isCommon, ownerRegion,
    ownerLabel: ownerRegion ? regionLabel(ownerRegion) : '',
    forRegion: isCommon || regions.includes(region),
  };
}
export function getPlaybooks(uid, region) {
  const reg = normalizeRegion(region || getUserPrefs(uid).region);
  const progress = new Map(db.prepare('SELECT ref, COUNT(*) c, MAX(created_at) last FROM activity WHERE user_id=? AND kind=\'playbook\' GROUP BY ref').all(uid).map((r) => [r.ref, r]));
  const setsByPb = new Map();
  for (const q of QUESTIONS) for (const s of q.sets || []) { if (s === 'set-daily') continue; setsByPb.set(s, (setsByPb.get(s) || 0) + 1); }
  return PLAYBOOKS.map((p) => {
    const ri = pbRegionInfo(p, reg);
    return { id: p.id, order: p.order, section: p.section, title: p.title, badge: p.badge, genre: p.genre, summary: p.summary, plain: p.plain || '', abilities: p.abilities, mnemonic: p.mnemonic, drillCount: setsByPb.get(p.id) || 0, viewed: progress.has(p.id), lastAt: progress.get(p.id)?.last || null, ...ri };
  });
}
export function getPlaybook(uid, id, { markViewed = false, region } = {}) {
  const p = PLAYBOOK_MAP.get(id); if (!p) { const e = new Error('攻略不存在'); e.status = 404; throw e; }
  const reg = normalizeRegion(region || getUserPrefs(uid).region);
  if (markViewed) logActivity(uid, { kind: 'playbook', ref: id, correct: true });
  const drill = QUESTIONS.filter((q) => (q.sets || []).includes(id)).length;
  return { playbook: p, drillCount: drill, hasSet: SET_MAP.has(id), ...pbRegionInfo(p, reg), region: reg };
}

/* ============================== 每日一练 / 专项训练 ============================== */
function normText(s) {
  return String(s || '').replace(/[\s\u3000，。；：、！？,.;:!?"'“”‘’（）()《》〈〉—\-…·]/g, '').trim();
}
function publicQuestion(q) {
  return { id: q.id, section: q.section, type: q.type, stem: q.stem, options: q.options || undefined, template: q.template || '', difficulty: q.difficulty || 2, tags: q.tags || [], answerText: q.type === 'short' ? q.answerText : undefined };
}
function bucketSetIds(region) { return regionMeta(region).buckets.map(([id]) => id); }
export function buildDailySet(region, date = todayStr()) {
  const reg = normalizeRegion(region);
  const buckets = regionMeta(reg).buckets;
  const seed = Math.abs(dayDiff(date, '2026-01-01'));
  const used = new Set(); const picked = [];
  let offset = 0;
  for (const [setId, count] of buckets) {
    const pool = QUESTIONS.filter((q) => (q.sets || []).includes(setId));
    if (!pool.length) continue;
    const start = (seed + offset * 5) % pool.length; offset += 1;
    let taken = 0;
    for (let i = 0; i < pool.length && taken < count; i += 1) {
      const q = pool[(start + i) % pool.length];
      if (used.has(q.id)) continue;
      used.add(q.id); picked.push(q); taken += 1;
    }
  }
  if (picked.length < 10) {
    const fallback = QUESTIONS.filter((q) => (q.sets || []).includes('pb-choice-mainidea') || (q.sets || []).includes('pb-material-summary'));
    for (let i = 0; i < fallback.length && picked.length < 10; i += 1) {
      const q = fallback[(seed + i) % fallback.length];
      if (!used.has(q.id)) { used.add(q.id); picked.push(q); }
    }
  }
  return picked.slice(0, 10);
}
export function getPracticeSets(uid, region) {
  const reg = normalizeRegion(region || getUserPrefs(uid).region);
  const rows = db.prepare('SELECT * FROM practice_attempts WHERE user_id=? ORDER BY id DESC').all(uid);
  const bySet = new Map();
  for (const r of rows) { if (!bySet.has(r.set_id)) bySet.set(r.set_id, []); bySet.get(r.set_id).push(r); }
  const sets = PRACTICE_SETS.map((s) => {
    const list = bySet.get(s.id) || [];
    const count = s.id === 'set-daily' ? 10 : QUESTIONS.filter((q) => (q.sets || []).includes(s.id)).length;
    const best = list.length ? Math.max(...list.map((x) => (x.total ? Math.round((x.score / x.total) * 100) : 0))) : null;
    const owner = setOwnerRegion(s.id);
    return { ...s, count, attempts: list.length, best, lastAt: list[0]?.created_at || null, ownerRegion: owner, ownerLabel: owner ? regionLabel(owner) : '', forRegion: setAllowedForRegion(s.id, reg) };
  });
  return { sets, region: { id: reg, ...regionMeta(reg) } };
}
export function getPracticeSet(uid, setId, region) {
  const reg = normalizeRegion(region || getUserPrefs(uid).region);
  const attempts = db.prepare('SELECT id, score, total, duration_ms, created_at FROM practice_attempts WHERE user_id=? AND set_id=? ORDER BY id DESC LIMIT 5').all(uid, setId);
  if (setId === 'set-daily') {
    const list = buildDailySet(reg);
    const meta = regionMeta(reg);
    return {
      set: { id: 'set-daily', title: '每日一练 · 本卷组合', desc: `按${meta.label}结构组卷：${meta.structureText}`, count: list.length },
      questions: list.map(publicQuestion), attempts,
      region: { id: reg, label: meta.label, structureText: meta.structureText, reciteNote: meta.reciteNote },
    };
  }
  const s = SET_MAP.get(setId); if (!s) { const e = new Error('题组不存在'); e.status = 404; throw e; }
  if (!setAllowedForRegion(setId, reg)) {
    const owner = setOwnerRegion(setId);
    const e = new Error(`「${s.title}」是${owner ? regionLabel(owner) : '其他卷型'}专属专项，当前账号为${regionLabel(reg)}；可在「设置」切换考区后再学`); e.status = 404; throw e;
  }
  const list = QUESTIONS.filter((q) => (q.sets || []).includes(setId));
  const owner = setOwnerRegion(setId);
  return { set: { ...s, ownerRegion: owner, ownerLabel: owner ? regionLabel(owner) : '', forRegion: true }, questions: list.map(publicQuestion), attempts, region: { id: reg, label: regionLabel(reg), structureText: regionMeta(reg).structureText } };
}
export function submitPractice(uid, setId, { answers = {}, questionIds = null, durationMs = 0, hour = new Date().getHours(), region } = {}) {
  const reg = normalizeRegion(region || getUserPrefs(uid).region);
  let list;
  if (setId === 'set-daily') {
    const allowed = new Set([...bucketSetIds(reg), 'set-daily']);
    if (Array.isArray(questionIds) && questionIds.length) {
      list = questionIds.map((qid) => QUESTION_MAP.get(String(qid))).filter((q) => q && (q.sets || []).some((x) => allowed.has(x)));
    }
    if (!list || !list.length) list = buildDailySet(reg);
  } else {
    const s = SET_MAP.get(setId); if (!s) { const e = new Error('题组不存在'); e.status = 404; throw e; }
    if (!setAllowedForRegion(setId, reg)) {
      const owner = setOwnerRegion(setId);
      const e = new Error(`「${s.title}」是${owner ? regionLabel(owner) : '其他卷型'}专属专项，当前账号为${regionLabel(reg)}`); e.status = 404; throw e;
    }
    list = QUESTIONS.filter((q) => (q.sets || []).includes(setId));
  }
  if (!list.length) { const e = new Error('该题组暂无题目'); e.status = 400; throw e; }
  const detail = list.map((q) => {
    const a = answers[q.id] || {};
    let correct = false; let userValue = '';
    if (q.type === 'choice') {
      correct = Number(a.choice) === q.answer && Number.isInteger(Number(a.choice));
      userValue = Number.isInteger(Number(a.choice)) && a.choice !== null && a.choice !== undefined && a.choice !== '' ? String('ABCDEFG'[Number(a.choice)] || '') : '';
    } else if (q.type === 'fill') {
      const n = normText(a.text);
      const accepted = [q.answerText, ...(q.accept || [])].map(normText).filter(Boolean);
      correct = !!n && accepted.some((x) => x === n || (n.length >= 2 && (n.includes(x) || x.includes(n))));
      userValue = String(a.text || '');
    } else {
      correct = !!a.self;
      userValue = String(a.text || '');
    }
    return { id: q.id, type: q.type, stem: q.stem, options: q.options || [], answer: q.answer, answerText: q.answerText || '', explain: q.explain || '', template: q.template || '', correct, userValue };
  });
  const score = detail.filter((d) => d.correct).length; const total = detail.length;
  const nowIso = new Date().toISOString();
  db.prepare('INSERT INTO practice_attempts(user_id,set_id,score,total,duration_ms,answers_json,detail_json,created_at) VALUES(?,?,?,?,?,?,?,?)')
    .run(uid, setId, score, total, Math.max(0, Math.round(durationMs || 0)), JSON.stringify(answers), JSON.stringify(detail), nowIso);
  const xp = 10 + score * 4;
  bumpDaily(uid, { practice: 1, xp, correct: score, total, minutes: Math.round((durationMs || 0) / 60000) });
  logActivity(uid, { kind: 'practice', ref: setId, correct: score >= Math.ceil(total * 0.6), durationMs, hour });
  return { score, total, accuracy: total ? Math.round((score / total) * 100) : 0, detail, xpEarned: xp };
}

/* ============================== 综合题工坊 ============================== */
export function getEssays(uid) {
  const attempts = db.prepare('SELECT sample_id, COUNT(*) c, MAX(created_at) last FROM essay_attempts WHERE user_id=? GROUP BY sample_id').all(uid);
  const bySample = new Map(attempts.map((a) => [a.sample_id, a]));
  return {
    prompts: ESSAY_PROMPTS,
    samples: ESSAY_SAMPLES.map((s) => ({ id: s.id, title: s.title, promptRef: s.promptRef, promptLabel: s.promptLabel, theme: s.theme, score: s.score, paragraphCount: String(s.essay || '').split(/\n+/).filter(Boolean).length, words: String(s.essay || '').replace(/\s/g, '').length, attempts: bySample.get(s.id)?.c || 0, lastAt: bySample.get(s.id)?.last || null })),
  };
}
export function getEssaySample(uid, id) {
  const s = SAMPLE_MAP.get(id); if (!s) { const e = new Error('示范答案不存在'); e.status = 404; throw e; }
  const prompt = PROMPT_MAP.get(s.promptRef) || null;
  const attempts = db.prepare('SELECT id, words, created_at FROM essay_attempts WHERE user_id=? AND sample_id=? ORDER BY id DESC LIMIT 3').all(uid, id);
  return { sample: s, prompt, attempts };
}
export function submitEssayAttempt(uid, sampleId, { content = '' } = {}) {
  const s = SAMPLE_MAP.get(sampleId); if (!s) { const e = new Error('示范答案不存在'); e.status = 404; throw e; }
  const words = String(content || '').replace(/\s/g, '').length;
  db.prepare('INSERT INTO essay_attempts(user_id,sample_id,words,content,created_at) VALUES(?,?,?,?,?)').run(uid, sampleId, words, String(content || '').slice(0, 20000), new Date().toISOString());
  bumpDaily(uid, { essays: 1, xp: 10 });
  logActivity(uid, { kind: 'essay', ref: sampleId, correct: true });
  return { ok: true, words, xpEarned: 10 };
}

/* ============================== 学习计划 ============================== */
function createPlanDay(uid, date, prefs) {
  const exists = db.prepare('SELECT COUNT(*) c FROM plan_tasks WHERE user_id=? AND date=?').get(uid, date).c;
  if (exists) return;
  const nowIso = new Date().toISOString();
  const now = Date.now();
  const dueCount = db.prepare('SELECT COUNT(*) c FROM item_memory WHERE user_id=? AND reps>0 AND due_at<=?').get(uid, new Date(now).toISOString()).c;
  const target = adaptNewTarget(uid, prefs, dueCount).target;
  const reading = pickByDate(READINGS, dayDiff(date, todayStr()));
  const rows = [
    { kind: 'review', title: '间隔复习 · 到期条目', subtitle: dueCount > 0 ? `先清掉 ${dueCount} 个到期条目，趁记忆还在` : '今天没有到期条目，可提前巩固薄弱项', minutes: Math.max(3, Math.round(dueCount * 0.45)) || 4, target: Math.max(dueCount, 0), href: '/study?mode=review', priority: 1 },
    { kind: 'new', title: `图景新背 · ${target} 条`, subtitle: '看画面、读钩子、再评分，系统安排下次复习', minutes: Math.round(target * 1.5), target, href: '/study?mode=new', priority: 2 },
    { kind: 'reading', title: `地理阅读 · ${reading?.title || ''}`, subtitle: reading?.author ? `${reading.author} · ${reading?.category || ''}` : '读地理、析原理、答检测', minutes: reading?.minutes || 10, target: 1, href: `/reading/${reading?.id || ''}`, priority: 3 },
    { kind: 'practice', title: '每日一练 · 本卷组合 10 题', subtitle: '选择/综合混合，做完即看解析与模板', minutes: 14, target: 1, href: '/practice/set-daily', priority: 4 },
  ];
  const ins = db.prepare('INSERT INTO plan_tasks(user_id,date,kind,title,subtitle,minutes,target_count,href,priority,done,source,created_at) VALUES(?,?,?,?,?,?,?,?,?,0,?,?)');
  for (const r of rows) ins.run(uid, date, r.kind, r.title, r.subtitle, r.minutes, r.target, r.href, r.priority, 'adaptive', nowIso);
}
export function ensurePlan(uid, prefs, force = false) {
  const today = todayStr();
  if (force) db.prepare('DELETE FROM plan_tasks WHERE user_id=? AND date>=?').run(uid, today);
  for (let i = 0; i < 7; i += 1) createPlanDay(uid, shiftDate(today, i), prefs);
}
function reconcileToday(uid) {
  const today = todayStr(); const daily = getDaily(uid, today);
  const tasks = db.prepare('SELECT * FROM plan_tasks WHERE user_id=? AND date=?').all(uid, today);
  for (const t of tasks) {
    let done = t.done;
    if (!done) {
      if (t.kind === 'review' && (daily.rec_review || 0) >= Math.max(1, t.target_count || 0)) done = 1;
      else if (t.kind === 'new' && (daily.rec_new || 0) >= Math.max(1, t.target_count || 0)) done = 1;
      else if (t.kind === 'reading' && (daily.readings || 0) >= 1) done = 1;
      else if (t.kind === 'practice' && (daily.practice || 0) >= 1) done = 1;
    }
    if (done && !t.done) db.prepare('UPDATE plan_tasks SET done=1, completed_at=? WHERE id=?').run(new Date().toISOString(), t.id);
  }
}
export function getPlan(uid) {
  const prefs = getUserPrefs(uid); const today = todayStr();
  ensurePlan(uid, prefs); reconcileToday(uid);
  const todayTasks = db.prepare('SELECT * FROM plan_tasks WHERE user_id=? AND date=? ORDER BY priority ASC, id ASC').all(uid, today);
  const days = []; let totalTasks = 0; let doneTasks = 0; let totalMinutes = 0;
  for (let i = 0; i < 7; i += 1) {
    const date = shiftDate(today, i);
    const tasks = db.prepare('SELECT * FROM plan_tasks WHERE user_id=? AND date=? ORDER BY priority ASC, id ASC').all(uid, date).map((t) => ({ ...t, done: !!t.done }));
    totalTasks += tasks.length; doneTasks += tasks.filter((t) => t.done).length;
    if (i > 0) totalMinutes += tasks.reduce((a, t) => a + (t.minutes || 0), 0);
    days.push({ date, week: weekLabel(date), dayNum: Number(date.slice(8, 10)), month: Number(date.slice(5, 7)), isToday: i === 0, tasks, minutes: tasks.reduce((a, t) => a + (t.minutes || 0), 0), done: tasks.filter((t) => t.done).length });
  }
  const overdue = db.prepare('SELECT COUNT(*) c FROM plan_tasks WHERE user_id=? AND date<? AND date>=? AND done=0').get(uid, today, shiftDate(today, -7)).c;
  return {
    today, days, todayTasks: todayTasks.map((t) => ({ ...t, done: !!t.done })),
    summary: {
      todayDone: todayTasks.filter((t) => t.done).length, todayTotal: todayTasks.length,
      weekDone: doneTasks, weekTotal: totalTasks,
      remainingMinutes: days.slice(1).reduce((a, d) => a + d.tasks.reduce((x, t) => x + (t.done ? 0 : t.minutes || 0), 0), 0) + todayTasks.filter((t) => !t.done).reduce((a, t) => a + (t.minutes || 0), 0),
      overdue, projectedWeekMinutes: totalMinutes + todayTasks.reduce((a, t) => a + (t.minutes || 0), 0),
    },
  };
}
export function togglePlanTask(uid, id, done) {
  const row = db.prepare('SELECT * FROM plan_tasks WHERE id=? AND user_id=?').get(id, uid);
  if (!row) { const e = new Error('任务不存在'); e.status = 404; throw e; }
  db.prepare('UPDATE plan_tasks SET done=?, completed_at=? WHERE id=?').run(done ? 1 : 0, done ? new Date().toISOString() : null, id);
  if (done) { bumpDaily(uid, { xp: 3 }); logActivity(uid, { kind: 'plan', ref: row.kind, correct: true }); }
  return db.prepare('SELECT * FROM plan_tasks WHERE id=?').get(id);
}

/* ============================== 统计、画像与推荐 ============================== */
export function getDailySeries(uid, days = 14) {
  const today = todayStr(); const start = shiftDate(today, -(days - 1));
  const rows = db.prepare('SELECT * FROM daily WHERE user_id=? AND date>=? ORDER BY date ASC').all(uid, start);
  const map = new Map(rows.map((r) => [r.date, r])); const out = [];
  for (let i = 0; i < days; i += 1) {
    const date = shiftDate(start, i); const r = map.get(date);
    out.push({ date, label: date.slice(5), xp: r?.xp || 0, recNew: r?.rec_new || 0, recReview: r?.rec_review || 0, readings: r?.readings || 0, practice: r?.practice || 0, essays: r?.essays || 0, minutes: r?.minutes || 0, correct: r?.correct || 0, total: r?.total || 0 });
  }
  return out;
}

const CATEGORY_OF_SET = {
  'pb-choice-chart': 'choice', 'pb-choice-trap': 'choice',
  'pb-comp-location': 'material', 'pb-comp-cause': 'material', 'pb-comp-effect': 'material', 'pb-comp-measure': 'material', 'pb-comp-compare': 'material', 'pb-comp-process': 'material',
  'pb-isoline': 'chart', 'pb-earth-motion': 'chart',
  'pb-design': 'write', 'pb-open-argue': 'write',
  'pb-xkb-pattern': 'material', 'pb-tj-pattern': 'material', 'pb-bj-pattern': 'write', 'pb-sh-pattern': 'write',
};
function practiceAccBySet(uid) {
  const out = new Map();
  const rows = db.prepare('SELECT detail_json FROM practice_attempts WHERE user_id=?').all(uid);
  for (const row of rows) {
    let detail = []; try { detail = JSON.parse(row.detail_json || '[]'); } catch { detail = []; }
    for (const d of detail) {
      const q = QUESTION_MAP.get(d.id); if (!q) continue;
      for (const sid of q.sets || []) {
        const a = out.get(sid) || { s: 0, t: 0 };
        a.t += 1; if (d.correct) a.s += 1; out.set(sid, a);
      }
    }
  }
  return out;
}
function accuracyByPractice(uid, cat, accBySet = practiceAccBySet(uid)) {
  let s = 0; let t = 0;
  const hitSets = [];
  for (const [sid, a] of accBySet.entries()) {
    if (CATEGORY_OF_SET[sid] === cat && a.t > 0) { s += a.s; t += a.t; hitSets.push(sid); }
  }
  return { acc: t ? s / t : null, count: hitSets.length, totalQ: t };
}
function kindMastery(kinds, byKind) {
  let total = 0; let weighted = 0; let mastered = 0; let tracked = 0;
  for (const k of kinds) {
    const v = byKind[k]; if (!v) continue;
    total += v.total; mastered += v.mastered; tracked += v.tracked;
    weighted += v.mastered + 0.35 * Math.max(0, v.tracked - v.mastered);
  }
  return { score: total ? clamp(weighted / Math.max(6, total * 0.5), 0, 1) : 0, mastered, tracked, total };
}

export function getStats(uid, region) {
  const prefs = getUserPrefs(uid);
  const reg = normalizeRegion(region || prefs.region);
  const meta = regionMeta(reg); const w = meta.weights;
  const daily = getDailySeries(uid, 14);
  const rc = getReciteCounts(uid);
  const totalXp = getTotalXp(uid); const lv = levelOf(totalXp); const streak = getStreakInfo(uid);
  const accRow = db.prepare('SELECT COALESCE(SUM(correct),0) c, COALESCE(SUM(total),0) t FROM daily WHERE user_id=?').get(uid);
  const accuracy = accRow.t >= 5 ? accRow.c / accRow.t : null;
  const readingRows = db.prepare('SELECT * FROM reading_attempts WHERE user_id=? ORDER BY id DESC').all(uid);
  const readingAvg = readingRows.length ? readingRows.reduce((a, r) => a + (r.total ? r.score / r.total : 0), 0) / readingRows.length : null;
  const practiceRows = db.prepare('SELECT * FROM practice_attempts WHERE user_id=? ORDER BY id DESC').all(uid);
  const practiceAvg = practiceRows.length ? practiceRows.reduce((a, r) => a + (r.total ? r.score / r.total : 0), 0) / practiceRows.length : null;
  const essayRows = db.prepare('SELECT * FROM essay_attempts WHERE user_id=? ORDER BY id DESC').all(uid);
  const accBySet = practiceAccBySet(uid);
  const choice = accuracyByPractice(uid, 'choice', accBySet);
  const material = accuracyByPractice(uid, 'material', accBySet);
  const chart = accuracyByPractice(uid, 'chart', accBySet);
  const write = accuracyByPractice(uid, 'write', accBySet);

  // 六维地理素养：区域认知、综合思维、人地协调观、地理实践力、图表判读、规范表达
  const kmRegion = kindMastery(['region', 'human', 'biome'], rc.byKind);
  const kmHuman = kindMastery(['biome', 'env'], rc.byKind);
  const kmChart = kindMastery(['method', 'earth'], rc.byKind);
  const quyu = kmRegion.score;
  const zonghe = clamp((material.acc ?? 0) * 0.55 + (choice.acc ?? 0) * 0.25 + (chart.acc ?? 0) * 0.20, 0, 1);
  const renren = clamp(kmHuman.score * 0.6 + (write.acc ?? 0) * 0.2 + (material.acc ?? 0) * 0.2, 0, 1);
  const shijian = clamp(kmChart.score * 0.5 + Math.min(1, readingRows.length / 6) * 0.3 + (chart.acc ?? 0) * 0.2, 0, 1);
  const tubiao = clamp(kmChart.score * 0.6 + (chart.acc ?? 0) * 0.4, 0, 1);
  const biaoda = clamp((write.acc ?? 0) * 0.4 + Math.min(1, essayRows.length / 4) * 0.4 + kmChart.score * 0.2, 0, 1);
  const val = { quyu, zonghe, renren, shijian, tubiao, biaoda };
  const mkSkill = (key, name, value, detail) => ({ key, name, value: Math.round(value * 100), detail, weight: Math.round(w[key] * 100), fullScore: Math.round(w[key] * 1000) / 10 });
  const skills = [
    mkSkill('quyu', '区域认知', quyu, `区域/人文/整体：已掌握 ${kmRegion.mastered} / ${kmRegion.total} 条`),
    mkSkill('zonghe', '综合思维', zonghe, material.totalQ || choice.totalQ ? `综合题 ${material.totalQ} 题 · 选择题 ${choice.totalQ} 题` : '待测'),
    mkSkill('renren', '人地协调观', renren, `环境安全/自然整体：已掌握 ${kmHuman.mastered} / ${kmHuman.total} 条`),
    mkSkill('shijian', '地理实践力', shijian, readingRows.length ? `${readingRows.length} 篇地理阅读 · 图表专项 ${chart.totalQ} 题` : (chart.totalQ ? `图表专项 ${chart.totalQ} 题` : '待测')),
    mkSkill('tubiao', '图表判读', tubiao, chart.totalQ ? `图表/地球运动专项 ${chart.totalQ} 题` : `方法/地球卡掌握 ${kmChart.mastered}/${kmChart.total}`),
    mkSkill('biaoda', '规范表达', biaoda, essayRows.length ? `${essayRows.length} 次综合题练习 · 论述专项 ${write.totalQ} 题` : '待测'),
  ];
  let composite = 0;
  for (const k of Object.keys(val)) composite += w[k] * val[k];
  composite *= (0.93 + 0.07 * clamp(streak.totalActiveDays / 14, 0, 1));
  let estimated = Math.round(38 + 63 * composite);
  if (!rc.tracked && !readingRows.length && !practiceRows.length && !essayRows.length) estimated = 0;
  estimated = clamp(estimated, 0, 100);
  const scoreLabel = !estimated ? '完成首次学习后生成' : estimated < 50 ? '基础待夯实' : estimated < 62 ? '稳中求进' : estimated < 72 ? '中档突破期' : estimated < 80 ? '冲刺一本段位' : estimated < 88 ? '高分冲刺段位' : '顶尖水平';

  const weakItems = db.prepare('SELECT * FROM item_memory WHERE user_id=? AND reps>0 ORDER BY lapses DESC, stability ASC LIMIT 8').all(uid)
    .map((r) => ({ ...RECITE_MAP.get(r.item_id), progress: serializeMemory(r) })).filter((x) => x.id);
  const recentActivity = db.prepare('SELECT * FROM activity WHERE user_id=? ORDER BY id DESC LIMIT 14').all(uid);
  const readingHistory = readingRows.slice(0, 8).map((r) => ({ id: r.id, readingId: r.reading_id, title: READING_MAP.get(r.reading_id)?.title || r.reading_id, score: r.score, total: r.total, finishedAt: r.finished_at }));
  const practiceHistory = practiceRows.slice(0, 8).map((r) => ({ id: r.id, setId: r.set_id, title: SET_MAP.get(r.set_id)?.title || r.set_id, score: r.score, total: r.total, createdAt: r.created_at }));

  const result = {
    level: lv.level, xp: totalXp, nextLevelXp: lv.nextLevelXp, todayXp: getDaily(uid).xp || 0, streakDays: streak.streakDays, bestStreak: streak.bestStreak, weeklyActive: streak.weeklyActive, totalActiveDays: streak.totalActiveDays,
    daysLeft: daysLeftOf(prefs.exam_date), examDate: prefs.exam_date, targetScore: Number(prefs.target_score) || 75,
    recite: { ...rc, avgRetention: round(rc.avgRetention), dueNow: rc.due, byKind: Object.fromEntries(Object.entries(rc.byKind).map(([k, v]) => [k, { ...v }])) },
    accuracy: accuracy === null ? null : round(accuracy),
    practice: { attempts: practiceRows.length, avg: practiceAvg === null ? null : round(practiceAvg), byCategory: { choice, material, chart, write } },
    estimated, scoreLabel, skills, daily, weakItems, recentActivity, readingHistory, practiceHistory,
    totals: { readingAttempts: readingRows.length, practiceAttempts: practiceRows.length, essayAttempts: essayRows.length, arcadeSessions: db.prepare('SELECT COUNT(*) c FROM arcade_sessions WHERE user_id=?').get(uid).c },
    achievements: getAchievements(uid, { rc, daily, streak, readingRows, practiceRows, essayRows }),
    region: { id: reg, label: meta.label, full: meta.full, structureText: meta.structureText, reciteNote: meta.reciteNote, weights: w },
    timeline: timelineCoverage(uid, true),
  };
  result.recommendations = getRecommendations(uid, result);
  return result;
}

export function getAchievements(uid, ctx) {
  const { rc, daily, streak, readingRows, practiceRows, essayRows } = ctx;
  const totalNew = db.prepare('SELECT COALESCE(SUM(rec_new),0) s FROM daily WHERE user_id=?').get(uid).s || 0;
  const totalReview = db.prepare('SELECT COALESCE(SUM(rec_review),0) s FROM daily WHERE user_id=?').get(uid).s || 0;
  const arcadeCorrect = db.prepare('SELECT COALESCE(SUM(correct),0) s FROM arcade_sessions WHERE user_id=?').get(uid).s || 0;
  const list = [
    { id: 'first', title: '初次启程', desc: '完成第一次学习动作', unlocked: daily.some((d) => d.xp > 0) },
    { id: 'recite20', title: '图景新芽', desc: '累计学习 20 条新内容', unlocked: totalNew >= 20 },
    { id: 'review30', title: '温故知新', desc: '累计完成 30 次间隔复习', unlocked: totalReview >= 30 },
    { id: 'earth8', title: '地球坐标', desc: '掌握 8 条地球运动/大气气候卡', unlocked: ((rc.byKind.earth?.mastered || 0) + (rc.byKind.atmos?.mastered || 0)) >= 8 },
    { id: 'read3', title: '地理阅读', desc: '完成 3 篇地理阅读检测', unlocked: readingRows.length >= 3 },
    { id: 'practice3', title: '练题好手', desc: '完成 3 次每日/专项练习', unlocked: practiceRows.length >= 3 },
    { id: 'essay1', title: '综合题初稿', desc: '完成 1 次综合题学习记录', unlocked: essayRows.length >= 1 },
    { id: 'arcade10', title: '地理快答', desc: '快答累计答对 10 题', unlocked: arcadeCorrect >= 10 },
    { id: 'streak7', title: '七日之约', desc: '连续学习 7 天', unlocked: streak.streakDays >= 7 },
    { id: 'xp300', title: '百日新芽', desc: '累计获得 300 XP', unlocked: getTotalXp(uid) >= 300 },
  ];
  return list;
}

export function getRecommendations(uid, stats) {
  const recs = [];
  const due = stats.recite.dueNow;
  if (due > 0) recs.push({ tone: 'amber', title: `先清掉 ${due} 个到期条目`, desc: '这些气候、地貌、区位与模板的记忆保持率已低于 90%，现在复习最省时间；拖到明天，稳定性会继续下降。', href: '/study?mode=review', cta: '去复习' });
  else if (stats.recite.tracked === 0) recs.push({ tone: 'green', title: '从 8 张图景背记卡开始', desc: '先看画面、读钩子，再按真实感受评分，系统会自动安排下一次复习。', href: '/study?mode=new', cta: '开始背诵' });
  else recs.push({ tone: 'green', title: '今日到期已清空，可以加一点新内容', desc: '记忆负荷较低时适当加 2–4 条新内容，稳定性增长最快。', href: '/study?mode=new', cta: '学新条目' });

  const kindOrder = ['earth', 'atmos', 'water', 'landform', 'biome', 'human', 'industry', 'region', 'env', 'method'];
  const weakKind = kindOrder.map((k) => ({ k, v: stats.recite.byKind[k] })).filter((x) => x.v && x.v.tracked > 0).sort((a, b) => (a.v.mastered / Math.max(1, a.v.total)) - (b.v.mastered / Math.max(1, b.v.total)))[0];
  if (weakKind) {
    const meta = RECITE_KINDS.find((k) => k.id === weakKind.k);
    recs.push({ tone: 'violet', title: `背记补一处：${meta?.name || weakKind.k}`, desc: `已掌握 ${weakKind.v.mastered}/${weakKind.v.total}，建议用「专项」模式集中过一遍。`, href: `/recite?kind=${weakKind.k}`, cta: '去专项' });
  }
  if (stats.totals.readingAttempts === 0) recs.push({ tone: 'blue', title: '做一次地理阅读，打通输入', desc: '推荐《水经注》里的三峡：一段经典文本，读懂河流水文特征与季节变化。', href: '/reading/rd-shuijing', cta: '开始阅读' });
  else if (stats.totals.readingAttempts < 3) recs.push({ tone: 'blue', title: '本周地理阅读还差一点', desc: '先看背景与释义，再读名师解读，最后做题检测“读懂了没有”；别忘了看看「地理传句」。', href: '/reading', cta: '挑一篇' });

  if (stats.totals.practiceAttempts === 0) recs.push({ tone: 'orange', title: '试一次每日一练', desc: '按你所在卷型组卷 10 题，选择与综合题都有；做完立刻看解析与答题模板。', href: '/practice/set-daily', cta: '去练一组' });
  else if (stats.totals.practiceAttempts < 5) recs.push({ tone: 'orange', title: '再练一组专项', desc: '按薄弱题型选专项：图表判读、成因分析、过程推导、措施建议各来一组。', href: '/practice', cta: '选专项' });

  if (stats.totals.essayAttempts === 0) recs.push({ tone: 'teal', title: '读一篇高分综合题示范', desc: '看示范答案如何分点、用术语、扣材料，再用自己的话写一段。', href: '/essay', cta: '去综合题工坊' });
  if (stats.timeline && (stats.timeline.started || 0) < 3) recs.push({ tone: 'violet', title: '去地理图谱页搭一遍知识骨架', desc: '地球运动、气候、洋流、地貌、自然带、中国与世界地理，先把“地理底图”立起来。', href: '/atlas', cta: '看地理图谱' });
  const regionHint = {
    bj: { tone: 'teal', title: '北京卷专属：长材料与开放性探究', desc: '北京卷重长材料阅读、图文互证与开放性建议，先看「北京卷」攻略，再练一组专项。', href: '/playbook/pb-bj-pattern', cta: '看长材料攻略' },
    sh: { tone: 'teal', title: '上海卷专属：综合分析与时事地理', desc: '上海卷综合分析题占比高，重辩证评价与时事地理，先看方法与综合专项。', href: '/playbook/pb-sh-pattern', cta: '看综合攻略' },
    tj: { tone: 'teal', title: '天津卷专属：新情境综合题', desc: '天津卷常用新情境、新材料设题，先看攻略再练新情境专项。', href: '/playbook/pb-tj-pattern', cta: '看新情境攻略' },
    xkb: { tone: 'teal', title: '新课标卷：全国卷命题规律', desc: '选择题 16 题 48 分 + 非选择题 3 题 52 分，先看全国卷命题规律，再过一遍过程与措施模板。', href: '/playbook/pb-xkb-pattern', cta: '看全国卷攻略' },
  }[stats.region?.id];
  if (regionHint) recs.splice(Math.min(1, recs.length), 0, regionHint);
  return recs.slice(0, 4);
}

/* ============================== 知识体系（考点地图） ============================== */
export function getSyllabus(uid, region) {
  const reg = normalizeRegion(region || getUserPrefs(uid).region);
  const meta = regionMeta(reg);
  const rc = getReciteCounts(uid);
  const setAcc = practiceAccBySet(uid);
  const essayCount = db.prepare('SELECT COUNT(*) c FROM essay_attempts WHERE user_id=?').get(uid).c;
  const readingRow = db.prepare('SELECT COUNT(*) c, AVG(CASE WHEN total>0 THEN CAST(score AS REAL)/total ELSE 0 END) a FROM reading_attempts WHERE user_id=?').get(uid);

  const points = (SYLLABUS.points || []).map((pt) => {
    const regs = pt.regions && pt.regions.length ? pt.regions : ['all'];
    const active = regs.includes('all') || regs.includes(reg);
    let mastery = 0; const evidence = [];
    if (pt.sets && pt.sets.length) {
      let s = 0; let t = 0;
      for (const sid of pt.sets) { const a = setAcc.get(sid); if (a) { s += a.s; t += a.t; } }
      if (t > 0) { const acc = s / t; const conf = Math.min(1, t / 4); mastery = Math.max(mastery, acc * conf); evidence.push(`专项正确率 ${Math.round(acc * 100)}%（${t} 题）`); }
    }
    if (pt.reciteKinds && pt.reciteKinds.length) {
      let mastered = 0; let tracked = 0; let total = 0; let weighted = 0;
      for (const k of pt.reciteKinds) { const v = rc.byKind[k]; if (!v) continue; total += v.total; mastered += v.mastered; tracked += v.tracked; weighted += v.mastered + 0.35 * Math.max(0, v.tracked - v.mastered); }
      if (tracked > 0) { const ratio = clamp(weighted / Math.max(1, total * 0.5), 0, 1); mastery = Math.max(mastery, ratio); evidence.push(`已掌握 ${mastered}/${total} 条`); }
      else if (total > 0 && mastery === 0) evidence.push(`待开始（共 ${total} 条）`);
    }
    if (pt.readings && readingRow.c > 0) { mastery = Math.max(mastery, clamp((readingRow.a || 0), 0, 1)); evidence.push(`${readingRow.c} 篇地理阅读`); }
    if (pt.key === 'method-process' && essayCount > 0) { mastery = Math.max(mastery, Math.min(0.6, essayCount * 0.15)); evidence.push(`${essayCount} 次综合题练习`); }
    if (!active) { mastery = 0; }
    const status = !active ? 'excluded' : mastery >= 0.8 ? 'passed' : mastery > 0.02 ? 'learning' : 'todo';
    return {
      ...pt, active, mastery: Math.round(mastery * 100), status,
      evidence: evidence.length ? evidence.join('；') : (active ? '尚未开始' : `${regionLabel(regs[0])}专属考点，当前卷型不考`),
    };
  });
  const modules = (SYLLABUS.modules || []).map((m) => {
    const ps = points.filter((p) => p.module === m.id);
    const activePs = ps.filter((p) => p.active);
    const mastery = activePs.length ? activePs.reduce((a, p) => a + p.mastery, 0) / activePs.length : 0;
    return { ...m, points: ps, total: ps.length, activeTotal: activePs.length, passed: activePs.filter((p) => p.status === 'passed').length, mastery: Math.round(mastery) };
  });
  const activePoints = points.filter((p) => p.active);
  const passed = activePoints.filter((p) => p.status === 'passed').length;
  const learning = activePoints.filter((p) => p.status === 'learning').length;
  const timeline = timelineCoverage(uid, true);
  const nextPoints = activePoints.filter((p) => p.status !== 'passed')
    .sort((a, b) => a.mastery - b.mastery || (b.frequency || 0) - (a.frequency || 0)).slice(0, 3)
    .map((p) => ({ id: p.id, name: p.name, mastery: p.mastery, module: p.module, plain: p.plain }));
  return {
    region: { id: reg, label: meta.label, full: meta.full, structureText: meta.structureText, reciteNote: meta.reciteNote },
    modules,
    summary: {
      totalActive: activePoints.length, passed, learning, todo: activePoints.length - passed - learning,
      mastery: activePoints.length ? Math.round(activePoints.reduce((a, p) => a + p.mastery, 0) / activePoints.length) : 0,
      timeline: { total: timeline.total, mastered: timeline.mastered, started: timeline.started, byStage: timeline.byStage },
      nextPoints,
    },
    timeline,
    howTo: SYLLABUS.howTo || [],
  };
}

/* ============================== 地理图谱（知识骨架） ============================== */
export function getAtlas(uid) {
  const coverage = timelineCoverage(uid, true);
  return { ...ATLAS, coverage };
}
export function getTravel() {
  return { routes: TRAVEL.routes || [], quotes: QUOTES };
}

/* ============================== 记忆实验室 ============================== */
export function getMemoryLab(uid) {
  const now = Date.now(); const rows = getMemoryRows(uid); const rc = getReciteCounts(uid);
  const tracked = rows.filter((r) => r.reps > 0);
  const avgStability = tracked.length ? tracked.reduce((a, r) => a + (r.stability || 0), 0) / tracked.length : 1.5;
  const avgDifficulty = tracked.length ? tracked.reduce((a, r) => a + (r.difficulty || 5), 0) / tracked.length : 5;
  const days = Array.from({ length: 31 }, (_, i) => i);
  const S0 = 1.5; const reviewed = []; let lastReview = 0; let nextReview = S0; let curS = S0;
  for (const t of days) {
    if (t >= nextReview && t > 0) { lastReview = t; curS *= 1.35; nextReview = t + curS; reviewed.push({ t, r: 100 }); }
    else reviewed.push({ t, r: Math.round(retrievability(curS, t - lastReview) * 100) });
  }
  const curves = days.map((t) => ({
    t, day: `${t}天`, ebbinghaus: Math.round(ebbinghaus(S0, t) * 100), fsrs: Math.round(retrievability(S0, t) * 100),
    reviewed: reviewed.find((x) => x.t === t)?.r ?? 0, average: Math.round(retrievability(avgStability, t) * 100),
  }));
  const trackedView = tracked.map((r) => ({ ...RECITE_MAP.get(r.item_id), progress: serializeMemory(r, now), lapses: r.lapses || 0 })).filter((x) => x.id).sort((a, b) => a.progress.retrievability - b.progress.retrievability);
  const hourRows = db.prepare(`SELECT hour, COUNT(*) c, SUM(correct) ok, AVG(duration_ms) avg_ms FROM activity WHERE user_id=? AND kind IN ('recite','reading','practice','essay','arcade') GROUP BY hour`).all(uid);
  const hours = Array.from({ length: 24 }, (_, h) => { const r = hourRows.find((x) => x.hour === h); return { hour: h, label: `${h}时`, count: r?.c || 0, correct: r?.ok || 0, accuracy: r?.c ? Math.round((r.ok / r.c) * 100) : 0 }; });
  const eligible = hours.filter((h) => h.count >= 2).sort((a, b) => b.correct - a.correct || b.count - a.count);
  const best = eligible[0] || [...hours].sort((a, b) => b.count - a.count)[0];
  const bestHour = best && best.count > 0 ? `${best.hour}:00–${best.hour + 1}:00` : null;
  const avgMsRow = db.prepare(`SELECT AVG(duration_ms) a, COUNT(*) c FROM activity WHERE user_id=? AND kind='recite' AND duration_ms>0`).get(uid);
  return {
    summary: {
      tracked: rc.tracked, mastered: rc.mastered, learning: rc.learning, review: rc.review, dueNow: rc.due, lapses: tracked.filter((r) => (r.lapses || 0) > 0).length,
      avgStability: round(avgStability, 1), avgDifficulty: round(avgDifficulty, 1), avgRetention: round(rc.avgRetention, 3),
      bestHour, avgResponseMs: avgMsRow?.c ? Math.round(avgMsRow.a) : 0, totalReviews: tracked.reduce((a, r) => a + (r.reps || 0), 0),
    },
    curves, forecast: forecastDue(uid, 7), hours, items: trackedView.slice(0, 80),
    algorithm: {
      name: 'FSRS 风格间隔模型（本地实现）', retention: '90%', decay: '-0.5', factor: '19/81',
      formula: 'R(t) = (1 + 19/81 · t/S)^(-0.5)',
      description: '每一条地理原理、地貌、气候与模板都记录难度 D、稳定性 S 与可提取性 R。当 R 接近 90% 时安排复习；回忆成功则 S 增长，遗忘则 S 回落、D 上升。地理背记不是“背过一遍”，而是在每次快要忘记时把它重新拉回来。',
    },
  };
}

/* ============================== 百日作战 ============================== */
export function getCampaign(uid) {
  const stats = getStats(uid); const prefs = getUserPrefs(uid); const daily = getDaily(uid);
  const daysLeft = daysLeftOf(prefs.exam_date);
  const stage = daysLeft > 60 ? 1 : daysLeft > 25 ? 2 : 3;
  const totalNew = db.prepare('SELECT COALESCE(SUM(rec_new),0) s FROM daily WHERE user_id=?').get(uid).s || 0;
  const practiceQ = db.prepare('SELECT COALESCE(SUM(total),0) s FROM daily WHERE user_id=?').get(uid).s || 0;
  const phases = [
    { id: 'foundation', name: '地球筑基营', en: 'FOUNDATION', range: '第 1–30 天', desc: '用图景背记卡把地球运动、大气环流、水体运动与地貌过程立起来，同时把间隔复习变成每天的习惯。',
      metrics: [{ label: '掌握条目', value: stats.recite.mastered, target: 12, unit: '条' }, { label: '累计新背', value: totalNew, target: 40, unit: '条' }, { label: '地理阅读', value: stats.totals.readingAttempts, target: 2, unit: '篇' }],
      boss: '画出地球运动与大气环流示意图，说清昼夜、季节与七压六带的成因', badge: '地球通关', unlocked: stats.recite.mastered >= 10 || stats.totals.readingAttempts >= 1 },
    { id: 'breakthrough', name: '区域突破营', en: 'BREAKTHROUGH', range: '第 31–70 天', desc: '用地理阅读 + 题型攻略 + 每日一练，把背过的原理变成“读得懂图表、找得到依据、答得到点上”。',
      metrics: [{ label: '掌握条目', value: stats.recite.mastered, target: 40, unit: '条' }, { label: '地理阅读', value: stats.totals.readingAttempts, target: 5, unit: '篇' }, { label: '练题总量', value: practiceQ, target: 30, unit: '题' }],
      boss: '完成「综合题·成因分析」专项，正确率 ≥ 70%', badge: '区域通关', unlocked: stats.totals.readingAttempts >= 3 && stats.totals.practiceAttempts >= 2 },
    { id: 'sprint', name: '综合冲刺营', en: 'SPRINT', range: '第 71–100 天', desc: '综合题拆解 + 高频回炉 + 限时套练，把稳定性与规范表达能力转化为卷面分数。',
      metrics: [{ label: '掌握条目', value: stats.recite.mastered, target: 70, unit: '条' }, { label: '平均保持率', value: Math.round(stats.recite.avgRetention * 100), target: 90, unit: '%' }, { label: '综合题练习', value: stats.totals.essayAttempts, target: 2, unit: '次' }],
      boss: '完成「每日一练」并清空当日到期条目', badge: '冲刺通关', unlocked: stats.totals.practiceAttempts >= 4 && stats.recite.avgRetention >= 0.85 },
  ].map((p) => ({
    ...p, metrics: p.metrics.map((m) => ({ ...m, progress: Math.min(1, m.target ? m.value / m.target : 0) })),
    progress: Math.round(100 * p.metrics.reduce((a, m) => a + Math.min(1, m.target ? m.value / m.target : 0), 0) / p.metrics.length),
    active: p.id === (stage === 1 ? 'foundation' : stage === 2 ? 'breakthrough' : 'sprint'),
  }));
  const totalProgress = Math.round(phases.reduce((a, p) => a + p.progress, 0) / phases.length);
  return { day: Math.max(1, 100 - daysLeft), daysLeft, stage, phases, totalProgress, activeToday: daily.xp > 0, region: stats.region, stats: { mastered: stats.recite.mastered, estimated: stats.estimated, scoreLabel: stats.scoreLabel } };
}

/* ============================== 地理快答 ============================== */
export function getArcadePool(uid, mode = 'mixed') {
  const cat = ARCADE_CATEGORIES.some((c) => c.id === mode) ? mode : 'mixed';
  let list = ARCADE.filter((q) => cat === 'mixed' || q.category === cat);
  // 每天按日期做确定性轮转，保证复盘公平又每天有新题
  const seed = Math.abs(dayDiff(todayStr(), '2026-01-01'));
  if (list.length) { const k = seed % list.length; list = [...list.slice(k), ...list.slice(0, k)]; }
  const stats = db.prepare('SELECT COUNT(*) n, COALESCE(MAX(score),0) best, COALESCE(SUM(correct),0) totalCorrect, COALESCE(SUM(total),0) totalQ FROM arcade_sessions WHERE user_id=?').get(uid);
  return {
    mode: cat, categories: ARCADE_CATEGORIES, questions: list.slice(0, 30),
    total: list.length, best: stats.best || 0, sessions: stats.n || 0, totalCorrect: stats.totalCorrect || 0, totalQuestions: stats.totalQ || 0,
  };
}
export function recordArcade(uid, { mode = 'mixed', score = 0, correct = 0, total = 0, durationMs = 0 } = {}) {
  const s = Math.max(0, Math.round(Number(score) || 0)); const c = Math.max(0, Math.round(Number(correct) || 0)); const t = Math.max(0, Math.round(Number(total) || 0));
  db.prepare('INSERT INTO arcade_sessions(user_id,mode,score,correct,total,duration_ms,created_at) VALUES(?,?,?,?,?,?,?)').run(uid, String(mode).slice(0, 10), s, c, t, Math.max(0, Math.round(Number(durationMs) || 0)), new Date().toISOString());
  const xp = Math.min(30, c * 2 + Math.min(10, Math.round(s / 6)));
  if (xp > 0) { bumpDaily(uid, { xp }); logActivity(uid, { kind: 'arcade', ref: String(mode).slice(0, 10), correct: c >= Math.ceil(t * 0.6) }); }
  return { ok: true, xpEarned: xp };
}

/* ============================== 导出 ============================== */
export function exportUserData(uid) {
  const user = db.prepare('SELECT id, username, display_name, created_at FROM users WHERE id=?').get(uid);
  return {
    exportedAt: new Date().toISOString(), app: 'gaokao-100-geography', version: 1,
    user: { username: user?.username, displayName: user?.display_name },
    prefs: getUserPrefs(uid),
    daily: db.prepare('SELECT * FROM daily WHERE user_id=? ORDER BY date').all(uid),
    itemMemory: getMemoryRows(uid),
    readingAttempts: db.prepare('SELECT * FROM reading_attempts WHERE user_id=? ORDER BY id').all(uid),
    practiceAttempts: db.prepare('SELECT * FROM practice_attempts WHERE user_id=? ORDER BY id').all(uid),
    essayAttempts: db.prepare('SELECT * FROM essay_attempts WHERE user_id=? ORDER BY id').all(uid),
    planTasks: db.prepare('SELECT * FROM plan_tasks WHERE user_id=? ORDER BY date, priority').all(uid),
    arcadeSessions: db.prepare('SELECT * FROM arcade_sessions WHERE user_id=? ORDER BY id').all(uid),
    pet: db.prepare('SELECT * FROM pet WHERE user_id=?').get(uid) || null,
    focusSessions: db.prepare('SELECT * FROM focus_sessions WHERE user_id=? ORDER BY id').all(uid),
  };
}
