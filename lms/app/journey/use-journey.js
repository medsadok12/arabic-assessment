'use client';
import { useCallback, useEffect, useRef, useState } from 'react';
import { childFetch, getActiveChildTab, setActiveChildTab } from '../../lib/child-fetch';

export default function useJourney(endpoint = '/api/learning-journey') {
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const current = useRef(null), locked = useRef(false), retry = useRef(null), sequence = useRef(0), readController = useRef(null), loadedChild = useRef(null);
  const apply = useCallback(value => { current.current = value; setData(value); }, []);
  const load = useCallback(async () => {
    const seq = ++sequence.current;
    const child = getActiveChildTab();
    readController.current?.abort();
    const controller = new AbortController(); readController.current = controller;
    setLoading(true); setError('');
    try {
      const response = await childFetch(endpoint, { cache: 'no-store', signal: controller.signal });
      const value = await response.json();
      if (!response.ok) throw new Error(value.error || 'تعذّر فتح رحلتك. حاول مرة أخرى.');
      if (seq !== sequence.current || child !== getActiveChildTab()) return null;
      // Freeze the server-verified fallback identity in this tab before opening
      // an existing game in an iframe. Other tabs may change the shared cookie.
      if (child === null && value.identity?.id) setActiveChildTab(value.identity.preview ? 'self' : value.identity.id);
      loadedChild.current = getActiveChildTab();
      apply(value); return value;
    } catch (err) { if (seq === sequence.current && err.name !== 'AbortError') setError(err.message || 'تعذّر الاتصال.'); return null; }
    finally { if (seq === sequence.current) setLoading(false); }
  }, [apply, endpoint]);
  useEffect(() => {
    load();
    const onFocus = () => { if (current.current && loadedChild.current !== getActiveChildTab()) { retry.current = null; apply(null); load(); } };
    window.addEventListener('focus', onFocus);
    return () => { readController.current?.abort(); window.removeEventListener('focus', onFocus); };
  }, [load, apply]);
  const send = useCallback(async (payload, replay = false) => {
    if (locked.current) return null;
    const child = getActiveChildTab();
    const ownerId = current.current?.identity?.id;
    const retryRecord = replay ? retry.current : null;
    if (!ownerId || loadedChild.current !== child || (replay && (!retryRecord || retryRecord.child !== child || retryRecord.ownerId !== ownerId))) {
      retry.current = null; setError('تغيّر حساب المتعلم. حدّث الرحلة قبل المتابعة.'); return null;
    }
    locked.current = true; setBusy(true); setError('');
    const body = replay ? retryRecord.body : { ...payload, requestId: crypto.randomUUID(), version: current.current?.state?.version };
    retry.current = { body, child, ownerId };
    try {
      const response = await childFetch(`${endpoint}?child=${encodeURIComponent(ownerId)}`, {
        method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body),
      });
      const value = await response.json();
      if (child !== getActiveChildTab() || current.current?.identity?.id !== ownerId || value.identity && value.identity.id !== ownerId) {
        retry.current = null; throw new Error('تغيّر حساب المتعلم. حدّث الرحلة لإظهار الحساب الحالي.');
      }
      if (!response.ok) {
        if (response.status === 409) retry.current = null;
        throw new Error(value.error || 'لم يُحفظ التغيير. أعد المحاولة.');
      }
      retry.current = null; apply(value); return value;
    } catch (err) { setError(err.message || 'تعذّر الحفظ.'); return null; }
    finally { locked.current = false; setBusy(false); }
  }, [apply, endpoint]);
  return { data, loading, busy, error, load, send, retry: () => retry.current && send(null, true), canRetry: Boolean(retry.current) };
}
