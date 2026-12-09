'use client';
import { useCallback, useEffect, useRef, useState } from 'react';

/** One voice at a time. Only a natural ended event completes a listening step. */
export default function useLearningAudio() {
  const player = useRef(null), generation = useRef(0), alive = useRef(true);
  const [status, setStatus] = useState('idle');
  const stop = useCallback(() => {
    generation.current += 1;
    const audio = player.current;
    if (audio) { audio.onended = null; audio.onerror = null; audio.onpause = null; audio.pause(); audio.removeAttribute('src'); audio.load?.(); }
    player.current = null;
    if (alive.current) setStatus('idle');
  }, []);
  const play = useCallback(async (url, onEnd) => {
    stop();
    if (!url) { setStatus('error'); return false; }
    const key = generation.current;
    const audio = new Audio(url); player.current = audio; audio.preload = 'auto'; audio.volume = 0.9;
    const current = () => alive.current && generation.current === key && player.current === audio;
    audio.onended = () => {
      if (!current()) return;
      audio.onended = null; audio.onpause = null;
      setStatus('ended'); onEnd?.();
    };
    audio.onpause = () => {
      if (!current() || audio.ended) return;
      audio.onended = null;
      setStatus('paused');
    };
    audio.onerror = () => {
      if (!current()) return;
      audio.onended = null; audio.onpause = null;
      audio.pause(); setStatus('error');
    };
    setStatus('playing');
    try { await audio.play(); return current(); }
    catch (error) { if (current()) { audio.onended = null; audio.onpause = null; setStatus(error?.name === 'NotAllowedError' ? 'blocked' : 'error'); } return false; }
  }, [stop]);
  useEffect(() => {
    alive.current = true;
    const pause = () => { if (document.hidden) stop(); };
    document.addEventListener('visibilitychange', pause);
    return () => { alive.current = false; stop(); document.removeEventListener('visibilitychange', pause); };
  }, [stop]);
  return { play, stop, status, playing: status === 'playing' };
}
