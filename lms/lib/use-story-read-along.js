'use client';
import { useEffect, useState } from 'react';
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
  const scope = `${storyId || ''}\u0000${shareToken || ''}`;
  const indexes = [...new Set([...visiblePages, ...(visiblePages.length ? [Math.max(...visiblePages) + 1] : [])])]
    .filter(page => Number.isInteger(page) && page >= 0 && page < pages.length && !!pageAudio[page]);
  const requests = indexes.map(page => ({ page, source: pageAudio[page], words: wordKey(htmlToText(pages[page])) }));
  const requestKey = JSON.stringify([scope, requests]);

  useEffect(() => {
    setEntries({});
    setForcedOff(false);
  }, [scope]);

  useEffect(() => {
    const changed = event => {
      if (String(event.detail?.storyId) !== String(storyId)) return;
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
    const load = async () => {
      // Keep recognition requests sequential; a visible page has priority over
      // prefetching its successor, including on constrained speech-service plans.
      for (const request of requests) {
        if (controller.signal.aborted) return;
        const params = new URLSearchParams({ page: String(request.page) });
        if (shareToken) params.set('share', shareToken);
        try {
          const response = await fetch(`/api/stories/${encodeURIComponent(storyId)}/read-along?${params}`, {
            signal: controller.signal, cache: 'no-store', credentials: 'same-origin',
          });
          if (!response.ok) continue;
          const data = await response.json();
          if (controller.signal.aborted) return;
          if (!data || data.source !== request.source || wordKey(data.text) !== request.words) continue;
          const timings = Array.isArray(data.timings) ? data.timings : EMPTY;
          setEntries(previous => ({ ...previous, [request.page]: {
            scope, source: request.source, words: request.words,
            enabled: data.enabled === true, timings,
          } }));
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
      || entry.words !== wordKey(htmlToText(pages[page]))) return null;
    return entry;
  };
  return {
    timingsFor: page => { const entry = entryFor(page); return entry?.enabled ? entry.timings : EMPTY; },
    enabledFor: page => { const entry = entryFor(page); return !!(entry?.enabled && entry.timings.length); },
  };
}
