import { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { BookOpen, Clock3, ListChecks, ArrowRight, Sparkles, Eye, PenLine, MessageSquareQuote, Quote, Volume2, Compass } from 'lucide-react';
import { apiGet, speakText } from '../api';
import { Loading, PageHead, Badge, useToast } from '../components/ui';

const CATS = ['全部', '地球探索', '大气与水', '地貌奇观', '人地关系', '方法实践'];
const METHODS = [
  { icon: Eye, title: '先看背景', desc: '知道这段文字/这篇文章要回答什么地理问题' },
  { icon: BookOpen, title: '通读文本', desc: '不急着看释义，先抓地理现象、数据与因果词' },
  { icon: MessageSquareQuote, title: '读名师解读', desc: '看特级教师如何把文字对应到原理与答题模板' },
  { icon: ListChecks, title: '做检测与思考', desc: '3 道检测题 + 2 道思考题，检验是否真读懂' },
];

function Cover({ r, big = false }: { r: any; big?: boolean }) {
  const pal = r.palette || ['#0b1a24', '#1f6fa8', '#ffd166'];
  return (
    <div className={`reading-cover ${big ? 'big' : ''}`} style={{ background: `linear-gradient(150deg, ${pal[0]}, #030c14)` }}>
      <div className="rc-orb" style={{ background: `radial-gradient(circle at 35% 35%, ${pal[1]}, transparent 70%)` }} />
      <div className="rc-ring" style={{ borderColor: pal[2] }} />
      <div className="rc-line" style={{ background: pal[1] }} />
      <div className="rc-glyph" style={{ color: pal[2] }}>{String(r.title || '地').slice(0, 1)}</div>
    </div>
  );
}

export default function ReadingListPage() {
  const nav = useNavigate();
  const toast = useToast();
  const [data, setData] = useState<any>(null);
  const [quotesData, setQuotesData] = useState<any>(null);
  const [tab, setTab] = useState<'reading' | 'quotes'>('reading');
  const [cat, setCat] = useState('全部');
  const [err, setErr] = useState('');
  useEffect(() => {
    apiGet('/api/readings').then(setData).catch((e) => setErr(e.message));
    apiGet('/api/travel').then(setQuotesData).catch(() => {});
  }, []);

  if (err) return <div className="card">加载失败：{err}</div>;
  if (!data) return <div className="card"><Loading text="正在整理今日地理书单…" /></div>;
  const list = (data.readings || []).filter((r: any) => cat === '全部' || r.category === cat);
  const unread = list.find((r: any) => r.attempts === 0) || list[0];
  const quotes: any[] = quotesData?.quotes || [];

  return (
    <div>
      <PageHead
        title="地理阅读"
        sub="精心选择：地球探索、大气与水、地貌奇观、人地关系、方法实践。每篇配背景、释义、名师解读与检测题；另有 21 条「地理传句」，把古诗谚语读成地理原理。"
        actions={<button className="btn btn-ghost btn-sm" onClick={() => nav('/travel')}><Compass size={15} /> 行万里路</button>}
      />

      <div className="chip-row" style={{ marginBottom: 14 }}>
        <button className={`chip chip-btn ${tab === 'reading' ? 'chip-active' : ''}`} onClick={() => setTab('reading')}><BookOpen size={13} style={{ verticalAlign: -2, marginRight: 4 }} />拓展阅读 {data.total} 篇</button>
        <button className={`chip chip-btn ${tab === 'quotes' ? 'chip-active' : ''}`} onClick={() => setTab('quotes')}><Quote size={13} style={{ verticalAlign: -2, marginRight: 4 }} />地理传句 {quotes.length} 条</button>
      </div>

      {tab === 'reading' && (
        <>
          <div className="reading-method">
            {METHODS.map((m, i) => (
              <div key={m.title} className="reading-method-item">
                <div className="rm-icon"><m.icon size={17} /></div>
                <div><div className="rm-title"><span>0{i + 1}</span>{m.title}</div><div className="rm-desc">{m.desc}</div></div>
              </div>
            ))}
          </div>

          {unread && (
            <div className="reading-rec mt-4" style={{ cursor: 'pointer' }} onClick={() => nav(`/reading/${unread.id}`)}>
              <div className="reading-rec-cover"><Cover r={unread} big /></div>
              <div className="reading-rec-body">
                <div className="row" style={{ gap: 6, flexWrap: 'wrap' }}>
                  <Badge tone="coral">今日推荐</Badge>
                  <Badge tone="violet">{unread.category}</Badge>
                  {(unread.tags || []).slice(0, 2).map((t: string) => <span key={t} className="chip">{t}</span>)}
                </div>
                <div className="reading-rec-title">{unread.title}</div>
                <div className="reading-rec-zh">{unread.author} · {unread.subtitle}</div>
                <div className="reading-rec-lead">{unread.lead}</div>
                <div className="reading-rec-meta">
                  <span><Clock3 size={13} /> 约 {unread.minutes} 分钟</span>
                  <span><ListChecks size={13} /> {unread.quizCount} 道检测题</span>
                  {unread.best !== null && <span>最好成绩 {unread.best}%</span>}
                </div>
                <div className="row mt-3" style={{ gap: 8, flexWrap: 'wrap' }}>
                  <button className="btn btn-light btn-sm" onClick={(e) => { e.stopPropagation(); nav(`/reading/${unread.id}`); }}>开始阅读 <ArrowRight size={14} /></button>
                  {unread.attempts > 0 && <span className="tiny" style={{ color: 'rgba(248,244,236,.6)', alignSelf: 'center' }}>已读 {unread.attempts} 次</span>}
                </div>
              </div>
            </div>
          )}

          <div className="row between wrap mt-4" style={{ gap: 10 }}>
            <div className="chip-row">
              {CATS.map((c) => (
                <button key={c} className={`chip chip-btn ${cat === c ? 'chip-active' : ''}`} onClick={() => setCat(c)}>{c}</button>
              ))}
            </div>
            <span className="small muted"><Sparkles size={13} style={{ verticalAlign: -2 }} /> 共 {data.total} 篇 · 已读 {data.readings.filter((r: any) => r.attempts > 0).length} 篇</span>
          </div>

          <div className="reading-grid mt-3">
            {list.map((r: any) => (
              <button key={r.id} className="reading-card" onClick={() => nav(`/reading/${r.id}`)}>
                <div className="reading-card-cover"><Cover r={r} /></div>
                <div className="reading-card-body">
                  <div className="row" style={{ gap: 6, flexWrap: 'wrap' }}>
                    <Badge tone="violet">{r.category}</Badge>
                    {(r.tags || []).slice(0, 1).map((t: string) => <Badge key={t}>{t}</Badge>)}
                    {r.attempts === 0 ? <Badge tone="amber">未读</Badge> : <Badge tone="green">已读 {r.best}%</Badge>}
                  </div>
                  <div className="reading-card-title">{r.title}</div>
                  <div className="reading-card-zh">{r.author} · {r.subtitle}</div>
                  <div className="reading-card-sub">{r.lead}</div>
                  <div className="reading-card-meta">
                    <span><Clock3 size={12} /> {r.minutes} 分钟</span>
                    <span><ListChecks size={12} /> {r.quizCount} 题</span>
                    {r.attempts > 0 && <span><PenLine size={12} /> 已读 {r.attempts} 次</span>}
                  </div>
                </div>
              </button>
            ))}
          </div>
        </>
      )}

      {tab === 'quotes' && (
        <>
          <div className="card card-soft" style={{ marginBottom: 14 }}>
            <div className="small" style={{ lineHeight: 1.85, color: 'var(--ink-2)' }}>
              <b>地理传句：</b>古诗词与农谚里藏着大量地理原理——一首“人间四月芳菲尽，山寺桃花始盛开”就是垂直分异的活标本。读一句诗，想一个原理，记一个考点；点“朗读”可以听一遍。
            </div>
          </div>
          <div className="quote-grid">
            {quotes.map((q: any) => (
              <div key={q.id} className="quote-card">
                <div className="quote-text">{q.text}</div>
                <div className="quote-author">—— {q.author}《{q.source}》</div>
                <span className="quote-theme">{q.theme}</span>
                <div className="quote-explain">{q.explain}</div>
                <div className="quote-link">考点链接：{q.link}</div>
                <div className="quote-card-tools">
                  <button className="btn btn-soft btn-sm" onClick={() => { const ok = speakText(`${q.text}。${q.explain}`); if (!ok) toast('当前浏览器不支持语音朗读'); }}><Volume2 size={13} /> 朗读</button>
                  <button className="btn btn-ghost btn-sm" onClick={() => { nav(`/recite?kind=biome`); }}>去背自然地理 <ArrowRight size={13} /></button>
                </div>
              </div>
            ))}
          </div>
        </>
      )}
    </div>
  );
}
