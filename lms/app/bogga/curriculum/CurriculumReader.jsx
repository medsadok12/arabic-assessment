'use client';
import { useState } from 'react';
import Link from 'next/link';
import { parseDisplayDocument } from '../../../lib/curriculum-format';
import styles from './curriculum.module.css';

const names = {README:'المدخل',FOUNDATION:'خريطة التأسيس',FRAMEWORK:'الإطار العلمي والتربوي',AUDIT:'جرد التطبيقات',VOCABULARY:'بنك المفردات',READING:'الحروف والقراءة',DECISIONS:'القرارات المعتمدة',STATUS:'سجل الإنجاز والاستئناف'};
function RichLine({text, ids}) {
  return String(text || '').split(/(`[^`]*`|\*\*[^*]+\*\*|\[[^\]]+\]\([^)]+\))/g).map((part,i)=>{
    if(part.startsWith('`') && part.endsWith('`'))return <code key={i} dir="auto">{part.slice(1,-1)}</code>;
    if(part.startsWith('**') && part.endsWith('**'))return <strong key={i}><RichLine text={part.slice(2,-2)} ids={ids}/></strong>;
    const m=part.match(/^\[([^\]]+)\]\(([^)]+)\)$/);
    if(!m) return <span key={i}>{part}</span>;
    const local=m[2].replace(/\.md$/, '');
    if(ids.includes(local)) return <a key={i} href={'#'+local}>{m[1]}</a>;
    if(/^https:\/\//i.test(m[2])) return <a key={i} href={m[2]} target="_blank" rel="noopener noreferrer">{m[1]}</a>;
    return <span key={i}>{m[1]}</span>;
  });
}
function DocumentBlock({block, ids, title}) {
  const rich = text => <RichLine text={text} ids={ids}/>;
  if(block.kind === 'heading') {
    const Heading = `h${Math.min(6,block.level + 1)}`;
    return <Heading>{rich(block.text)}</Heading>;
  }
  if(block.kind === 'table') return <div className={`${styles.tableScroll} table-scroll-wrapper`} role="region" tabIndex={0} aria-label={`جدول في ${title}`}>
    <table className={styles.table}><thead><tr>{block.headers.map((cell,index)=><th key={index} scope="col" style={{textAlign:block.alignments[index]}}>{rich(cell)}</th>)}</tr></thead>
      <tbody>{block.rows.map((row,index)=><tr key={index}>{row.map((cell,column)=><td key={column} style={{textAlign:block.alignments[column]}}>{rich(cell)}</td>)}</tr>)}</tbody>
    </table>
  </div>;
  if(block.kind === 'list') {
    const List = block.ordered ? 'ol' : 'ul';
    return <List className={styles.list} {...(block.ordered ? {start:block.start} : {})}>{block.items.map((item,index)=><li key={index}>{rich(item)}</li>)}</List>;
  }
  if(block.kind === 'code') return <pre className={styles.codeBlock} dir="auto"><code>{block.text}</code></pre>;
  if(block.kind === 'quote') return <blockquote className={styles.quote}>{rich(block.text)}</blockquote>;
  if(block.kind === 'rule') return <hr className={styles.rule}/>;
  return <p>{rich(block.text)}</p>;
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
    <header id="documents" className={styles.header}>
      <a href="#units" className={styles.back}>العودة إلى الوحدات والتدريبات ↑</a>
      <p className={styles.kicker}>أكاديمية عارم · إدارة المنهج</p>
      <h1>المرجعية التربوية</h1>
      <p>وثيقة حيّة تتطور مع كل مرحلة معتمدة. المقترحات ليست منهجاً نهائياً.</p>
      <div className={styles.actions}>
        <Link href="/journey/manage" className={styles.journeyLink}>إدارة الرحلة ومتابعة المتعلمين</Link>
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
          {parseDisplayDocument(d.markdown).map((block,index)=><DocumentBlock key={index} block={block} ids={ids} title={names[d.id]||d.title||d.id}/>)}
        </section>)}
      </article>
    </div>
  </div>;
}
