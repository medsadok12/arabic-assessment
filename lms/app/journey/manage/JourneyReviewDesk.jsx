'use client';
import { useCallback, useEffect, useRef, useState } from 'react';
import { RefreshCw, Save, Search } from 'lucide-react';
import { displayNumber } from '../../../lib/display-number';
import { RATINGS, asList, journeyDate, statusLabel, statusTone, textOf } from '../journey-ui';

function ReviewCard({ attempt, goal, activity, onSave, busy }) {
  goal = goal ? { ...goal, ...attempt.snapshot } : attempt.kind === 'goal' ? attempt.snapshot : null;
  const [rating, setRating] = useState(attempt.observation?.rating || '');
  const [note, setNote] = useState(attempt.observation?.note || '');
  const canReview = ['pending-review', 'awaiting-teacher', 'completed'].includes(attempt.status);
  const [showForm, setShowForm] = useState(!attempt.observation);
  return <article className="jr-review-card"><div className="jr-review-head"><span className={`jr-badge ${statusTone(attempt.status)}`}>{statusLabel(attempt.status)}</span><time dir="ltr" dateTime={attempt.updatedAt}>{journeyDate(attempt.updatedAt)}</time></div><h3>{goal?.title || activity?.title || 'نشاط من الرحلة'}</h3>
    <p>{attempt.kind === 'source' ? 'أثر النشاط الأصلي' : goal?.check?.mode === 'writing' ? 'إجابة مكتوبة بلوحة المفاتيح' : 'أداء يُلاحظ في الحصة'}</p>
    {attempt.submission?.text ? <blockquote className="jr-written-response">{attempt.submission.text}</blockquote> : attempt.draftText ? <div><span className="jr-field-help">مسودة لم تُقدّم بعد</span><blockquote className="jr-written-response">{attempt.draftText}</blockquote></div> : null}
    {attempt.helpUsed && <div className="jr-notice">استُخدمت المساعدة. سيحفظ النظام الإنجاز مع المساعدة حتى إن اختير «باستقلال».</div>}
    {goal && <details className="jr-review-rubric"><summary>ماذا ألاحظ في هذا الهدف؟</summary><p>{goal.teacherAim}</p>{goal.learning?.teacherInstructions && <p>{goal.learning.teacherInstructions}</p>}<p>{textOf(goal.check?.teacherInstructions)}</p>{goal.help?.teacherInstructions && <p>{goal.help.teacherInstructions}</p>}<ul>{asList(goal.check?.criteria).map((criterion,index) => <li key={index}>{textOf(criterion)}</li>)}</ul>{goal.check?.evidenceScope && <p>{goal.check.evidenceScope}</p>}</details>}
    {attempt.kind === 'source' && <p className="jr-field-help">{activity?.evidence?.limits || 'أثر هذا النشاط لا يثبت وحده إتقان مهارة لغوية.'}</p>}
    {attempt.observation && <div className="jr-observation"><strong>{RATINGS.find(item => item.id === attempt.observation.rating)?.title}</strong>{attempt.observation.note && <p>{attempt.observation.note}</p>}<button className="jr-light" onClick={() => setShowForm(value => !value)}>{showForm ? 'إغلاق المراجعة' : 'إضافة ملاحظة أحدث'}</button></div>}
    {!canReview && <p className="jr-field-help">لم تُرسل هذه المحاولة للمراجعة بعد. تبقى المسودة محفوظة للمتعلم.</p>}
    {showForm && canReview && <><div className="jr-rating-buttons" aria-label="ملاحظة المعلم">{RATINGS.map(item => <button key={item.id} className={rating === item.id ? 'active' : ''} aria-pressed={rating === item.id} onClick={() => setRating(item.id)}>{item.title}</button>)}</div><label className="jr-form-label">ملاحظتي والخطوة التالية<textarea value={note} maxLength={2000} onChange={event => setNote(event.target.value)} placeholder="مثال: سمّى الشيء وحده. نجرّب غداً صورة مختلفة."/></label><button className="jr-primary" disabled={busy || !rating} onClick={async () => { if (await onSave(attempt.id, { rating, note })) setShowForm(false); }}><Save size={17}/>حفظ ملاحظة المعلم</button></>}
  </article>;
}

export default function JourneyReviewDesk({ isAdmin }) {
  const [students, setStudents] = useState([]);
  const [studentId, setStudentId] = useState('');
  const [data, setData] = useState(null);
  const [filter, setFilter] = useState('pending');
  const [query, setQuery] = useState('');
  const [busy, setBusy] = useState(false);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');
  const request = useRef(0), locked = useRef(false), retryBody = useRef(null);

  const loadStudents = useCallback(async () => {
    setError(''); setLoading(true);
    try {
      const response = await fetch('/api/learning-journey/reviews', { cache: 'no-store' });
      const body = await response.json();
      if (!response.ok) throw new Error(body.error || 'تعذّر تحميل قائمة الطلاب.');
      setStudents(asList(body.students));
    } catch (err) { setError(err.message); }
    finally { setLoading(false); }
  }, []);
  useEffect(() => { loadStudents(); }, [loadStudents]);
  const loadStudent = useCallback(async id => {
    const seq = ++request.current;
    retryBody.current = null;
    setStudentId(id); setData(null); setError(''); setNotice('');
    if (!id) return;
    setLoading(true);
    try {
      const response = await fetch(`/api/learning-journey/reviews?studentId=${encodeURIComponent(id)}`, { cache: 'no-store' });
      const body = await response.json();
      if (!response.ok) throw new Error(body.error || 'تعذّر تحميل رحلة الطالب.');
      if (request.current === seq) setData(body);
    } catch (err) { if (request.current === seq) setError(err.message); }
    finally { if (request.current === seq) setLoading(false); }
  }, []);

  async function saveObservation(attemptId, observed, retry = false) {
    if (locked.current || !data) return false;
    if (data.identity?.id !== studentId || (retry && retryBody.current?.studentId !== studentId)) {
      retryBody.current = null; setError('تغيّر الطالب المحدد. افتح رحلته مجدداً قبل حفظ الملاحظة.'); return false;
    }
    const seq = request.current;
    locked.current = true; setBusy(true); setError(''); setNotice('');
    const body = retry ? retryBody.current : { action: 'observe', studentId, attemptId, observed, requestId: crypto.randomUUID(), version: data.state?.version };
    retryBody.current = body;
    try {
      const response = await fetch('/api/learning-journey', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) });
      const result = await response.json();
      if (!response.ok) { if (response.status === 409) retryBody.current = null; throw new Error(result.error || 'تعذّر حفظ الملاحظة.'); }
      if (request.current !== seq || result.identity?.id !== studentId) { retryBody.current = null; return false; }
      retryBody.current = null; setData(result); setNotice('حُفظت الملاحظة وأصبحت متاحة في رحلة الطالب.');
      setStudents(previous => previous.map(student => student.id === studentId ? { ...student, pendingCount: asList(result.state?.attempts).filter(item => ['pending-review','awaiting-teacher'].includes(item.status)).length } : student));
      return true;
    } catch (err) { setError(err.message); return false; }
    finally { locked.current = false; setBusy(false); }
  }
  const attempts = asList(data?.state?.attempts).filter(item => filter === 'all' || ['awaiting-teacher','pending-review'].includes(item.status));

  return <>
    {error && <div className="jr-error" role="alert"><span>{error}</span><div>{retryBody.current && <button disabled={busy} onClick={() => saveObservation(null,null,true)}>إعادة الحفظ</button>}<button disabled={busy} onClick={() => studentId ? loadStudent(studentId) : loadStudents()}>إعادة التحميل</button></div></div>}{notice && <div className="jr-notice" role="status">{notice}</div>}
    <div className="jr-manager-grid"><aside className="jr-side-list" aria-label="الطلاب"><label className="jr-search"><Search size={17}/><input value={query} onChange={event => setQuery(event.target.value)} placeholder="ابحث عن طالب…" aria-label="ابحث عن طالب"/></label>{students.filter(student => !query || (student.name || '').includes(query)).map(student => <button key={student.id} disabled={busy} className={studentId === student.id ? 'active' : ''} onClick={() => loadStudent(student.id)}><strong>{student.name || 'طالب'}</strong><small>{displayNumber(student.pendingCount || 0)} محاولات تنتظر المراجعة</small></button>)}{!students.length && !loading && <p className="jr-field-help">{isAdmin ? 'تظهر هنا رحلات الطلاب بعد أن يبدأوا استخدامها.' : 'لم تُسند إليك رحلات بعد. يحدد المدير الطلاب الذين تتابعهم من صلاحيات الرحلة.'}</p>}<button disabled={busy} onClick={loadStudents}><RefreshCw size={14}/> تحديث القائمة</button></aside>
      <section>{loading ? <div className="jr-loading" role="status">نحمّل سجل الرحلة…</div> : data ? <><div className="jr-section-heading"><div><span className="jr-eyebrow">رحلة الطالب</span><h2>{data.identity?.name}</h2></div><div className="jr-worlds"><button className={filter === 'pending' ? 'active' : ''} onClick={() => setFilter('pending')}>تنتظر المراجعة</button><button className={filter === 'all' ? 'active' : ''} onClick={() => setFilter('all')}>كل المحاولات</button></div></div><div className="jr-review-cards">{[...attempts].reverse().map(attempt => <ReviewCard key={`${studentId}:${attempt.id}`} attempt={attempt} goal={asList(data.catalog?.goals).find(goal => goal.id === attempt.goalId)} activity={asList(data.catalog?.activities).find(activity => activity.id === attempt.activityId)} onSave={saveObservation} busy={busy}/>)}</div>{!attempts.length && <div className="jr-empty"><h3>{filter === 'pending' ? 'لا توجد محاولات تنتظر المراجعة' : 'لم يبدأ هذا الطالب محاولاته بعد'}</h3><p>يمكنك فتح كل المحاولات لقراءة الملاحظات السابقة.</p></div>}</> : <div className="jr-empty"><span className="jr-empty-icon">🌱</span><h2>اختر طالباً لمتابعة رحلته</h2><p>ستجد إجاباته المكتوبة، ومحاولاته في الحصة، والملاحظات التي سجّلها المعلم.</p></div>}</section>
    </div>
  </>;
}
