'use client';
import { useEffect, useRef, useState } from 'react';
import { ArrowRight, Check, ChevronLeft, ExternalLink, HelpCircle, Save, Volume2 } from 'lucide-react';
import { RATINGS, asList, safeSourceHref, statusLabel, textOf } from './journey-ui';

export default function JourneyPlayer({ data, busy, send, onExit }) {
  const attempt = data.state.activeAttempt;
  const currentGoal = asList(data.catalog?.goals).find(item => item.id === attempt.goalId);
  const goal = currentGoal ? { ...currentGoal, ...attempt.snapshot } : attempt.kind === 'goal' ? attempt.snapshot : null;
  const activity = asList(data.catalog?.activities).find(item => item.id === attempt.activityId);
  const [draft, setDraft] = useState(attempt.draftText || '');
  const savedDraft = useRef(attempt.draftText || '');
  const [saved, setSaved] = useState('');
  const [showHelp, setShowHelp] = useState(false);
  const [mediaError, setMediaError] = useState('');
  const [frameReady, setFrameReady] = useState(false);
  const [rating, setRating] = useState('');
  const [note, setNote] = useState('');
  const [saveFailed, setSaveFailed] = useState(false);
  const terminal = ['awaiting-teacher', 'pending-review', 'completed', 'deferred'].includes(attempt.status);
  const source = attempt.kind === 'source' || activity?.kind === 'source';
  const isWriting = goal?.check?.mode === 'writing';
  const unavailable = !activity || activity.enabled === false;
  const changed = activity && attempt.contentVersion !== activity.contentVersion;
  const blocked = unavailable || (changed && !terminal);
  const href = !blocked ? safeSourceHref(activity?.href || activity?.source?.href) : '';
  const step = attempt.step || 'learning';
  const audioRef = useRef(null);
  const frameRef = useRef(null);

  useEffect(() => {
    setDraft(attempt.draftText || ''); savedDraft.current = attempt.draftText || '';
    setShowHelp(false); setSaved(''); setMediaError(''); setRating(''); setNote(''); setSaveFailed(false);
  }, [attempt.id]);
  useEffect(() => { audioRef.current?.pause(); setShowHelp(false); }, [step]);
  useEffect(() => {
    if (draft === savedDraft.current || busy || terminal || !isWriting || saveFailed) return;
    const timer = setTimeout(async () => {
      const value = await send({ action: 'save-draft', attemptId: attempt.id, step, draftText: draft });
      if (value) { savedDraft.current = draft; setSaved('حُفظت مسودتك'); }
      else setSaveFailed(true);
    }, 1300);
    return () => clearTimeout(timer);
  }, [draft, busy, terminal, isWriting, attempt.id, step, send, saveFailed]);

  async function save(stepValue = step, exit = false) {
    if (blocked) { if (exit) onExit(); return true; }
    if (terminal || source) { if (exit) onExit(); return true; }
    const value = await send({ action: 'save-draft', attemptId: attempt.id, step: stepValue, ...(isWriting ? { draftText: draft } : {}) });
    if (value) { savedDraft.current = draft; setSaved('حُفظ مكانك'); setSaveFailed(false); if (exit) onExit(); }
    return Boolean(value);
  }
  async function help() {
    if (await send({ action: 'help', attemptId: attempt.id })) setShowHelp(true);
  }
  async function submit(defer = false) {
    const value = await send({ action: 'submit', attemptId: attempt.id, ...(isWriting ? { text: draft } : {}), ...(defer ? { defer: true } : {}) });
    if (value) { savedDraft.current = draft; setShowHelp(false); setSaved('حُفظت محاولتك'); }
  }
  async function refreshSource() {
    const value = await send({ action: 'refresh-source', attemptId: attempt.id });
    if (value) setSaved(value.state?.activeAttempt?.status === 'completed' ? 'حُفظ إنجاز النشاط.' : 'حُفظ مكانك. لا يوجد إنجاز جديد مؤكد من هذا النشاط بعد.');
  }

  return <section className="jr-player" aria-label="نشاطي الحالي">
    <header className="jr-player-header"><button className="jr-back" disabled={busy} onClick={() => save(step, true)}><ArrowRight size={18}/> العودة إلى رحلتي</button><span className="jr-badge waiting">{statusLabel(attempt.status)}</span></header>
    <div className="jr-player-title"><span className="jr-eyebrow">{source ? 'أتدرّب في المكتبة' : isWriting ? 'أعبّر كتابةً' : 'أتعلّم مع معلمي'}</span><h1>{goal?.title || activity?.title || 'نشاطي'}</h1>{!source && <p>{goal?.childPrompt}</p>}</div>
    {saved && <div className="jr-saved" role="status"><Check size={17}/>{saved}</div>}
    {blocked ? <div className="jr-empty"><h2>{unavailable ? 'هذا النشاط غير متاح حالياً' : 'تحدّث محتوى هذا النشاط'}</h2><p>محاولتك السابقة محفوظة في حصيلتك.</p>{attempt.draftText && <blockquote className="jr-written-response">{attempt.draftText}</blockquote>}{attempt.observation?.note && <p>ملاحظة المعلم: {attempt.observation.note}</p>}<button className="jr-primary" onClick={onExit}>العودة إلى الرحلة</button>{!unavailable && <button className="jr-secondary" disabled={busy} onClick={() => send({ action: 'start', activityId: attempt.activityId, ...(attempt.goalId ? { goalId: attempt.goalId } : {}) })}>ابدأ النسخة الحالية</button>}</div> : source ? <>
      <div className="jr-source-intro"><p>{activity?.description}</p>{activity?.launch?.kind === 'entry' && <p>اختر التدريب الذي تريده داخل النشاط، ثم عد إلى الرحلة.</p>}<div className="jr-source-actions"><button className="jr-primary" disabled={busy} onClick={refreshSource}><Save size={17}/> حفظ ما أنجزته</button>{href && <a className="jr-secondary" href={href}>افتح بملء الصفحة <ExternalLink size={16}/></a>}<button className="jr-light" disabled={busy} onClick={async () => { if (await send({ action: 'refresh-source', attemptId: attempt.id })) onExit(); }}>حفظ والعودة إلى الرحلة</button></div></div>
      {href ? <div className="jr-game-frame">{!frameReady && <div className="jr-frame-loading" role="status">جارٍ فتح النشاط…</div>}<iframe ref={frameRef} key={attempt.id} src={href} title={activity?.title || 'نشاط أكاديمية عارم'} allow="autoplay; fullscreen" allowFullScreen onLoad={() => setFrameReady(true)}/></div> : <div className="jr-error">رابط هذا النشاط غير متاح. عد إلى الرحلة واختر نشاطاً آخر.</div>}
      <details className="jr-details"><summary>ماذا يحفظ هذا النشاط؟</summary><p>{activity?.evidence?.limits || 'يحفظ سجل النشاط ما اكتمل داخله.'}</p><p>يُراجَع الإنجاز من سجل النشاط. فتح الصفحة وحده لا يسجّل إكمالاً.</p></details>
    </> : terminal ? <div className="jr-submitted">
      <span className="jr-result-icon">{attempt.status === 'completed' ? '🌟' : attempt.status === 'deferred' ? '🌱' : '💌'}</span>
      <h2>{attempt.status === 'completed' ? 'وصلت ملاحظة معلمك' : attempt.status === 'deferred' ? 'نعود إلى هذه الخطوة لاحقاً' : 'وصلت محاولتك إلى الرحلة'}</h2><p>{attempt.status === 'pending-review' ? 'حُفظت إجابتك المكتوبة ليقرأها المعلم ويكتب لك خطوتك التالية.' : attempt.status === 'awaiting-teacher' ? 'يلاحظ المعلم ما تستطيع فعله في الحصة، ثم يسجّل ملاحظته هنا.' : attempt.status === 'deferred' ? 'لم تُسجّل هذه المحاولة كإخفاق. يمكنك المحاولة عندما تكون مستعداً.' : 'يمكنك مواصلة رحلتك أو التدريب مرة أخرى.'}</p>
      {attempt.submission?.text && <blockquote className="jr-written-response">{attempt.submission.text}</blockquote>}
      {attempt.observation && <div className="jr-observation"><strong>{RATINGS.find(item => item.id === attempt.observation.rating)?.title}</strong>{attempt.observation.note && <p>{attempt.observation.note}</p>}</div>}
      {attempt.helpUsed && <span className="jr-badge help">استخدمت المساعدة في هذه المحاولة</span>}
      {data.identity?.preview && ['pending-review','awaiting-teacher'].includes(attempt.status) && <div className="jr-preview-review"><h3>جرّب الآن ملاحظة المعلم</h3><p>هذا المثال يشرح ما سيراه المعلم في لوحة المتابعة.</p><div className="jr-rating-buttons">{RATINGS.map(item => <button key={item.id} aria-pressed={rating === item.id} className={rating === item.id ? 'active' : ''} onClick={() => setRating(item.id)}>{item.title}</button>)}</div><label>ملاحظة للمتعلم<textarea value={note} maxLength={2000} onChange={event => setNote(event.target.value)} placeholder="ما الخطوة التالية؟"/></label><button className="jr-primary" disabled={busy || !rating} onClick={() => send({ action: 'observe', studentId: data.identity.id, attemptId: attempt.id, observed: { rating, note } })}>حفظ الملاحظة التجريبية</button></div>}
      <div className="jr-player-actions"><button className="jr-primary" onClick={onExit}>أواصل رحلتي <ChevronLeft size={18}/></button><button className="jr-secondary" disabled={busy} onClick={() => send({ action: 'start', activityId: attempt.activityId, goalId: attempt.goalId })}>أجرّب مرة أخرى</button></div>
    </div> : <>
      <ol className="jr-stage-tabs" aria-label="خطوات النشاط"><li className={step === 'learning' ? 'active' : 'done'}><span>1</span> أتعلّم</li><li className={step === 'check' ? 'active' : ''}><span>2</span> أجرّب بنفسي</li><li><span>3</span> ملاحظة معلمي</li></ol>
      {step === 'learning' ? <div className="jr-lesson"><div className="jr-lesson-main"><h2>لنجرّب معاً</h2><ol className="jr-instructions">{asList(goal?.learning?.steps).map((item,index) => <li key={index}>{textOf(item)}</li>)}</ol>{goal?.learning?.example && <div className="jr-example"><span>مثال أتدرّب عليه</span><p>{textOf(goal.learning.example)}</p></div>}
        {data.settings?.soundEnabled !== false && goal?.audioEnabled !== false && goal?.audioUrl && <div className="jr-audio"><Volume2 size={20}/><audio ref={audioRef} controls preload="none" src={goal.audioUrl} onError={() => setMediaError('تعذّر تشغيل التسجيل. يمكنك متابعة التدريب مع المعلم.')} aria-label="تسجيل مثال التعلم"/></div>}
        {mediaError && <p className="jr-notice" role="status">{mediaError}</p>}
      </div>{data.settings?.imageEnabled !== false && goal?.imageEnabled !== false && goal?.imageUrl && <div className="jr-lesson-image"><img src={goal.imageUrl} alt={goal.imageAlt || 'وسيلة هذا النشاط'} onError={event => { event.currentTarget.style.display = 'none'; setMediaError('تعذّر تحميل صورة النشاط.'); }}/></div>}</div> : <div className="jr-check"><span className="jr-eyebrow">أحاول دون النظر إلى المثال</span><h2>{goal?.check?.prompt || 'حان دورك. جرّب هذه الخطوة مع معلمك.'}</h2>{goal?.check?.displayText && <div className="jr-check-text" aria-label="نص المحاولة">{goal.check.displayText}</div>}{!isWriting && <p className="jr-live-instruction">أقدّم محاولتي أمام المعلم. يسجّل المعلم ملاحظته بعد أن يسمعني أو يراني.</p>}{isWriting && <label className="jr-writing-label">إجابتي المكتوبة<textarea autoFocus spellCheck={false} autoCorrect="off" autoComplete="off" autoCapitalize="off" value={draft} maxLength={5000} onChange={event => { setDraft(event.target.value); setSaved(''); setSaveFailed(false); }} placeholder="أكتب محاولتي هنا…" rows={5}/><span className="jr-draft-state">{busy ? 'جارٍ الحفظ…' : draft !== savedDraft.current ? 'توجد تغييرات لم تُحفظ بعد' : 'المسودة محفوظة'}</span></label>}
        <div className="jr-help-row"><button className="jr-help-button" disabled={busy} onClick={help}><HelpCircle size={19}/>{showHelp ? 'عُرضت المساعدة' : 'أحتاج مساعدة'}</button>{attempt.helpUsed && <span>ستُحفظ المحاولة مع المساعدة التي استخدمتها.</span>}</div>
        {showHelp && <aside className="jr-help-panel"><h3>لنأخذ خطوة أصغر</h3><ol>{asList(goal?.help?.steps).map((item,index) => <li key={index}>{textOf(item)}</li>)}</ol>{goal?.learning?.example && <p className="jr-example-text">{textOf(goal.learning.example)}</p>}</aside>}
      </div>}
      <div className="jr-player-actions">{step === 'learning' ? <button className="jr-primary" disabled={busy} onClick={() => save('check')}>أنا مستعد للمحاولة <ChevronLeft size={18}/></button> : <><button className="jr-primary" disabled={busy || (isWriting && !draft.trim())} onClick={() => submit(false)}>{isWriting ? 'أرسل إجابتي إلى المعلم' : 'أنهيت محاولتي أمام المعلم'}<Check size={18}/></button><button className="jr-light" disabled={busy} onClick={() => submit(true)}>أحاول لاحقاً</button></>}<button className="jr-secondary" disabled={busy} onClick={() => save(step, true)}><Save size={17}/>حفظ وإكمال لاحقاً</button></div>
      {data.identity?.preview && (goal?.learning?.teacherInstructions || goal?.check?.teacherInstructions) && <details className="jr-details"><summary>إرشادات المعلم لهذه الخطوة</summary>{goal.learning?.teacherInstructions && <p>{textOf(goal.learning.teacherInstructions)}</p>}<p>{textOf(goal.check.teacherInstructions)}</p>{goal.help?.teacherInstructions && <p>{textOf(goal.help.teacherInstructions)}</p>}<ul>{asList(goal.check.criteria).map((item,index) => <li key={index}>{textOf(item)}</li>)}</ul>{goal.check.evidenceScope && <p>{goal.check.evidenceScope}</p>}</details>}
    </>}
  </section>;
}
