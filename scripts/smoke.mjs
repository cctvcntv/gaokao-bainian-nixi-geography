// 端到端冒烟测试：启动真实服务（独立临时数据库、独立端口），走完地理学习闭环、区域卷型与权限边界
import { spawn } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(__dirname, '..');
const PORT = Number(process.env.SMOKE_PORT) || 8795;
const BASE = `http://127.0.0.1:${PORT}`;
const DB_FILE = path.join(ROOT, 'data', `smoke-test-${process.pid}.db`);
for (const f of [DB_FILE, `${DB_FILE}-wal`, `${DB_FILE}-shm`]) { try { fs.unlinkSync(f); } catch { /* ignore */ } }

let pass = 0; let fail = 0;
function check(name, cond, extra = '') {
  if (cond) { pass += 1; console.log(`  PASS ${name}`); }
  else { fail += 1; console.log(`  FAIL ${name} ${extra}`); }
}

const child = spawn(process.execPath, ['--no-warnings', 'server/index.js'], {
  cwd: ROOT,
  env: { ...process.env, PORT: String(PORT), APP_DB_PATH: DB_FILE, HOST: '127.0.0.1' },
  stdio: ['ignore', 'pipe', 'pipe'],
});
let serverLog = '';
child.stdout.on('data', (d) => { serverLog += d.toString(); });
child.stderr.on('data', (d) => { serverLog += d.toString(); });

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
async function waitHealth() {
  for (let i = 0; i < 80; i += 1) {
    try { const r = await fetch(`${BASE}/api/health`); if (r.ok) return await r.json(); } catch { /* retry */ }
    await sleep(200);
  }
  throw new Error(`服务未就绪：\n${serverLog}`);
}

let cookie = '';
async function req(method, p, body) {
  const headers = {};
  if (cookie) headers.cookie = cookie;
  if (body !== undefined) headers['content-type'] = 'application/json';
  const r = await fetch(`${BASE}${p}`, { method, headers, body: body !== undefined ? JSON.stringify(body) : undefined });
  const setC = r.headers.get('set-cookie');
  if (setC) cookie = setC.split(';')[0];
  let data = null; try { data = await r.json(); } catch { /* ignore */ }
  return { status: r.status, data };
}

try {
  const health = await waitHealth();
  console.log('健康检查:', JSON.stringify(health));
  check('health ok 且版本 1.1.0', health.ok === true && health.version === '1.1.0', `got ${health.version}`);
  check('背记条数 = 120', health.recite === 120, `got ${health.recite}`);
  check('地理阅读 = 9', health.readings === 9, `got ${health.readings}`);
  check('题型攻略 = 16', health.playbooks === 16, `got ${health.playbooks}`);
  check('综合题训练 = 6', health.essayPrompts === 6, `got ${health.essayPrompts}`);
  check('高分示范 = 4', health.essaySamples === 4, `got ${health.essaySamples}`);
  check('题组 = 17（含每日一练）', health.sets === 17, `got ${health.sets}`);
  check('题目 = 58', health.questions === 58, `got ${health.questions}`);
  check('知识体系考点 = 65', health.syllabusPoints === 65, `got ${health.syllabusPoints}`);
  check('地理图谱主题 = 11', health.atlasFeatures === 11, `got ${health.atlasFeatures}`);
  check('气候类型 = 12', health.atlasClimates === 12, `got ${health.atlasClimates}`);
  check('地貌类型 = 12', health.atlasLandforms === 12, `got ${health.atlasLandforms}`);
  check('研学线路 = 9', health.travelRoutes === 9, `got ${health.travelRoutes}`);
  check('地理传句 = 21', health.quotes === 21, `got ${health.quotes}`);
  check('快答题库 = 60', health.arcade === 60, `got ${health.arcade}`);
  check('考区卷型 = 4', health.regions === 4, `got ${health.regions}`);

  const anon = await req('GET', '/api/today');
  check('未登录返回 401', anon.status === 401);
  const me0 = await req('GET', '/api/auth/me');
  check('未登录 /me 返回默认账号与 4 卷型', !!me0.data?.defaultAccount && me0.data?.regions?.length === 4);

  const login = await req('POST', '/api/auth/login', { username: 'student', password: '123456' });
  check('默认账号登录', login.status === 200 && !!login.data?.user, JSON.stringify(login.data));
  check('登录写入 cookie', cookie.startsWith('geo_token='));
  check('默认卷型新课标卷', login.data?.user?.region === 'xkb');

  const today = await req('GET', '/api/today');
  check('今日四环', today.data?.rings?.length === 4, JSON.stringify(today.data?.rings?.map((r) => r.kind)));
  check('今日四环含地理阅读', today.data?.rings?.some((r) => r.kind === 'reading' && r.title === '地理阅读'));
  check('今日有推荐条目', !!today.data?.todayItem?.id);
  check('今日有推荐阅读', !!today.data?.todayReading?.id);
  check('今日含地理主题总数 11', today.data?.summary?.stagesTotal === 11, JSON.stringify(today.data?.summary?.stagesTotal));
  check('今日含本卷结构', String(today.data?.summary?.structureText || '').includes('选择题'));
  check('今日含气候/地貌/线路统计', today.data?.summary?.climatesTotal === 12 && today.data?.summary?.landformsTotal === 12 && today.data?.summary?.routesTotal === 9);

  const queue = await req('GET', '/api/study/queue?mode=new&limit=5');
  check('新背队列非空', (queue.data?.items?.length || 0) > 0);
  const item = queue.data.items[0].item;
  const rev = await req('POST', `/api/recite/${encodeURIComponent(item.id)}/review`, { rating: 3, responseMs: 1500 });
  check('评分返回记忆状态', rev.status === 200 && rev.data?.memory?.reps === 1, JSON.stringify(rev.data?.memory));
  check('评分获得 XP', rev.data?.xpEarned > 0);
  const rev2 = await req('POST', `/api/recite/${encodeURIComponent(item.id)}/review`, { rating: 1, responseMs: 1200 });
  check('忘记后 10 分钟重排', rev2.data?.result?.intervalLabel === '10 分钟', JSON.stringify(rev2.data?.result?.intervalLabel));
  const detail = await req('GET', `/api/recite/${encodeURIComponent(item.id)}`);
  check('条目详情含四个钩子与主题', !!detail.data?.item?.hooks?.image && !!detail.data?.item?.hooks?.rhyme && !!detail.data?.item?.hooks?.exam && !!detail.data?.item?.stage);

  const meta = await req('GET', '/api/recite/meta');
  check('背记 10 类 + 5 范围', meta.data?.kinds?.length === 10 && meta.data?.eras?.length === 5, JSON.stringify({ k: meta.data?.kinds?.length, e: meta.data?.eras?.length }));
  const earthList = await req('GET', '/api/recite?kind=earth&limit=100');
  check('按地球运动筛选 12 条', earthList.data?.items?.length === 12 && earthList.data.items.every((i) => i.kind === 'earth'), `got ${earthList.data?.items?.length}`);
  check('背记统计 byKind / byEra', !!earthList.data?.counts?.byKind?.earth && !!earthList.data?.counts?.byEra?.['自然地理']);
  const naturalList = await req('GET', `/api/recite?scope=${encodeURIComponent('自然地理')}&limit=100`);
  check('按范围（自然地理）筛选 >= 60 条', (naturalList.data?.total || 0) >= 60 && naturalList.data.items.every((i) => i.era === '自然地理'), `got ${naturalList.data?.total}`);
  const searchList = await req('GET', `/api/recite?q=${encodeURIComponent('喀斯特')}&limit=100`);
  check('搜索关键词命中', (searchList.data?.total || 0) >= 2, `got ${searchList.data?.total}`);

  const atlas = await req('GET', '/api/atlas');
  check('地理图谱：11 主题', atlas.data?.features?.length === 11);
  check('地理图谱：地球运动 4 组', atlas.data?.earth?.length === 4);
  check('地理图谱：气候 12 种', atlas.data?.climates?.length === 12);
  check('地理图谱：三圈环流 + 天气系统', (atlas.data?.circulation?.cells?.length || 0) === 3 && (atlas.data?.circulation?.weather?.length || 0) >= 5);
  check('地理图谱：洋流 >= 10 + 地貌 12 + 分异规律 6', (atlas.data?.currents?.length || 0) >= 10 && atlas.data?.landforms?.length === 12 && atlas.data?.biomes?.length === 6);
  check('地理图谱：中国三级阶梯 + 四大区域 + 两河', atlas.data?.china?.topography?.length === 4 && atlas.data?.china?.regions?.length === 4 && atlas.data?.china?.rivers?.length === 2);
  check('地理图谱：世界 7 大洲 + 区域对照 >= 8 + 视野 6', atlas.data?.world?.length === 7 && (atlas.data?.compare?.length || 0) >= 8 && atlas.data?.visions?.length === 6);
  check('地理图谱：主题覆盖明细 11', atlas.data?.coverage?.details?.length === 11, `got ${atlas.data?.coverage?.details?.length}`);

  const syl = await req('GET', '/api/syllabus');
  check('知识体系 9 模块 + 本卷激活 >= 60 考点', syl.data?.modules?.length === 9 && (syl.data?.summary?.totalActive || 0) >= 60, JSON.stringify({ m: syl.data?.modules?.length, a: syl.data?.summary?.totalActive }));
  check('知识体系含人话解读与证据', syl.data.modules[0].points[0].plain?.length > 5 && typeof syl.data.modules[0].points[0].evidence === 'string');
  check('知识体系含 11 主题覆盖', syl.data?.timeline?.details?.length === 11);
  const allPoints = syl.data.modules.flatMap((m) => m.points);
  check('新课标激活全国卷考点、不激活北京专属', allPoints.find((p) => p.key === 'xkb-exam')?.active === true && allPoints.find((p) => p.key === 'bj-exam')?.active === false);

  const pbs = await req('GET', '/api/playbooks');
  check('题型攻略 16 份', pbs.data?.playbooks?.length === 16, `got ${pbs.data?.playbooks?.length}`);
  check('攻略含本卷适用标记', pbs.data.playbooks.some((p) => p.forRegion === true) && pbs.data.playbooks.some((p) => p.forRegion === false));
  const pb = await req('GET', '/api/playbooks/pb-comp-cause?view=1');
  check('攻略详情含模板与随堂例题', (pb.data?.playbook?.templates?.length || 0) >= 2 && !!pb.data?.playbook?.miniDrill?.q && pb.data?.drillCount > 0);
  const pb404 = await req('GET', '/api/playbooks/not-exist');
  check('不存在攻略 404', pb404.status === 404);

  const readings = await req('GET', '/api/readings');
  check('地理阅读列表 9 篇', readings.data?.readings?.length === 9, `got ${readings.data?.readings?.length}`);
  const rd = await req('GET', '/api/readings/rd-shuijing');
  check('阅读详情隐藏检测答案', rd.data?.reading?.quiz?.length === 3 && rd.data.reading.quiz.every((q) => q.answer === undefined));
  const rsub = await req('POST', '/api/readings/rd-shuijing/submit', { answers: [1, 0, 1], durationMs: 30000 });
  check('阅读提交判分与 XP', rsub.data?.total === 3 && rsub.data?.xpEarned > 0 && Array.isArray(rsub.data?.detail));
  const rd404 = await req('GET', '/api/readings/not-exist');
  check('不存在阅读 404', rd404.status === 404);

  const travel = await req('GET', '/api/travel');
  check('行万里路 9 条线路 + 21 传句', travel.data?.routes?.length === 9 && travel.data?.quotes?.length === 21);
  check('线路含 stops 与 examLinks', (travel.data.routes[0].stops?.length || 0) >= 3 && (travel.data.routes[0].examLinks?.length || 0) >= 3 && travel.data.routes.every((r) => r.highlights.every((h) => typeof h === 'string')));

  const essays = await req('GET', '/api/essays');
  check('综合题工坊 6 题 + 4 篇示范', essays.data?.prompts?.length === 6 && essays.data?.samples?.length === 4);
  const sample = await req('GET', '/api/essays/samples/es-basin');
  check('示范详情含结构拆解与亮点', (sample.data?.sample?.structure?.length || 0) >= 4 && (sample.data?.sample?.highlights?.length || 0) >= 2 && !!sample.data?.prompt);
  const attempt = await req('POST', '/api/essays/samples/es-basin/attempt', { content: '流域治理应坚持整体性思维，统筹上下游、因地制宜。' });
  check('保存综合题练习 + XP', attempt.data?.ok === true && attempt.data?.xpEarned === 10);

  const sets = await req('GET', '/api/practice/sets');
  check('题组列表含每日一练 + 16 专项', sets.data?.sets?.length === 17, `got ${sets.data?.sets?.length}`);
  const daily = await req('GET', '/api/practice/sets/set-daily');
  check('每日一练 10 题', daily.data?.questions?.length === 10, `got ${daily.data?.questions?.length}`);
  const choiceQ = daily.data.questions.find((q) => q.type === 'choice');
  check('客观题隐藏答案', !!choiceQ && choiceQ.answer === undefined);
  const answers = {};
  for (const q of daily.data.questions) answers[q.id] = q.type === 'choice' ? { choice: 1 } : q.type === 'fill' ? { text: '山谷' } : { self: true, text: '作答示例' };
  const sub = await req('POST', '/api/practice/sets/set-daily/submit', { answers, questionIds: daily.data.questions.map((q) => q.id), durationMs: 50000 });
  check('每日一练提交返回明细与解析', sub.data?.total === 10 && sub.data?.detail?.length === 10 && typeof sub.data.detail[0].explain === 'string');
  const bjSet = await req('GET', '/api/practice/sets/pb-bj-pattern');
  check('北京专属专项对新课标账号 404', bjSet.status === 404);
  const xkbSet = await req('GET', '/api/practice/sets/pb-xkb-pattern');
  check('新课标专属专项可访问', xkbSet.status === 200 && xkbSet.data?.questions?.length === 3);

  const plan = await req('GET', '/api/plan');
  check('7 天计划含任务', plan.data?.days?.length === 7 && (plan.data?.todayTasks?.length || 0) >= 3);
  const t0 = plan.data.todayTasks[0];
  const toggled = await req('PUT', `/api/plan/tasks/${t0.id}`, { done: true });
  check('计划任务可勾选', toggled.data?.done === 1);
  const regen = await req('POST', '/api/plan/regenerate', {});
  check('计划可重新生成', regen.data?.days?.length === 7);

  const stats = await req('GET', '/api/stats');
  check('学情六维地理素养', stats.data?.skills?.length === 6 && stats.data.skills.every((s) => typeof s.value === 'number' && typeof s.weight === 'number'));
  const skillKeys = stats.data.skills.map((s) => s.key).join(',');
  check('六维为区域/综合/人地/实践/图表/表达', skillKeys === 'quyu,zonghe,renren,shijian,tubiao,biaoda', skillKeys);
  const weightSum = stats.data.skills.reduce((a, s) => a + s.weight, 0);
  check('素养权重之和为 100', weightSum === 100, `got ${weightSum}`);
  check('预估分 0–100 且有效', stats.data?.estimated > 0 && stats.data.estimated <= 100, `got ${stats.data?.estimated}`);
  check('练习分类含 choice/material/chart/write', ['choice', 'material', 'chart', 'write'].every((k) => k in (stats.data?.practice?.byCategory || {})));
  check('成就 10 项 + 推荐建议', stats.data?.achievements?.length === 10 && (stats.data?.recommendations?.length || 0) > 0);
  check('学情含 11 主题进度', stats.data?.timeline?.details?.length === 11);

  const mem = await req('GET', '/api/memory');
  check('记忆实验室 31 天曲线 + 7 天负载', mem.data?.curves?.length === 31 && mem.data?.forecast?.length === 7);
  const camp = await req('GET', '/api/campaign');
  check('百日作战三大营', camp.data?.phases?.length === 3 && camp.data.phases[0].name.includes('地球'));

  const arc = await req('GET', '/api/arcade/pool?mode=mixed');
  check('地理快答 60 题 / 6 类 / 随机 30', arc.data?.total === 60 && arc.data?.categories?.length === 6 && arc.data?.questions?.length === 30, JSON.stringify({ t: arc.data?.total, c: arc.data?.categories?.length, q: arc.data?.questions?.length }));
  const arcCat = await req('GET', `/api/arcade/pool?mode=${encodeURIComponent('水文地貌')}`);
  check('快答分类筛选', arcCat.data?.questions?.every((q) => q.category === '水文地貌'));
  const rec = await req('POST', '/api/arcade/record', { mode: 'mixed', score: 86, correct: 8, total: 10, durationMs: 45000 });
  check('快答记录与 XP', rec.data?.ok === true && rec.data?.xpEarned > 0);

  // 番茄时钟与陪学宠物（小澜）
  const pet0 = await req('GET', '/api/pet');
  check('宠物初始状态：小澜 / 萌芽小澜', pet0.data?.name === '小澜' && pet0.data?.stage?.index === 0 && pet0.data?.xp === 0 && pet0.data?.stages?.length === 4, JSON.stringify(pet0.data?.stage));
  check('宠物初始台词与情绪', typeof pet0.data?.line === 'string' && pet0.data.line.length > 4 && pet0.data?.mood === 'study');
  const rename = await req('PUT', '/api/pet', { name: '小澜宝' });
  check('宠物可改名', rename.status === 200 && rename.data?.name === '小澜宝');
  const badName = await req('PUT', '/api/pet', { name: '   ' });
  check('宠物改名空值 400', badName.status === 400);
  const focus1 = await req('POST', '/api/pet/focus', { minutes: 25, mode: 'focus', topic: '大气环境' });
  check('专注 25 分钟：成长值 +25 且记入关联主题', focus1.data?.gained === 25 && focus1.data?.pet?.xp === 25 && focus1.data?.pet?.todayMinutes === 25 && focus1.data?.pet?.todaySessions === 1 && focus1.data?.pet?.todayTopics?.[0]?.topic === '大气环境' && String(focus1.data?.message).includes('大气环境'), JSON.stringify(focus1.data?.message));
  const rest1 = await req('POST', '/api/pet/focus', { minutes: 5, mode: 'short' });
  check('小憩不加成长值', rest1.data?.gained === 0 && rest1.data?.pet?.xp === 25);
  const focus2 = await req('POST', '/api/pet/focus', { minutes: 999, mode: 'focus', topic: '不存在的主题' });
  check('专注时长上限 180 分钟并进化到溪流精灵', focus2.data?.gained === 180 && focus2.data?.pet?.xp === 205 && focus2.data?.pet?.stage?.index === 1 && focus2.data?.stageUp === true && focus2.data?.topic === '', JSON.stringify({ g: focus2.data?.gained, x: focus2.data?.pet?.xp, s: focus2.data?.pet?.stage?.index, t: focus2.data?.topic }));
  check('无效主题不记入今日主题', (focus2.data?.pet?.todayTopics || []).length === 1);
  const petUpd = await req('GET', '/api/pet');
  check('宠物累计：专注 2 次 / 205 分钟', petUpd.data?.totalSessions === 2 && petUpd.data?.totalMinutes === 205 && petUpd.data?.level >= 4);

  const exp = await req('GET', '/api/export');
  check('导出含地理应用标识', exp.data?.app === 'gaokao-100-geography' && Array.isArray(exp.data?.itemMemory));
  check('导出包含宠物与专注记录', exp.data?.pet?.xp === 205 && exp.data?.focusSessions?.length === 3);

  const ai = await req('POST', '/api/ai/chat', { messages: [{ role: 'user', content: '你好' }] });
  check('未授权 AI 返回 403 LICENSE_REQUIRED', ai.status === 403 && ai.data?.code === 'LICENSE_REQUIRED', JSON.stringify(ai.data));

  // 注册北京卷用户：卷型适配与数据隔离
  cookie = '';
  const reg = await req('POST', '/api/auth/register', { username: 'bjstudent', password: '123456', displayName: '北京同学', region: 'bj' });
  check('注册北京卷账号', reg.status === 200 && reg.data?.user?.region === 'bj');
  const bjToday = await req('GET', '/api/today');
  check('北京账号数据隔离（无学习记录）', bjToday.data?.summary?.tracked === 0);
  const bjPet = await req('GET', '/api/pet');
  check('北京账号宠物数据隔离', bjPet.data?.xp === 0 && bjPet.data?.name === '小澜' && bjPet.data?.todaySessions === 0);
  const bjDaily = await req('GET', '/api/practice/sets/set-daily');
  check('北京每日一练含北京专属题', (bjDaily.data?.questions || []).some((q) => (q.id || '').startsWith('q-bj-')));
  const bjSyl = await req('GET', '/api/syllabus');
  const bjPoints = bjSyl.data.modules.flatMap((m) => m.points);
  check('北京账号激活北京考点、不激活新课标考点', bjPoints.find((p) => p.key === 'bj-exam')?.active === true && bjPoints.find((p) => p.key === 'xkb-exam')?.active === false);
  const bjPb = await req('GET', '/api/playbooks');
  check('北京账号专属攻略 forRegion', bjPb.data.playbooks.find((p) => p.id === 'pb-bj-pattern')?.forRegion === true && bjPb.data.playbooks.find((p) => p.id === 'pb-xkb-pattern')?.forRegion === false);
  const xkbForBj = await req('GET', '/api/practice/sets/pb-xkb-pattern');
  check('新课标专属专项对北京账号 404', xkbForBj.status === 404);
  const mismatch = await req('PUT', '/api/settings', { region: 'bj', province: 'shandong' });
  check('省份与卷型不匹配返回 400', mismatch.status === 400);
  const switchSh = await req('PUT', '/api/settings', { region: 'sh' });
  check('切换到上海卷', switchSh.status === 200 && switchSh.data?.region === 'sh');
  const shSet = await req('GET', '/api/practice/sets/pb-sh-pattern');
  check('上海专属专项可访问', shSet.status === 200 && shSet.data?.questions?.length === 3);

  const badSettings = await req('PUT', '/api/settings', { daily_minutes: 5 });
  check('设置校验：每日时长过小 400', badSettings.status === 400);
  const badTarget = await req('PUT', '/api/settings', { target_score: 150 });
  check('设置校验：目标分数越界 400', badTarget.status === 400);
  const badRating = await req('POST', `/api/recite/${encodeURIComponent(item.id)}/review`, { rating: 9 });
  check('非法评分 400', badRating.status === 400);
  const noItem = await req('GET', '/api/recite/not-exist');
  check('不存在条目 404', noItem.status === 404);

  check('服务端日志含启动信息', serverLog.includes('高考地理'));
} catch (e) {
  fail += 1;
  console.error('SMOKE ERROR:', e.message);
  console.error(serverLog.slice(-2000));
} finally {
  child.kill();
  await sleep(400);
  for (const f of [DB_FILE, `${DB_FILE}-wal`, `${DB_FILE}-shm`]) { try { fs.unlinkSync(f); } catch { /* ignore */ } }
}

console.log(`\n结果：${pass} 通过 / ${fail} 失败`);
if (fail > 0) process.exit(1);
