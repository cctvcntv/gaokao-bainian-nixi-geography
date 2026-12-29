import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { User, Lock, ArrowRight, BookOpen, Brain, Feather, Map, Sparkles, Zap } from 'lucide-react';
import { apiPost, apiGet } from '../api';
import { useAuth } from '../auth';
import ReciteArt from '../components/ReciteArt';
import { REGION_LIST, PROVINCE_LIST, regionInfo, type RegionId } from '../regions';

export default function LoginPage() {
  const nav = useNavigate();
  const { setUser } = useAuth();
  const [tab, setTab] = useState<'login' | 'register'>('login');
  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  const [displayName, setDisplayName] = useState('');
  const [region, setRegion] = useState<RegionId>('xkb');
  const [province, setProvince] = useState('');
  const [err, setErr] = useState('');
  const [busy, setBusy] = useState(false);
  const regInfo = regionInfo(region);

  const submit = async () => {
    setErr(''); setBusy(true);
    try {
      const path = tab === 'login' ? '/api/auth/login' : '/api/auth/register';
      const body = tab === 'login'
        ? { username, password }
        : { username, password, displayName: displayName || username, region, province };
      const d = await apiPost(path, body);
      setUser(d.user);
      nav('/', { replace: true });
    } catch (e: any) { setErr(e.message || '登录失败'); }
    setBusy(false);
  };

  const pickProvince = (pid: string) => {
    if (!pid) { setProvince(''); return; }
    setProvince(pid);
    const p = PROVINCE_LIST.find((x) => x.id === pid);
    if (p) setRegion(p.region);
  };

  const fillDefault = async () => {
    try {
      const d = await apiGet('/api/auth/me');
      if (d.defaultAccount) { setUsername(d.defaultAccount.username); setPassword(d.defaultAccount.password); }
    } catch { /* ignore */ }
  };

  return (
    <div className="login-page">
      <div className="login-card">
        <div className="login-left">
          <div className="login-art">
            <ReciteArt scene="earth" palette={['#06122a', '#1e6fd9', '#ffd166']} glyph="地" showCaption={false} rounded={false} compact />
          </div>
          <div className="login-left-inner">
            <div className="row" style={{ gap: 11 }}>
              <div className="brand-mark login-mark">地</div>
              <div>
                <div className="login-brand">百日逆袭 · 高考地理</div>
                <div className="login-brand-sub">图景背记 · 地理图谱 · 地理阅读 · 行万里路</div>
              </div>
            </div>
            <div className="login-tagline">把山河装进脑海，<br />把原理写进答案。</div>
            <div className="login-features">
              <div><span className="login-dot" /><span><b>考区卷型</b>：新课标卷（全国卷）、北京卷、天津卷、上海卷，按本卷结构组卷与估分</span></div>
              <div><span className="login-dot" /><span><b>图景背记</b>：120 张地理图景卡（地球运动、大气气候、水体运动、地貌土壤、自然整体、人口城市、产业区位、区域发展、环境安全、方法图表）</span></div>
              <div><span className="login-dot" /><span><b>地理图谱</b>：11 大主题 + 12 种气候 + 12 类地貌 + 洋流与区域对照 + 中国/世界地理 + 地理计算工具</span></div>
              <div><span className="login-dot" /><span><b>阅读与研学</b>：9 篇地理阅读、21 条地理传句、9 条研学线路、16 份题型攻略与 6 道综合题训练</span></div>
              <div><span className="login-dot" /><span><b>练与玩</b>：每日一练按本卷组卷、地理快答 60 题、FSRS 遗忘曲线与自适应 7 天计划</span></div>
            </div>
            <div className="login-badges">
              <span><Map size={12} /> 11 大主题</span>
              <span><BookOpen size={12} /> 9 篇地理阅读</span>
              <span><Brain size={12} /> 120 张图景卡</span>
              <span><Feather size={12} /> 综合题工坊</span>
              <span><Zap size={12} /> 地理快答</span>
              <span><Sparkles size={12} /> AI 助学</span>
            </div>
          </div>
        </div>
        <div className="login-right">
          <div className="login-tabs">
            <button className={`login-tab ${tab === 'login' ? 'active' : ''}`} onClick={() => { setTab('login'); setErr(''); }}>登录</button>
            <button className={`login-tab ${tab === 'register' ? 'active' : ''}`} onClick={() => { setTab('register'); setErr(''); }}>注册新账号</button>
          </div>
          <div className="login-form">
            {tab === 'register' && (
              <>
                <div className="login-input-wrap">
                  <User size={16} />
                  <input className="input" placeholder="你的称呼（显示名，选填）" value={displayName} onChange={(e) => setDisplayName(e.target.value)} />
                </div>
                <div className="field">
                  <label><Map size={13} style={{ verticalAlign: -2 }} /> 你参加的高考地理卷型（注册后仍可在「设置」中修改）</label>
                  <div className="login-region-row">
                    {REGION_LIST.map((r) => (
                      <button key={r.id} type="button" className={`login-region ${region === r.id ? 'active' : ''}`} onClick={() => { setRegion(r.id); setProvince(''); }}>
                        <div className="lr-name">{r.label}</div>
                        <div className="lr-sub">{r.registerSub}</div>
                      </button>
                    ))}
                  </div>
                  <div className="login-province-row">
                    <span className="muted small">按所在省份自动匹配卷型：</span>
                    <select className="input" style={{ maxWidth: 150 }} value={province} onChange={(e) => pickProvince(e.target.value)}>
                      <option value="">选择省份（选填）</option>
                      {PROVINCE_LIST.map((p) => <option key={p.id} value={p.id}>{p.label}</option>)}
                    </select>
                  </div>
                  <div className="hint">
                    当前选择：<b>{regInfo.label}</b> —— {regInfo.structureShort}。{regInfo.examTip}。北京/天津/上海自主命题，其余省份按新课标卷预填，最终以当年考试院公布为准。
                  </div>
                </div>
              </>
            )}
            <div className="login-input-wrap">
              <User size={16} />
              <input className="input" placeholder="用户名（2–20 位字母/数字/中文）" value={username} onChange={(e) => setUsername(e.target.value)} autoFocus />
            </div>
            <div className="login-input-wrap">
              <Lock size={16} />
              <input className="input" type="password" placeholder="密码（至少 6 位）" value={password} onChange={(e) => setPassword(e.target.value)} onKeyDown={(e) => { if (e.key === 'Enter') submit(); }} />
            </div>
            {err && <div className="login-err">{err}</div>}
            <button className="btn btn-primary login-submit" disabled={busy} onClick={submit}>
              {busy ? '请稍候…' : tab === 'login' ? '进入学习' : '创建账号并进入'} <ArrowRight size={16} />
            </button>
            {tab === 'login' && (
              <div className="login-hint">
                首次使用可直接登录默认本地账号：<b>student / 123456</b>（<button className="login-link" onClick={fillDefault}>一键填入</button>）。数据只保存在本机，登录后可在「设置」修改密码或注册独立账号。
              </div>
            )}
            {tab === 'register' && (
              <div className="login-hint">每个账号的地图记忆、学习记录、计划与设置彼此隔离；注册后可随时在「设置」修改密码。</div>
            )}
          </div>
          <div className="login-foot">单机运行 · 数据留在本机 · AI 功能需系统注册码开启</div>
        </div>
      </div>
    </div>
  );
}
