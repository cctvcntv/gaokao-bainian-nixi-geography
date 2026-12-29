import { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Target, CheckCircle2, Circle, PlayCircle, Star, BookOpen, Compass, Library, ArrowRight, ScrollText, Sparkles, MapPin, Lock, Map } from 'lucide-react';
import { apiGet, refreshShell } from '../api';
import { Loading, PageHead, Ring, Bar, Badge } from '../components/ui';

const KIND_LABEL: Record<string, string> = { earth: '地球运动', atmos: '大气气候', water: '水体运动', landform: '地貌土壤', biome: '自然整体', human: '人口城市', industry: '产业区位', region: '区域发展', env: '环境安全', method: '方法图表' };
const STATUS_META: Record<string, { label: string; tone: any }> = {
  passed: { label: '已通关', tone: 'green' }, learning: { label: '进行中', tone: 'amber' }, todo: { label: '未开始', tone: 'violet' }, excluded: { label: '非本卷', tone: 'violet' },
};

export default function SyllabusPage() {
  const nav = useNavigate();
  const [data, setData] = useState<any>(null);
  const [err, setErr] = useState('');
  useEffect(() => { apiGet('/api/syllabus').then(setData).catch((e) => setErr(e.message)); }, []);

  if (err) return <div className="card">加载失败：{err}</div>;
  if (!data) return <div className="card"><Loading text="正在按课标与卷型计算考点掌握度…" /></div>;

  const { region, modules, summary, timeline, howTo } = data;
  const stages = timeline?.details || [];

  return (
    <div>
      <PageHead
        title="知识体系"
        sub={`按高考地理课标与你所在卷型（${region.label}）的试卷结构，把地理拆成 9 大模块、65 个可通关的考点：每个考点都有一句人话解读、考频、掌握度与直达练习。掌握度全部来自你的真实学习记录。`}
        actions={<button className="btn btn-primary btn-sm" onClick={() => nav('/study?mode=mixed')}><Sparkles size={15} /> 开始今日学习</button>}
      />

      <div className="rp-hero">
        <Ring value={summary.mastery / 100} size={142} stroke={11} color="#e2c06a" track="rgba(255,255,255,.14)">
          <div>
            <div className="ring-num" style={{ fontSize: 34 }}>{summary.mastery}<small style={{ fontSize: 14 }}>%</small></div>
            <div className="ring-cap">知识体系掌握度</div>
          </div>
        </Ring>
        <div className="rp-hero-main">
          <div className="rp-hero-title">{region.label} · 考点通关 {summary.passed} / {summary.totalActive}</div>
          <div className="rp-hero-sub">本卷结构：{region.structureText}。通关线：考点掌握度 ≥ 80%。用「地理图谱」搭骨架，用「知识体系」查漏补缺。</div>
          <div className="rp-pills">
            <span className="rp-pill"><CheckCircle2 size={13} /> 已通关 {summary.passed}</span>
            <span className="rp-pill"><PlayCircle size={13} /> 进行中 {summary.learning}</span>
            <span className="rp-pill"><Circle size={13} /> 未开始 {summary.todo}</span>
            <span className="rp-pill"><ScrollText size={13} /> 地理主题：已通关 {timeline?.mastered || 0}/{timeline?.total || 12}</span>
            <span className="rp-pill"><MapPin size={13} /> {region.reciteNote}</span>
          </div>
          <div className="hero-cta" style={{ marginTop: 12 }}>
            <button className="btn btn-light btn-sm" onClick={() => nav('/atlas')}><Map size={14} /> 去地理图谱</button>
            <button className="btn btn-outline-light btn-sm" onClick={() => nav('/practice/set-daily')}><Target size={14} /> 本卷组合练题</button>
            <button className="btn btn-outline-light btn-sm" onClick={() => nav('/playbook')}><Compass size={14} /> 题型攻略</button>
          </div>
        </div>
      </div>

      <div className="sy-grid mt-4">
        <div className="card">
          <div className="row between wrap">
            <div>
              <div className="card-title"><ScrollText size={17} /> 地理主题覆盖与掌握</div>
              <div className="card-sub">共 {timeline?.total || 12} 个阶段；已启动 {timeline?.started || 0} 个、已通关 {timeline?.mastered || 0} 个（阶段内 ≥ 50% 背记卡达到“已掌握”即通关）</div>
            </div>
            <button className="btn btn-ghost btn-sm" onClick={() => nav('/atlas')}>看地理图谱 <ArrowRight size={13} /></button>
          </div>
          <div className="mt-2">
            {stages.map((s: any) => (
              <div key={s.stage} className="sy-stage-row">
                <span className="sy-stage-name">{s.stage}</span>
                <span className="sy-stage-range">{s.range}</span>
                <div className="sy-stage-bar"><Bar value={s.total ? s.mastered / s.total : 0} height={7} color={s.done ? 'var(--green)' : s.tracked ? 'var(--coral)' : '#e5dcc6'} /></div>
                <span className="sy-stage-num">{s.mastered}/{s.total} 条</span>
                {s.done ? <CheckCircle2 size={15} color="var(--green)" /> : <Circle size={15} color="var(--line-strong)" />}
              </div>
            ))}
          </div>
          <div className="row mt-3" style={{ gap: 8, flexWrap: 'wrap' }}>
            <button className="btn btn-soft btn-sm" onClick={() => nav('/recite?kind=dynasty')}><Library size={14} /> 背地球运动</button>
            <button className="btn btn-soft btn-sm" onClick={() => nav('/recite?kind=event')}><Library size={14} /> 背中国大事</button>
            <button className="btn btn-soft btn-sm" onClick={() => nav('/recite?kind=world')}><Library size={14} /> 背世界坐标</button>
          </div>
        </div>

        <div className="grid" style={{ gap: 14 }}>
          <div className="card">
            <div className="card-title"><Sparkles size={17} /> 下一步优先攻克</div>
            <div className="card-sub">按「考频高 + 掌握度低」排序，一次只盯 1–3 个考点</div>
            <div className="sy-next">
              {(summary.nextPoints || []).map((p: any, i: number) => (
                <div key={p.id} className="sy-next-item">
                  <span className="sy-next-no">{i + 1}</span>
                  <div className="grow"><b>{p.name}</b><span>{p.plain}</span></div>
                  <span className="sy-next-score">{p.mastery}%</span>
                </div>
              ))}
              {(!summary.nextPoints || summary.nextPoints.length === 0) && <div className="small muted mt-2">本卷考点全部通关，可以去做套卷或帮同学讲题了。</div>}
            </div>
          </div>
          <div className="card card-dark">
            <div className="card-title" style={{ color: '#fff8ec' }}><Target size={16} color="#e2c06a" /> 怎么用这张体系图</div>
            <div className="sy-howto">
              {(howTo || []).map((t: string, i: number) => <div key={i}><span>{i + 1}</span><p>{t}</p></div>)}
            </div>
          </div>
        </div>
      </div>

      {modules.map((m: any) => (
        <div key={m.id} className="card mt-4 sy-module">
          <div className="row between wrap sy-module-head">
            <div>
              <div className="card-title"><Target size={17} /> {m.name} <span className="sy-en">{m.en}</span></div>
              <div className="card-sub">{m.desc}</div>
            </div>
            <div className="sy-module-score">
              <span className="small muted">通关 {m.passed}/{m.activeTotal}</span>
              <div style={{ width: 120 }}><Bar value={m.mastery / 100} height={7} color={m.mastery >= 80 ? 'var(--green)' : 'var(--coral)'} /></div>
              <b>{m.mastery}%</b>
            </div>
          </div>
          <div className="sy-points">
            {m.points.map((p: any) => (
              <div key={p.id} className={`sy-point ${p.status} ${p.active ? '' : 'off'}`}>
                <div className="sy-point-top">
                  <b className="sy-point-name">{p.name}</b>
                  <span className="sy-freq" title={`高考考频 ${p.frequency}/5`}>{Array.from({ length: 5 }, (_, i) => <Star key={i} size={9} fill={i < p.frequency ? '#c08a2e' : 'none'} stroke="#c08a2e" strokeWidth={1.4} />)}</span>
                  {p.active ? <Badge tone={STATUS_META[p.status]?.tone || 'violet'}>{STATUS_META[p.status]?.label || p.status}</Badge> : <Badge tone="violet"><Lock size={10} /> 非本卷</Badge>}
                </div>
                <div className="sy-point-plain">{p.plain}</div>
                <div className="sy-point-bar"><Bar value={p.mastery / 100} height={6} color={p.mastery >= 80 ? 'var(--green)' : p.mastery > 0 ? 'var(--coral)' : '#e5dcc6'} /><span>{p.mastery}%</span></div>
                <div className="sy-point-evidence">{p.evidence}</div>
                {p.active && (
                  <div className="sy-point-links">
                    {(p.playbooks || []).slice(0, 1).map((pid: string) => <button key={pid} className="sy-link" onClick={() => nav(`/playbook/${pid}`)}><Compass size={12} /> 攻略</button>)}
                    {(p.sets || []).slice(0, 1).map((sid: string) => <button key={sid} className="sy-link" onClick={() => nav(`/practice/${sid}`)}><Target size={12} /> 去练</button>)}
                    {(p.reciteKinds || []).slice(0, 1).map((k: string) => <button key={k} className="sy-link" onClick={() => nav(`/recite?kind=${k}`)}><Library size={12} /> 去背{KIND_LABEL[k] || ''}</button>)}
                  </div>
                )}
              </div>
            ))}
          </div>
        </div>
      ))}
    </div>
  );
}
