'use client';
import { useEffect, useRef, useState } from 'react';
import { useStoryReadAlong } from '../lib/use-story-read-along';
import { readAlongActiveWord } from '../lib/story-read-along';

/* ════════════════════════════════════════════════════════════════
   صوت قراءة القصة — زر مستقل تحت كل صفحة
   • useStoryNarration: عنصر <audio> واحد مشترك لكل الصفحات (تتغيّر src فقط).
     شرط ضروري على آيباد/آيفون: Safari لا يشغّل تلقائياً إلا عنصراً سبق أن
     شغّله الطفل بلمسة، لذا لا يُعاد إنشاء العنصر لكل صفحة، وتُضبط src
     ويُستدعى play() داخل معالج اللمسة نفسه.
   • كل زر يشغّل صوت صفحته فقط — لا قراءة لصفحتين معاً.
   • قلب الصفحة يوقف صوت أي صفحة لم تعد ظاهرة.
   • «قلب تلقائي» (اختياري، محفوظ في localStorage): بعد انتهاء صوت صفحة يكمل
     التالية، ويقلب الكتاب عند الحاجة، ويتوقف عند صفحة بلا صوت.
════════════════════════════════════════════════════════════════ */

const AUTO_KEY = 'aarem-story-autoflip';

// A seek can reach `ended` without playing the words before it. Only native
// played ranges describe what the student actually heard; allow 150 ms total
// for browser rounding at the recording boundaries.
export function hasCompleteStoryPlayback(audio) {
  const duration = audio?.duration;
  if (!audio?.ended || audio.seeking || !Number.isFinite(duration) || duration <= 0
    || !Number.isFinite(audio.currentTime) || Math.abs(duration - audio.currentTime) > .15) return false;
  try {
    const ranges = [];
    for (let index = 0; index < audio.played.length; index++) {
      const start = audio.played.start(index), end = audio.played.end(index);
      if (!Number.isFinite(start) || !Number.isFinite(end) || end < start) return false;
      ranges.push([Math.max(0, Math.min(duration, start)), Math.max(0, Math.min(duration, end))]);
    }
    if (!ranges.length) return false;
    ranges.sort((a, b) => a[0] - b[0]);
    let covered = 0, edge = 0;
    for (const [start, end] of ranges) {
      covered += Math.max(0, end - Math.max(edge, start));
      edge = Math.max(edge, end);
    }
    return duration - covered <= Math.min(.15, duration * .02) + 1e-7;
  } catch { return false; }
}

/* ── أنماط الأزرار ثلاثية الأبعاد (لا تكفي الأنماط المضمَّنة لحالة :active) ── */
const CSS = `
  .snb { position:relative; overflow:hidden; display:inline-flex; align-items:center; justify-content:center; gap:8px;
    min-width:180px; min-height:58px; padding:0 26px 4px; border:none; border-radius:18px;
    background:linear-gradient(180deg,#F2CD6E 0%,#E8B84B 100%); color:#1A2B4A;
    font-family:inherit; font-size:1.12rem; font-weight:900; cursor:pointer; user-select:none;
    box-shadow:0 6px 0 #B8892A, 0 12px 22px rgba(26,43,74,.28);
    transform:translateY(0); transition:transform .08s ease, box-shadow .08s ease;
    -webkit-tap-highlight-color:transparent; }
  .snb:hover { filter:brightness(1.03); }
  .snb:active { transform:translateY(5px); box-shadow:0 1px 0 #B8892A, 0 4px 10px rgba(26,43,74,.25); }
  .snb:focus-visible { outline:3px solid #1A2B4A; outline-offset:4px; }
  .snb.on { background:linear-gradient(180deg,#26406b 0%,#1A2B4A 100%); color:#fff;
    box-shadow:0 6px 0 #0c172b, 0 12px 22px rgba(26,43,74,.35); }
  .snb.on:active { box-shadow:0 1px 0 #0c172b, 0 4px 10px rgba(26,43,74,.3); }
  .snb-bar { position:absolute; right:0; bottom:0; height:6px; background:#1A2B4A; transition:width .25s linear; }
  .snb.on .snb-bar { background:#E8B84B; }
  .snb-round { min-width:0; width:70px; height:70px; min-height:0; padding:0; border-radius:50%; font-size:1.7rem; }
  .snb-ring { position:absolute; inset:3px; pointer-events:none; }
  .snb-hint { margin-top:10px; color:#1A2B4A; font-size:.8rem; font-weight:800; text-align:center; }
  .snb-auto { display:inline-flex; align-items:center; gap:6px; border-radius:20px; padding:5px 12px;
    font-family:inherit; font-size:.74rem; font-weight:900; cursor:pointer; white-space:nowrap;
    border:2px solid #EDE5D8; background:#fff; color:#1A2B4A; -webkit-tap-highlight-color:transparent; }
  .snb-auto.on { border-color:#1A2B4A; background:#1A2B4A; color:#fff; }
`;

export function useStoryNarration({ pageAudio = [], visiblePages = [], hasNext = false, onAdvance,
  storyId, shareToken, pages = [], allowAutoAdvance = true, onPageEnded, onPageStarted, resolveAudioSource = source=>source }) {
  const audioRef = useRef(null);
  const pageRef  = useRef(null);  // الصفحة المحمَّلة في العنصر الآن (متزامن فوراً بلا انتظار رسم)
  const autoRef  = useRef(false); // شغّل أول صفحة ظاهرة تلقائياً بعد القلب
  const sourceRef = useRef(null);
  const requestRef = useRef(0);
  const readingRun = useRef(null);
  const completedReading = useRef(new Map());
  const [, refreshReadingCompletion] = useState(0);
  const scopeKey = JSON.stringify([storyId ?? '', shareToken ?? '', pageAudio, pages]);
  const canInteract = p => completedReading.current.get(p)?.scope === scopeKey
    && completedReading.current.get(p)?.source === pageAudio[p];

  const [page,      setPage]      = useState(null);
  const [playing,   setPlaying]   = useState(false);
  const [waiting,   setWaiting]   = useState(false);
  const [progress,  setProgress]  = useState(0);
  const [endedPage, setEndedPage] = useState(null);
  const [failedPage,setFailedPage]= useState(null);
  const [autoFlip,  setAutoFlip]  = useState(false);
  const [activeWord, setActiveWord] = useState({ page: null, index: -1 });
  const readAlong = useStoryReadAlong({ storyId, shareToken, pages, pageAudio, visiblePages });
  const wordTimings = readAlong.timingsFor(page);

  const hasAudio = pageAudio.some(Boolean);

  useEffect(() => {
    try { setAutoFlip(localStorage.getItem(AUTO_KEY) === '1'); } catch {}
  }, []);

  useEffect(() => {
    return () => { requestRef.current++; audioRef.current?.pause(); };
  }, []);

  useEffect(() => {
    const el = audioRef.current;
    if (!el || page === null || !wordTimings.length || failedPage === page || endedPage === page) {
      setActiveWord(previous => previous.index === -1 ? previous : { page: null, index: -1 });
      return;
    }
    let frame = 0;
    const update = () => {
      const index = pageRef.current === page && !el.ended
        ? readAlongActiveWord(wordTimings, el.currentTime) : -1;
      setActiveWord(previous => previous.page === page && previous.index === index ? previous : { page, index });
    };
    const tick = () => {
      update();
      if (!el.paused && !el.ended) frame = requestAnimationFrame(tick);
    };
    update();
    if (playing) frame = requestAnimationFrame(tick);
    el.addEventListener('seeked', update);
    el.addEventListener('timeupdate', update);
    return () => {
      cancelAnimationFrame(frame);
      el.removeEventListener('seeked', update);
      el.removeEventListener('timeupdate', update);
    };
  }, [page, playing, wordTimings, failedPage, endedPage]);

  /* تشغيل صوت صفحة — يُستدعى مباشرة داخل معالج اللمسة (أو بعد انتهاء صوت سابق) */
  const start = (p, fromStart = false, seekTime = null) => {
    const el  = audioRef.current;
    const src = pageAudio[p];
    if (!el || !src) return false;
    autoRef.current = false;
    const request = ++requestRef.current;
    const freshRun = pageRef.current !== p || sourceRef.current !== src || fromStart
      || endedPage === p || readingRun.current?.scope !== scopeKey;
    completedReading.current.delete(p);
    refreshReadingCompletion(value => value + 1);
    onPageStarted?.(p);
    if (freshRun) {
      const resolvedSource = resolveAudioSource(src);
      el.src = resolvedSource;
      // Reloading the same resource starts a new `played` history on replay.
      // Keep the same element so Safari retains the child's tap authorization.
      if (pageRef.current === p && sourceRef.current === src) el.load();
      try { el.currentTime = 0; } catch {}
      readingRun.current = { scope:scopeKey, page:p, source:src, resolvedSource, started:false };
      pageRef.current = p;
      sourceRef.current = src;
      setPage(p);
      setProgress(0);
      setActiveWord({ page: null, index: -1 });
    }
    if (seekTime !== null) {
      try { el.currentTime = seekTime; }
      catch {
        // Do not read an earlier part if this browser cannot seek yet.
        el.pause(); setPlaying(false); setWaiting(false);
        return false;
      }
      setProgress(Number.isFinite(el.duration) && el.duration > 0 ? seekTime / el.duration : 0);
    }
    setEndedPage(null);
    setFailedPage(null);
    setWaiting(true);
    el.play()
      .then(() => { if (requestRef.current === request) setWaiting(false); })
      .catch((e) => {
        if (requestRef.current !== request) return;
        setWaiting(false);
        if (e?.name !== 'AbortError') { setFailedPage(p); setActiveWord({ page: null, index: -1 }); }
      });
    return true;
  };

  // A measured reading part still belongs to the original page/recording.
  // Seek only to a real indexed word boundary; never estimate its position.
  const startAtWord = (p, index) => {
    if (!Number.isInteger(index) || index < 0) return false;
    const timings = readAlong.timingsFor(p);
    const timing = Array.isArray(timings) && timings.find(value => Number.isInteger(value?.index)
      && value.index >= index && Number.isFinite(value.start) && value.start >= 0);
    return timing ? start(p, false, timing.start) : false;
  };

  // Explicit navigation or leaving the reader can pause without replacing the
  // recording or losing its playback clock. Ignore an older play() promise.
  const pause = () => {
    requestRef.current++;
    autoRef.current = false;
    audioRef.current?.pause();
    setPlaying(false);
    setWaiting(false);
  };

  const toggle = (p) => {
    const el = audioRef.current;
    if (!el) return;
    autoRef.current = false;
    if (pageRef.current === p && !el.paused) { pause(); return; }
    start(p, endedPage === p || failedPage === p);
  };

  const stop = () => {
    requestRef.current++;
    autoRef.current = false;
    pageRef.current = null;
    sourceRef.current = null;
    audioRef.current?.pause();
    setPage(null); setPlaying(false); setWaiting(false); setProgress(0);
    setEndedPage(null); setFailedPage(null);
    setActiveWord({ page: null, index: -1 });
  };

  const sourceKey = pageAudio.join('\u0000');
  useEffect(() => {
    const p = pageRef.current;
    if (p !== null && (sourceRef.current !== pageAudio[p] || readingRun.current?.scope !== scopeKey)) {
      completedReading.current.clear();
      readingRun.current = null;
      refreshReadingCompletion(value => value + 1);
      stop();
    }
  }, [sourceKey, scopeKey]); // eslint-disable-line react-hooks/exhaustive-deps

  /* قلب الصفحة: أوقف صوت أي صفحة لم تعد ظاهرة، أو أكمل تلقائياً بعد قلب آلي */
  const visKey = visiblePages.join(',');
  useEffect(() => {
    if (autoRef.current) {
      autoRef.current = false;
      const first = visiblePages[0];
      if (allowAutoAdvance && first !== undefined && pageAudio[first]) { start(first, true); return; }
    }
    if (pageRef.current !== null && !visiblePages.includes(pageRef.current)) stop();
  }, [visKey, allowAutoAdvance]); // eslint-disable-line react-hooks/exhaustive-deps

  const handleEnded = () => {
    const p = pageRef.current;
    const el = audioRef.current;
    const run = readingRun.current;
    let currentSourceMatches = false;
    try {
      currentSourceMatches = !el?.currentSrc || new URL(el.currentSrc, document.baseURI).href
        === new URL(run?.resolvedSource, document.baseURI).href;
    } catch {}
    if (p !== null && run?.started && run.scope === scopeKey && run.page === p
      && run.source === pageAudio[p] && sourceRef.current === pageAudio[p]
      && el?.getAttribute('src') === run.resolvedSource && currentSourceMatches && visiblePages.includes(p)
      && hasCompleteStoryPlayback(el)) {
      completedReading.current.set(p, { scope:scopeKey, source:pageAudio[p] });
      refreshReadingCompletion(value => value + 1);
    }
    setPlaying(false);
    setProgress(1);
    setActiveWord({ page: null, index: -1 });
    if (p !== null && onPageEnded?.(p)) { setEndedPage(p); return; }
    if (allowAutoAdvance && autoFlip && p !== null) {
      const next = p + 1;
      if (next < pageAudio.length && pageAudio[next]) {
        if (visiblePages.includes(next)) { start(next, true); return; }  // الصفحة المقابلة
        if (hasNext && onAdvance) { autoRef.current = true; onAdvance(); return; }
      }
    }
    setEndedPage(p);
  };

  const toggleAuto = () => {
    setAutoFlip(v => {
      try { localStorage.setItem(AUTO_KEY, v ? '0' : '1'); } catch {}
      return !v;
    });
  };

  // عنصر الصوت المشترك + أنماط الأزرار (مرة واحدة) — يُرسَم مرة واحدة بجانب الأزرار
  const audioElement = hasAudio ? (
    <>
    <style>{CSS}</style>
    <audio
      ref={audioRef}
      preload="none"
      data-story-narration-page={page ?? ''}
      data-story-audio-source={page === null ? undefined : pageAudio[page]}
      data-story-active-word={activeWord.page === page ? activeWord.index : -1}
      data-story-read-along={String(readAlong.enabledFor(page))}
      data-story-timing-count={wordTimings.length}
      data-story-narration-playing={String(playing)}
      onPlay={() => { setPlaying(true); setEndedPage(null); }}
      onPause={() => setPlaying(false)}
      onEmptied={() => { setPlaying(false); setActiveWord({ page: null, index: -1 }); }}
      onWaiting={() => setWaiting(true)}
      onPlaying={() => { if (readingRun.current) readingRun.current.started = true; setPlaying(true); setWaiting(false); }}
      onEnded={handleEnded}
      onError={() => { if (pageRef.current !== null) { setPlaying(false); setWaiting(false); setFailedPage(pageRef.current); setActiveWord({ page: null, index: -1 }); } }}
      onTimeUpdate={(e) => {
        const { currentTime, duration } = e.currentTarget;
        if (Number.isFinite(duration) && duration > 0) setProgress(currentTime / duration);
      }}
    />
    </>
  ) : null;

  /* حالة زر صفحة بعينها */
  const stateOf = (p) => {
    const active = page === p;
    return {
      hasAudio: !!pageAudio[p],
      playing:  active && playing,
      waiting:  active && waiting,
      progress: active ? progress : 0,
      ended:    endedPage === p,
      failed:   failedPage === p,
      readingComplete: canInteract(p),
      readAlong: readAlong.enabledFor(p),
      activeWord: active && activeWord.page === p && readAlong.enabledFor(p) ? activeWord.index : -1,
    };
  };

  return { audioElement, hasAudio, stateOf, canInteract, start, startAtWord, pause, stop, toggle, autoFlip, toggleAuto };
}


/* زر الاستماع لصفحة واحدة — variant: "pill" (تحت الصفحة) | "round" (عائم على الجوال) */
export function PageListenButton({ state, onClick, pageNumber, variant = 'pill' }) {
  if (!state.hasAudio) return null;
  const { playing, waiting, progress, ended, failed } = state;
  const icon  = waiting ? '⏳' : playing ? '⏸️' : ended ? '🔁' : '🔊';
  const label = waiting ? 'لحظة...'
              : playing ? 'إيقاف مؤقت'
              : ended   ? 'استمع مرة أخرى'
              : progress > 0 ? 'أكمل الاستماع'
              : 'استمع';
  const aria = playing ? `إيقاف صوت الصفحة ${pageNumber}` : `استمع إلى الصفحة ${pageNumber}`;

  if (variant === 'round') {
    const C = 2 * Math.PI * 30;
    return (
      <div style={{ display:'flex', flexDirection:'column', alignItems:'center' }}>
        <button type="button" className={`snb snb-round${playing ? ' on' : ''}`} onClick={onClick} aria-label={aria}>
          <svg className="snb-ring" viewBox="0 0 64 64" aria-hidden="true">
            <circle cx="32" cy="32" r="30" fill="none" stroke={playing ? '#E8B84B' : '#1A2B4A'} strokeWidth="4"
              strokeDasharray={C} strokeDashoffset={C * (1 - progress)} strokeLinecap="round"
              transform="rotate(-90 32 32)" style={{ transition:'stroke-dashoffset .25s linear' }} />
          </svg>
          <span aria-hidden="true">{icon}</span>
        </button>
        {failed && <div className="snb-hint" style={{ background:'#fff', borderRadius:10, padding:'3px 8px' }}>جرّب مرة ثانية 🌟</div>}
      </div>
    );
  }

  return (
    <div style={{ display:'flex', flexDirection:'column', alignItems:'center' }}>
      <button type="button" className={`snb${playing ? ' on' : ''}`} onClick={onClick} aria-label={aria}>
        <span aria-hidden="true">{icon}</span>
        <span>{label}</span>
        <span className="snb-bar" style={{ width:`${progress * 100}%` }} aria-hidden="true" />
      </button>
      {failed && <div className="snb-hint">لم يعمل الصوت هذه المرة — جرّب مرة ثانية 🌟</div>}
    </div>
  );
}

/* مفتاح «قلب تلقائي» الصغير */
export function AutoFlipToggle({ on, onToggle, label = 'قلب تلقائي' }) {
  return (
    <>
      <button
        type="button"
        className={`snb-auto${on ? ' on' : ''}`}
        onClick={onToggle}
        aria-pressed={on}
        title="بعد انتهاء صوت الصفحة يكمل الصفحة التالية ويقلب الكتاب وحده"
      >
        🔄 {label}{on ? ' ✓' : ''}
      </button>
    </>
  );
}
