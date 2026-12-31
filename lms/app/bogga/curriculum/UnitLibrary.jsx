'use client';

import { useEffect, useRef, useState } from 'react';
import { ArrowUpLeft, ArrowRight, BookOpen, ChevronLeft, Files, List, MessageSquareText, Printer, Search, X } from 'lucide-react';
import { displayDigits, normalizeTerm, searchCatalog, sessionLabel } from '../../../lib/curriculum-units';
import s from './UnitLibrary.module.css';

const unitNames = ['الأولى', 'الثانية', 'الثالثة', 'الرابعة', 'الخامسة', 'السادسة', 'السابعة', 'الثامنة', 'التاسعة'];

function Launch({ href, children, ...props }) {
  // Explicit index filenames avoid slash-normalization redirects and retain activity hashes.
  const target = href.replace(/\/(?=#|$)/, '/index.html');
  return <a href={target} target="_blank" rel="noopener noreferrer" {...props}>{children}</a>;
}

function Activity({ item, lesson }) {
  const label = <>{item.number != null && <bdi dir="ltr">{item.number}</bdi>}<span>{item.title}</span></>;
  return item.hash
    ? <Launch className={s.activity} href={lesson.url + item.hash}>{label}<ArrowUpLeft size={17} /></Launch>
    : <div className={s.activity}>{label}</div>;
}

function LessonContents({ selection, onClose }) {
  const { lesson:l, unit } = selection;
  const [index, setIndex] = useState(selection.index);
  const dialog = useRef(null);
  const list = useRef(null);
  const session = l.sessions[index];
  useEffect(() => {
    const el = dialog.current;
    const previous = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    el.showModal();
    return () => { document.body.style.overflow = previous; el.close(); };
  }, []);
  return (
    <dialog ref={dialog} aria-labelledby="lesson-title" className={s.dialog} data-unit={unit.id}
      onCancel={onClose} onClick={e=>{if(e.target === dialog.current) onClose();}}>
      <div className={s.panel}>
        <header>
          <div><small>{unit.title} · الدرس {l.id}</small><h2 id="lesson-title">{l.title}</h2></div>
          <button type="button" className={s.close} aria-label="إغلاق الفهرس" onClick={onClose}><X size={21}/></button>
        </header>
        <div role="group" aria-label="أجزاء الدرس" className={s.tabs} style={{ '--tabs': l.sessions.length }}>
          {l.sessions.map((v,i) => <button key={i} type="button" aria-pressed={index===i}
            onClick={()=>{setIndex(i); list.current.scrollTop = 0;}}>
            <small>الجزء {sessionLabel(v, i)}</small>{v.title}
          </button>)}
        </div>
        {session.items.some(a=>!a.hash) &&
          <p className={s.guide}>{session.items.some(a=>a.hash) ? 'للبنود التي لا تحمل سهمًا، ' : ''}افتح الدرس واختر الجزء {sessionLabel(session, index)} من فهرسه.</p>}
        <ol ref={list} aria-label={session.title} className={s.items}>
          {session.items.map((a,i)=><li key={i}><Activity item={a} lesson={l}/></li>)}
        </ol>
        <footer>
          <Launch className={s.launch} href={l.url}>فتح الدرس <ArrowUpLeft size={18}/></Launch>
          <Launch className={s.paper} href={l.paper}><Printer size={18}/> ورقة الكتابة</Launch>
        </footer>
      </div>
    </dialog>
  );
}

function LessonRow({ lesson:l, open }) {
  return <li className={s.lesson}>
    <div className={s.row}>
      <Launch href={l.url} className={s.primary} aria-label={'فتح الدرس '+l.id+' · '+l.title}>
        <span className={s.letter} aria-hidden="true">{l.letter}</span>
        <span><small>الدرس {l.id} · {l.letterName}</small><strong>{l.title}</strong></span>
        <ArrowUpLeft size={17} className={s.out}/>
      </Launch>
      <button type="button" className={s.contents} onClick={()=>open(0)}
        aria-label={'أجزاء وتدريبات '+l.title} aria-haspopup="dialog"><List size={17}/> الأجزاء</button>
    </div>
    {l.results?.length > 0 && <ul className={s.results}>
      {l.results.map((a,i) => {
        const label = <><small>الجزء {sessionLabel(l.sessions[a.session], a.session)}{a.number != null && <> · <bdi dir="ltr">{a.number}</bdi></>}</small>
          <span>{a.title}</span></>;
        return <li key={i}>{a.hash
          ? <Launch href={l.url + a.hash}>{label}<ArrowUpLeft size={16}/></Launch>
          : <button type="button" onClick={()=>open(a.session)} aria-haspopup="dialog">{label}<ChevronLeft size={16}/></button>}</li>;
      })}
    </ul>}
  </li>;
}

const home = {
  admin: ['/bogga', 'لوحة الإدارة'],
  teacher: ['/teacher', 'لوحة المعلّم'],
  learner: ['/dashboard', 'لوحتي'],
};

export default function UnitLibrary({ units, failed, audience = 'learner', withReference = false }) {
  const [back, backLabel] = home[audience];
  const reference = withReference && audience === 'admin';
  const [query, setQuery]=useState('');
  const [selection, setSelection]=useState(null);
  const field=useRef(null);
  const visible=searchCatalog(units, query);
  const lessons=units.flatMap(u=>u.lessons);
  const clear=()=>{setQuery(''); field.current.focus();};
  return <section id="units" dir="rtl" lang="ar" className={s.shell} aria-labelledby="level-title">
    <nav className={s.nav} aria-label="مسار المنهج">
      <a href={back}><ArrowRight size={18}/>{backLabel}</a>
      {['teacher','admin'].includes(audience) &&
        <a href="/learn/unit-comments" className={s.docs}><MessageSquareText size={18}/> سجلّ التعليقات</a>}
      {reference && <>
        <span aria-hidden="true">/</span><span>المرجعية التربوية</span>
        <a href="#documents" className={s.docs}><Files size={18}/> وثائق المنهج</a>
      </>}
      {!reference && audience === 'admin' &&
        <a href="/bogga/curriculum" className={s.docs}><Files size={18}/> المرجعية التربوية</a>}
      {audience === 'learner' &&
        <a href="/journey" className={s.docs}><BookOpen size={18}/> رحلتي التعليمية</a>}
    </nav>
    <header className={s.head}>
      <div><h1 id="level-title">وحدات المستوى الأوّل</h1>
        {lessons.length>0 && <p>{units.length} وحدات <i/> {lessons.length} {lessons.length > 10 ? 'درسًا' : 'دروس'} <i/> <span>خطّة المستوى 28 درسًا، لكلّ درس أربعة أجزاء</span></p>}
      </div>
      <div className={s.search} role="search">
        <Search size={20}/><input type="text" ref={field} value={query} onChange={e=>setQuery(displayDigits(e.target.value))}
          onKeyDown={e=>{if(e.key==='Escape')clear();}} aria-label="ابحث عن وحدة أو درس أو حرف أو جزء أو تدريب"
          placeholder="ابحث عن درس أو حرف أو جزء أو تدريب…"/>
        {query && <button type="button" aria-label="مسح البحث" onClick={clear}><X size={18}/></button>}
      </div>
    </header>
    {failed ? <p className={s.empty} role="alert">تعذّر تحميل الوحدات. <a href={reference ? '/bogga/curriculum' : '/learn/units'}>إعادة المحاولة</a></p>
     : !visible.length ? <div className={s.empty} role="status">لم نجد ما يطابق بحثك. <button type="button" onClick={clear}>عرض كل الدروس</button></div>
     : <div className={s.grid}>
      {visible.map(unit=><article key={unit.id} data-unit={unit.id} className={s.unit}>
        <Launch href={unit.url} className={s.cover} aria-label={'فتح الوحدة '+unit.title}>
          <img alt="" src={unit.cover} width="860" height="420"/>
          <div><span>الوحدة {unitNames[unit.id-1] || unit.id}</span>
          <h2>{unit.title}</h2><strong>فتح الوحدة <ArrowUpLeft size={16}/></strong></div>
        </Launch>
        <ol className={s.lessons}>
          {unit.lessons.map(l=><LessonRow key={l.id} lesson={l} open={index=>setSelection({unit,lesson:l,index})}/>)}
        </ol>
      </article>)}
    </div>}
    {!failed && !normalizeTerm(query) && <p className={s.tip}><BookOpen size={17}/> اختر «الأجزاء» لفتح أيّ تدريب أو طباعة ورقة الكتابة.{audience !== 'learner' && ' يحدّد المعلّم أين يتوقّف وأين يستأنف بحسب مستوى المتعلّمين وعددهم وتقدّمهم.'}</p>}
    {selection && <LessonContents selection={selection} onClose={()=>setSelection(null)}/>}
  </section>;
}
