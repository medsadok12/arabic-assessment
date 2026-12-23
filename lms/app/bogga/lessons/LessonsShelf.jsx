'use client';

import { useRef, useState } from 'react';
import styles from './LessonsShelf.module.css';

const api = '/api/bogga/lessons';
const shapes = {
  book: 'M12 6C9 4 6 3 2 4v15c4-1 7 0 10 2 3-2 6-3 10-2V4c-4-1-7 0-10 2Zm0 0v15',
  home: 'M3 10 12 3l9 7v10H3V10Zm6 10v-7h6v7',
  lock: 'M6 10h12a2 2 0 0 1 2 2v7a2 2 0 0 1-2 2H6a2 2 0 0 1-2-2v-7a2 2 0 0 1 2-2Zm1 0V7a5 5 0 0 1 10 0v3m-5 4v3',
  plus: 'M12 5v14M5 12h14',
  close: 'm6 6 12 12M18 6 6 18',
  link: 'M10 13a5 5 0 0 0 7 .1l3-3a5 5 0 0 0-7-7l-1.7 1.7M14 11a5 5 0 0 0-7-.1l-3 3a5 5 0 0 0 7 7l1.7-1.7',
  launch: 'M14 3h7v7m0-7L10 14M9 4H5a2 2 0 0 0-2 2v13a2 2 0 0 0 2 2h13a2 2 0 0 0 2-2v-4',
  remove: 'M4 6h16M9 6V3h6v3M6 6l1 15h10l1-15M10 10v7m4-7v7',
};

function Icon({ name, size = 19 }) {
  return (
    <svg aria-hidden="true" width={size} height={size} viewBox="0 0 24 24" fill="none"
      stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round">
      <path d={shapes[name]} />
    </svg>
  );
}

function safeLink(value) {
  if (typeof value !== 'string' || !/^https:\/\/[^/\s]/i.test(value) || /[\s\\]/.test(value)) return null;
  try {
    const parsed = new URL(value);
    return parsed.protocol === 'https:' && parsed.hostname && !parsed.username && !parsed.password
      ? parsed : null;
  } catch {
    return null;
  }
}

function Lesson({ item }) {
  if (!/^[a-z0-9][a-z0-9-]{0,78}$/.test(item.slug)) return null;
  const base = api + '/' + encodeURIComponent(item.slug);
  return (
    <a className={styles.card} href={base + '/index.html'} target="_blank" rel="noopener noreferrer">
      <span aria-hidden="true" className={styles.cover}
        style={{ backgroundImage: 'url("' + base + '/assets/scene.webp")' }} />
      <div className={styles.details}>
        <span className={styles.category}>درس تفاعلي</span>
        <h2>{item.title}</h2>
        {item.description && <p>{item.description}</p>}
        <span className={styles.launch}>فتح الدرس <Icon name="launch" size={17} /></span>
      </div>
    </a>
  );
}

export default function LessonsShelf({ initialItems = [] }) {
  const [items, setItems] = useState(initialItems);
  const [adding, setAdding] = useState(false);
  const [confirming, setConfirming] = useState(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');
  const addButton = useRef(null);
  const inFlight = useRef(false);
  const lessons = items.filter(item => item.kind === 'lesson');
  const links = items.filter(item => item.kind === 'link');

  function edit(open, slug = null) {
    setError('');
    setNotice('');
    setAdding(open);
    setConfirming(slug);
  }

  async function update(method, body) {
    if (inFlight.current) return;
    inFlight.current = true;
    setBusy(true);
    setError('');
    setNotice('');
    try {
      const response = await fetch(api, {
        method, headers: { 'Content-Type': 'application/json' },
        credentials: 'same-origin', redirect: 'error', body: JSON.stringify(body),
      });
      if ([401, 403].includes(response.status)) {
        setError('تعذّر الوصول إلى الدروس. تحقّق من تسجيل الدخول.');
        return;
      }
      if (response.status === 409) {
        setError('هذا الرابط محفوظ بالفعل.');
        return;
      }
      if (!response.ok) throw new Error();
      const result = await response.json();
      if (method === 'POST') {
        const item = result.item;
        if (item?.kind !== 'link' || !item.slug || !safeLink(item.link_url)) throw new Error();
        setItems(prev => [item, ...prev.filter(row => row.kind !== 'link' || row.slug !== item.slug)]);
        setAdding(false);
        setNotice('حُفظ الرابط.');
      } else {
        if (result.ok !== true) throw new Error();
        setItems(prev => prev.filter(row => row.kind !== 'link' || row.slug !== body.slug));
        setConfirming(null);
        setNotice('حُذف الرابط.');
      }
      requestAnimationFrame(() => addButton.current?.focus({ preventScroll: true }));
    } catch {
      setError(method === 'POST' ? 'تعذّر حفظ الرابط. تحقّق من البيانات وحاول مجددًا.' : 'تعذّر حذف الرابط. حاول مجددًا.');
    } finally {
      inFlight.current = false;
      setBusy(false);
    }
  }

  function submit(event) {
    event.preventDefault();
    const fields = new FormData(event.currentTarget);
    const title = String(fields.get('title') || '').trim();
    const url = String(fields.get('url') || '').trim();
    if (!title) return setError('اكتب عنوانًا للرابط.');
    if (title.length > 120) return setError('اختصر العنوان إلى 120 حرفًا أو أقل.');
    const address = safeLink(url);
    if (!address) return setError('أدخل رابطًا آمنًا كاملًا يبدأ بـ https://');
    if (url.length > 2048 || address.href.length > 2048) return setError('الرابط طويل جدًا. أدخل رابطًا أقصر.');
    update('POST', { title, url });
  }

  return (
    <main className={styles.page} dir="rtl" lang="ar">
      <div className={styles.wrap}>
        <nav className={styles.nav} aria-label="التنقّل">
          <a href="/bogga"><Icon name="home" size={18} /> لوحة الإدارة</a>
          <a href="/bogga/curriculum"><Icon name="book" size={18} /> الوحدات والتدريبات</a>
          <span><Icon name="lock" size={16} /> خاص بي</span>
        </nav>
        <header className={styles.heading}>
          <h1><span className={styles.book}><Icon name="book" size={26} /></span>دروس طلبتي</h1>
          <button ref={addButton} type="button" className={styles.primary} disabled={busy}
            aria-expanded={adding} aria-controls="add-lesson-link" onClick={() => edit(!adding)}>
            <Icon name={adding ? 'close' : 'plus'} /> {adding ? 'إلغاء' : 'إضافة رابط'}
          </button>
        </header>
        <div id="add-lesson-link">
          {adding && (
            <form className={styles.form} onSubmit={submit} noValidate>
              <label>عنوان الرابط
                <input autoFocus name="title" type="text" required disabled={busy} dir="auto" />
              </label>
              <label>الرابط
                <input name="url" type="url" inputMode="url" placeholder="https://" required
                  autoCapitalize="none" spellCheck={false} dir="ltr" disabled={busy} />
              </label>
              <button className={styles.save} disabled={busy}>{busy ? 'جارٍ الحفظ…' : 'حفظ الرابط'}</button>
            </form>
          )}
        </div>
        <div aria-live="polite" role="status" className={styles.status}>{notice}</div>
        {error && !confirming && <p role="alert" className={styles.error}>{error}</p>}
        {lessons.map(item => <Lesson key={item.slug} item={item} />)}
        {!items.length && !adding && <p className={styles.empty}>لا توجد دروس محفوظة بعد.</p>}
        {links.length > 0 && (
          <section className={styles.links} aria-labelledby="saved-links">
            <h2 id="saved-links">روابط محفوظة</h2>
            <ul>
              {links.map(item => {
                const url = safeLink(item.link_url);
                const confirm = confirming === item.slug;
                return (
                  <li key={item.slug}>
                    <div className={styles.row}>
                      <a className={styles.link} href={url?.href} target="_blank" rel="noopener noreferrer">
                        <span className={styles.symbol}><Icon name="link" /></span>
                        <span className={styles.name}>
                          <strong dir="auto">{item.title}</strong>
                          {url ? <bdi dir="ltr">{url.host}</bdi> : <small>رابط غير صالح</small>}
                        </span>
                        {url && <Icon name="launch" size={17} />}
                      </a>
                      <button type="button" className={styles.remove} disabled={busy}
                        aria-label={'حذف رابط ' + item.title} title="حذف الرابط"
                        aria-expanded={confirm} onClick={() => edit(false, confirm ? null : item.slug)}>
                        <Icon name="remove" />
                      </button>
                    </div>
                    {confirm && (
                      <div className={styles.confirm}>
                        <span>هل تريد حذف هذا الرابط؟</span>
                        <button type="button" onClick={() => edit(false)} disabled={busy}>إلغاء</button>
                        <button type="button" className={styles.danger} disabled={busy}
                          onClick={() => update('DELETE', { slug: item.slug })}>
                          {busy ? 'جارٍ الحذف…' : 'حذف'}
                        </button>
                        {error && <p role="alert" className={styles.error}>{error}</p>}
                      </div>
                    )}
                  </li>
                );
              })}
            </ul>
          </section>
        )}
      </div>
    </main>
  );
}
