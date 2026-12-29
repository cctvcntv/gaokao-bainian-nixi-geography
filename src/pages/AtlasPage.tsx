import { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Globe2, Sun, CloudSun, Waves, Mountain, Trees, MapPin, Compass, Layers, Calculator, ArrowRight, Sparkles, Wind, Thermometer, Clock3 } from 'lucide-react';
import { apiGet } from '../api';
import { Loading, Badge, PageHead, Bar } from '../components/ui';
import ReciteArt from '../components/ReciteArt';

const TABS = [
  { id: 'overview', label: '主题总览', icon: Layers },
  { id: 'earth', label: '地球运动', icon: Globe2 },
  { id: 'climate', label: '大气与气候', icon: CloudSun },
  { id: 'ocean', label: '洋流与水体', icon: Waves },
  { id: 'landform', label: '地貌图鉴', icon: Mountain },
  { id: 'biome', label: '自然带谱', icon: Trees },
  { id: 'china', label: '中国地理', icon: MapPin },
  { id: 'world', label: '世界地理', icon: Globe2 },
  { id: 'compare', label: '区域对照', icon: Compass },
  { id: 'visions', label: '人地视野', icon: Sparkles },
  { id: 'tools', label: '地理计算', icon: Calculator },
];

const CLIMATE_SCENE: Record<string, string> = {
  '热带雨林气候': 'forest', '热带草原气候': 'grassland', '热带季风气候': 'monsoon', '热带沙漠气候': 'desert',
  '亚热带季风气候': 'terrace', '地中海气候': 'terrace', '温带季风气候': 'forest', '温带海洋性气候': 'grassland',
  '温带大陆性气候': 'grassland', '亚寒带针叶林气候': 'forest', '苔原气候': 'polar', '冰原气候': 'polar',
};

function Tools() {
  const [lat, setLat] = useState('40');
  const [dec, setDec] = useState('23.44');
  const [lon1, setLon1] = useState('120');
  const [t1, setT1] = useState('12:00');
  const [lon2, setLon2] = useState('90');
  const [temp0, setTemp0] = useState('20');
  const [dh, setDh] = useState('1000');
  const [mapCm, setMapCm] = useState('3');
  const [scale, setScale] = useState('200000');

  const latN = Number(lat), decN = Number(dec);
  const h = Number.isFinite(latN) && Number.isFinite(decN) ? 90 - Math.abs(latN - decN) : NaN;
  const l1 = Number(lon1), l2 = Number(lon2);
  const [hh, mm] = t1.split(':').map(Number);
  const diffMin = Number.isFinite(l1) && Number.isFinite(l2) ? (l2 - l1) * 4 : NaN;
  let totalMin = (Number.isFinite(hh) ? hh * 60 + (mm || 0) : 0) + (Number.isFinite(diffMin) ? diffMin : 0);
  const dayShift = Math.floor(totalMin / 1440);
  totalMin = ((totalMin % 1440) + 1440) % 1440;
  const timeStr = `${String(Math.floor(totalMin / 60)).padStart(2, '0')}:${String(Math.round(totalMin % 60)).padStart(2, '0')}`;
  const topTemp = Number(temp0) - (Number(dh) || 0) / 100 * 0.6;
  const realKm = (Number(mapCm) * Number(scale)) / 100000;

  return (
    <div className="grid" style={{ gap: 16 }}>
      <div className="card card-soft">
        <div className="small" style={{ lineHeight: 1.8, color: 'var(--ink-2)' }}>
          <b>地理计算四件套：</b>正午太阳高度 <code>H = 90° − 纬度差</code>（同半球相减、异半球相加）；经度每差 15° 时间差 1 小时（1° = 4 分钟，东加西减）；对流层每升高 100 米气温约降 0.6℃；实地距离 = 图上距离 × 比例尺分母。把数字改一改，马上看到结果。
        </div>
      </div>
      <div className="atlas-grid">
        <div className="atlas-tool">
          <div className="card-title"><Sun size={17} /> 正午太阳高度 / 楼间距</div>
          <div className="atlas-tool-row mt-2">
            <div className="field"><label>当地纬度（°N 为正，°S 为负）</label><input className="input" value={lat} onChange={(e) => setLat(e.target.value)} /></div>
            <div className="field"><label>太阳直射点纬度（°）</label><input className="input" value={dec} onChange={(e) => setDec(e.target.value)} /></div>
          </div>
          <div className="atlas-result">
            <div className="atlas-result-item"><span>正午太阳高度 H</span><b>{Number.isFinite(h) ? `${h.toFixed(1)}°` : '—'}</b></div>
            <div className="atlas-result-item"><span>纬度差</span><b>{Number.isFinite(latN - decN) ? `${Math.abs(latN - decN).toFixed(1)}°` : '—'}</b></div>
            <div className="atlas-result-item"><span>热水器倾角（≈纬度差）</span><b>{Number.isFinite(latN - decN) ? `${Math.abs(latN - decN).toFixed(1)}°` : '—'}</b></div>
            <div className="atlas-result-item"><span>提示</span><b style={{ fontSize: 13 }}>{h > 0 ? '直射点在北回归线：夏至 23°26′N' : '极夜/极昼边缘，注意范围'}</b></div>
          </div>
        </div>
        <div className="atlas-tool">
          <div className="card-title"><Clock3 size={17} /> 地方时换算（东加西减）</div>
          <div className="atlas-tool-row mt-2">
            <div className="field"><label>已知经度（°E 为正，°W 为负）</label><input className="input" value={lon1} onChange={(e) => setLon1(e.target.value)} /></div>
            <div className="field"><label>已知地方时</label><input className="input" value={t1} onChange={(e) => setT1(e.target.value)} /></div>
            <div className="field"><label>目标经度（°）</label><input className="input" value={lon2} onChange={(e) => setLon2(e.target.value)} /></div>
          </div>
          <div className="atlas-result">
            <div className="atlas-result-item"><span>目标地地方时</span><b>{Number.isFinite(diffMin) ? `${timeStr}` : '—'}</b></div>
            <div className="atlas-result-item"><span>日期变化</span><b>{dayShift > 0 ? `次日 +${dayShift} 天` : dayShift < 0 ? `前一日 ${dayShift} 天` : '同一天'}</b></div>
            <div className="atlas-result-item"><span>经度差</span><b>{Number.isFinite(l1 - l2) ? `${Math.abs(l1 - l2).toFixed(1)}°` : '—'}</b></div>
          </div>
        </div>
        <div className="atlas-tool">
          <div className="card-title"><Thermometer size={17} /> 气温垂直递减（0.6℃/100m）</div>
          <div className="atlas-tool-row mt-2">
            <div className="field"><label>山麓气温（℃）</label><input className="input" value={temp0} onChange={(e) => setTemp0(e.target.value)} /></div>
            <div className="field"><label>相对高度（米）</label><input className="input" value={dh} onChange={(e) => setDh(e.target.value)} /></div>
          </div>
          <div className="atlas-result">
            <div className="atlas-result-item"><span>山顶气温约</span><b>{Number.isFinite(topTemp) ? `${topTemp.toFixed(1)}℃` : '—'}</b></div>
            <div className="atlas-result-item"><span>降温幅度</span><b>{Number.isFinite(Number(dh)) ? `${((Number(dh) / 100) * 0.6).toFixed(1)}℃` : '—'}</b></div>
          </div>
        </div>
        <div className="atlas-tool">
          <div className="card-title"><Calculator size={17} /> 比例尺换算</div>
          <div className="atlas-tool-row mt-2">
            <div className="field"><label>图上距离（厘米）</label><input className="input" value={mapCm} onChange={(e) => setMapCm(e.target.value)} /></div>
            <div className="field"><label>比例尺分母（如 200000）</label><input className="input" value={scale} onChange={(e) => setScale(e.target.value)} /></div>
          </div>
          <div className="atlas-result">
            <div className="atlas-result-item"><span>实地距离</span><b>{Number.isFinite(realKm) ? `${realKm.toFixed(2)} 千米` : '—'}</b></div>
            <div className="atlas-result-item"><span>比例尺越小</span><b style={{ fontSize: 13 }}>范围越大、内容越简略</b></div>
          </div>
        </div>
      </div>
    </div>
  );
}

export default function AtlasPage() {
  const nav = useNavigate();
  const [data, setData] = useState<any>(null);
  const [tab, setTab] = useState('overview');
  const [err, setErr] = useState('');
  useEffect(() => { apiGet('/api/atlas').then(setData).catch((e) => setErr(e.message)); }, []);

  if (err) return <div className="card">加载失败：{err}</div>;
  if (!data) return <div className="card"><Loading text="正在展开地理图谱…" /></div>;
  const cov = data.coverage?.byStage || {};
  const features: any[] = data.features || [];
  const climates: any[] = data.climates || [];
  const circulation = data.circulation || { cells: [], belts: [], winds: [], monsoon: [], weather: [] };
  const china = data.china || { topography: [], regions: [], rivers: [] };

  return (
    <div>
      <PageHead
        title="地理图谱"
        sub="先把骨架立起来：地球运动 → 大气环流 → 水体运动 → 地貌 → 自然带 → 中国与世界 → 人地关系。11 大主题、12 种气候、12 类地貌、洋流与区域对照，一页搭好地理底图。"
        actions={<button className="btn btn-ghost btn-sm" onClick={() => nav('/syllabus')}>知识体系 <ArrowRight size={14} /></button>}
      />

      <div className="atlas-hero">
        <div className="atlas-hero-title">一张图，看懂地理的“骨架”</div>
        <div className="atlas-hero-sub">地理不是零散知识点的堆叠：太阳辐射驱动大气环流，环流带来降水并塑造气候，气候与地形共同决定水文、土壤与自然带，自然条件又约束人口、城市与产业。沿左侧图谱逐章展开，再用右侧背记卡把关键结论变成长期记忆。</div>
        <div className="atlas-kpis">
          <div className="atlas-kpi"><b>{features.length}</b>大主题</div>
          <div className="atlas-kpi"><b>{climates.length}</b>种气候</div>
          <div className="atlas-kpi"><b>{(data.landforms || []).length}</b>类地貌</div>
          <div className="atlas-kpi"><b>{(data.currents || []).length}</b>条洋流</div>
          <div className="atlas-kpi"><b>{(data.compare || []).length}</b>组区域对照</div>
          <div className="atlas-kpi"><b>{data.coverage?.mastered || 0}</b>/{features.length} 主题通关</div>
        </div>
      </div>

      <div className="atlas-tabs mt-4">
        {TABS.map((t) => (
          <button key={t.id} className={`atlas-tab ${tab === t.id ? 'active' : ''}`} onClick={() => setTab(t.id)}><t.icon size={14} style={{ verticalAlign: -2, marginRight: 4 }} />{t.label}</button>
        ))}
      </div>

      {tab === 'overview' && (
        <div className="atlas-grid">
          {features.map((f: any) => {
            const c = cov[f.stage] || { total: 0, mastered: 0, tracked: 0, progress: 0 };
            return (
              <div key={f.stage} className="atlas-feature" onClick={() => { const map: Record<string, string> = { '地球运动': 'earth', '大气环境': 'climate', '水体运动': 'ocean', '地貌过程': 'landform', '自然整体与分异': 'biome', '区域协调发展': 'china', '资源环境与安全': 'visions', '方法图表与答题': 'tools' }; setTab(map[f.stage] || 'overview'); }}>
                <div className="atlas-feature-stage">{f.en} · {f.range}</div>
                <div className="atlas-feature-title">{f.stage}</div>
                <div className="atlas-feature-key">{f.key}</div>
                <div className="atlas-feature-desc">{f.summary}</div>
                <div className="atlas-progress">
                  <Bar value={(c.mastered || 0) / Math.max(1, c.total || 1)} height={6} color="var(--blue)" />
                  <span>{c.mastered || 0}/{c.total || 0} 已掌握</span>
                </div>
              </div>
            );
          })}
        </div>
      )}

      {tab === 'earth' && (
        <div className="atlas-grid">
          {[{ name: '地球自转', scene: 'earth', palette: ['#06122a', '#1e6fd9', '#ffd166'] }, { name: '地球公转', scene: 'solar', palette: ['#0a0f1f', '#ff8c42', '#ffe8a3'] }, { name: '太阳直射点与昼夜', scene: 'solar', palette: ['#120f1c', '#ff6b35', '#ffd166'] }, { name: '关键公式', scene: 'contour', palette: ['#0a1420', '#3a7fa8', '#ffd166'] }].map((card, i) => {
            const e = (data.earth || [])[i];
            if (!e) return null;
            return (
              <div key={i} className="atlas-card">
                <ReciteArt scene={card.scene} palette={card.palette} caption={e.name} glyph={e.name.slice(0, 1)} compact />
                <h4 className="mt-2">{e.name}</h4>
                <ul>{e.items.map((x: string, j: number) => <li key={j}>{x}</li>)}</ul>
              </div>
            );
          })}
          <div className="atlas-card" style={{ gridColumn: '1 / -1' }}>
            <div className="row between wrap">
              <h4><Sparkles size={17} /> 背记这些地球运动卡片</h4>
              <button className="btn btn-soft btn-sm" onClick={() => nav('/recite?kind=earth')}>去背记馆 <ArrowRight size={13} /></button>
            </div>
          </div>
        </div>
      )}

      {tab === 'climate' && (
        <div className="grid" style={{ gap: 16 }}>
          <div className="atlas-grid">
            <div className="atlas-card">
              <h4><Wind size={17} /> 三圈环流</h4>
              {(circulation.cells || []).map((c: any, i: number) => (
                <div key={i} style={{ marginBottom: 10 }}>
                  <div className="strong" style={{ fontSize: 14 }}>{c.name} <span className="small muted" style={{ fontWeight: 400 }}>· {c.between}</span></div>
                  <div className="small" style={{ lineHeight: 1.8, color: 'var(--ink-2)' }}>{c.motion}</div>
                  <div className="tiny muted">提示：{c.note}</div>
                </div>
              ))}
            </div>
            <div className="atlas-card">
              <h4><CloudSun size={17} /> 七压六带与季风</h4>
              <div className="small" style={{ fontWeight: 700, marginBottom: 4 }}>气压带</div>
              <div className="chip-row" style={{ marginBottom: 8 }}>{(circulation.belts || []).map((b: string) => <span key={b} className="chip">{b}</span>)}</div>
              <div className="small" style={{ fontWeight: 700, marginBottom: 4 }}>风带</div>
              <div className="chip-row" style={{ marginBottom: 10 }}>{(circulation.winds || []).map((b: string) => <span key={b} className="chip">{b}</span>)}</div>
              {(circulation.monsoon || []).map((m: any, i: number) => (
                <div key={i} style={{ marginBottom: 8 }}>
                  <div className="strong" style={{ fontSize: 14 }}>{m.name}</div>
                  <div className="small" style={{ lineHeight: 1.8, color: 'var(--ink-2)' }}>夏季：{m.summer}；冬季：{m.winter}。成因：{m.cause}。影响：{m.effect}。</div>
                </div>
              ))}
            </div>
          </div>
          <div className="atlas-card">
            <h4><CloudSun size={17} /> 常见天气系统</h4>
            <div className="atlas-grid">
              {(circulation.weather || []).map((w: any, i: number) => (
                <div key={i} className="atlas-climate">
                  <div className="atlas-climate-name">{w.name}</div>
                  <div className="atlas-climate-row"><b>天气：</b>{w.weather}</div>
                  <div className="atlas-climate-row"><b>降水：</b>{w.rain}</div>
                  <div className="atlas-climate-row"><b>典型：</b>{w.example}</div>
                </div>
              ))}
            </div>
          </div>
          <div>
            <div className="card-title" style={{ marginBottom: 10 }}>世界 12 种气候类型 <span className="small muted" style={{ fontWeight: 400 }}>· 以温定带、以水定型</span></div>
            <div className="atlas-grid">
              {climates.map((c: any) => (
                <div key={c.name} className="atlas-climate">
                  <div className="atlas-climate-name">{c.name}<Badge tone="green">{c.belt}</Badge></div>
                  <div className="atlas-climate-row"><b>分布：</b>{c.distribution}</div>
                  <div className="atlas-climate-row"><b>成因：</b>{c.cause}</div>
                  <div className="atlas-climate-row"><b>特征：</b>{c.feature}</div>
                </div>
              ))}
            </div>
          </div>
          <div className="row" style={{ gap: 8, flexWrap: 'wrap' }}>
            <button className="btn btn-soft btn-sm" onClick={() => nav('/recite?kind=atmos')}>去背大气气候卡 <ArrowRight size={13} /></button>
            <button className="btn btn-ghost btn-sm" onClick={() => nav('/playbook/pb-comp-cause')}>气候成因模板 <ArrowRight size={13} /></button>
          </div>
        </div>
      )}

      {tab === 'ocean' && (
        <div className="grid" style={{ gap: 16 }}>
          <div className="atlas-card">
            <h4><Waves size={17} /> 世界主要洋流与其影响</h4>
            <div className="atlas-grid">
              {(data.currents || []).map((c: any, i: number) => (
                <div key={i} className="atlas-climate">
                  <div className="atlas-climate-name">{c.name} <Badge tone={c.type.includes('暖') ? 'coral' : c.type.includes('寒') ? 'blue' : 'violet'}>{c.type}</Badge></div>
                  <div className="atlas-climate-row"><b>沿岸：</b>{c.coast}</div>
                  <div className="atlas-climate-row"><b>影响：</b>{c.effect}</div>
                </div>
              ))}
            </div>
          </div>
          <div className="atlas-card">
            <h4><Waves size={17} /> 水体运动速记链</h4>
            <div className="small" style={{ lineHeight: 2, color: 'var(--ink-2)' }}>
              海陆间循环（最重要）→ 河流补给（雨水/冰雪/积雪/湖泊地下水）→ 水文特征（流量、汛期、含沙、冰期、流速）→ 湖泊（有进有出淡水、有进无出咸水）→ 洋流（中低纬北顺南逆、北印度洋冬逆夏顺）→ 渔场（寒暖流交汇+上升流）→ 海气（沃克环流、厄尔尼诺/拉尼娜）→ 海水性质（温度、盐度、密度）。
            </div>
            <div className="row mt-2" style={{ gap: 8, flexWrap: 'wrap' }}>
              <button className="btn btn-soft btn-sm" onClick={() => nav('/recite?kind=water')}>去背水体运动卡 <ArrowRight size={13} /></button>
              <button className="btn btn-ghost btn-sm" onClick={() => nav('/playbook/pb-comp-process')}>过程推导模板 <ArrowRight size={13} /></button>
            </div>
          </div>
        </div>
      )}

      {tab === 'landform' && (
        <div className="grid" style={{ gap: 16 }}>
          <div className="atlas-grid">
            {(data.landforms || []).map((lf: any, i: number) => (
              <div key={i} className="atlas-climate">
                <div className="atlas-climate-name">{lf.name} <Badge tone="green">{lf.force}</Badge></div>
                <div className="atlas-climate-row"><b>形成：</b>{lf.process}</div>
                <div className="atlas-climate-row"><b>典型：</b>{lf.example}</div>
              </div>
            ))}
          </div>
          <div className="row" style={{ gap: 8, flexWrap: 'wrap' }}>
            <button className="btn btn-soft btn-sm" onClick={() => nav('/recite?kind=landform')}>去背地貌土壤卡 <ArrowRight size={13} /></button>
            <button className="btn btn-ghost btn-sm" onClick={() => nav('/playbook/pb-comp-process')}>地貌过程模板 <ArrowRight size={13} /></button>
          </div>
        </div>
      )}

      {tab === 'biome' && (
        <div className="grid" style={{ gap: 16 }}>
          <div className="atlas-card">
            <h4><Trees size={17} /> 地域分异规律速查</h4>
            {(data.biomes || []).map((b: any, i: number) => (
              <div key={i} className="atlas-rule">
                <div className="atlas-rule-name">{b.rule}<span>主导：{b.factor}</span></div>
                <div className="atlas-rule-body">{b.pattern}</div>
              </div>
            ))}
          </div>
          <div className="row" style={{ gap: 8, flexWrap: 'wrap' }}>
            <button className="btn btn-soft btn-sm" onClick={() => nav('/recite?kind=biome')}>去背自然整体卡 <ArrowRight size={13} /></button>
            <button className="btn btn-ghost btn-sm" onClick={() => nav('/playbook/pb-comp-compare')}>区域比较模板 <ArrowRight size={13} /></button>
          </div>
        </div>
      )}

      {tab === 'china' && (
        <div className="grid" style={{ gap: 16 }}>
          <div className="atlas-card">
            <h4><MapPin size={17} /> 中国地势三级阶梯</h4>
            <div className="atlas-grid">
              {(china.topography || []).map((t: any, i: number) => (
                <div key={i} className="atlas-climate">
                  <div className="atlas-climate-name">{t.step}</div>
                  <div className="atlas-climate-row"><b>范围：</b>{t.range}</div>
                  <div className="atlas-climate-row"><b>海拔：</b>{t.height}</div>
                  <div className="atlas-climate-row">{t.note}</div>
                </div>
              ))}
            </div>
          </div>
          <div className="atlas-card">
            <h4><MapPin size={17} /> 四大地理区域</h4>
            <div className="atlas-grid">
              {(china.regions || []).map((r: any, i: number) => (
                <div key={i} className="atlas-climate">
                  <div className="atlas-climate-name">{r.name}</div>
                  <div className="atlas-climate-row"><b>范围：</b>{r.range}</div>
                  <div className="atlas-climate-row"><b>自然：</b>{r.natural}</div>
                  <div className="atlas-climate-row"><b>农业：</b>{r.agriculture}</div>
                  <div className="atlas-climate-row"><b>问题：</b>{r.issue}</div>
                </div>
              ))}
            </div>
          </div>
          <div className="atlas-card">
            <h4><Waves size={17} /> 长江与黄河</h4>
            <div className="atlas-grid">
              {(china.rivers || []).map((r: any, i: number) => (
                <div key={i} className="atlas-climate">
                  <div className="atlas-climate-name">{r.name} <Badge tone="violet">{r.length}</Badge></div>
                  <div className="atlas-climate-row"><b>源头/入海：</b>{r.source} → {r.sea}</div>
                  <div className="atlas-climate-row"><b>水文：</b>{r.feature}</div>
                  <div className="atlas-climate-row"><b>治理：</b>{r.govern}</div>
                </div>
              ))}
            </div>
          </div>
          <div className="row" style={{ gap: 8, flexWrap: 'wrap' }}>
            <button className="btn btn-soft btn-sm" onClick={() => nav('/recite?kind=region')}>去背区域发展卡 <ArrowRight size={13} /></button>
            <button className="btn btn-ghost btn-sm" onClick={() => nav('/travel')}>行万里路 · 去实地看看 <ArrowRight size={13} /></button>
          </div>
        </div>
      )}

      {tab === 'world' && (
        <div className="atlas-grid">
          {(data.world || []).map((w: any, i: number) => (
            <div key={i} className="atlas-climate">
              <div className="atlas-climate-name">{w.name}</div>
              <div className="atlas-climate-row"><b>地形：</b>{w.topo}</div>
              <div className="atlas-climate-row"><b>气候：</b>{w.climate}</div>
              <div className="atlas-climate-row"><b>河流：</b>{w.river}</div>
              <div className="atlas-climate-row"><b>关键词：</b>{w.key}</div>
            </div>
          ))}
        </div>
      )}

      {tab === 'compare' && (
        <div className="atlas-grid">
          {(data.compare || []).map((c: any, i: number) => (
            <div key={i} className="atlas-card">
              <h4><Compass size={17} /> {c.topic}</h4>
              <div className="atlas-climate-row"><b>A：</b>{c.a}</div>
              <div className="atlas-climate-row"><b>B：</b>{c.b}</div>
              <div className="atlas-climate-row" style={{ color: 'var(--coral-dark)' }}><b>启示：</b>{c.insight}</div>
            </div>
          ))}
        </div>
      )}

      {tab === 'visions' && (
        <div className="atlas-grid">
          {(data.visions || []).map((v: any) => (
            <div key={v.id} className="atlas-card">
              <h4><Sparkles size={17} /> {v.title} <span className="tiny muted" style={{ fontWeight: 400 }}>{v.en}</span></h4>
              <div className="small" style={{ lineHeight: 1.85, color: 'var(--ink-2)', marginBottom: 8 }}>{v.desc}</div>
              <ul>{v.threads.map((t: string, i: number) => <li key={i}>{t}</li>)}</ul>
            </div>
          ))}
        </div>
      )}

      {tab === 'tools' && <Tools />}
    </div>
  );
}
