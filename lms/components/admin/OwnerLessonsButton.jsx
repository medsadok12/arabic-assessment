'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import styles from './OwnerLessonsButton.module.css';

export default function OwnerLessonsButton() {
  const [allowed, setAllowed] = useState(false);
  useEffect(() => {
    const ctrl = new AbortController();
    fetch('/api/bogga/lessons', { credentials: 'same-origin', cache: 'no-store', signal: ctrl.signal })
      .then(async res => res.ok && (await res.json()).available === true)
      .then(allowed => { if (!ctrl.signal.aborted) setAllowed(allowed); })
      .catch(() => { if (!ctrl.signal.aborted) setAllowed(false); });
    return () => ctrl.abort();
  }, []);
  if (!allowed) return null;
  return (
    <Link dir="rtl" href="/bogga/lessons" prefetch={false} className={styles.entry} title="دروس طلبتي · خاص بي">
      <svg aria-hidden="true" width="25" height="25" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round">
        <path d="M12 6Q7 2 2 4v15q5-2 10 1 5-3 10-1V4q-5-2-10 2v14M6 9l2 .5M6 13l2 .5M16 9.5l2-.5M16 13.5l2-.5"/>
      </svg>
      <span>دروس طلبتي</span>
      <svg aria-hidden="true" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round">
        <rect x="4" y="10" width="16" height="12" rx="3"/><path d="M7 10V7a5 5 0 0 1 10 0v3M12 15v2"/>
      </svg>
    </Link>
  );
}
