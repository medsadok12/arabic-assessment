'use client';
import { useCallback, useEffect, useRef, useState } from 'react';

const originalSource = source => source;

function releaseAudio(audio) {
  if (!audio) return;
  audio.onended = null;
  audio.onerror = null;
  audio.pause();
  audio.removeAttribute('src');
  audio.load();
}

/** Click-only vocabulary playback. The resolver must return a source synchronously
 * so play() stays inside the user's gesture, including on iOS. */
export function useStoryWordAudio({ enabled = true, onBeforePlay, resolveAudioSource = originalSource } = {}) {
  const [state, setState] = useState({ failed: false, playingId: null });
  const options = useRef({ enabled, onBeforePlay, resolveAudioSource });
  options.current = { enabled, onBeforePlay, resolveAudioSource };
  const mounted = useRef(false);
  const audio = useRef(null);
  const request = useRef(0);
  const active = useRef(null);

  const stop = useCallback(() => {
    request.current += 1;
    active.current = null;
    releaseAudio(audio.current);
    if (mounted.current) setState({ failed: false, playingId: null });
  }, []);

  useEffect(() => {
    mounted.current = true;
    return () => {
      mounted.current = false;
      request.current += 1;
      active.current = null;
      releaseAudio(audio.current);
      audio.current = null;
    };
  }, []);

  useEffect(() => {
    if (!enabled) stop();
  }, [enabled, stop]);

  const play = useCallback(item => {
    stop();
    const own = request.current;
    const current = options.current;
    if (!mounted.current || !current.enabled || !item || item.audioEnabled === false || !item.audioUrl) {
      return Promise.resolve(false);
    }
    const fail = () => {
      if (!mounted.current || request.current !== own) return;
      request.current += 1;
      active.current = null;
      releaseAudio(audio.current);
      setState({ failed: true, playingId: null });
    };

    try {
      current.onBeforePlay?.();
      const source = current.resolveAudioSource(item.audioUrl);
      if (typeof source !== 'string' || !source.trim()) throw new Error('Missing word audio source');
      // A before-play callback can itself stop playback or leave the reader.
      if (!mounted.current || request.current !== own || !options.current.enabled) return Promise.resolve(false);
      if (!audio.current) audio.current = new Audio();
      const sound = audio.current;
      const isCurrent = () => mounted.current && request.current === own && active.current === sound;
      active.current = sound;
      sound.preload = 'auto';
      sound.src = source;
      sound.onended = () => {
        // Ignore a queued event from the resource replaced by a newer click.
        if (!isCurrent() || !sound.ended) return;
        request.current += 1;
        active.current = null;
        sound.onended = null;
        sound.onerror = null;
        setState({ failed: false, playingId: null });
      };
      sound.onerror = () => { if (isCurrent() && sound.error) fail(); };
      // load() resets even a repeated URL to its beginning. Avoid setting
      // currentTime before metadata, which can throw on iOS.
      sound.load();
      if (!isCurrent()) return Promise.resolve(false);
      setState({ failed: false, playingId: item.id ?? null });
      const playback = sound.play(); // No await, fetch or effect before this call.
      return Promise.resolve(playback).then(() => {
        if (isCurrent()) return true;
        // A late completion after stop/unmount must stay silent. Never pause a
        // newer request: all requests deliberately share this one Audio element.
        if (!active.current) sound.pause();
        return false;
      }, () => {
        // Token ownership, not the error name, distinguishes intentional aborts
        // from a real failure of the current request (including AbortError).
        fail();
        return false;
      });
    } catch {
      fail();
      return Promise.resolve(false);
    }
  }, [stop]);

  return { play, stop, failed: state.failed, playingId: state.playingId };
}
