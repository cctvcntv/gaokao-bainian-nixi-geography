import { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { ResponsiveContainer, BarChart, Bar, XAxis, Tooltip, CartesianGrid, Cell } from 'recharts';
import { BarChart3, Brain, Library, BookOpen, ClipboardCheck, Trophy, Flame, Sparkles, ArrowRight, Target, Award, Clock3, TrendingUp, RefreshCw, Map, CheckCircle2, Circle } from 'lucide-react';
import { apiGet } from '../api';
import { Loading, PageHead, Ring, Bar as MiniBar, Badge } from '../components/ui';

const ACH_ICON: Record<string, any> = { first: Sparkles, recite20: Library, review30: RefreshCw, dynasty10: Trophy, read3: BookOpen, practice3: ClipboardCheck, essay1: Target, arcade10: Award, streak7: Flame, xp300: Brain };

export default function ReportPage() {
  const nav = useNavigate();
  const [data, setData] = useState<any>(null);
  const [err, setErr] = useState('');
  useEffect(() => { apiGet('/api/stats').then(setData).catch((e) => setErr(e.message)); }, []);

  if (err) return <div className="card">加载失败：{err}</div>;
  if (!data) return <div className="card"><Loading text="正在汇总学情画像…" /></div>;

  const chart = (data.daily || []).map((d: any) => ({ ...d, total: d.xp }));
  const maxXp = Math.max(1, ...chart.map((d: any) => d.xp));
  const tl = data.timeline || { total: 12, mastered: 0, started: 0, details: [] };

  return (
    <div>
      <PageHead
        title="学情报告"
        sub={`用数据看进步：按${data.region?.label || '本卷'}结构加权的六维地理素养、记忆保持率、地理主题掌握、地理阅读与练习记录、14 天节奏、薄弱条目与成就。`}
        actions={<div className="row" style={{ gap: 8, flexWrap: 'wrap' }}><button className="btn btn-soft btn-sm" onClick={() => nav('/syllabus')}><Target size={14} /> 知识体系</button><button className="btn btn-primary btn-sm" onClick={() => nav('/tutor?tab=report')}><Sparkles size={15} /> AI 学情建议</button></div>}
      />

      <div className="rp-hero">
        <Ring value={Math.min(1, (data.estimated || 0) / 100)} size={142} stroke={11} color="#e2c06a" track="rgba(255,255,255,.14)">
          <div>
            <div className="ring-num" style={{ fontSize: 34 }}>{data.estimated || '—'}</div>
            <div className="ring-cap">预估分 / 100</div>
          </div>
        </Ring>
        <div className="rp-hero-main">
          <div className="rp-hero-title">{data.estimated ? data.scoreLabel : '完成首次学习后生成学情画像'}</div>
          <div className="rp-hero-sub">目标 {data.targetScore} 分 · 距 {data.examDate} 还有 {data.daysLeft} 天 · 考区：{data.region?.label}（{data.region?.structureText}）。预估分按本卷结构加权估算，仅用于观察趋势，不代表真实高考成绩。</div>
          <div className="rp-pills">
            <span className="rp-pill"><Flame size={13} /> 连续 {data.streakDays} 天（最佳 {data.bestStreak} 天）</span>
            <span className="rp-pill"><Trophy size={13} /> Lv.{data.level} · {data.xp} XP</span>
            <span className="rp-pill"><Brain size={13} /> 平均保持率 {Math.round((data.recite.avgRetention || 0) * 100)}%</span>
            <span className="rp-pill"><Clock3 size={13} /> 本周活跃 {data.weeklyActive} 天</span>
            <span className="rp-pill"><Map size={13} /> 地理主题：通关 {tl.mastered}/{tl.total}</span>
          </div>
        </div>
      </div>

      <div className="rp-stats">
        <div className="rp-stat card">
          <div className="rp-stat-label"><Library size={13} /> 已掌握条目</div>
          <div className="rp-stat-value">{data.recite.mastered}<small>/ {data.recite.total}</small></div>
          <div className="rp-stat-foot">追踪 {data.recite.tracked} · 到期 {data.recite.dueNow}</div>
        </div>
        <div className="rp-stat card">
          <div className="rp-stat-label"><Brain size={13} /> 平均记忆保持率</div>
          <div className="rp-stat-value">{Math.round((data.recite.avgRetention || 0) * 100)}<small>%</small></div>
          <div className="mt-1"><MiniBar value={data.recite.avgRetention || 0} height={6} color="var(--violet)" /></div>
          <div className="rp-stat-foot">低于 90% 即到期复习</div>
        </div>
        <div className="rp-stat card">
          <div className="rp-stat-label"><BookOpen size={13} /> 地理阅读 / 练习</div>
          <div className="rp-stat-value">{data.totals.readingAttempts}<small>篇</small> · {data.totals.practiceAttempts}<small>次</small></div>
          <div className="rp-stat-foot">综合题 {data.totals.essayAttempts} 次 · 地理快答 {data.totals.arcadeSessions} 局</div>
        </div>
        <div className="rp-stat card">
          <div className="rp-stat-label"><TrendingUp size={13} /> 累计 XP</div>
          <div className="rp-stat-value">{data.xp}</div>
          <div className="rp-stat-foot">今日 {data.todayXp} XP · 距下一级 {Math.max(0, data.nextLevelXp - data.xp)}</div>
        </div>
      </div>

      <div className="two-col mt-4">
        <div>
          <div className="card">
            <div className="card-title"><BarChart3 size={17} /> 六维核心素养 <span className="small muted" style={{ fontWeight: 400 }}>· 按{data.region?.label}结构加权</span></div>
            <div className="card-sub">区域认知 / 综合思维 / 人地协调观 / 地理实践力 / 图表判读 / 规范表达——按真实练习与记忆数据计算；右侧为该项在本卷的权重与对应分值</div>
            <div className="rp-skills">
              {(data.skills || []).map((s: any) => (
                <div key={s.key} className="rp-skill">
                  <div className="rp-skill-head"><span>{s.name}<em className="rp-skill-weight">权重 {s.weight ?? '—'}% · 约 {s.fullScore ?? '—'} 分</em></span><b>{s.value}</b></div>
                  <MiniBar value={s.value / 100} height={7} color={s.value >= 80 ? 'var(--green)' : s.value >= 50 ? 'var(--violet)' : 'var(--amber)'} />
                  <div className="rp-skill-detail">{s.detail}</div>
                </div>
              ))}
            </div>
          </div>

          <div className="card mt-4">
            <div className="row between wrap">
              <div>
                <div className="card-title"><TrendingUp size={17} /> 14 天学习节奏</div>
                <div className="card-sub">柱高为当天 XP；稳定的小步前进胜过偶尔的突击</div>
              </div>
              <Badge tone="violet">今日 {data.todayXp} XP</Badge>
            </div>
            <div className="week-chart" style={{ height: 210 }}>
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={chart} margin={{ top: 12, right: 4, left: -24, bottom: 0 }}>
                  <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#ece3cf" />
                  <XAxis dataKey="label" tickLine={false} axisLine={false} tick={{ fontSize: 11, fill: '#7d8078' }} interval={1} />
                  <Tooltip cursor={{ fill: 'rgba(178,58,43,.05)' }} contentStyle={{ borderRadius: 12, border: '1px solid #e2d8c1', fontSize: 12 }} formatter={(v: any) => [`${v} XP`, '当日']} />
                  <Bar dataKey="xp" radius={[6, 6, 0, 0]} maxBarSize={22}>
                    {chart.map((d: any, i: number) => <Cell key={i} fill={d.xp >= maxXp && maxXp > 1 ? '#b23a2b' : d.xp > 0 ? '#3f5a7a' : '#e5dcc6'} />)}
                  </Bar>
                </BarChart>
              </ResponsiveContainer>
            </div>
          </div>

          <div className="card mt-4">
            <div className="row between wrap">
              <div>
                <div className="card-title"><Brain size={17} /> 最需要巩固的条目</div>
                <div className="card-sub">按遗忘次数与稳定性筛出；点击进入背记卡</div>
              </div>
              <button className="link-btn" onClick={() => nav('/study?mode=review')}>去复习 <ArrowRight size={13} /></button>
            </div>
            {data.weakItems.length === 0 ? <div className="small muted mt-3">暂无薄弱条目。开始背记后，这里会显示最需要回炉的内容。</div> : (
              <div className="mt-2">
                {data.weakItems.map((w: any) => (
                  <div key={w.id} className="weak-item" style={{ cursor: 'pointer' }} onClick={() => nav(`/recite/${w.id}`)}>
                    <div className="grow">
                      <div className="row" style={{ gap: 7 }}><span className="strong" style={{ fontSize: 14 }}>{w.title}</span><Badge tone="red">遗忘 {w.progress.lapses} 次</Badge></div>
                      <div className="tiny muted" style={{ marginTop: 1 }}>稳定性 {w.progress.stability} 天 · 难度 {w.progress.difficulty} · 保持率 {Math.round((w.progress.retrievability || 0) * 100)}%</div>
                    </div>
                    <div style={{ width: 46, flex: 'none' }}><MiniBar value={w.progress.retrievability || 0} height={6} color="var(--amber)" /></div>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>

        <div>
          <div className="card">
            <div className="card-title"><Sparkles size={17} /> 下一步建议</div>
            <div className="rp-rec-list">
              {(data.recommendations || []).map((r: any, i: number) => (
                <div key={i} className="rp-rec">
                  <span className={`rp-rec-dot ${r.tone}`} />
                  <div className="grow">
                    <b>{r.title}</b>
                    <p>{r.desc}</p>
                    <button className="btn btn-soft btn-sm mt-1" onClick={() => nav(r.href)}>{r.cta} <ArrowRight size={13} /></button>
                  </div>
                </div>
              ))}
            </div>
          </div>

          <div className="card mt-4">
            <div className="row between wrap">
              <div>
                <div className="card-title"><Map size={17} /> 地理主题掌握</div>
                <div className="card-sub">共 {tl.total} 个阶段 · 已启动 {tl.started} · 已通关 {tl.mastered}（阶段内 ≥ 50% 已掌握即通关）</div>
              </div>
              <button className="btn btn-ghost btn-sm" onClick={() => nav('/atlas')}>去地理图谱 <ArrowRight size={13} /></button>
            </div>
            <div className="mt-2">
              {(tl.details || []).slice(0, 8).map((s: any) => (
                <div key={s.stage} className="sy-stage-row">
                  <span className="sy-stage-name">{s.stage}</span>
                  <div className="sy-stage-bar"><MiniBar value={s.total ? s.mastered / s.total : 0} height={7} color={s.done ? 'var(--green)' : s.tracked ? 'var(--coral)' : '#e5dcc6'} /></div>
                  <span className="sy-stage-num" style={{ width: 52 }}>{s.mastered}/{s.total}</span>
                  {s.done ? <CheckCircle2 size={14} color="var(--green)" /> : <Circle size={14} color="var(--line-strong)" />}
                </div>
              ))}
            </div>
          </div>

          <div className="card mt-4">
            <div className="card-title"><Award size={17} /> 成就墙 <span className="small muted" style={{ fontWeight: 400 }}>· {data.achievements.filter((a: any) => a.unlocked).length}/{data.achievements.length}</span></div>
            <div className="rp-ach">
              {(data.achievements || []).map((a: any) => {
                const Icon = ACH_ICON[a.id] || Award;
                return (
                  <div key={a.id} className={`rp-ach-item ${a.unlocked ? 'on' : ''}`} title={a.desc}>
                    <div className="rp-ach-icon"><Icon size={17} /></div>
                    <b>{a.title}</b><span>{a.desc}</span>
                  </div>
                );
              })}
            </div>
          </div>

          <div className="card mt-4">
            <div className="card-title">最近练习</div>
            <div className="rp-history">
              {data.practiceHistory.length === 0 && data.readingHistory.length === 0 && <div className="small muted">还没有地理阅读或练习记录。</div>}
              {data.practiceHistory.slice(0, 5).map((h: any) => (
                <div key={`p${h.id}`} className="rp-history-row"><ClipboardCheck size={13} color="var(--teal)" /><span className="grow">{h.title}</span><span className="strong">{h.score}/{h.total}</span><span className="muted">{String(h.createdAt || '').slice(5, 10)}</span></div>
              ))}
              {data.readingHistory.slice(0, 5).map((h: any) => (
                <div key={`r${h.id}`} className="rp-history-row"><BookOpen size={13} color="var(--blue)" /><span className="grow">地理阅读 · {h.title}</span><span className="strong">{h.score}/{h.total}</span><span className="muted">{String(h.finishedAt || '').slice(5, 10)}</span></div>
              ))}
            </div>
            <button className="btn btn-ghost btn-sm mt-2" onClick={() => nav('/practice/set-daily')}>去练一组 <ArrowRight size={13} /></button>
          </div>
        </div>
      </div>
    </div>
  );
}
