// 服务端入口：本地多用户鉴权 + 地理学习引擎 API + 前端静态资源托管
import express from 'express';
import fs from 'node:fs';
import path from 'node:path';
import {
  db, ROOT, RECITE, RECITE_MAP, RECITE_KINDS, RECITE_ERAS, READINGS, PLAYBOOKS, ESSAY_PROMPTS, ESSAY_SAMPLES, PRACTICE_SETS, QUESTIONS,
  SYLLABUS, ATLAS, ARCADE, TRAVEL, QUOTES,
  initDefaultUser, createUser, verifyUser, getUserById, publicUser, createToken, getUserIdByToken, deleteToken, changePassword,
  getUserPrefs, setUserPref, resetUserData, DEFAULT_USER, getSetting, setSetting, resolveRegionInput,
} from './db.js';
import {
  getToday, getStats, getMemoryLab, getPlan, togglePlanTask, getCampaign, buildQueue, studyItem, getMemoryRow, serializeMemory, previewRatings,
  getReadingList, getReading, submitReading, getPlaybooks, getPlaybook,
  getPracticeSets, getPracticeSet, submitPractice, getEssays, getEssaySample, submitEssayAttempt,
  exportUserData, ensurePlan, todayStr, logActivity, getArcadePool, recordArcade, RECITE_ORDERED, getSyllabus, getAtlas, getTravel,
} from './engine.js';
import { REGIONS, REGION_META, PROVINCES, normalizeRegion, regionMeta, regionLabel } from './regions.js';
import { decryptLicense, evaluateLicensePayload, formatCnDate, activationMessage, licenseRequiredPayload, LICENSE_CONTACT, LICENSE_REQUIRED_MESSAGE, LICENSE_PLAN } from './license.js';
import { getLicenseStatus, publicLicenseStatus } from './licenseService.js';
import { llmStream, testConnection, testConnectionWithKey, systemAssistant, promptExplainQuestion, promptExplainRecite, promptEssayReview, promptReportAdvice } from './ai.js';

initDefaultUser();
const app = express();
app.use(express.json({ limit: '2mb' }));

const wrap = (fn) => (req, res) => Promise.resolve(fn(req, res)).catch((e) => {
  console.error('[api error]', req.method, req.path, e.message);
  if (!res.headersSent) res.status(e.status && e.status >= 400 && e.status < 600 ? e.status : 500).json({ error: e.message || '服务器内部错误' });
});

function parseCookies(req) {
  const out = {};
  for (const part of String(req.headers.cookie || '').split(';')) {
    const i = part.indexOf('=');
    if (i > 0) { try { out[part.slice(0, i).trim()] = decodeURIComponent(part.slice(i + 1).trim()); } catch { out[part.slice(0, i).trim()] = part.slice(i + 1).trim(); } }
  }
  return out;
}
const setAuthCookie = (res, token) => res.setHeader('Set-Cookie', `geo_token=${token}; HttpOnly; Path=/; SameSite=Lax; Max-Age=${30 * 86400}`);
const clearAuthCookie = (res) => res.setHeader('Set-Cookie', 'geo_token=; HttpOnly; Path=/; SameSite=Lax; Max-Age=0');
const AUTH_FREE = new Set(['/api/health', '/api/auth/login', '/api/auth/register', '/api/auth/me', '/api/auth/logout']);

app.use((req, res, next) => {
  if (!req.path.startsWith('/api/') || AUTH_FREE.has(req.path)) return next();
  const token = parseCookies(req).geo_token;
  const uid = getUserIdByToken(token);
  const user = uid ? getUserById(uid) : null;
  if (!user) return res.status(401).json({ error: '未登录或登录已过期' });
  req.user = user; req.uid = user.id; req.token = token; req.region = normalizeRegion(user.region);
  next();
});

// 系统注册码门禁：未授权 / 已过期时，AI 功能统一返回 403 LICENSE_REQUIRED
function requireLicense(req, res, next) {
  const st = getLicenseStatus();
  if (st.active) return next();
  return res.status(403).json(licenseRequiredPayload(publicLicenseStatus(st)));
}
app.use('/api/ai', requireLicense);

const APP_VERSION = (() => { try { return JSON.parse(fs.readFileSync(path.join(ROOT, 'package.json'), 'utf8')).version || '0.0.0'; } catch { return '0.0.0'; } })();

/* ---------------- 基础与鉴权 ---------------- */
app.get('/api/health', (req, res) => res.json({
  ok: true, version: APP_VERSION, time: new Date().toISOString(),
  recite: RECITE.length, readings: READINGS.length, playbooks: PLAYBOOKS.length, essayPrompts: ESSAY_PROMPTS.length, essaySamples: ESSAY_SAMPLES.length,
  sets: PRACTICE_SETS.length, questions: QUESTIONS.length, syllabusPoints: (SYLLABUS.points || []).length,
  atlasFeatures: (ATLAS.features || []).length, atlasClimates: (ATLAS.climates || []).length, atlasLandforms: (ATLAS.landforms || []).length,
  travelRoutes: (TRAVEL.routes || []).length, quotes: QUOTES.length,
  arcade: ARCADE.length, regions: REGIONS.length,
}));

app.post('/api/auth/register', wrap(async (req, res) => {
  const { username, password, displayName, region, province } = req.body || {};
  try {
    const user = createUser({ username, password, displayName: displayName || username, region, province });
    const token = createToken(user.id); setAuthCookie(res, token);
    res.json({ user: publicUser(user) });
  } catch (e) { res.status(400).json({ error: e.message }); }
}));
app.post('/api/auth/login', wrap(async (req, res) => {
  const { username, password } = req.body || {};
  const row = verifyUser(username, password);
  if (!row) return res.status(400).json({ error: '用户名或密码不正确' });
  const token = createToken(row.id); setAuthCookie(res, token);
  res.json({ user: publicUser(getUserById(row.id)) });
}));
app.post('/api/auth/logout', wrap(async (req, res) => {
  const token = parseCookies(req).geo_token; if (token) deleteToken(token);
  clearAuthCookie(res); res.json({ ok: true });
}));
app.get('/api/auth/me', wrap(async (req, res) => {
  const token = parseCookies(req).geo_token; const uid = getUserIdByToken(token); const user = uid ? getUserById(uid) : null;
  res.json({
    user: publicUser(user),
    defaultAccount: user ? null : { username: DEFAULT_USER.username, password: DEFAULT_USER.password },
    regions: REGIONS.map((id) => ({ id, label: regionMeta(id).label, full: regionMeta(id).full, structureText: regionMeta(id).structureText })),
    provinces: PROVINCES,
  });
}));
app.post('/api/account/password', wrap(async (req, res) => {
  const { oldPassword, newPassword } = req.body || {};
  try { changePassword(req.uid, oldPassword, newPassword); clearAuthCookie(res); res.json({ ok: true, relogin: true }); }
  catch (e) { res.status(400).json({ error: e.message }); }
}));

/* ---------------- 设置与数据 ---------------- */
function publicSettings(req) {
  const p = getUserPrefs(req.uid);
  const reg = normalizeRegion(p.region);
  return {
    username: req.user.username, displayName: req.user.displayName, ...p,
    region: reg, province: p.province || '', regionLabel: regionLabel(reg), regionFull: regionMeta(reg).full, structureText: regionMeta(reg).structureText,
    regions: REGIONS.map((id) => ({ id, label: regionMeta(id).label, full: regionMeta(id).full, structureText: regionMeta(id).structureText })),
    provinces: PROVINCES,
    daily_minutes: Number(p.daily_minutes), target_score: Number(p.target_score), new_per_day: Number(p.new_per_day),
    reciteCount: RECITE.length, llm_model: 'deepseek-chat', license: publicLicenseStatus(getLicenseStatus()),
  };
}
app.get('/api/settings', wrap(async (req, res) => res.json(publicSettings(req))));
app.put('/api/settings', wrap(async (req, res) => {
  const b = req.body || {};
  const next = {};
  if (b.user_name !== undefined) { const s = String(b.user_name).trim(); if (!s || s.length > 20) return res.status(400).json({ error: '称呼需为 1–20 个字符' }); next.user_name = s; }
  if (b.exam_date !== undefined) {
    const s = String(b.exam_date).trim();
    if (!/^\d{4}-\d{2}-\d{2}$/.test(s) || Number.isNaN(new Date(`${s}T12:00:00`).getTime())) return res.status(400).json({ error: '高考日期格式应为 YYYY-MM-DD' });
    next.exam_date = s;
  }
  if (b.daily_minutes !== undefined) { const n = Number(b.daily_minutes); if (!Number.isFinite(n) || n < 10 || n > 120) return res.status(400).json({ error: '每日时长应在 10–120 分钟之间' }); next.daily_minutes = String(Math.round(n)); }
  if (b.target_score !== undefined) { const n = Number(b.target_score); if (!Number.isFinite(n) || n < 60 || n > 100) return res.status(400).json({ error: '目标分数应在 60–100 之间' }); next.target_score = String(Math.round(n)); }
  if (b.new_per_day !== undefined) { const n = Number(b.new_per_day); if (!Number.isFinite(n) || n < 4 || n > 16) return res.status(400).json({ error: '每日新背应在 4–16 之间' }); next.new_per_day = String(Math.round(n)); }
  if (b.region !== undefined || b.province !== undefined) {
    const cur = getUserPrefs(req.uid);
    let prov = b.province !== undefined ? String(b.province || '').trim() : (cur.province || '');
    let reg = b.region !== undefined ? String(b.region || '').trim() : normalizeRegion(cur.region);
    if (b.province !== undefined && b.region === undefined && prov) { const p = PROVINCES.find((x) => x.id === prov); if (p) reg = p.region; }
    if (b.region !== undefined && b.province === undefined) {
      if (['bj', 'tj', 'sh'].includes(reg)) prov = { bj: 'beijing', tj: 'tianjin', sh: 'shanghai' }[reg];
      else { const p = PROVINCES.find((x) => x.id === prov); if (!p || p.region !== reg) prov = ''; }
    }
    let input;
    try { input = resolveRegionInput(reg, prov); } catch (e) { return res.status(400).json({ error: e.message }); }
    next.region = input.region; next.province = input.province;
  }
  for (const [k, v] of Object.entries(next)) setUserPref(req.uid, k, v);
  if (next.region || next.province !== undefined) db.prepare('UPDATE users SET region=? WHERE id=?').run(getUserPrefs(req.uid).region, req.uid);
  if (Object.keys(next).length) db.prepare('DELETE FROM plan_tasks WHERE user_id=? AND date>=?').run(req.uid, todayStr());
  res.json(publicSettings(req));
}));
app.post('/api/reset', wrap(async (req, res) => { resetUserData(req.uid); res.json({ ok: true }); }));
app.get('/api/export', wrap(async (req, res) => {
  const data = exportUserData(req.uid);
  res.setHeader('Content-Type', 'application/json; charset=utf-8');
  res.setHeader('Content-Disposition', `attachment; filename="geography-backup-${new Date().toISOString().slice(0, 10)}.json"`);
  res.send(JSON.stringify(data, null, 2));
}));

/* ---------------- 背记馆 ---------------- */
app.get('/api/recite/meta', (req, res) => res.json({ kinds: RECITE_KINDS, eras: RECITE_ERAS, total: RECITE.length }));
app.get('/api/recite', wrap(async (req, res) => {
  const { q = '', kind = '', status = 'all', sort = 'default', scope = '', limit = '60', offset = '0' } = req.query;
  const now = Date.now();
  const memRows = db.prepare('SELECT * FROM item_memory WHERE user_id=?').all(req.uid);
  const memMap = new Map(memRows.map((r) => [r.item_id, r]));
  const decorate = (it) => {
    const row = memMap.get(it.id);
    const state = row ? (row.state || 'learning') : 'new';
    const due = row?.due_at ? new Date(row.due_at).getTime() <= now : false;
    const mem = row ? serializeMemory(row, now) : null;
    return { id: it.id, kind: it.kind, era: it.era, stage: it.stage, title: it.title, source: it.source, front: it.front, prompt: it.prompt, zh: it.zh, core: it.core, scene: it.scene, palette: it.palette, caption: it.caption, hooks: it.hooks, traps: it.traps, tags: it.tags, frequency: it.frequency, memory: mem, state, due, retrievability: mem ? mem.retrievability : null };
  };
  let items = RECITE.map(decorate);
  const counts = { all: items.length, new: items.filter((i) => i.state === 'new').length, due: items.filter((i) => i.due).length, learning: items.filter((i) => i.state === 'learning').length, review: items.filter((i) => i.state === 'review').length, mastered: items.filter((i) => i.state === 'mastered').length, byKind: {}, byEra: {} };
  for (const k of RECITE_KINDS) {
    const sub = items.filter((i) => i.kind === k.id);
    counts.byKind[k.id] = { total: sub.length, mastered: sub.filter((i) => i.state === 'mastered').length, due: sub.filter((i) => i.due).length, tracked: sub.filter((i) => i.state !== 'new').length };
  }
  for (const e of RECITE_ERAS) {
    const sub = items.filter((i) => i.era === e.id);
    counts.byEra[e.id] = { total: sub.length, mastered: sub.filter((i) => i.state === 'mastered').length, tracked: sub.filter((i) => i.state !== 'new').length };
  }
  const ql = String(q).trim().toLowerCase();
  if (kind) items = items.filter((i) => i.kind === kind);
  if (ql) items = items.filter((i) => `${i.title}${i.front}${i.source}${i.zh}${i.core}${i.stage}${(i.tags || []).join('')}`.toLowerCase().includes(ql));
  if (String(scope)) items = items.filter((i) => i.era === String(scope));
  if (status === 'new') items = items.filter((i) => i.state === 'new');
  else if (status === 'due') items = items.filter((i) => i.due);
  else if (status === 'learning') items = items.filter((i) => i.state === 'learning');
  else if (status === 'review') items = items.filter((i) => i.state === 'review');
  else if (status === 'mastered') items = items.filter((i) => i.state === 'mastered');
  if (sort === 'weak') items.sort((a, b) => (a.retrievability ?? 9) - (b.retrievability ?? 9));
  else if (sort === 'frequency') items.sort((a, b) => (b.frequency || 0) - (a.frequency || 0));
  else if (sort === 'default' && !kind) { const idx = new Map(RECITE_ORDERED.map((x, i) => [x.id, i])); items.sort((a, b) => (idx.get(a.id) ?? 999) - (idx.get(b.id) ?? 999)); }
  const total = items.length;
  const off = Math.max(0, Number(offset) || 0); const lim = Math.min(200, Math.max(1, Number(limit) || 60));
  res.json({ total, items: items.slice(off, off + lim), counts, kinds: RECITE_KINDS, eras: RECITE_ERAS });
}));
app.get('/api/recite/:id', wrap(async (req, res) => {
  const id = String(req.params.id || '');
  const item = RECITE_MAP.get(id);
  if (!item) return res.status(404).json({ error: '条目不存在' });
  const row = getMemoryRow(req.uid, id);
  res.json({ item, memory: row ? serializeMemory(row) : null, preview: previewRatings(row), total: RECITE.length });
}));

/* ---------------- 背诵训练 / 今日 / 统计 ---------------- */
app.get('/api/study/queue', wrap(async (req, res) => {
  const prefs = getUserPrefs(req.uid);
  const mode = ['mixed', 'review', 'new'].includes(String(req.query.mode)) ? String(req.query.mode) : 'mixed';
  const limit = Number(req.query.limit) || 16;
  const kind = RECITE_KINDS.some((k) => k.id === String(req.query.kind)) ? String(req.query.kind) : '';
  res.json(buildQueue(req.uid, prefs, { mode, limit, kind }));
}));
app.post('/api/recite/:id/review', wrap(async (req, res) => {
  const { rating, responseMs = 0 } = req.body || {};
  if (![1, 2, 3, 4].includes(Number(rating))) return res.status(400).json({ error: '评分应为 1–4' });
  res.json(studyItem(req.uid, String(req.params.id || ''), { rating: Number(rating), responseMs: Number(responseMs) || 0 }));
}));
app.get('/api/today', wrap(async (req, res) => { res.json(getToday(req.uid)); }));
app.get('/api/stats', wrap(async (req, res) => { res.json(getStats(req.uid, req.region)); }));
app.get('/api/memory', wrap(async (req, res) => { res.json(getMemoryLab(req.uid)); }));
app.get('/api/campaign', wrap(async (req, res) => { res.json(getCampaign(req.uid)); }));
app.get('/api/syllabus', wrap(async (req, res) => { res.json(getSyllabus(req.uid, req.region)); }));
app.get('/api/atlas', wrap(async (req, res) => { res.json(getAtlas(req.uid)); }));
app.get('/api/travel', wrap(async (req, res) => { res.json(getTravel()); }));

/* ---------------- 学习计划 ---------------- */
app.get('/api/plan', wrap(async (req, res) => { res.json(getPlan(req.uid)); }));
app.post('/api/plan/regenerate', wrap(async (req, res) => { ensurePlan(req.uid, getUserPrefs(req.uid), true); res.json(getPlan(req.uid)); }));
app.put('/api/plan/tasks/:id', wrap(async (req, res) => {
  const id = Number(req.params.id); if (!Number.isFinite(id)) return res.status(400).json({ error: '任务 ID 不合法' });
  res.json(togglePlanTask(req.uid, id, !!req.body?.done));
}));

/* ---------------- 地理阅读 ---------------- */
app.get('/api/readings', wrap(async (req, res) => { res.json({ readings: getReadingList(req.uid), total: READINGS.length }); }));
app.get('/api/readings/:id', wrap(async (req, res) => { res.json(getReading(req.uid, req.params.id)); }));
app.post('/api/readings/:id/submit', wrap(async (req, res) => {
  const answers = Array.isArray(req.body?.answers) ? req.body.answers.map((x) => Number(x)) : [];
  res.json(submitReading(req.uid, req.params.id, { answers, durationMs: Number(req.body?.durationMs) || 0 }));
}));

/* ---------------- 题型攻略 ---------------- */
app.get('/api/playbooks', wrap(async (req, res) => {
  const list = getPlaybooks(req.uid, req.region);
  res.json({ playbooks: list, total: list.length, region: { id: req.region, ...regionMeta(req.region) } });
}));
app.get('/api/playbooks/:id', wrap(async (req, res) => { res.json(getPlaybook(req.uid, req.params.id, { markViewed: String(req.query.view || '') === '1', region: req.region })); }));

/* ---------------- 每日一练 / 专项训练 ---------------- */
app.get('/api/practice/sets', wrap(async (req, res) => { res.json(getPracticeSets(req.uid, req.region)); }));
app.get('/api/practice/sets/:id', wrap(async (req, res) => { res.json(getPracticeSet(req.uid, req.params.id, req.region)); }));
app.post('/api/practice/sets/:id/submit', wrap(async (req, res) => {
  const answers = req.body?.answers && typeof req.body.answers === 'object' ? req.body.answers : {};
  const questionIds = Array.isArray(req.body?.questionIds) ? req.body.questionIds.slice(0, 40).map((x) => String(x)) : null;
  res.json(submitPractice(req.uid, req.params.id, { answers, questionIds, durationMs: Number(req.body?.durationMs) || 0, region: req.region }));
}));

/* ---------------- 综合题工坊 ---------------- */
app.get('/api/essays', wrap(async (req, res) => { res.json(getEssays(req.uid)); }));
app.get('/api/essays/samples/:id', wrap(async (req, res) => { res.json(getEssaySample(req.uid, req.params.id)); }));
app.post('/api/essays/samples/:id/attempt', wrap(async (req, res) => { res.json(submitEssayAttempt(req.uid, req.params.id, { content: String(req.body?.content || '') })); }));

/* ---------------- 地理快答 ---------------- */
app.get('/api/arcade/pool', wrap(async (req, res) => { res.json(getArcadePool(req.uid, String(req.query.mode || 'mixed'))); }));
app.post('/api/arcade/record', wrap(async (req, res) => { res.json(recordArcade(req.uid, req.body || {})); }));

/* ---------------- 番茄时钟 & 陪学宠物（按用户隔离） ---------------- */
const PET_STAGES = [
  { minXp: 0, id: 'sprout', name: '萌芽小澜', emoji: '🌱', desc: '刚破土的小芽，专注一次就长高一点' },
  { minXp: 100, id: 'brook', name: '溪流精灵', emoji: '💧', desc: '叮咚作响的小溪，已经会陪你一起读图了' },
  { minXp: 260, id: 'explorer', name: '山川行者', emoji: '🧭', desc: '戴上探险帽、揣着罗盘，陪你翻过每一道综合题' },
  { minXp: 500, id: 'master', name: '地理学神', emoji: '🎓', desc: '披风加身的地理小学者，目标是星辰大海！' },
];
const PET_LINES = {
  study: ['今天也一起把山河装进脑海吧，我会在旁边陪着你～', '番茄钟一响，我就给你鼓掌！', '别怕综合题，我们先读图，再找题眼。', '你专注的时候，我也在悄悄长大哦。'],
  happy: ['刚才的专注好棒！我的能量又满啦～', '嘿嘿，又长大了一点点，下一站——世界屋脊！', '休息一下眼睛，看看窗外的天空与云吧～', '今天的你，比昨天更稳了。'],
};
const PET_TOPICS = new Set((ATLAS.features || []).map((f) => f.stage));
function petView(userId) {
  db.prepare("INSERT OR IGNORE INTO pet(user_id,name,xp,total_sessions,total_minutes) VALUES(?,?,0,0,0)").run(userId, '小澜');
  const row = db.prepare('SELECT * FROM pet WHERE user_id=?').get(userId);
  const xp = row?.xp || 0;
  const today = todayStr();
  const dayStart = new Date(`${today}T00:00:00`).toISOString();
  const dayEnd = new Date(new Date(`${today}T00:00:00`).getTime() + 86400000).toISOString();
  const todayAgg = db.prepare("SELECT COUNT(*) c, COALESCE(SUM(minutes),0) m FROM focus_sessions WHERE user_id=? AND mode='focus' AND created_at >= ? AND created_at < ?").get(userId, dayStart, dayEnd);
  const topicAgg = db.prepare("SELECT topic, COALESCE(SUM(minutes),0) m FROM focus_sessions WHERE user_id=? AND mode='focus' AND topic IS NOT NULL AND created_at >= ? AND created_at < ? GROUP BY topic").all(userId, dayStart, dayEnd);
  let idx = 0;
  for (let i = 0; i < PET_STAGES.length; i += 1) if (xp >= PET_STAGES[i].minXp) idx = i;
  const stage = PET_STAGES[idx];
  const next = PET_STAGES[idx + 1] || null;
  const level = Math.floor(xp / 60) + 1;
  const mood = todayAgg.c > 0 ? 'happy' : 'study';
  const line = PET_LINES[mood][Math.floor(Math.random() * PET_LINES[mood].length)];
  return {
    name: row?.name || '小澜', xp, level, stage: { ...stage, index: idx }, nextStage: next, xpToNext: next ? next.minXp - xp : 0,
    progress: next ? Math.min(1, Math.max(0, (xp - stage.minXp) / (next.minXp - stage.minXp))) : 1,
    totalSessions: row?.total_sessions || 0, totalMinutes: row?.total_minutes || 0, todaySessions: todayAgg.c, todayMinutes: todayAgg.m,
    mood, line, stages: PET_STAGES.map((s) => ({ id: s.id, name: s.name, emoji: s.emoji, minXp: s.minXp, desc: s.desc })),
    todayTopics: topicAgg.map((r) => ({ topic: r.topic, minutes: r.m })),
  };
}
app.get('/api/pet', wrap(async (req, res) => res.json(petView(req.uid))));
app.put('/api/pet', wrap(async (req, res) => {
  const name = String(req.body?.name || '').trim().slice(0, 10);
  if (!name) return res.status(400).json({ error: '名字不能为空' });
  petView(req.uid);
  db.prepare('UPDATE pet SET name=?, updated_at=? WHERE user_id=?').run(name, new Date().toISOString(), req.uid);
  res.json(petView(req.uid));
}));
app.post('/api/pet/focus', wrap(async (req, res) => {
  const minutes = Math.min(180, Math.max(1, Math.round(Number(req.body?.minutes) || 25)));
  const mode = ['focus', 'short', 'long'].includes(req.body?.mode) ? req.body.mode : 'focus';
  const now = new Date().toISOString();
  const rawTopic = String(req.body?.topic || '').trim();
  const topic = rawTopic && PET_TOPICS.has(rawTopic) ? rawTopic : null;
  petView(req.uid);
  db.prepare('INSERT INTO focus_sessions(user_id,minutes,mode,created_at,topic) VALUES(?,?,?,?,?)').run(req.uid, minutes, mode, now, topic);
  const before = petView(req.uid);
  let gained = 0;
  if (mode === 'focus') {
    gained = minutes;
    db.prepare('UPDATE pet SET xp=xp+?, total_sessions=total_sessions+1, total_minutes=total_minutes+?, last_focus_date=?, updated_at=? WHERE user_id=?').run(gained, minutes, todayStr(), now, req.uid);
    logActivity(req.uid, { kind: 'focus', ref: topic || 'focus', durationMs: minutes * 60000 });
  }
  const after = petView(req.uid);
  const levelUp = after.level > before.level;
  const stageUp = after.stage.index > before.stage.index;
  const baseMsg = stageUp ? `进化啦！${after.name}变成了「${after.stage.name}」` : levelUp ? `升级啦！${after.name}现在是 Lv.${after.level}` : mode === 'focus' ? `专注 ${minutes} 分钟完成，${after.name} +${gained} 成长值` : '休息也是学习的一部分';
  res.json({
    pet: after, gained, levelUp, stageUp, topic: topic || '',
    message: mode === 'focus' && topic ? `专注 ${minutes} 分钟已记入「${topic}」 · ${baseMsg}` : baseMsg,
  });
}));

/* ---------------- 系统注册码授权（全局，单机生效） ---------------- */
app.get('/api/license', wrap(async (req, res) => {
  res.json({ license: publicLicenseStatus(getLicenseStatus()), contact: LICENSE_CONTACT, message: LICENSE_REQUIRED_MESSAGE });
}));
app.post('/api/license/activate', wrap(async (req, res) => {
  const clean = String(req.body?.code || '').replace(/\s+/g, '');
  if (!clean) return res.status(400).json({ error: '请输入注册码' });
  const dec = decryptLicense(clean);
  if (!dec.ok) return res.status(400).json({ error: dec.error });
  const p = dec.payload;
  const ev = evaluateLicensePayload(p);
  if (!ev.valid) {
    const msg = ev.reason === 'expired'
      ? `该注册码已过期（有效期至${formatCnDate(p.e)}），请联系项目作者（乐呵，13520011319、17611186113）获取新的注册码`
      : '注册码内容无效';
    return res.status(400).json({ error: msg });
  }
  let test;
  try { test = await testConnectionWithKey(p.k); }
  catch (e) { console.error('[license test failed]', e.message); return res.status(502).json({ error: `注册码有效（有效期至${formatCnDate(p.e)}），但 AI 服务暂时无法连接，请检查网络后重试` }); }
  setSetting('license_code', clean);
  setSetting('license_exp', p.e);
  setSetting('license_plan', LICENSE_PLAN);
  setSetting('license_activated_at', new Date().toISOString());
  setSetting('llm_provider', 'deepseek');
  setSetting('llm_base_url', 'https://api.deepseek.com');
  setSetting('llm_model', 'deepseek-chat');
  res.json({ ok: true, message: activationMessage(p.e), license: publicLicenseStatus(getLicenseStatus()), test: { ok: true, reply: test.reply, latencyMs: test.latencyMs, model: test.model } });
}));

/* ---------------- AI 助学 ---------------- */
function cleanMessages(input, max = 16, maxChars = 3000) {
  return (Array.isArray(input) ? input : [])
    .filter((m) => m && ['user', 'assistant'].includes(m.role) && typeof m.content === 'string' && m.content.trim())
    .slice(-max)
    .map((m) => ({ role: m.role, content: m.content.trim().slice(0, maxChars) }));
}
const cap = (x, n) => String(x ?? '').slice(0, n);

app.post('/api/ai/chat', wrap(async (req, res) => {
  const messages = cleanMessages(req.body?.messages, 16);
  if (!messages.length) return res.status(400).json({ error: '消息不能为空' });
  logActivity(req.uid, { kind: 'ai', ref: 'chat' });
  await llmStream(res, [systemAssistant(regionLabel(req.region)), ...messages], { maxTokens: 1800, temperature: 0.5 });
}));

app.post('/api/ai/explain', wrap(async (req, res) => {
  const b = req.body || {};
  const kind = String(b.kind || 'question');
  if (kind === 'question') {
    if (!b.stem) return res.status(400).json({ error: '缺少题目内容' });
    const messages = promptExplainQuestion({
      section: cap(b.section, 40), kindLabel: cap(b.kindLabel, 40), tags: Array.isArray(b.tags) ? b.tags.slice(0, 6).map((t) => cap(t, 20)).join('、') : cap(b.tags, 40),
      stem: cap(b.stem, 2500), options: Array.isArray(b.options) ? b.options.slice(0, 7).map((o) => cap(o, 500)) : [],
      answer: typeof b.answer === 'number' ? b.answer : cap(b.answer, 500), answerText: cap(b.answerText, 1200),
      userAnswer: typeof b.userAnswer === 'number' ? b.userAnswer : undefined, userText: cap(b.userText, 800),
      explain: cap(b.explain, 1200), template: cap(b.template, 400),
    });
    logActivity(req.uid, { kind: 'ai', ref: 'explain:question' });
    await llmStream(res, messages, { maxTokens: 1900, temperature: 0.4 });
  } else if (kind === 'recite') {
    const item = RECITE_MAP.get(String(b.itemId || ''));
    if (!item) return res.status(400).json({ error: '缺少条目' });
    const messages = promptExplainRecite({
      kind: item.kind, kindLabel: cap(b.kindLabel, 30), title: cap(item.title, 60), front: cap(item.front, 400), source: cap(item.source, 60),
      prompt: cap(item.prompt, 600), answer: cap(item.answer, 1000),
      image: cap(item.hooks?.image, 400), story: cap(item.hooks?.story, 400), rhyme: cap(item.hooks?.rhyme, 300), exam: cap(item.hooks?.exam, 400),
    });
    logActivity(req.uid, { kind: 'ai', ref: 'explain:recite' });
    await llmStream(res, messages, { maxTokens: 1600, temperature: 0.55 });
  } else if (kind === 'report') {
    const stats = getStats(req.uid, req.region);
    logActivity(req.uid, { kind: 'ai', ref: 'explain:report' });
    await llmStream(res, promptReportAdvice(stats, getUserPrefs(req.uid)), { maxTokens: 1800, temperature: 0.5 });
  } else return res.status(400).json({ error: '不支持的讲解类型' });
}));

app.post('/api/ai/essay', wrap(async (req, res) => {
  const essay = String(req.body?.essay || '').trim();
  if (essay.length < 60) return res.status(400).json({ error: '请先把综合题/论述作答粘贴或输入进来（至少 60 字）' });
  logActivity(req.uid, { kind: 'ai', ref: 'essay-review' });
  await llmStream(res, promptEssayReview({ essay: essay.slice(0, 4500), promptText: cap(req.body?.promptText, 800) }), { maxTokens: 2200, temperature: 0.4 });
}));

app.post('/api/ai/test', wrap(async (req, res) => res.json(await testConnection())));

/* ---------------- 静态资源与 SPA 回退 ---------------- */
const DIST = path.join(ROOT, 'dist');
if (fs.existsSync(DIST)) {
  app.use(express.static(DIST, { index: false }));
  app.get('*', (req, res, next) => {
    if (req.path.startsWith('/api/')) return next();
    res.sendFile(path.join(DIST, 'index.html'));
  });
}
app.use((req, res) => res.status(404).json({ error: '接口不存在' }));

const PORT = Number(process.env.PORT) || 8794;
const HOST = process.env.HOST || '127.0.0.1';
app.listen(PORT, HOST, () => {
  console.log(`[geography] 百日逆袭 · 高考地理 v${APP_VERSION} 已启动: http://${HOST}:${PORT}`);
  console.log(`[geography] 背记 ${RECITE.length} 条 / 地理阅读 ${READINGS.length} 篇 / 题型攻略 ${PLAYBOOKS.length} 个 / 综合题示范 ${ESSAY_SAMPLES.length} 篇 / 题组 ${PRACTICE_SETS.length} 个 / 题目 ${QUESTIONS.length} 道 / 地理图谱主题 ${ATLAS.features.length} 个 / 行万里路 ${TRAVEL.routes.length} 条 / 传句 ${QUOTES.length} 条 / 快答 ${ARCADE.length} 题`);
});
