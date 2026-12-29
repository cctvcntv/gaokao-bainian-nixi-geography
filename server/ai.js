// DeepSeek（OpenAI 兼容）接入：授权读取、流式对话、JSON 生成、地理学习提示词
import { getLicenseStatus } from './licenseService.js';
import { LICENSE_REQUIRED_MESSAGE } from './license.js';

export function llmBaseUrl() { return (process.env.DEEPSEEK_BASE_URL || 'https://api.deepseek.com').replace(/\/$/, ''); }
export function getLlmConfig() {
  const st = getLicenseStatus();
  return { provider: 'deepseek', baseUrl: llmBaseUrl(), model: 'deepseek-chat', apiKey: st.active ? st.apiKey : '' };
}
function endpoint(baseUrl) { return baseUrl.endsWith('/chat/completions') ? baseUrl : `${baseUrl}/chat/completions`; }

async function chatWithConfig(cfg, messages, { json = false, maxTokens = 3000, temperature = 0.4, timeoutMs = 120000 } = {}) {
  if (!cfg.apiKey) throw new Error(`尚未授权：${LICENSE_REQUIRED_MESSAGE}`);
  const ctrl = new AbortController();
  const timer = setTimeout(() => ctrl.abort(), timeoutMs);
  try {
    const body = { model: cfg.model, messages, temperature, max_tokens: maxTokens, stream: false };
    if (json) body.response_format = { type: 'json_object' };
    const r = await fetch(endpoint(cfg.baseUrl), { method: 'POST', headers: { 'content-type': 'application/json', authorization: `Bearer ${cfg.apiKey}` }, body: JSON.stringify(body), signal: ctrl.signal });
    if (!r.ok) { const t = await r.text().catch(() => ''); throw new Error(`大模型接口返回 ${r.status}：${t.slice(0, 200)}`); }
    const j = await r.json();
    return j.choices?.[0]?.message?.content ?? '';
  } finally { clearTimeout(timer); }
}
export async function llmChat(messages, opts = {}) { return chatWithConfig(getLlmConfig(), messages, opts); }

export function parseJsonLoose(text) {
  let t = String(text || '').trim().replace(/^```(?:json)?/i, '').replace(/```$/, '').trim();
  try { return JSON.parse(t); } catch { /* continue */ }
  const s = t.indexOf('{'); const e = t.lastIndexOf('}');
  const body = s >= 0 && e > s ? t.slice(s, e + 1) : t;
  try { return JSON.parse(body); } catch { /* continue */ }
  try { return JSON.parse(body.replace(/\\(?!["\\/bfnrtu])/g, '\\\\')); } catch { /* continue */ }
  throw new Error('大模型返回的不是合法 JSON');
}
export async function llmJson(messages, opts = {}) { return parseJsonLoose(await llmChat(messages, { ...opts, json: true })); }

export async function llmStream(res, messages, { maxTokens = 2048, temperature = 0.5 } = {}) {
  const cfg = getLlmConfig();
  res.writeHead(200, { 'content-type': 'text/event-stream; charset=utf-8', 'cache-control': 'no-cache, no-transform', connection: 'keep-alive', 'x-accel-buffering': 'no' });
  const send = (obj) => res.write(`data: ${JSON.stringify(obj)}\n\n`);
  if (!cfg.apiKey) { send({ error: LICENSE_REQUIRED_MESSAGE, code: 'LICENSE_REQUIRED' }); res.write('data: [DONE]\n\n'); res.end(); return; }
  const ctrl = new AbortController();
  res.on('close', () => ctrl.abort());
  try {
    const r = await fetch(endpoint(cfg.baseUrl), { method: 'POST', headers: { 'content-type': 'application/json', authorization: `Bearer ${cfg.apiKey}` }, body: JSON.stringify({ model: cfg.model, messages, temperature, max_tokens: maxTokens, stream: true }), signal: ctrl.signal });
    if (!r.ok || !r.body) { const t = await r.text().catch(() => ''); send({ error: `大模型接口返回 ${r.status}：${t.slice(0, 200)}` }); res.write('data: [DONE]\n\n'); res.end(); return; }
    const reader = r.body.getReader(); const decoder = new TextDecoder('utf-8'); let buf = '';
    while (true) {
      const { done, value } = await reader.read(); if (done) break;
      buf += decoder.decode(value, { stream: true });
      const lines = buf.split('\n'); buf = lines.pop() || '';
      for (const line of lines) {
        const s = line.trim(); if (!s.startsWith('data:')) continue;
        const payload = s.slice(5).trim(); if (payload === '[DONE]') continue;
        try { const j = JSON.parse(payload); const delta = j.choices?.[0]?.delta?.content; if (delta) send({ delta }); } catch { /* 忽略心跳 */ }
      }
    }
    res.write('data: [DONE]\n\n'); res.end();
  } catch (e) {
    if (!ctrl.signal.aborted) send({ error: e.message || '流式请求失败' });
    res.write('data: [DONE]\n\n'); res.end();
  }
}

export async function testConnectionWithKey(apiKey) {
  const cfg = { provider: 'deepseek', baseUrl: llmBaseUrl(), model: 'deepseek-chat', apiKey: String(apiKey || '').trim() };
  const started = Date.now();
  const text = await chatWithConfig(cfg, [{ role: 'user', content: '只回复四个字：连接成功' }], { maxTokens: 16, temperature: 0, timeoutMs: 30000 });
  return { ok: true, reply: text.trim(), latencyMs: Date.now() - started, model: cfg.model };
}
export async function testConnection() {
  const cfg = getLlmConfig(); const started = Date.now();
  const text = await chatWithConfig(cfg, [{ role: 'user', content: '只回复四个字：连接成功' }], { maxTokens: 16, temperature: 0, timeoutMs: 30000 });
  return { ok: true, reply: text.trim(), latencyMs: Date.now() - started, model: cfg.model };
}

/* ============================== 提示词（地理） ============================== */
export function systemAssistant(region = '新课标卷') {
  const regionNote = {
    '北京卷': '北京卷（自主命题）：选择题 15 题 45 分 + 非选择题 55 分，重长材料阅读、图文互证与开放性探究/建议，答案强调“论从材料出”。',
    '天津卷': '天津卷（自主命题）：选择题 15 题 45 分 + 非选择题 55 分，常以新情境、新材料切入，多小问层层递进，落点仍在主干知识。',
    '上海卷': '上海卷（自主命题）：选择题约 40 分 + 综合分析题约 60 分，重综合思维、辩证评价与时事地理，常要求概括—分析—评价—建议。',
    '新课标卷': '新课标卷（全国卷）：选择题 16 题 48 分 + 非选择题 3 题 52 分，常以真实区域情境设问，小问层层递进，重过程、成因与综合思维。',
  }[region] || '新课标卷（全国卷）：选择题 16 题 48 分 + 非选择题 3 题 52 分。';
  return {
    role: 'system',
    content: `你是「百日逆袭·高考地理」的 AI 助教，兼具高考地理命题研究专家、特级教师与学习心理学者的视角，精通自然地理、人文地理、区域地理与资源环境安全，熟悉区域认知、综合思维、人地协调观与地理实践力四大核心素养。学生多为中国高三学生。回答要求：
1. 中文讲解，准确、具体、分步，避免空话套话；用 Markdown 小标题与列表。
2. 先方法后答案：学生只问答案时，先用 1–2 个问题引导思考，再给完整解释；地理事实、数据、区域特征必须准确，不确定的年份或数据不要编造。
3. 讲选择题：先读图（图名、坐标、图例、单位）抓信息，再回题干圈限定词，逐项说明陷阱（概念偷换/以偏概全/因果倒置/绝对化/时空错位/无中生有）；讲综合题：先定题型（特征/原因/影响/措施/过程/比较），再按“自然+人文+材料证据”分点作答；讲过程题：按时间链“起点→环节→结果”不跳步。
4. 语气温和而有力量，结尾给一句具体、真诚的下一步建议（不超过 25 字）。
5. 当前学生的考区与卷型：${regionNote}
当前日期：${new Date().toLocaleDateString('zh-CN')}。`,
  };
}

export function promptExplainQuestion(p) {
  const opts = Array.isArray(p.options) && p.options.length
    ? `\n选项：\n${p.options.map((o, i) => `${'ABCDEFG'[i] || i}. ${o}`).join('\n')}`
    : '';
  const ans = (typeof p.answer === 'number' && Array.isArray(p.options) && p.options.length)
    ? `${'ABCDEFG'[p.answer]}: ${p.options[p.answer] ?? ''}`
    : (p.answerText || p.answer || '（见参考答案）');
  const userAns = typeof p.userAnswer === 'number' && p.userAnswer >= 0
    ? `${'ABCDEFG'[p.userAnswer]}: ${p.options?.[p.userAnswer] ?? ''}`
    : (p.userText || '（未作答或主观题自评）');
  return [
    { role: 'system', content: '你是高考地理命题与阅卷专家，擅长把题目讲成可迁移的解题方法。输出用 Markdown，中文讲解；地理事实、区域特征、数据必须准确，不要编造高考真题年份或出处。' },
    {
      role: 'user',
      content: `请讲解下面这道高考地理题（题型：${p.kindLabel || p.section || '综合'}；考点：${p.tags || p.skill || '综合'}）。\n\n【题干/材料】\n${String(p.stem || '').slice(0, 2500)}${opts}\n\n【参考答案】${String(ans).slice(0, 1200)}\n【学生作答】${String(userAns).slice(0, 800)}\n【已有解析】${String(p.explain || '').slice(0, 1200)}\n【对应答题模板】${String(p.template || '（无）').slice(0, 400)}\n\n请严格按以下 5 个二级标题输出（用 “## 1. 读图定位与题眼” 这种标题开头），总长 450–650 字：\n## 1. 读图定位与题眼\n这道题考什么区域、什么地理过程或区位，题眼/限定词在哪（2–3 句）。\n## 2. 回到图文找依据\n指出图中的关键信息（极值、趋势、分布、坐标单位）与材料关键句，说明正确答案为何成立；综合题给出分点要点。\n## 3. 错项/失分点为什么错\n选择题逐项说明陷阱类型（概念偷换/以偏概全/因果倒置/绝对化/时空错位等）；主观题说明常见失分点（脱离材料、维度不全、只描述不解释、术语错误）。\n## 4. 同类题方法（模板）\n给 2–3 步可照做的步骤或可直接套用的答题句式，配一个简短例子。\n## 5. 一句话带走 + 下一步\n一句可迁移的总结，再给一句具体、不空洞的下一步练习建议。`,
    },
  ];
}

export function promptExplainRecite(p) {
  return [
    { role: 'system', content: '你是高考地理记忆与教学专家，擅长把地理原理、区域特征、答题模板讲成“有画面、有故事、有口诀、有考点”的记忆卡。输出用 Markdown，中文讲解；地理事实必须准确，联想部分要说明是联想。' },
    {
      role: 'user',
      content: `请为这条高考地理背记内容生成一份更鲜活的助记讲解。\n类型：${p.kindLabel || p.kind || '地理'}；标题：${p.title || ''}\n正面（要记的内容）：${p.front || ''}\n来源/坐标：${p.source || '—'}\n提示语：${p.prompt || '—'}\n答案：${p.answer || '—'}\n已有钩子（可参考、不要照抄）：画面=${p.image || '—'}；故事=${p.story || '—'}；口诀=${p.rhyme || '—'}；考点=${p.exam || '—'}\n\n请按以下结构输出（总长 380–550 字）：\n## 1. 一眼记住\n用一句有画面感的中文说清核心原理/核心结论。\n## 2. 记忆钩子\n给出一个具体、有冲击力的画面联想，以及一个口诀或因果链（地理事实要准确；若为联想请注明“联想”）。\n## 3. 考点与易错\n指出高考怎么考、最容易混的概念/分布/数值（写清正确表述）。\n## 4. 迁移运用\n给一个高考选择题或综合题的运用示例（怎么用这条知识解题）。\n## 5. 一句话带走\n一句可直接背的总结。`,
    },
  ];
}

export function promptEssayReview(p) {
  return [
    { role: 'system', content: '你是高考地理阅卷专家与综合题/开放性论述题教练，熟悉综合题“按点给分、维度全面、术语规范”和开放性试题“观点明确、论据充分、逻辑清晰”的评分要求。擅长给出真诚、具体、可操作的升格建议。输出用 Markdown，中文。' },
    {
      role: 'user',
      content: `请点评下面这篇学生地理综合题/开放性论述作答。\n【题目/任务】${String(p.promptText || '（未提供题目，按地理综合题点评）').slice(0, 800)}\n【学生作答】\n${String(p.essay || '').slice(0, 4500)}\n\n请按以下结构输出（总长 500–750 字）：\n## 1. 总体评价\n给出估计得分区间（如 12 分制 9–10 分），并用 2–3 句说明理由（先肯定，再指出最关键的提升点）。\n## 2. 亮点\n具体引用原文 2 处，说明好在哪里（维度全面、材料结合、术语规范、逻辑清晰、辩证分析等）。\n## 3. 主要问题\n列 2–3 条，每条“问题 + 原文证据 + 修改方向”（常见问题：漏维度、只描述不分析、脱离材料、因果跳步、术语错误、要点重复）。\n## 4. 升格示范\n重写其中一段（180–260 字）的标准答案式表述，体现分点、术语与材料结合，并说明改了什么。\n## 5. 下一步\n给 2 条具体可执行的小任务（如补一个自然维度、练一类过程链、回背对应模板）。`,
    },
  ];
}

export function promptReportAdvice(stats, prefs) {
  const weakKinds = Object.entries(stats.recite.byKind || {}).map(([k, v]) => ({ k, v })).filter((x) => x.v.tracked > 0).sort((a, b) => (a.v.mastered / Math.max(1, a.v.total)) - (b.v.mastered / Math.max(1, b.v.total))).slice(0, 2)
    .map((x) => `${x.k}(${x.v.mastered}/${x.v.total})`).join('、');
  const weakItems = stats.weakItems.slice(0, 5).map((w) => `${w.title || w.front}`).join('、') || '暂无';
  const cat = stats.practice.byCategory || {};
  const pct = (x) => (x && typeof x.acc === 'number' ? Math.round(x.acc * 100) : '—');
  return [
    { role: 'system', content: '你是懂高考地理命题、记忆心理学与学习科学的备考教练。建议必须具体、可执行、不空洞，用 Markdown，总长 380–520 字。' },
    {
      role: 'user',
      content: `学生数据（来自本系统真实记录）：\n- 考区/卷型：${stats.region?.label || prefs.region || '新课标卷'}（${stats.region?.structureText || ''}）；系统按该卷结构加权估算。\n- 距高考 ${stats.daysLeft} 天；目标 ${prefs.target_score || stats.targetScore} 分；系统预估 ${stats.estimated || '暂无'}/100（${stats.scoreLabel}）。\n- 已掌握 ${stats.recite.mastered} 条，追踪 ${stats.recite.tracked} 条，平均保持率 ${Math.round(stats.recite.avgRetention * 100)}%，当前到期 ${stats.recite.dueNow} 条。\n- 地理主题（图谱）阶段：已启动 ${stats.timeline?.started ?? 0}/${stats.timeline?.total ?? 0} 个主题，通关 ${stats.timeline?.mastered ?? 0} 个主题。\n- 连续学习 ${stats.streakDays} 天；拓展阅读 ${stats.totals.readingAttempts} 篇；练习 ${stats.totals.practiceAttempts} 次；综合题工坊 ${stats.totals.essayAttempts} 次；地理快答 ${stats.totals.arcadeSessions} 局。\n- 最薄弱模块：${weakKinds || '暂无'}；薄弱条目：${weakItems}。\n- 六维地理素养（权重随卷型）：${stats.skills.map((s) => `${s.name}${s.value}（权重${s.weight ?? '—'}%）`).join(' / ')}。\n- 专项正确率：选择 ${pct(cat.choice)}% / 综合 ${pct(cat.material)}% / 图表 ${pct(cat.chart)}% / 论述 ${pct(cat.write)}%。\n\n请输出（建议必须贴合该卷型结构与分值，如北京卷长材料探究、天津卷新情境、上海卷综合分析、新课标卷真实情境小问递进）：\n1. **一句话诊断**：当前最该补的短板是什么，为什么。\n2. **未来 7 天每天 30–45 分钟的安排**：按天给 3 个具体动作（复习多少条、背多少新内容、阅读/练题/综合题怎么配），并说明如何根据到期量调整。\n3. **本周三个避坑提醒**：结合数据，不要泛泛而谈。\n4. **给学习者的一句鼓励**：具体、真诚，不喊口号。`,
    },
  ];
}
