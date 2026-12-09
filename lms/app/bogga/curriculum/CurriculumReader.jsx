'use client';
import { useState } from 'react';
import Link from 'next/link';
import { parseDocument } from '../../../lib/curriculum-format';
import styles from './curriculum.module.css';

const names = {README:'المدخل',FRAMEWORK:'الإطار العلمي والتربوي',AUDIT:'جرد التطبيقات',VOCABULARY:'بنك المفردات',READING:'الحروف والقراءة',DECISIONS:'القرارات المعتمدة',STATUS:'سجل الإنجاز والاستئناف'};
function RichLine({text, ids}) {
  return text.split(/(\[[^\]]+\]\([^)]+\))/g).map((part,i)=>{
    const m=part.match(/^\[([^\]]+)\]\(([^)]+)\)$/);
    if(!m) return <span key={i}>{part}</span>;
    const local=m[2].replace(/\.md$/, '');
    if(ids.includes(local)) return <a key={i} href={'#'+local}>{m[1]}</a>;
    if(/^https:\/\//i.test(m[2])) return <a key={i} href={m[2]} target="_blank" rel="noopener noreferrer">{m[1]}</a>;
    return <span key={i}>{m[1]}</span>;
  });
}
export default function CurriculumReader({documents}) {
  const [busy,setBusy]=useState(false);
  const [error,setError]=useState('');
  const ids=documents.map(d=>d.id);
  async function download() {
    if(busy)return;
    setBusy(true);setError('');
    try {
      const { downloadCurriculumPdf }=await import('../../../lib/curriculum-pdf');
      await downloadCurriculumPdf(documents);
    } catch(e) {
      console.error('Curriculum PDF export failed',e);
      setError('تعذّر تنزيل الملف. يمكنك استعمال زر الطباعة أو إعادة المحاولة.');
    } finally {setBusy(false);}
  }
  return <div className={styles.shell} dir="rtl" lang="ar">
    <header className={styles.header}>
      <Link href="/bogga" className={styles.back}>العودة إلى لوحة الإدارة</Link>
      <p className={styles.kicker}>أكاديمية عارم · إدارة المنهج</p>
      <h1>المرجعية التربوية</h1>
      <p>وثيقة حيّة تتطور مع كل مرحلة معتمدة. المقترحات ليست منهجاً نهائياً.</p>
      <div className={styles.actions}>
        <button type="button" onClick={download} disabled={busy}>{busy?'جارٍ إعداد الملف…':'تنزيل المرجعية كاملة (PDF)'}</button>
        <button type="button" className={styles.secondary} onClick={()=>window.print()}>طباعة / حفظ PDF نصي</button>
      </div>
      {error && <p role="alert" className={styles.error}>{error}</p>}
    </header>
    <div className={styles.layout}>
      <nav aria-label="فهرس المرجعية" className={styles.nav}><h2>الفهرس</h2>
        {documents.map(d=><a key={d.id} href={'#'+d.id}>{names[d.id]||d.id}</a>)}
      </nav>
      <article id="curriculum-document" className={styles.document}>
        {documents.map((d,i)=><section key={d.id} id={d.id} className={styles.section}>
          <div className={styles.index}>القسم {i+1} من {documents.length}</div>
          {parseDocument(d.markdown).map((b,j)=>b.kind==='heading'
            ? <h2 key={j}><RichLine text={b.text} ids={ids}/></h2>
            : b.kind==='bullet'
              ? <p key={j} className={styles.bullet}><span aria-hidden="true">• </span><RichLine text={b.text} ids={ids}/></p>
              : <p key={j}><RichLine text={b.text} ids={ids}/></p>)}
        </section>)}
      </article>
    </div>
  </div>;
}
