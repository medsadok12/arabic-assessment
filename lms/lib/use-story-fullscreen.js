'use client';
import { useCallback, useEffect, useRef, useState } from 'react';

const currentElement = doc => doc.fullscreenElement || doc.webkitFullscreenElement || null;
const canRequest = doc => !!doc?.documentElement && (
  (typeof doc.documentElement.requestFullscreen === 'function' && doc.fullscreenEnabled !== false)
  || (typeof doc.documentElement.webkitRequestFullscreen === 'function' && doc.webkitFullscreenEnabled !== false)
);

/** Fullscreen is requested by the caller's real click, never by an effect. */
export function useStoryFullscreen({ enabled = true } = {}) {
  const [supported, setSupported] = useState(false);
  const [fullscreen, setFullscreen] = useState(false);
  const [error, setError] = useState(null);
  const mounted = useRef(false);
  const generation = useRef(0);
  const requestId = useRef(0);
  const pending = useRef(null);
  const owner = useRef(null);
  const enabledRef = useRef(enabled);
  enabledRef.current = enabled;

  // Only release the element this hook requested. A page that was already in
  // fullscreen before the reader mounted belongs to its existing owner.
  const release = useCallback(candidate => {
    if (!candidate || currentElement(candidate.doc) !== candidate.target) return Promise.resolve();
    const leave = candidate.doc.exitFullscreen || candidate.doc.webkitExitFullscreen;
    if (typeof leave !== 'function') return Promise.resolve();
    try {
      return Promise.resolve(leave.call(candidate.doc)).catch(() => {}).then(() => {
        if (owner.current === candidate && currentElement(candidate.doc) !== candidate.target) owner.current = null;
      });
    } catch { return Promise.resolve(); }
  }, []);

  useEffect(() => {
    const doc = document;
    mounted.current = true;
    const version = ++generation.current;
    const sync = () => {
      if (!mounted.current || generation.current !== version) return;
      setSupported(enabled && canRequest(doc));
      setFullscreen(enabled && !!currentElement(doc));
      const candidate = owner.current;
      if (candidate && currentElement(doc) === candidate.target) candidate.entered = true;
      else if (candidate?.entered) owner.current = null;
    };
    sync();
    doc.addEventListener('fullscreenchange', sync);
    doc.addEventListener('webkitfullscreenchange', sync);
    return () => {
      mounted.current = false;
      generation.current++;
      requestId.current++;
      doc.removeEventListener('fullscreenchange', sync);
      doc.removeEventListener('webkitfullscreenchange', sync);
      void release(owner.current);
    };
  }, [enabled, release]);

  const request = useCallback(() => {
    if (typeof document === 'undefined' || !enabledRef.current || !canRequest(document)) {
      if (mounted.current) setError('ملء الشاشة غير متاح في هذا المتصفح.');
      return Promise.resolve(false);
    }
    const doc = document, target = doc.documentElement;
    if (pending.current?.version === generation.current && pending.current.id === requestId.current) {
      return pending.current.promise;
    }
    if (currentElement(doc) === target) {
      setError(null);
      setFullscreen(true);
      return Promise.resolve(true);
    }
    const version = generation.current, id = ++requestId.current;
    const candidate = { doc, target, entered: false };
    owner.current = candidate;
    setError(null);
    let nativeRequest;
    try {
      // Keep this call synchronous: awaiting audio, rendering, or a timeout
      // before it would consume the click's transient user activation.
      nativeRequest = typeof target.requestFullscreen === 'function' && doc.fullscreenEnabled !== false
        ? target.requestFullscreen({ navigationUI: 'hide' })
        : target.webkitRequestFullscreen();
    } catch {
      if (owner.current === candidate) owner.current = null;
      if (mounted.current) setError('تعذّر تفعيل ملء الشاشة. يمكنك متابعة القراءة.');
      return Promise.resolve(false);
    }
    const promise = Promise.resolve(nativeRequest).then(async () => {
      const entered = currentElement(doc) === target;
      if (!mounted.current || generation.current !== version || requestId.current !== id || !enabledRef.current) {
        // A native request may finish after the route/reader has disappeared.
        // Undo that late entry rather than trapping the next page fullscreen.
        if (entered && owner.current === candidate) await release(candidate);
        return false;
      }
      setFullscreen(entered);
      if (!entered) {
        if (owner.current === candidate) owner.current = null;
        setError('تعذّر تفعيل ملء الشاشة. يمكنك متابعة القراءة.');
      }
      return entered;
    }, () => {
      if (owner.current === candidate && currentElement(doc) !== target) owner.current = null;
      if (mounted.current && generation.current === version && requestId.current === id) {
        setFullscreen(!!currentElement(doc));
        setError('تعذّر تفعيل ملء الشاشة. يمكنك متابعة القراءة.');
      }
      return false;
    }).finally(() => { if (pending.current?.id === id) pending.current = null; });
    pending.current = { id, version, promise };
    return promise;
  }, [release]);

  const exit = useCallback(() => {
    requestId.current++;
    return release(owner.current);
  }, [release]);

  return { supported, fullscreen, request, exit, error };
}
