import { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Plane, MapPin, CalendarDays, Gauge, ArrowLeft, ArrowRight, Lightbulb, Compass } from 'lucide-react';
import { apiGet } from '../api';
import { Loading, PageHead, Badge } from '../components/ui';
import ReciteArt from '../components/ReciteArt';

export default function TravelPage() {
  const nav = useNavigate();
  const [data, setData] = useState<any>(null);
  const [err, setErr] = useState('');
  const [activeId, setActiveId] = useState('');
  useEffect(() => { apiGet('/api/travel').then(setData).catch((e) => setErr(e.message)); }, []);

  if (err) return <div className="card">加载失败：{err}</div>;
  if (!data) return <div className="card"><Loading text="正在规划地理研学路线…" /></div>;
  const routes: any[] = data.routes || [];
  const active = routes.find((r) => r.id === activeId) || null;
  const hero = active || routes[0];

  return (
    <div>
      <PageHead
        title="行万里路"
        sub="地理不仅在课本里，也在山河湖海之间。9 条研学线路，把地貌、气候、水文与人文装进一次旅行：先看“地理看点”，再想“高考怎么考”，最后读“出行贴士”。"
        actions={<button className="btn btn-ghost btn-sm" onClick={() => nav('/atlas')}><Compass size={15} /> 回地理图谱</button>}
      />

      {hero && (
        <div className="travel-hero">
          <ReciteArt scene={hero.scene} palette={hero.palette} showCaption={false} rounded={false} compact />
          <div className="travel-hero-mask" />
          <div className="travel-hero-body">
            <div className="travel-hero-kicker"><Plane size={12} style={{ verticalAlign: -1, marginRight: 5 }} /> 地理研学 · {hero.theme}</div>
            <div className="travel-hero-title">{hero.name}</div>
            <div className="travel-hero-tagline">{hero.tagline}</div>
            <div className="travel-hero-meta">
              <span><MapPin size={12} style={{ verticalAlign: -2, marginRight: 4 }} />{hero.region}</span>
              <span><CalendarDays size={12} style={{ verticalAlign: -2, marginRight: 4 }} />{hero.days} · 最佳 {hero.season}</span>
              <span><Gauge size={12} style={{ verticalAlign: -2, marginRight: 4 }} />{hero.difficulty}</span>
            </div>
          </div>
        </div>
      )}

      {active && (
        <div className="travel-detail mt-4">
          <div className="travel-detail-head">
            <div>
              <div className="row" style={{ gap: 8, flexWrap: 'wrap', marginBottom: 6 }}>
                <Badge tone="coral">正在查看</Badge>
                <Badge tone="violet">{active.theme}</Badge>
              </div>
              <div className="travel-detail-title">{active.name}</div>
              <div className="small" style={{ color: 'var(--teal)', fontWeight: 600, marginTop: 4 }}>{active.region} · {active.days} · 最佳季节 {active.season}</div>
            </div>
            <button className="btn btn-ghost btn-sm" onClick={() => setActiveId('')}><ArrowLeft size={14} /> 收起路线详情</button>
          </div>
          <div className="small" style={{ lineHeight: 1.9, color: 'var(--ink-2)', marginBottom: 14 }}>{active.intro}</div>
          <div className="two-col" style={{ alignItems: 'start' }}>
            <div>
              <div className="card-title" style={{ fontSize: 15, marginBottom: 10 }}>沿线地理看点与考点</div>
              {(active.stops || []).map((s: any, i: number) => (
                <div key={i} className="travel-stop">
                  <div className="travel-stop-name">{i + 1}. {s.name}<span className="travel-stop-geo">{s.geo}</span></div>
                  <div className="travel-stop-point">{s.point}</div>
                  <span className="travel-stop-exam">高考链接：{s.exam}</span>
                </div>
              ))}
              <div className="card-title" style={{ fontSize: 15, margin: '4px 0 10px' }}><Lightbulb size={15} style={{ verticalAlign: -2 }} /> 这条线能把哪些知识“串起来”</div>
              <div className="chip-row" style={{ marginBottom: 12 }}>{(active.examLinks || []).map((x: string) => <span key={x} className="chip">{x}</span>)}</div>
            </div>
            <div className="grid" style={{ gap: 14 }}>
              <div className="card card-soft" style={{ boxShadow: 'none' }}>
                <div className="card-title" style={{ fontSize: 15 }}>路线亮点</div>
                <ul style={{ margin: '8px 0 0', paddingLeft: 18 }}>
                  {(active.highlights || []).map((h: string, i: number) => <li key={i} style={{ fontSize: 13.4, lineHeight: 1.85, color: 'var(--ink-2)' }}>{h}</li>)}
                </ul>
              </div>
              <div className="travel-tips">
                <div className="strong" style={{ fontSize: 14, marginBottom: 6 }}>出行贴士与安全提醒</div>
                <ul style={{ margin: 0, paddingLeft: 18 }}>
                  {(active.tips || []).map((t: string, i: number) => <li key={i}>{t}</li>)}
                </ul>
              </div>
              <div className="row" style={{ gap: 8, flexWrap: 'wrap' }}>
                <button className="btn btn-primary btn-sm" onClick={() => nav('/playbook/pb-comp-process')}>去看过程推导模板 <ArrowRight size={14} /></button>
                <button className="btn btn-ghost btn-sm" onClick={() => nav('/reading/rd-xuxiake')}>读徐霞客游记</button>
              </div>
            </div>
          </div>
        </div>
      )}

      <div className="card-title mt-4" style={{ marginBottom: 10 }}>精选研学线路 <span className="small muted" style={{ fontWeight: 400 }}>· 点击卡片查看沿线地理看点与高考链接</span></div>
      <div className="travel-grid">
        {routes.map((r: any) => (
          <button key={r.id} className={`travel-card ${activeId === r.id ? 'active' : ''}`} onClick={() => { setActiveId(activeId === r.id ? '' : r.id); window.scrollTo({ top: 180, behavior: 'smooth' }); }}>
            <div className="travel-card-art">
              <span className="travel-card-badge">{r.days} · {r.season}</span>
              <ReciteArt scene={r.scene} palette={r.palette} caption={r.tagline} glyph={r.name.slice(0, 1)} compact />
            </div>
            <div className="travel-card-body">
              <div className="travel-card-title">{r.name}</div>
              <div className="travel-card-region">{r.region} · {r.theme}</div>
              <div className="travel-card-intro">{r.tagline}</div>
              <div className="travel-card-tags">{(r.highlights || []).slice(0, 3).map((h: string, i: number) => <span key={i}>{h.slice(0, 14)}</span>)}</div>
            </div>
          </button>
        ))}
      </div>

      <div className="card card-soft mt-4">
        <div className="row between wrap" style={{ gap: 10 }}>
          <div>
            <div className="card-title"><MapPin size={16} /> 把旅行变成地理作业</div>
            <div className="small muted" style={{ marginTop: 4, lineHeight: 1.8 }}>每次出行前选 3 个“地理观察点”，拍一张照片、记一组数据、写一句成因解释；回来后对照「地理阅读」与「综合题工坊」，把它变成你的答题素材。</div>
          </div>
          <button className="btn btn-soft btn-sm" onClick={() => nav('/reading/rd-fieldwork')}>看研学设计指南 <ArrowRight size={14} /></button>
        </div>
      </div>
    </div>
  );
}
