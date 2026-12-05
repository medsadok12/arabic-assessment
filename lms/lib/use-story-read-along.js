'use client';
import { useEffect, useMemo, useRef, useState } from 'react';
import { htmlToText } from './html-text';
import { readAlongWords } from './story-read-along';

const EMPTY = [];
const wordKey = text => readAlongWords(text).map(word => word.text).join('\u0000');

/** Fetch only the visible page(s) and their immediate successor. Playback never
 * waits for alignment; absent or stale boundaries leave the original text alone. */
export function useStoryReadAlong({ storyId, shareToken, pages = [], pageAudio = [], visiblePages = [] }) {
  const [entries, setEntries] = useState({});
  const [revision, setRevision] = useState(0);
  const [forcedOff, setForcedOff] = useState(false);
  const cache=useRef(new Map()), generation=useRef(0);
  const pageWords=useMemo(()=>pages.map(html=>wordKey(htmlToText(html))),[pages]);
  const scope = `${storyId || ''}\u0000${shareToken || ''}`;
  const indexes = [...new Set([...visiblePages, ...(visiblePages.length ? [Math.max(...visiblePages) + 1] : [])])]
    .filter(page => Number.isInteger(page) && page >= 0 && page < pages.length && !!pageAudio[page]);
  const requests = indexes.map(page => ({ page, source: pageAudio[page], words: pageWords[page] }));
  const requestKey = JSON.stringify([scope, requests]);

  useEffect(() => {
    cache.current.clear();generation.current++;
    setEntries({});
    setForcedOff(false);
  }, [scope]);

  useEffect(() => {
    const changed = event => {
      if (String(event.detail?.storyId) !== String(storyId)) return;
      cache.current.clear();generation.current++;
      setForcedOff(event.detail?.enabled === false);
      setEntries({});
      setRevision(value => value + 1);
    };
    window.addEventListener('aarem:story-read-along-changed', changed);
    return () => window.removeEventListener('aarem:story-read-along-changed', changed);
  }, [storyId]);

  useEffect(() => {
    if (!storyId || forcedOff || !requests.length) return;
    const controller = new AbortController();
    const epoch=generation.current;
    const load = async () => {
      // Keep recognition requests sequential; a visible page has priority over
      // prefetching its successor, including on constrained speech-service plans.
      for (const request of requests) {
        if (controller.signal.aborted) return;
        const cached=cache.current.get(request.page);
        if(cached?.scope===scope && cached.source===request.source && cached.words===request.words)continue;
        const params = new URLSearchParams({ page: String(request.page) });
        if (shareToken) params.set('share', shareToken);
        try {
          const response = await fetch(`/api/stories/${encodeURIComponent(storyId)}/read-along?${params}`, {
            signal: controller.signal, cache: 'no-store', credentials: 'same-origin',
          });
          if (!response.ok) continue;
          const data = await response.json();
          if (controller.signal.aborted || epoch!==generation.current) return;
          if (!data || data.source !== request.source || wordKey(data.text) !== request.words) continue;
          const timings = Array.isArray(data.timings) ? data.timings : EMPTY;
          const entry={
            scope, source: request.source, words: request.words,
            enabled: data.enabled === true, timings,
          };
          cache.current.set(request.page,entry);
          setEntries(previous => ({ ...previous, [request.page]:entry }));
        } catch { /* Narration remains available if alignment is unavailable. */ }
      }
    };
    load();
    return () => controller.abort();
  }, [requestKey, revision, forcedOff]); // eslint-disable-line react-hooks/exhaustive-deps

  const entryFor = page => {
    if (forcedOff) return null;
    const entry = entries[page];
    if (!entry || entry.scope !== scope || entry.source !== pageAudio[page]
      || entry.words !== pageWords[page]) return null;
    return entry;
  };
  return {
    timingsFor: page => { const entry = entryFor(page); return entry?.enabled ? entry.timings : EMPTY; },
    enabledFor: page => { const entry = entryFor(page); return !!(entry?.enabled && entry.timings.length); },
  };
}
