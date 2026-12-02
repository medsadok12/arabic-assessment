'use client';
import { useCallback, useEffect, useId, useRef, useState } from 'react';

/* إعداد مستقل عن مسودة النص وأصوات الصفحات: لا يغيّرها الحفظ أو التعطيل. */
export default function StoryReadAlongControl({ storyId }) {
  const descriptionId = useId();
  const [enabled, setEnabled] = useState(null);
  const [loadedFor, setLoadedFor] = useState(null);
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState('');
  const [failed, setFailed] = useState(false);
  const requestRef = useRef(0);
  const abortRef = useRef(null);

  const load = useCallback(async () => {
    abortRef.current?.abort();
    const request = ++requestRef.current;
    if (!storyId) {
      setEnabled(null); setLoadedFor(null); setBusy(false); setMessage(''); setFailed(false);
      return;
    }
    const controller = new AbortController();
    abortRef.current = controller;
    setBusy(true); setEnabled(null); setLoadedFor(null); setFailed(false); setMessage('');
    try {
      const response = await fetch(`/api/stories/${encodeURIComponent(storyId)}/read-along?settings=1`, {
        cache: 'no-store', signal: controller.signal,
      });
      const result = await response.json();
      if (!response.ok || typeof result.enabled !== 'boolean') throw new Error();
      if (request !== requestRef.current) return;
      setEnabled(result.enabled);
      setLoadedFor(storyId);
    } catch (error) {
      if (request !== requestRef.current || error?.name === 'AbortError') return;
      setFailed(true); setMessage('تعذّر تحميل إعداد التظليل. أعد المحاولة.');
    } finally {
      if (request === requestRef.current) setBusy(false);
    }
  }, [storyId]);

  useEffect(() => {
    load();
    return () => { requestRef.current++; abortRef.current?.abort(); };
  }, [load]);

  useEffect(() => {
    const onSaved = (event) => {
      if (event.detail?.storyId === storyId && typeof event.detail.enabled === 'boolean') {
        requestRef.current++;
        abortRef.current?.abort();
        setEnabled(event.detail.enabled);
        setLoadedFor(storyId); setBusy(false); setFailed(false);
        setMessage('حُفظ إعداد التظليل.');
      }
    };
    window.addEventListener('aarem:story-read-along-changed', onSaved);
    return () => window.removeEventListener('aarem:story-read-along-changed', onSaved);
  }, [storyId]);

  const save = async (next) => {
    if (!storyId || loadedFor !== storyId || enabled === null || busy) return;
    const request = ++requestRef.current;
    const controller = new AbortController();
    abortRef.current = controller;
    setBusy(true); setFailed(false); setMessage('جارٍ حفظ الإعداد…');
    try {
      const response = await fetch(`/api/stories/${encodeURIComponent(storyId)}/read-along`, {
        method: 'PUT', headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ enabled: next }), signal: controller.signal,
      });
      const result = await response.json();
      if (!response.ok || typeof result.enabled !== 'boolean') throw new Error();
      if (request !== requestRef.current) return;
      setEnabled(result.enabled);
      setMessage('حُفظ إعداد التظليل.');
      window.dispatchEvent(new CustomEvent('aarem:story-read-along-changed', {
        detail: { storyId, enabled: result.enabled },
      }));
    } catch (error) {
      if (request !== requestRef.current || error?.name === 'AbortError') return;
      // قد يكون الخادم حفظ الطلب قبل انقطاع الرد؛ نعيد القراءة قبل أي حفظ آخر.
      setEnabled(null); setLoadedFor(null); setFailed(true);
      setMessage('لم نتمكن من تأكيد الحفظ. أعد تحميل الإعداد للتحقق.');
    } finally {
      if (request === requestRef.current) setBusy(false);
    }
  };

  return (
    <div style={{ border: '1.5px solid #e9dfc8', borderRadius: 12, padding: '12px 14px', background: '#fffdf5', marginBottom: 16 }}>
      {storyId && loadedFor === storyId && enabled !== null ? (
        <label style={{ display: 'flex', alignItems: 'center', gap: 10, minHeight: 44, cursor: busy ? 'wait' : 'pointer', color: '#1A2B4A', fontWeight: 800 }}>
          <input type="checkbox" checked={enabled} disabled={busy} onChange={event => save(event.target.checked)}
            aria-describedby={descriptionId} style={{ width: 20, height: 20, accentColor: '#8a6a1f', flexShrink: 0 }} />
          تظليل الكلمة أثناء القراءة
        </label>
      ) : (
        <div style={{ color: '#1A2B4A', fontWeight: 800, minHeight: 36 }}>تظليل الكلمة أثناء القراءة</div>
      )}
      <p id={descriptionId} style={{ color: '#6f634c', fontSize: '.85rem', margin: '3px 0 0' }}>
        تظليل ناعم وتكبير بسيط للكلمة المنطوقة
      </p>
      {!storyId && <p style={{ color: '#64748b', fontSize: '.82rem', margin: '6px 0 0' }}>يتاح هذا الإعداد بعد حفظ القصة.</p>}
      {storyId && busy && enabled === null && <p role="status" style={{ color: '#64748b', fontSize: '.82rem', margin: '6px 0 0' }}>جارٍ تحميل إعداد التظليل…</p>}
      {message && <p role={failed ? 'alert' : 'status'} style={{ color: failed ? '#b91c1c' : '#475569', fontSize: '.82rem', margin: '6px 0 0' }}>{message}</p>}
      {failed && <button type="button" onClick={load} disabled={busy} style={{ minHeight: 44, padding: '7px 12px', marginTop: 8, fontFamily: 'inherit', background: '#fff', color: '#1A2B4A', border: '1px solid #d9cfba', borderRadius: 9, cursor: 'pointer' }}>أعد تحميل الإعداد</button>}
    </div>
  );
}
