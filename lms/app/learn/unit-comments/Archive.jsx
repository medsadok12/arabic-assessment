'use client';

import { useEffect, useRef, useState } from 'react';
import { commentLessons } from '../../../lib/unit-comment-catalog.mjs';
import { commentUrl } from '../../../lib/unit-comment-position.mjs';
import s from './Archive.module.css';

const units = [...new Set(commentLessons.map(row => row.unit))];
const format = new Intl.DateTimeFormat('ar-QA-u-nu-latn', {
  day:'numeric', month:'long', year:'numeric', hour:'numeric', minute:'2-digit', timeZone:'Asia/Qatar'
});
function mark(row) {
  if (row.kind === 'exercise') return 'الجزء ' + row.part + ' · التدريب ' + row.exercise;
  if (row.kind === 'practice') return 'أجرّب ما تعلّمت · ' + (row.step ? 'الخطوة ' + row.step : 'الحصيلة');
  return row.kind === 'paper' ? 'ورقة الكتابة · الصفحة ' + row.step : 'صفحة الدرس';
}

function Note({ row, preview }) {
  const entry = commentLessons.find(item => item.lesson === row.lesson && item.unit === row.unit);
  const title = entry?.parts[row.part-1]?.[row.exercise-1]?.[1];
  const target = entry && (row.kind !== 'exercise' || title);
  return <li className={s.row}>
    <div className={s.point}>
      <span>الوحدة {row.unit} · الدرس {row.lesson}</span>
      <strong>{entry?.title}</strong>
      <span>{mark(row)}</span>
      {title && <b>{title}</b>}
    </div>
    <div className={s.body}>
      <div className={s.by}><bdi>{row.author}</bdi>
        <time dateTime={row.createdAt}>{format.format(new Date(row.createdAt))}</time></div>
      <p dir="auto">{row.body}</p>
    </div>
    {target && <a className={s.visit} href={preview ? '/?at=' + encodeURIComponent(commentUrl(entry,row)) : commentUrl(entry,row)}
        target="_blank" rel="noopener noreferrer" aria-label={'فتح موضع التعليق في الدرس ' + row.lesson + '، ' + mark(row)}>
      فتح الموضع <span aria-hidden="true">↖</span></a>}
  </li>;
}

export default function Archive({preview = false}) {
  const [unit,setUnit]=useState('');
  const [lesson,setLesson]=useState('');
  const [query,setQuery]=useState('');
  const [entries,setEntries]=useState([]);
  const [admin,setAdmin]=useState(null);
  const [cursor,setCursor]=useState(null);
  const [busy,setBusy]=useState(true);
  const [error,setError]=useState('');
  const latest = useRef(null);
  const viewer = useRef(null);
  const area = useRef(null);
  const request = useRef(null);
  const filter = new URLSearchParams();
  if (unit) filter.set('unit',unit);
  if (lesson) filter.set('lesson',lesson);
  if (query.trim()) filter.set('q',query.trim());
  const params=filter.toString();
  async function load(values,after=null) {
    latest.current?.abort();
    const job = new AbortController();
    latest.current=job;
    const search = new URLSearchParams(values);
    if (after) search.set('cursor',after);
    setBusy(true); setError('');
    if (!after) { setCursor(null); setEntries([]); }
    const timer = setTimeout(()=>job.abort(),15000);
    try {
      const res = await fetch('/api/unit-comments?' + search,{
        credentials:'same-origin', cache:'no-store', mode:'same-origin', redirect:'error',
        referrerPolicy:'no-referrer', signal:job.signal
      });
      if (latest.current !== job) return;
      if (!res.ok) {
        if ([401,403].includes(res.status)) { setEntries([]); setCursor(null); setAdmin(null); }
        setError(res.status===401 ? 'انتهت جلسة الدخول. افتح الصفحة من حسابك مجدّدًا.' :
          res.status===403 ? 'هذا السجلّ خاص بالمعلّمين والإدارة.' :
          res.status===400 ? 'راجع نصّ البحث أو ابدأ بحثًا جديدًا.' : 'تعذّر تحميل التعليقات الآن.');
        return;
      }
      const data = await res.json();
      if (latest.current !== job) return;
      if (after && data.viewer !== viewer.current) {
        setEntries([]); setCursor(null); setAdmin(null);
        setError('تغيّر الحساب. حدّث السجلّ.');
        return;
      }
      viewer.current=data.viewer;
      if (!Array.isArray(data.comments)) throw Error('invalid page');
      setAdmin(data.admin === true);
      setEntries(prev => [...new Map([...(after ? prev : []), ...data.comments].map(x=>[x.id,x])).values()]);
      setCursor(data.nextCursor || null);
    } catch {
      if (latest.current === job) setError('تعذّر الوصول إلى السجلّ. تأكّد من الاتصال ثمّ أعد المحاولة.');
    } finally {
      clearTimeout(timer);
      if (latest.current === job) setBusy(false);
    }
  }
  useEffect(()=>{
    let timer;
    const cancel=()=>{ clearTimeout(timer); latest.current?.abort(); latest.current=null; };
    const clear=()=>{ cancel(); setEntries([]); setAdmin(null); setCursor(null); };
    const hide=()=>{
      if (area.current) area.current.hidden=true;
      clear(); viewer.current=null;
      setQuery(''); setLesson(''); setUnit(''); setError(''); setBusy(true);
    };
    const show=()=>{
      if(document.visibilityState==='hidden')return;
      if(area.current) area.current.hidden=false;
      load('');
    };
    const changed=()=>document.visibilityState==='hidden' ? hide() : show();
    const restore=ev=>{ if(ev.persisted) show(); };
    clear(); setBusy(true); setError('');
    const update=()=>{ cancel(); load(params); };
    request.current=update;
    if(document.visibilityState!=='hidden')timer=setTimeout(update,params.includes('q=') ? 300 : 0);
    document.addEventListener('visibilitychange',changed);
    window.addEventListener('pagehide',hide);
    window.addEventListener('pageshow',restore);
    return ()=>{ cancel(); document.removeEventListener('visibilitychange',changed); window.removeEventListener('pagehide',hide); window.removeEventListener('pageshow',restore); };
  },[params]);
  const options=commentLessons.filter(e=>!unit || e.unit===Number(unit));
  return <main className={s.archive} dir="rtl" lang="ar">
    <section ref={area}>
      <a className={s.back} href={preview ? '/' : '/learn/units'}>→ {preview ? 'العودة إلى المعاينة' : 'العودة إلى الدروس'}</a>
      <div className={s.top}>
        <div><h1>{preview ? 'سجلّ تعليقات التجربة' : 'سجلّ تعليقات الدروس'}</h1>
          <p>{preview ? 'تُحفظ تعليقاتك التجريبية هنا فقط، في سجلّ منفصل عن موقع الأكاديمية.' :
            admin === null ? 'أكاديمية عارم' : admin ? 'تعليقات المعلّمين والإدارة على الدروس، من الأحدث إلى الأقدم.' :
            'تظهر هنا تعليقاتك فقط. تستطيع الإدارة قراءتها ومتابعتها.'}</p></div>
        <button type="button" disabled={busy} onClick={()=>request.current?.()}>تحديث السجلّ</button>
      </div>
      <form className={s.filter} role="search" onSubmit={ev=>{ ev.preventDefault(); request.current?.(); }}>
        <label>البحث<input type="search" value={query} maxLength={120}
          placeholder={preview ? 'ابحث في التعليقات' : 'كلمة في التعليق أو اسم المعلّم'} onChange={ev=>setQuery(ev.target.value)}/></label>
        <label>الوحدة<select value={unit} onChange={ev=>{setUnit(ev.target.value); setLesson('');}}>
          <option value="">كلّ الوحدات</option>
          {units.map(n=><option key={n} value={n}>الوحدة {n}</option>)}
        </select></label>
        <label>الدرس<select value={lesson} onChange={ev=>setLesson(ev.target.value)}>
          <option value="">كلّ الدروس</option>
          {options.map(e=><option key={e.lesson} value={e.lesson}>{e.lesson} · {e.title}</option>)}
        </select></label>
        <button type="button" onClick={()=>{setQuery('');setUnit('');setLesson('');}} disabled={!query&&!unit&&!lesson}>مسح البحث</button>
      </form>
      <div className={s.meta}><strong role="status">{busy ? 'جارٍ التحميل…' : error ? '' :
          entries.length ? 'التعليقات المعروضة ' + entries.length : 'لا توجد تعليقات'}</strong><span>بتوقيت قطر</span></div>
      {entries.length>0 && <ul className={s.list}>{entries.map(row=><Note key={row.id} row={row} preview={preview}/>)}</ul>}
      {!error && !busy && !entries.length && <div className={s.empty}>
        <svg width="42" height="42" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.6" aria-hidden="true"><path d="M7 4h10a4 4 0 0 1 4 4v6a4 4 0 0 1-4 4h-5l-5 3v-3a4 4 0 0 1-4-4V8a4 4 0 0 1 4-4ZM8 9h8m-5 4h5"/></svg>
        <p>{params ? 'لم نجد تعليقًا مطابقًا. غيّر الدرس أو كلمات البحث.' : 'افتح أيّ تدريب واضغط «ملاحظات المعلّمين» لحفظ أول تعليق.'}</p>
        {!params && <a className={s.visit} href={preview ? '/' : '/learn/units'}>فتح الدروس</a>}
      </div>}
      {error && <p className={s.problem} role="alert">{error}</p>}
      {(cursor || error) && <button className={s.more} type="button" disabled={busy}
        onClick={()=>load(params,cursor)}>{error ? 'إعادة المحاولة' : 'عرض المزيد'}</button>}
    </section>
  </main>;
}
