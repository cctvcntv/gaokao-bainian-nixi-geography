import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Zap, Play, RotateCcw, Trophy, Clock3, CheckCircle2, XCircle, BookOpen, Map, Sparkles, Lightbulb } from 'lucide-react';
import { apiGet, apiPost, refreshShell } from '../api';
import { PageHead, Badge, Ring, useToast, Loading } from '../components/ui';

type Mode = 'mixed' | string;

export default function ArcadePage() {
  const nav = useNavigate();
  const toast = useToast();
  const [mode, setMode] = useState<Mode>('mixed');
  const [pool, setPool] = useState<any>(null);
  const [loading, setLoading] = useState(true);
  const [phase, setPhase] = useState<'idle' | 'playing' | 'finished'>('idle');
  const [queue, setQueue] = useState<any[]>([]);
  const [idx, setIdx] = useState(0);
  const [picked, setPicked] = useState<number | null>(null);
  const [score, setScore] = useState(0);
  const [correct, setCorrect] = useState(0);
  const [combo, setCombo] = useState(0);
  const [maxCombo, setMaxCombo] = useState(0);
  const [timeLeft, setTimeLeft] = useState(60);
  const [result, setResult] = useState<any>(null);
  const [busy, setBusy] = useState(false);
  const startRef = useRef(Date.now());
  const TOTAL_TIME = 60;
  const finishedRef = useRef(false);
  const scoreRef = useRef(0);
  const correctRef = useRef(0);
  const idxRef = useRef(0);
  const pickedRef = useRef<number | null>(null);
  useEffect(() => { scoreRef.current = score; }, [score]);
  useEffect(() => { correctRef.current = correct; }, [correct]);
  useEffect(() => { idxRef.current = idx; }, [idx]);
  useEffect(() => { pickedRef.current = picked; }, [picked]);

  const load = useCallback((m: string) => {
    setLoading(true);
    apiGet(`/api/arcade/pool?mode=${encodeURIComponent(m)}`).then((d) => { setPool(d); setPhase('idle'); setResult(null); }).catch((e) => toast(e.message || '加载题库失败')).finally(() => setLoading(false));
  }, [toast]);
  useEffect(() => { load(mode); }, [mode, load]);

  const finish = useCallback(async (finalScore: number, finalCorrect: number, total: number) => {
    if (finishedRef.current) return;
    finishedRef.current = true;
    setPhase('finished');
    setBusy(true);
    try {
      const res = await apiPost('/api/arcade/record', { mode, score: finalScore, correct: finalCorrect, total, durationMs: Date.now() - startRef.current });
      setResult(res);
      refreshShell();
      const d = await apiGet(`/api/arcade/pool?mode=${encodeURIComponent(mode)}`);
      setPool(d);
    } catch (e: any) { toast(e.message || '记录失败'); }
    setBusy(false);
  }, [mode, toast]);

  useEffect(() => {
    if (phase !== 'playing') return;
    const t = setInterval(() => {
      setTimeLeft((s) => {
        if (s <= 1) {
          clearInterval(t);
          finish(scoreRef.current, correctRef.current, idxRef.current + (pickedRef.current !== null ? 1 : 0));
          return 0;
        }
        return s - 1;
      });
    }, 1000);
    return () => clearInterval(t);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [phase]);

  const start = () => {
    if (!pool?.questions?.length) return;
    const qs = [...pool.questions].slice(0, 20);
    setQueue(qs); setIdx(0); setPicked(null); setScore(0); setCorrect(0); setCombo(0); setMaxCombo(0); setTimeLeft(TOTAL_TIME); setResult(null);
    finishedRef.current = false;
    startRef.current = Date.now();
    setPhase('playing');
  };

  const current = queue[idx] || null;
  const answered = picked !== null;

  const choose = (j: number) => {
    if (answered || !current) return;
    setPicked(j);
    if (j === current.answer) {
      const bonus = Math.min(6, combo * 2);
      setScore((s) => s + 10 + bonus);
      setCorrect((c) => c + 1);
      setCombo((c) => { const n = c + 1; setMaxCombo((m) => Math.max(m, n)); return n; });
      window.dispatchEvent(new CustomEvent('pet:cheer'));
    } else {
      setCombo(0);
    }
  };

  const next = () => {
    if (idx + 1 >= queue.length) { finish(score, correct, idx + 1); return; }
    setIdx((i) => i + 1); setPicked(null);
  };

  const answeredCount = useMemo(() => (phase === 'finished' ? result?.total ?? correct : idx), [phase, result, correct, idx]);

  return (
    <div>
      <PageHead
        title="地理快答"
        sub="60 秒限时快答：地球运动、大气气候、水文地貌、人文地理、中国地理、世界地理六类题库随机出题，答对得分，连对有加成。用“快而准”的检索练习，把碎片时间变成记忆加固。"
        actions={<button className="btn btn-ghost btn-sm" onClick={() => nav('/recite')}><BookOpen size={15} /> 去背记馆</button>}
      />

      <div className="arc-hero">
        <div style={{ position: 'relative', zIndex: 1 }}>
          <div className="row" style={{ gap: 8, flexWrap: 'wrap' }}>
            <Badge tone="coral"><Zap size={12} /> 地理快答</Badge>
            <span className="badge badge-ink" style={{ background: 'rgba(255,255,255,.14)' }}>题库 {pool?.total ?? '—'} 题</span>
            <span className="badge badge-ink" style={{ background: 'rgba(255,255,255,.14)' }}>最佳成绩 {pool?.best ?? 0} 分</span>
            <span className="badge badge-ink" style={{ background: 'rgba(255,255,255,.14)' }}>累计答对 {pool?.totalCorrect ?? 0} 题</span>
          </div>
          <div className="arc-title">地理快答 · 60 秒挑战</div>
          <div className="arc-sub">每答对一题 +10 分，连对额外加成（最高 +6）；答错不扣分，但会中断连击。时间到或答完本局自动结算。</div>
          <div className="arc-modes">
            {(pool?.categories || []).map((c: any) => (
              <button key={c.id} className={`arc-mode ${mode === c.id ? 'active' : ''}`} onClick={() => setMode(c.id)}>{c.name}</button>
            ))}
            <button className={`arc-mode ${mode === 'mixed' ? 'active' : ''}`} onClick={() => setMode('mixed')}>综合混合</button>
          </div>
        </div>
      </div>

      {loading ? <div className="card mt-4"><Loading text="正在整理题库…" /></div> : (
        <div className="arc-layout">
          <div className="arc-board">
            {phase === 'idle' && (
              <div className="arc-start">
                <div className="arc-start-icon"><Zap size={34} /></div>
                <div className="serif" style={{ fontFamily: 'var(--serif)', fontSize: 24, fontWeight: 800, color: 'var(--ink)' }}>准备好了吗？</div>
                <div className="small muted mt-2" style={{ maxWidth: 420, lineHeight: 1.8 }}>
                  本局将随机抽取 20 题，限时 60 秒。建议先做一次综合混合找手感，再按薄弱类别（如“气候”“水文地貌”）专项加练。答错的题解析会告诉你错在哪，记得回背记馆复习对应条目。
                </div>
                <button className="btn btn-primary btn-lg mt-3" onClick={start}><Play size={17} /> 开始 60 秒挑战</button>
              </div>
            )}

            {phase === 'playing' && current && (
              <>
                <div className="arc-status">
                  <span className="arc-pill">第 <b>{idx + 1}</b> / {queue.length} 题</span>
                  <span className="arc-pill">得分 <b>{score}</b></span>
                  <span className="arc-pill">连对 <b>{combo}</b></span>
                  <span className="arc-pill"><Clock3 size={12} style={{ verticalAlign: -2 }} /> 剩余 <b>{timeLeft}s</b></span>
                  <span className="arc-pill"><Badge tone="violet">{current.category}</Badge></span>
                </div>
                <div className="arc-timerbar"><div style={{ width: `${(timeLeft / TOTAL_TIME) * 100}%` }} /></div>
                <div className="arc-qno">QUESTION {String(idx + 1).padStart(2, '0')}</div>
                <div className="arc-q">{current.q}</div>
                <div className="arc-opts">
                  {(current.options || []).map((opt: string, j: number) => {
                    let cls = 'arc-opt';
                    if (answered) {
                      if (j === current.answer) cls += ' correct';
                      else if (j === picked) cls += ' wrong';
                    }
                    return (
                      <button key={j} className={cls} disabled={answered} onClick={() => choose(j)}>
                        <span className="opt-letter">{'ABCD'[j]}</span>
                        <span className="opt-text">{opt}</span>
                        {answered && j === current.answer && <CheckCircle2 size={17} style={{ marginLeft: 'auto', color: 'var(--green)' }} />}
                        {answered && j === picked && j !== current.answer && <XCircle size={17} style={{ marginLeft: 'auto', color: 'var(--coral)' }} />}
                      </button>
                    );
                  })}
                </div>
                {answered && (
                  <>
                    <div className="arc-explain">
                      <b style={{ color: picked === current.answer ? 'var(--green)' : 'var(--coral-dark)' }}>{picked === current.answer ? '答对了！' : `答错了，正确答案是 ${'ABCD'[current.answer]}。`}</b>
                      {current.explain}
                    </div>
                    <div className="arc-next">
                      <button className="btn btn-primary" onClick={next}>{idx + 1 >= queue.length ? '查看结算' : '下一题'} <Zap size={15} /></button>
                    </div>
                  </>
                )}
              </>
            )}

            {phase === 'finished' && (
              <div className="arc-result">
                <div className="arc-result-score">
                  <Ring value={queue.length ? correct / Math.max(1, answeredCount) : 0} size={118} stroke={10} color="#c08a2e">
                    <div>
                      <div className="ring-num" style={{ fontSize: 28 }}>{correct}</div>
                      <div className="ring-cap">答对题数</div>
                    </div>
                  </Ring>
                  <div className="grow">
                    <div className="arc-title" style={{ color: 'var(--ink)', fontSize: 23 }}>{correct >= 12 ? '地理底子很稳！' : correct >= 8 ? '手感不错，再快一点。' : '别急，把错题解析看一遍再战。'}</div>
                    <div className="small muted mt-1" style={{ lineHeight: 1.8 }}>
                      本局得分 <b>{score}</b> 分 · 答对 <b>{correct}</b> / {answeredCount} 题 · 最高连对 <b>{maxCombo}</b> 次{result ? ` · 获得 ${result.xpEarned} XP` : ''}
                    </div>
                    <div className="row mt-2" style={{ gap: 8, flexWrap: 'wrap' }}>
                      <button className="btn btn-primary" onClick={start}><RotateCcw size={15} /> 再来一局</button>
                      <button className="btn btn-soft" onClick={() => nav('/recite')}><BookOpen size={15} /> 去背记馆补漏</button>
                    </div>
                  </div>
                </div>
                <div className="card card-soft" style={{ boxShadow: 'none' }}>
                  <div className="small" style={{ lineHeight: 1.8, color: 'var(--ink-2)' }}>
                    <Lightbulb size={14} style={{ verticalAlign: -2, color: 'var(--gold)' }} /> <b>复盘建议：</b>刚才答错的题，多半是概念、分布或成因混淆。回到「背记馆」按类别复习，或者用「地理图谱」把知识点放回知识骨架。快答不是目的，能快速提取才是。
                  </div>
                </div>
              </div>
            )}
          </div>

          <div className="grid" style={{ gap: 14 }}>
            <div className="card">
              <div className="card-title"><Trophy size={17} /> 我的快答记录</div>
              <div className="arc-history">
                <div className="arc-history-row"><Trophy size={14} color="var(--gold)" /><span className="grow">最佳成绩</span><b>{pool?.best ?? 0} 分</b></div>
                <div className="arc-history-row"><Zap size={14} color="var(--coral)" /><span className="grow">累计局数</span><b>{pool?.sessions ?? 0} 局</b></div>
                <div className="arc-history-row"><CheckCircle2 size={14} color="var(--green)" /><span className="grow">累计答对 / 总题</span><b>{pool?.totalCorrect ?? 0} / {pool?.totalQuestions ?? 0}</b></div>
              </div>
              <div className="small muted mt-2">每局最多 30 XP；快答记录不干扰背记卡的遗忘曲线。</div>
            </div>
            <div className="card">
              <div className="card-title"><Map size={17} /> 想玩得更稳？</div>
              <div className="small muted" style={{ lineHeight: 1.85, marginTop: 4 }}>
                快答考的是“瞬时提取”。如果某一类总答错，先回背记馆看对应图景卡和口诀，再去地理图谱里理清知识脉络，最后回来再战。
              </div>
              <div className="grid mt-3" style={{ gap: 8 }}>
                <button className="btn btn-soft btn-sm" onClick={() => nav('/recite?kind=earth')}><BookOpen size={14} /> 背地球运动</button>
                <button className="btn btn-soft btn-sm" onClick={() => nav('/recite?kind=atmos')}><Sparkles size={14} /> 背大气气候</button>
                <button className="btn btn-soft btn-sm" onClick={() => nav('/atlas')}><Map size={14} /> 看地理图谱</button>
              </div>
            </div>
            <div className="card card-dark">
              <div className="card-title" style={{ color: '#fff8ec' }}><Sparkles size={16} color="#e2c06a" /> 为什么用快答复习地理？</div>
              <div className="small" style={{ color: 'rgba(255,248,236,.72)', lineHeight: 1.85, marginTop: 6 }}>
                心理学中的“提取练习效应”表明：主动从记忆中调取答案，比重复阅读更能加深记忆。限时快答制造适度紧张感，让大脑更用力地检索，记忆痕迹因此更牢。
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
