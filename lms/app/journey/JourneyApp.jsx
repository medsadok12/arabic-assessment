'use client';
import { useMemo, useState } from 'react';
import Link from 'next/link';
import dynamic from 'next/dynamic';
import { ArrowLeft, BookOpen, Check, ChevronLeft, Compass, Play, RotateCcw, Search, Sparkles } from 'lucide-react';
import useJourney from './use-journey';
import { displayNumber } from '../../lib/display-number';
import { TRACKS, asList, journeyDate, statusLabel, statusTone } from './journey-ui';

const JourneyPlayer = dynamic(() => import('./JourneyPlayer'), { loading: () => <div className="jr-loading">نفتح النشاط…</div> });

export default function JourneyApp() {
  const api = useJourney();
  const { data, loading, busy, error, send } = api;
  const [view, setView] = useState('journey');
  const [track, setTrack] = useState('language');
  const [world, setWorld] = useState('');
  const [query, setQuery] = useState('');
  const [playing, setPlaying] = useState(false);
  const [notice, setNotice] = useState('');
  const [visibleCount, setVisibleCount] = useState(24);
  const goals = asList(data?.catalog?.goals).filter(goal => goal.enabled !== false);
  const sourceActivities = asList(data?.catalog?.activities).filter(activity => activity.kind === 'source' && activity.enabled !== false);
  const attempt = data?.state?.activeAttempt;
  const progress = data?.state?.goalProgress || {};
  const worlds = asList(data?.catalog?.worlds).filter(item => item.enabled !== false && goals.some(goal => goal.worldId === item.id && goal.track === track));
  const effectiveWorld = world === 'all' ? '' : world || worlds[0]?.id || '';
  const filteredGoals = useMemo(() => goals.filter(goal => goal.track === track && (!effectiveWorld || effectiveWorld === goal.worldId) && (!query || `${goal.title} ${goal.childPrompt || ''}`.includes(query))), [goals, track, effectiveWorld, query]);
  const totals = Object.values(progress);
  const reviewed = totals.filter(item => ['observed-independent', 'observed-supported', 'needs-practice', 'unclear'].includes(item.status)).length;
  const pending = asList(data?.state?.attempts).filter(item => ['pending-review', 'awaiting-teacher'].includes(item.status)).length;
  const recommendation = asList(data?.recommendations)[0];
  const nextGoal = goals.find(goal => goal.id === recommendation?.goalId) || goals.find(goal => !progress[goal.id] || progress[goal.id].status === 'not-started');
  const isStaff = ['admin', 'super_admin', 'teacher', 'supervisor'].includes(data?.identity?.role);
  const hasUnfinished = attempt?.status === 'in-progress';

  async function start(activityId, goalId) {
    setNotice('');
    const saved = await send({ action: 'start', activityId, ...(goalId ? { goalId } : {}) });
    if (saved) { setPlaying(true); window.scrollTo({ top: 0, behavior: 'instant' }); }
  }
  async function resume() {
    const saved = await send({ action: 'resume', ...(attempt?.id ? { attemptId: attempt.id } : {}) });
    if (saved) { setPlaying(true); window.scrollTo({ top: 0, behavior: 'instant' }); }
  }

  if (loading && !data) return <main className="jr-page"><div className="jr-loading" role="status"><Compass size={36} /> نجهّز رحلتك التعليمية…</div>{error && <div className="jr-error" role="alert">{error}<button onClick={api.load}>حاول مرة أخرى</button></div>}</main>;
  if (!data) return <main className="jr-page"><div className="jr-empty"><h1>لم نتمكن من فتح رحلتك</h1><p role="alert">{error}</p><button className="jr-primary" onClick={api.load}>إعادة المحاولة</button><Link href="/dashboard">العودة إلى حسابي</Link></div></main>;

  return <main className={`jr-page ${data.settings?.motionEnabled === false ? 'jr-no-motion' : ''}`} dir="rtl">
    <div className="jr-topline"><Link href="/dashboard">أكاديمية عارم</Link><span>مساحة التعلّم</span><div className="jr-toplinks">{isStaff && <Link href="/journey/manage">إدارة الرحلة ومتابعة الطلاب</Link>}<Link href="/library">المكتبة <ArrowLeft size={15}/></Link></div></div>
    {data.identity?.preview && <div className="jr-preview"><Sparkles size={18}/><span>أنت تجرّب الرحلة بحساب المعلم. محاولاتك التجريبية مستقلة عن نتائج الطلاب.</span></div>}
    {error && <div className="jr-error" role="alert"><span>{error}</span><div>{api.canRetry && <button disabled={busy} onClick={api.retry}>إعادة الحفظ</button>}<button disabled={busy} onClick={api.load}>تحديث الحالة</button></div></div>}
    {notice && <div className="jr-notice" role="status">{notice}</div>}
    {data.settings?.enabled === false ? <div className="jr-empty"><h1>الرحلة متوقفة مؤقتاً</h1><p>يمكنك متابعة أنشطتك من المكتبة.</p><Link className="jr-primary" href="/library">افتح المكتبة</Link></div> : playing && attempt ? <JourneyPlayer data={data} busy={busy} send={send} onExit={() => { setPlaying(false); setNotice('حُفظ مكانك في الرحلة. تستطيع العودة إليه من «أكمل نشاطي».'); }}/>
    : <>
      <section className="jr-hero">
        <div className="jr-hero-content"><div className="jr-eyebrow"><span className="jr-dot"/> أهلاً {data.identity?.name || 'بك'}، كل خطوة تصنع فرقاً</div><h1>{data.settings?.title || 'رحلتي التعليمية'}</h1><p>{data.settings?.description || 'أتعلم، أجرّب، وأرى ما أستطيع فعله. رحلة صغيرة كل يوم في عالم العربية.'}</p>
          <div className="jr-hero-actions">{hasUnfinished ? <button className="jr-primary" disabled={busy} onClick={resume}><Play size={18}/>أكمل نشاطي</button> : nextGoal ? <button className="jr-primary" disabled={busy} onClick={() => start(`goal:${nextGoal.id}`, nextGoal.id)}><Play size={18}/>{attempt ? 'خطوتي التالية' : 'ابدأ رحلتي'}</button> : <button className="jr-primary" onClick={() => setView('activities')}>اختر نشاطاً</button>}<button className="jr-light" onClick={() => setView('history')}>شاهد حصيلتي <ChevronLeft size={18}/></button></div>
        </div><div className="jr-hero-art" aria-hidden="true"><span className="jr-orbit one">بَ</span><span className="jr-orbit two">أ</span><span className="jr-orbit three">كِتاب</span>{data.settings?.mascotEnabled !== false && <img src="/faheem-sm.webp" alt=""/>}<span className="jr-art-label">مع فهيم، خطوة بخطوة</span></div>
      </section>
      <div className="jr-summary" aria-label="ملخص رحلتي"><div><strong>{displayNumber(reviewed)}</strong><span>هدف راجعه المعلم</span></div><div><strong>{displayNumber(pending)}</strong><span>نشاط ينتظر المراجعة</span></div><div><strong>{displayNumber(sourceActivities.length)}</strong><span>نشاط من المكتبة</span></div></div>
      <nav className="jr-tabs" aria-label="أقسام الرحلة">{[['journey', 'رحلتي', Compass], ['activities', 'أنشطتي', BookOpen], ['history', 'حصيلتي', Check]].map(([id,label,Icon]) => <button key={id} aria-current={view === id ? 'page' : undefined} className={view === id ? 'active' : ''} onClick={() => { setView(id); setQuery(''); }}><Icon size={19}/>{label}</button>)}</nav>
      {view === 'journey' && <>
        <section className="jr-tracks" aria-label="مسارات التعلم">{TRACKS.map(item => <button key={item.id} className={track === item.id ? 'active' : ''} onClick={() => { setTrack(item.id); setWorld(''); setVisibleCount(24); }} aria-pressed={track === item.id}><span className="jr-track-icon">{item.icon}</span><span><strong>{item.title}</strong><small>{item.description}</small></span>{track === item.id && <Check size={18}/>}</button>)}</section>
        <div className="jr-section-heading"><div><span className="jr-eyebrow">أهداف قابلة للتجربة</span><h2>{TRACKS.find(item => item.id === track)?.description}</h2></div><label className="jr-search"><Search size={18}/><input aria-label="ابحث عن هدف" placeholder="ابحث عن هدف…" value={query} onChange={event => setQuery(event.target.value)}/></label></div>
        <div className="jr-worlds" aria-label="عوالم الرحلة">{worlds.map(item => <button className={effectiveWorld === item.id ? 'active' : ''} key={item.id} onClick={() => { setWorld(item.id); setVisibleCount(24); }}>{item.icon || '✦'} {item.title}</button>)}<button className={world === 'all' ? 'active' : ''} onClick={() => { setWorld('all'); setVisibleCount(24); }}>كل العوالم</button></div>
        <div className="jr-goal-grid">{filteredGoals.slice(0,visibleCount).map((goal,index) => {
          const state = progress[goal.id]?.status || 'not-started';
          const prerequisites = asList(goal.prerequisites).filter(id => !['observed-independent','observed-supported'].includes(progress[id]?.status));
          return <article className="jr-goal" key={goal.id}><div className="jr-card-meta"><span className="jr-step-number">{displayNumber(index + 1).padStart(2, '0')}</span><span className={`jr-badge ${statusTone(state)}`}>{statusLabel(state)}</span></div><h3>{goal.title}</h3><p>{goal.childPrompt || 'أجرّب هذه الخطوة مع معلمي.'}</p><div className="jr-goal-info"><span>{goal.check?.mode === 'writing' ? '✍️ استجابة مكتوبة' : '💬 مع معلمي'}</span><span>{goal.level || ''}</span></div>{prerequisites.length > 0 && <small className="jr-prerequisite">يُفضّل أن أتدرّب على الخطوات السابقة مع معلمي.</small>}<button disabled={busy} onClick={() => start(`goal:${goal.id}`, goal.id)}>{state === 'not-started' ? 'أجرّب هذا الهدف' : 'أتدرّب مرة أخرى'}<ChevronLeft size={18}/></button></article>;
        })}</div>{filteredGoals.length > visibleCount && <div className="jr-editor-actions"><button className="jr-secondary" onClick={() => setVisibleCount(count => count + 24)}>اعرض أهدافاً أخرى · {displayNumber(filteredGoals.length - visibleCount)} متبقية</button></div>}{filteredGoals.length === 0 && <div className="jr-empty">لا توجد أهداف مطابقة للبحث.</div>}
      </>}
      {view === 'activities' && <>
        <div className="jr-section-heading"><div><span className="jr-eyebrow">من مكتبة أكاديمية عارم</span><h2>ألعب وأقرأ وأتدرّب</h2><p>كل نشاط يفتح محتواه الأصلي ويحتفظ بتقدّمه وشروطه.</p></div><label className="jr-search"><Search size={18}/><input aria-label="ابحث في الأنشطة" placeholder="ابحث في الأنشطة…" value={query} onChange={event => setQuery(event.target.value)}/></label></div>
        {asList(data.catalog?.summary?.unavailableSources).length > 0 && <div className="jr-notice">تعذّر تحميل بعض مصادر الأنشطة الآن. جرّب تحديث الرحلة بعد قليل.</div>}
        <div className="jr-activity-grid">{sourceActivities.filter(item => !query || `${item.title} ${item.description || ''}`.includes(query)).map(activity => <article className="jr-activity" key={activity.id}><div className="jr-activity-art">{data.settings?.imageEnabled !== false && activity.imageEnabled !== false && activity.imageUrl ? <img src={activity.imageUrl} alt="" loading="lazy" onError={event => { event.currentTarget.style.display = 'none'; }}/>: <BookOpen size={42}/>}</div><div className="jr-activity-body"><span className="jr-eyebrow">{activity.source?.app === 'stories' ? 'وقت القصة' : 'نشاط تفاعلي'}</span><h3>{activity.title}</h3><p>{activity.description}</p><button className="jr-secondary" disabled={busy} onClick={() => start(activity.id)}><Play size={16}/> افتح النشاط</button></div></article>)}</div>
      </>}
      {view === 'history' && <section className="jr-history"><div className="jr-section-heading"><div><span className="jr-eyebrow">كل محاولة لها مكانها</span><h2>ما تعلمته وما أعود إليه</h2><p>ملاحظات المعلم توضّح خطوتك التالية. استخدام المساعدة جزء من التعلّم.</p></div></div>
        {asList(data.state?.attempts).length ? <div className="jr-history-list">{[...data.state.attempts].reverse().map(item => { const goal = goals.find(goal => goal.id === item.goalId); const activity = asList(data.catalog?.activities).find(a => a.id === item.activityId); return <article key={item.id}><div className="jr-history-icon">{item.kind === 'source' ? '🎲' : goal?.track === 'writing' ? '✍️' : '🌱'}</div><div className="jr-history-content"><h3>{goal?.title || activity?.title || 'نشاط من رحلتي'}</h3><div className="jr-history-meta"><span className={`jr-badge ${statusTone(item.observation?.rating || item.status)}`}>{item.observation ? (item.observation.rating === 'independent' ? 'أنجزت باستقلال' : item.observation.rating === 'supported' ? 'أنجزت بمساعدة' : statusLabel(item.observation.rating)) : statusLabel(item.status)}</span>{item.helpUsed && <span>استخدمت المساعدة</span>}<time dateTime={item.updatedAt} dir="ltr">{journeyDate(item.updatedAt)}</time></div>{item.observation?.note && <p className="jr-teacher-note">ملاحظة معلمي: {item.observation.note}</p>}{item.submission?.text && <p className="jr-written-response">{item.submission.text}</p>}</div><button className="jr-icon-button" aria-label="العودة إلى هذه المحاولة" disabled={busy} onClick={async () => { if (await send({ action: 'resume', attemptId: item.id })) setPlaying(true); }}><RotateCcw size={18}/></button></article>; })}</div> : <div className="jr-empty"><span className="jr-empty-icon">🌱</span><h3>هنا ستظهر خطواتك الأولى</h3><p>ابدأ هدفاً أو نشاطاً، وسيُحفظ عملك في رحلتك.</p><button className="jr-primary" onClick={() => setView('journey')}>اختر أول خطوة</button></div>}
      </section>}
      <footer className="jr-footer"><span>أكاديمية عارم · نتعلم العربية لنستخدمها</span><Link href="/library">كل المكتبة <ArrowLeft size={15}/></Link></footer>
    </>}
  </main>;
}
