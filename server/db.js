// 数据层：SQLite 建表、本地多用户与鉴权、用户偏好、地理内容资产加载
import { DatabaseSync } from 'node:sqlite';
import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import { fileURLToPath } from 'node:url';
import { normalizeRegion, provinceById, defaultRegionOfProvince, REGIONS } from './regions.js';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
export const ROOT = path.resolve(__dirname, '..');
export const DATA_DIR = path.join(ROOT, 'data');
fs.mkdirSync(DATA_DIR, { recursive: true });

export const DB_PATH = process.env.APP_DB_PATH || path.join(DATA_DIR, 'app.db');
export const db = new DatabaseSync(DB_PATH);
db.exec('PRAGMA journal_mode = WAL');
db.exec('PRAGMA foreign_keys = ON');

export const readJson = (name, fallback) => {
  try { return JSON.parse(fs.readFileSync(path.join(DATA_DIR, name), 'utf8')); } catch { return fallback; }
};

/** 读取某前缀的全部 JSON 并合并为数组（如 recite-*.json） */
function readJsonGroup(prefix, suffix = '.json') {
  const files = fs.readdirSync(DATA_DIR).filter((f) => f.startsWith(prefix) && f.endsWith(suffix)).sort();
  const out = [];
  for (const f of files) {
    const arr = readJson(f, []);
    if (Array.isArray(arr)) out.push(...arr);
  }
  return out;
}

/* ============================== 内容资产 ============================== */
export const RECITE = readJsonGroup('recite-', '.json');
export const READINGS = readJson('readings.json', []);
export const PLAYBOOKS = [
  ...readJson('playbooks.json', []),
  ...readJson('playbooks-region.json', []),
].slice().sort((a, b) => (a.order || 0) - (b.order || 0));
export const ESSAYS = readJson('essays.json', { prompts: [], samples: [] });
export const ESSAY_PROMPTS = ESSAYS.prompts || [];
export const ESSAY_SAMPLES = ESSAYS.samples || [];
export const ARCADE = readJson('arcade.json', []);
export const PRACTICE = readJson('practice.json', { sets: [], questions: [] });
const PRACTICE_REGION = readJson('practice-region.json', { sets: [], questions: [] });
const PRACTICE_SET_MAP = new Map();
for (const s of [...(PRACTICE.sets || []), ...(PRACTICE_REGION.sets || [])]) PRACTICE_SET_MAP.set(s.id, s);
export const PRACTICE_SETS = [...PRACTICE_SET_MAP.values()];
export const QUESTIONS = [...(PRACTICE.questions || []), ...(PRACTICE_REGION.questions || [])];
export const SYLLABUS = readJson('syllabus.json', { modules: [], points: [], howTo: [] });
export const ATLAS = readJson('geo-atlas.json', { features: [], earth: [], climates: [], circulation: {}, currents: [], landforms: [], biomes: [], china: {}, world: [], compare: [], visions: [] });
export const TRAVEL = readJson('travel.json', { routes: [] });
export const QUOTES = readJson('quotes.json', []);

export const RECITE_MAP = new Map(RECITE.map((it) => [it.id, it]));
export const READING_MAP = new Map(READINGS.map((r) => [r.id, r]));
export const PLAYBOOK_MAP = new Map(PLAYBOOKS.map((p) => [p.id, p]));
export const PROMPT_MAP = new Map(ESSAY_PROMPTS.map((p) => [p.id, p]));
export const SAMPLE_MAP = new Map(ESSAY_SAMPLES.map((s) => [s.id, s]));
export const SET_MAP = new Map(PRACTICE_SETS.map((s) => [s.id, s]));
export const QUESTION_MAP = new Map(QUESTIONS.map((q) => [q.id, q]));
export const ARCADE_MAP = new Map(ARCADE.map((q) => [q.id, q]));

export const RECITE_KINDS = [
  { id: 'earth', name: '地球运动', desc: '自转公转、昼夜时差、太阳高度', icon: 'Globe2' },
  { id: 'atmos', name: '大气气候', desc: '受热环流、天气系统、气候类型', icon: 'CloudSun' },
  { id: 'water', name: '水体运动', desc: '水循环、河流补给、洋流、海气', icon: 'Waves' },
  { id: 'landform', name: '地貌土壤', desc: '内外力、板块、典型地貌、土壤', icon: 'Mountain' },
  { id: 'biome', name: '自然整体', desc: '整体性、地域分异、自然带谱', icon: 'Trees' },
  { id: 'human', name: '人口城市', desc: '人口增长迁移、城镇化、功能区', icon: 'Users' },
  { id: 'industry', name: '产业区位', desc: '农业工业、交通、服务业、产业链', icon: 'Factory' },
  { id: 'region', name: '区域发展', desc: '中国/世界区域、流域、区域战略', icon: 'MapPin' },
  { id: 'env', name: '环境安全', desc: '资源生态、双碳、灾害、3S、海洋', icon: 'ShieldCheck' },
  { id: 'method', name: '方法图表', desc: '等值线、图表、计算、答题模板', icon: 'Compass' },
];

export const RECITE_ERAS = [
  { id: '自然地理', name: '自然地理' },
  { id: '人文地理', name: '人文地理' },
  { id: '区域地理', name: '区域地理' },
  { id: '环境安全', name: '环境安全' },
  { id: '方法与图表', name: '方法与图表' },
];

export const ARCADE_CATEGORIES = [
  { id: '地球', name: '地球运动' }, { id: '气候', name: '大气气候' }, { id: '水文地貌', name: '水文地貌' },
  { id: '人文', name: '人文地理' }, { id: '中国', name: '中国地理' }, { id: '世界', name: '世界地理' },
];

/* ============================== 用户偏好 ============================== */
export const USER_DEFAULTS = {
  user_name: '同学',
  exam_date: '2027-06-07',
  daily_minutes: '40',
  target_score: '75',
  new_per_day: '8',
  region: 'xkb',
  province: '',
};
export const DEFAULT_USER = { username: 'student', password: '123456', displayName: '同学', region: 'xkb' };

/** 校验注册/设置时提交的卷型与省份；省份会带出默认卷型（允许用户另行指定） */
export function resolveRegionInput(region, province) {
  let prov = String(province || '').trim();
  if (prov && !provinceById(prov)) throw new Error('省份参数无效');
  let reg = String(region || '').trim();
  if (!reg && prov) reg = defaultRegionOfProvince(prov);
  if (!reg) reg = 'xkb';
  if (!REGIONS.includes(reg)) throw new Error('请选择你参加的高考地理卷型');
  if (prov && defaultRegionOfProvince(prov) && defaultRegionOfProvince(prov) !== reg) {
    throw new Error('所选省份与卷型不匹配：北京/天津/上海为自主命题卷，其余省份按新课标卷预填，请按所在省份对应卷型选择（以当年考试院公布为准）');
  }
  if (!prov && ['bj', 'tj', 'sh'].includes(reg)) prov = { bj: 'beijing', tj: 'tianjin', sh: 'shanghai' }[reg];
  return { region: normalizeRegion(reg), province: prov };
}

export function getUserPrefs(userId) {
  const out = { ...USER_DEFAULTS };
  for (const row of db.prepare('SELECT key,value FROM user_prefs WHERE user_id=?').all(userId)) {
    if (row.key in out) out[row.key] = row.value;
  }
  return out;
}
export function setUserPref(userId, key, value) {
  db.prepare('INSERT INTO user_prefs(user_id,key,value) VALUES(?,?,?) ON CONFLICT(user_id,key) DO UPDATE SET value=excluded.value').run(userId, key, String(value));
}

/* ============================== 密码与令牌 ============================== */
function hashPassword(password, salt) { return crypto.scryptSync(String(password), salt, 32).toString('hex'); }

export function createUser({ username, password, displayName = '', region = '', province = '' }) {
  const uname = String(username || '').trim().toLowerCase();
  if (!/^[a-zA-Z0-9_\u4e00-\u9fa5]{2,20}$/.test(uname)) throw new Error('用户名需为 2–20 位字母、数字、下划线或中文');
  if (String(password || '').length < 6) throw new Error('密码至少 6 位');
  if (db.prepare('SELECT id FROM users WHERE username=?').get(uname)) throw new Error('用户名已存在，换一个试试');
  const regInput = resolveRegionInput(region, province);
  const salt = crypto.randomBytes(12).toString('hex');
  const now = new Date().toISOString();
  const info = db.prepare('INSERT INTO users(username,display_name,password_hash,region,created_at) VALUES(?,?,?,?,?)')
    .run(uname, String(displayName || uname).slice(0, 20), `${salt}:${hashPassword(password, salt)}`, regInput.region, now);
  const id = Number(info.lastInsertRowid);
  for (const [k, v] of Object.entries({
    ...USER_DEFAULTS, user_name: String(displayName || username).slice(0, 20),
    region: regInput.region, province: regInput.province,
  })) setUserPref(id, k, v);
  return getUserById(id);
}

export function verifyUser(username, password) {
  const uname = String(username || '').trim().toLowerCase();
  const row = db.prepare('SELECT * FROM users WHERE username=?').get(uname);
  if (!row) return null;
  const [salt, hash] = String(row.password_hash || '').split(':');
  if (!salt || !hash) return null;
  const test = hashPassword(password, salt);
  const a = Buffer.from(test, 'hex'); const b = Buffer.from(hash, 'hex');
  if (a.length !== b.length || !crypto.timingSafeEqual(a, b)) return null;
  db.prepare('UPDATE users SET last_login_at=? WHERE id=?').run(new Date().toISOString(), row.id);
  return row;
}

export function getUserById(id) {
  const row = db.prepare('SELECT id, username, display_name, region, created_at, last_login_at FROM users WHERE id=?').get(Number(id));
  if (!row) return null;
  const prefs = getUserPrefs(row.id);
  if (!prefs.region) prefs.region = 'xkb';
  const region = normalizeRegion(prefs.region || row.region || 'xkb');
  return { id: row.id, username: row.username, displayName: row.display_name || row.username, region, province: prefs.province || '', createdAt: row.created_at, lastLoginAt: row.last_login_at, prefs };
}
export function publicUser(user) {
  if (!user) return null;
  return { id: user.id, username: user.username, displayName: user.displayName, region: user.region || 'xkb', province: user.province || '', prefs: user.prefs };
}
export function createToken(userId) {
  const token = crypto.randomBytes(32).toString('hex');
  const now = Date.now();
  db.prepare('INSERT INTO auth_tokens(token,user_id,created_at,expires_at) VALUES(?,?,?,?)').run(token, userId, new Date(now).toISOString(), new Date(now + 30 * 86400000).toISOString());
  return token;
}
export function getUserIdByToken(token) {
  if (!token) return null;
  const row = db.prepare('SELECT user_id, expires_at FROM auth_tokens WHERE token=?').get(token);
  if (!row) return null;
  if (row.expires_at && row.expires_at < new Date().toISOString()) { db.prepare('DELETE FROM auth_tokens WHERE token=?').run(token); return null; }
  return row.user_id;
}
export function deleteToken(token) { if (token) db.prepare('DELETE FROM auth_tokens WHERE token=?').run(token); }
export function changePassword(userId, oldPassword, newPassword) {
  const row = db.prepare('SELECT * FROM users WHERE id=?').get(userId);
  if (!row) throw new Error('用户不存在');
  const [salt, hash] = String(row.password_hash || '').split(':');
  const a = Buffer.from(hashPassword(oldPassword, salt), 'hex'); const b = Buffer.from(hash || '', 'hex');
  if (!a.length || a.length !== b.length || !crypto.timingSafeEqual(a, b)) throw new Error('原密码不正确');
  if (String(newPassword || '').length < 6) throw new Error('新密码至少 6 位');
  const ns = crypto.randomBytes(12).toString('hex');
  db.prepare('UPDATE users SET password_hash=? WHERE id=?').run(`${ns}:${hashPassword(newPassword, ns)}`, userId);
  db.prepare('DELETE FROM auth_tokens WHERE user_id=?').run(userId);
}

/* ============================== 建表 ============================== */
const DDL = [
  `CREATE TABLE IF NOT EXISTS users (id INTEGER PRIMARY KEY AUTOINCREMENT, username TEXT UNIQUE NOT NULL, display_name TEXT DEFAULT '', password_hash TEXT NOT NULL, region TEXT DEFAULT 'xkb', created_at TEXT, last_login_at TEXT)`,
  `CREATE TABLE IF NOT EXISTS user_prefs (user_id INTEGER NOT NULL, key TEXT NOT NULL, value TEXT, PRIMARY KEY(user_id, key))`,
  `CREATE TABLE IF NOT EXISTS auth_tokens (token TEXT PRIMARY KEY, user_id INTEGER NOT NULL, created_at TEXT, expires_at TEXT)`,
  `CREATE TABLE IF NOT EXISTS daily (user_id INTEGER NOT NULL, date TEXT NOT NULL, xp INTEGER DEFAULT 0, rec_new INTEGER DEFAULT 0, rec_review INTEGER DEFAULT 0, readings INTEGER DEFAULT 0, practice INTEGER DEFAULT 0, essays INTEGER DEFAULT 0, minutes INTEGER DEFAULT 0, correct INTEGER DEFAULT 0, total INTEGER DEFAULT 0, PRIMARY KEY(user_id, date))`,
  `CREATE TABLE IF NOT EXISTS activity (id INTEGER PRIMARY KEY AUTOINCREMENT, user_id INTEGER NOT NULL, date TEXT NOT NULL, kind TEXT, ref TEXT, correct INTEGER DEFAULT 0, duration_ms INTEGER DEFAULT 0, hour INTEGER DEFAULT 0, created_at TEXT)`,
  `CREATE TABLE IF NOT EXISTS item_memory (user_id INTEGER NOT NULL, item_id TEXT NOT NULL, state TEXT DEFAULT 'new', stability REAL DEFAULT 0, difficulty REAL DEFAULT 5, reps INTEGER DEFAULT 0, lapses INTEGER DEFAULT 0, interval_days REAL DEFAULT 0, due_at TEXT, last_review_at TEXT, last_rating INTEGER DEFAULT 0, created_at TEXT, updated_at TEXT, PRIMARY KEY(user_id, item_id))`,
  `CREATE TABLE IF NOT EXISTS reading_attempts (id INTEGER PRIMARY KEY AUTOINCREMENT, user_id INTEGER NOT NULL, reading_id TEXT NOT NULL, score INTEGER DEFAULT 0, total INTEGER DEFAULT 0, duration_ms INTEGER DEFAULT 0, answers_json TEXT, finished_at TEXT)`,
  `CREATE TABLE IF NOT EXISTS practice_attempts (id INTEGER PRIMARY KEY AUTOINCREMENT, user_id INTEGER NOT NULL, set_id TEXT NOT NULL, score INTEGER DEFAULT 0, total INTEGER DEFAULT 0, duration_ms INTEGER DEFAULT 0, answers_json TEXT, detail_json TEXT, created_at TEXT)`,
  `CREATE TABLE IF NOT EXISTS essay_attempts (id INTEGER PRIMARY KEY AUTOINCREMENT, user_id INTEGER NOT NULL, sample_id TEXT NOT NULL, words INTEGER DEFAULT 0, content TEXT, created_at TEXT)`,
  `CREATE TABLE IF NOT EXISTS plan_tasks (id INTEGER PRIMARY KEY AUTOINCREMENT, user_id INTEGER NOT NULL, date TEXT NOT NULL, kind TEXT, title TEXT, subtitle TEXT DEFAULT '', minutes INTEGER DEFAULT 10, target_count INTEGER DEFAULT 1, href TEXT DEFAULT '/', priority INTEGER DEFAULT 2, done INTEGER DEFAULT 0, source TEXT DEFAULT 'adaptive', created_at TEXT, completed_at TEXT)`,
  `CREATE TABLE IF NOT EXISTS arcade_sessions (id INTEGER PRIMARY KEY AUTOINCREMENT, user_id INTEGER NOT NULL, mode TEXT, score INTEGER DEFAULT 0, correct INTEGER DEFAULT 0, total INTEGER DEFAULT 0, duration_ms INTEGER DEFAULT 0, created_at TEXT)`,
  `CREATE TABLE IF NOT EXISTS pet (user_id INTEGER PRIMARY KEY, name TEXT DEFAULT '小澜', xp INTEGER DEFAULT 0, total_sessions INTEGER DEFAULT 0, total_minutes INTEGER DEFAULT 0, last_focus_date TEXT, updated_at TEXT)`,
  `CREATE TABLE IF NOT EXISTS focus_sessions (id INTEGER PRIMARY KEY AUTOINCREMENT, user_id INTEGER NOT NULL, minutes INTEGER, mode TEXT DEFAULT 'focus', created_at TEXT, topic TEXT)`,
  `CREATE TABLE IF NOT EXISTS settings (key TEXT PRIMARY KEY, value TEXT)`,
  `CREATE TABLE IF NOT EXISTS meta (key TEXT PRIMARY KEY, value TEXT)`,
];
for (const sql of DDL) db.exec(sql);
try {
  const cols = db.prepare('PRAGMA table_info(users)').all().map((c) => c.name);
  if (!cols.includes('region')) db.exec("ALTER TABLE users ADD COLUMN region TEXT DEFAULT 'xkb'");
} catch { /* ignore */ }
db.exec('CREATE INDEX IF NOT EXISTS idx_activity_user_date ON activity(user_id, date)');
db.exec('CREATE INDEX IF NOT EXISTS idx_itemmem_user_due ON item_memory(user_id, due_at)');

export function getSetting(key) {
  const row = db.prepare('SELECT value FROM settings WHERE key=?').get(String(key));
  return row ? row.value : '';
}
export function setSetting(key, value) {
  db.prepare('INSERT INTO settings(key,value) VALUES(?,?) ON CONFLICT(key) DO UPDATE SET value=excluded.value').run(String(key), String(value));
}

export function initDefaultUser() {
  const exists = db.prepare('SELECT id FROM users WHERE username=?').get(DEFAULT_USER.username);
  if (!exists) {
    try { createUser(DEFAULT_USER); } catch { /* ignore */ }
  } else {
    const uid = exists.id;
    const reg = getUserPrefs(uid).region;
    if (!reg) { setUserPref(uid, 'region', 'xkb'); setUserPref(uid, 'province', ''); }
  }
}

export function resetUserData(uid) {
  for (const t of ['item_memory', 'daily', 'activity', 'reading_attempts', 'practice_attempts', 'essay_attempts', 'plan_tasks', 'arcade_sessions', 'pet', 'focus_sessions']) {
    db.prepare(`DELETE FROM ${t} WHERE user_id=?`).run(uid);
  }
}
