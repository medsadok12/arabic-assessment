'use client';
import { createContext, useContext, useMemo, useRef, useState, useCallback, forwardRef, useEffect } from 'react';
import Link from 'next/link';
import HTMLFlipBook from 'react-pageflip';
import StoryReadAlong from './StoryReadAlong';
import { useStoryNarration, PageListenButton, AutoFlipToggle } from './StoryNarration';
import { displayNumber } from '../lib/display-number';
import { useStoryFullscreen } from '../lib/use-story-fullscreen';
import { hasStoryVocabulary, readableStoryPage, readStoryLearning } from '../lib/story-learning';
import StoryVocabularyPopup from './StoryVocabularyPopup';
import { useStoryMediaPreload } from '../lib/use-story-media-preload';
import { useStoryPageVisualReady } from '../lib/use-story-page-visual-ready';
import { useStorySwipe } from '../lib/use-story-swipe';

/* ── صفحة واحدة ── */
const StoryNarrationContext = createContext(null);
const StoryPage = forwardRef(function StoryPage({ html, pageNum, total, isRight, mirrorX }, ref) {
  const narr = useContext(StoryNarrationContext);
  const frameRef = useRef(null);
  const setFrame = useCallback(node => {
    frameRef.current = node;
    if (typeof ref === 'function') ref(node);
    else if (ref) ref.current = node;
  }, [ref]);
  const visual = useStoryPageVisualReady(frameRef,html,{enabled:!!narr?.quiet});
  const visualReady = !narr?.quiet || visual.status === 'ready';
  useEffect(() => {
    narr?.registerVisualState?.(pageNum - 1,html,{status:visual.status,retry:visual.retry});
  }, [narr?.registerVisualState,pageNum,html,visual.status,visual.retry]);
  const narration = narr?.stateOf(pageNum - 1);
  const receivePager = useCallback(controller => narr?.registerReadingPager?.(pageNum - 1, controller), [narr?.registerReadingPager, pageNum]);
  const receiveWordAudio = useCallback(stop => narr?.registerWordAudioStop?.(pageNum - 1, stop), [narr?.registerWordAudioStop, pageNum]);
  return (
    <div ref={setFrame} data-story-page={pageNum - 1} data-story-page-visual={visual.status}
      style={{ position:'relative',overflow: 'hidden', background: 'transparent', height: narr?.quiet ? '100%' : undefined }}>
      <div className={narr?.quiet ? 'sfb-quiet-sheet' : undefined} aria-hidden={!visualReady || undefined}
        inert={!visualReady ? '' : undefined} style={{
        opacity:visualReady ? 1 : 0,pointerEvents:visualReady ? undefined : 'none',
        background: '#fffdf5',
        height: '100%',
        padding: '14px 16px 32px',
        boxSizing: 'border-box',
        display: 'flex', flexDirection: 'column',
        position: 'relative',
        fontFamily: "var(--font-cairo), var(--font-tajawal), sans-serif",
        fontSize: '1.0rem', lineHeight: 1.95, color: '#2d1f0e',
        direction: 'rtl',
        userSelect: 'none', WebkitUserSelect: 'none',
        /* نعكس المحتوى مرة ثانية ليُقرأ بشكل صحيح بعد عكس الحاوية */
        ...(mirrorX
          ? { transform: 'scaleX(-1)' }
          : {
              borderLeft: isRight ? '1px solid #e8d9b8' : 'none',
              borderRight: isRight ? 'none' : '1px solid #e8d9b8',
            }),
      }}>
        <StoryReadAlong key={visual.attempt} balanced paged={!!narr?.quiet} onReadingPager={receivePager}
          initialReadingAnchor={narr?.getReadingAnchor?.(pageNum - 1) || 0}
          style={{ flex: '1 1 auto', minHeight: 0 }} html={html}
          enabled={narration?.readAlong} activeWord={narration?.activeWord ?? -1}
          imageVocabularyActive={narr?.wordInteractionsActive !== false && (!narr?.wordVisiblePages || narr.wordVisiblePages.includes(pageNum - 1))}
          imageVocabularyLocked={!narr?.canInteract?.(pageNum - 1)}
          vocabularySound={narr?.wordSound !== false} onVocabularyInteract={narr?.pause}
          onVocabularyAudioStop={receiveWordAudio} vocabularySeen={narr?.imageVocabularySeen}
          resolveAudioSource={narr?.resolveAudioSource} />
        {!narr?.quiet && <div style={{
          position: 'absolute', bottom: 10, left: '50%', transform: 'translateX(-50%)',
          fontSize: '.7rem', color: '#8c7e57', fontWeight: 700,
          letterSpacing: '.05em', whiteSpace: 'nowrap',
          direction: 'ltr',
        }}>
          {displayNumber(pageNum)} / {displayNumber(total)}
        </div>}
      </div>
      {!visualReady && <div className="sfb-page-preparing" role="status">
        {visual.status === 'error' ? <><p>تعذّر تحميل الصورة.</p><button type="button" onClick={visual.retry}>إعادة المحاولة</button></> : 'تجهيز الصفحة…'}
      </div>}
    </div>
  );
});

/* ── أزرار التنقل ثلاثية الأبعاد (رجوع/التالي/انتهيت) — بنفس روح زر الاستماع:
      حافة سفلية أغمق + ظل، وتغوص عند الضغط. لون «التالي» = لون القصة نفسها ── */
const NAV_CSS = `
  .sfb-page-preparing { position:absolute;inset:0;display:flex;flex-direction:column;align-items:center;justify-content:center;
    gap:12px;color:#1A2B4A;font:700 1rem/1.8 var(--font-naskh),serif;background:#fff; }
  .sfb-page-preparing p { margin:0; }
  .sfb-page-preparing button { min-height:44px;padding:8px 20px;border:1px solid #1A2B4A;border-radius:12px;
    background:#fff;color:#1A2B4A;font:inherit;cursor:pointer; }
  .sfb-quiet { --story-reading-size:1.55rem; }
  .sfb-quiet .sfb-page-area-inner { transform:none; touch-action:pan-y pinch-zoom; }
  .sfb-quiet .sfb-fullscreen-header { border-bottom:none; padding-top:calc(4px + env(safe-area-inset-top,0px)); padding-bottom:0; }
  .sfb-quiet .sfb-header-actions { flex-wrap:nowrap; min-height:44px; }
  .sfb-quiet-counter { display:inline-block; font-size:.8rem; color:#756c59; direction:ltr; unicode-bidi:isolate; }
  .sfb-quiet-part { font-size:.72rem; color:#756c59; direction:rtl; margin-inline-start:10px; }
  .sfb-quiet-options { position:relative; }
  .sfb-quiet-options summary { list-style:none; min-height:44px; min-width:44px; display:flex;
    align-items:center; justify-content:center; border-radius:12px; color:#1A2B4A; font-size:1.5rem; cursor:pointer; }
  .sfb-quiet-options summary::-webkit-details-marker { display:none; }
  .sfb-quiet-menu { position:absolute; top:100%; inset-inline-end:0; z-index:40; width:min(270px,calc(100vw - 32px));
    display:flex; flex-direction:column; align-items:stretch; gap:12px; padding:16px; border:1px solid #e9e1d0;
    border-radius:14px; background:#fffdf5; box-shadow:0 8px 25px rgba(26,43,74,.16); }
  .sfb-quiet-title { margin:0; color:#514733; font-size:.95rem; line-height:1.8; font-weight:700; }
  .sfb-quiet-menu .sfb-back-link { background:transparent; color:#1A2B4A; justify-content:flex-start; border:1px solid #e9e1d0; }
  .sfb-quiet .sfb-quiet-sheet { padding:6px 12px 12px!important; }
  .sfb-quiet .sfb-fullscreen-footer { min-height:calc(84px + env(safe-area-inset-bottom,0px)); border-top:none; }
  .sfb-quiet .sfb-nav { min-height:46px; border:1px solid #e9e1d0; background:#fffdf5; background-image:none;
    box-shadow:none; text-shadow:none; font-size:.94rem; font-weight:700; color:#1A2B4A; }
  .sfb-quiet .sfb-next { background:#1A2B4A; color:#fff; border-color:#1A2B4A; }
  .sfb-quiet .sfb-nav:not(:disabled):active { transform:none; border-bottom-width:1px; box-shadow:none; }
  .sfb-quiet .snb-round { width:56px; height:56px; font-size:1.4rem; box-shadow:none; }
  .sfb-quiet .snb-round:active { transform:none; box-shadow:none; }
  .sfb-quiet .snb-hint { margin-top:3px; }
  @media(orientation:landscape) and (min-width:480px) {
    .sfb-fullscreen.sfb-quiet { --story-reading-size:1.45rem; }
    .sfb-quiet .sfb-header-actions { min-height:34px; }
    .sfb-quiet .sfb-quiet-options summary { min-height:44px; }
    .sfb-quiet .sfb-fullscreen-footer { min-height:calc(64px + env(safe-area-inset-bottom,0px)); padding-top:4px; padding-bottom:calc(4px + env(safe-area-inset-bottom,0px)); }
    .sfb-quiet .sfb-quiet-sheet { padding-block:3px 7px!important; }
    .sfb-quiet .story-page-frame[data-story-content-kind="mixed"] { grid-template-columns:minmax(0,.85fr) minmax(0,1.15fr); grid-template-rows:minmax(0,1fr); gap:20px; }
    .sfb-quiet .story-page-reading { padding-top:4px; padding-bottom:12px; }
  }
  .sfb-fullscreen { position:fixed; inset:0; z-index:9999; height:100vh; height:100dvh;
    display:grid; grid-template-rows:auto minmax(0,1fr) auto; direction:rtl; background:#fffdf5;
    --story-reading-size:1.55rem; }
  .sfb-fullscreen-header { padding:calc(10px + env(safe-area-inset-top,0px)) max(14px,env(safe-area-inset-right,0px)) 6px max(14px,env(safe-area-inset-left,0px));
    background:#fffdf5; border-bottom:1px solid #f0e6cf; min-width:0; }
  .sfb-header-actions { display:flex; align-items:center; justify-content:space-between; gap:10px; flex-wrap:wrap; }
  .sfb-back-link { display:inline-flex; align-items:center; justify-content:center; min-height:42px;
    padding:7px 13px; border-radius:14px; background:#1A2B4A; color:#fff; text-decoration:none;
    font-size:.82rem; font-weight:800; font-family:inherit; }
  .sfb-fullscreen-header .snb-auto { min-height:42px; padding:6px 10px; font-size:.8rem; }
  .sfb-progress-dots { display:flex; justify-content:center; align-items:center; flex-wrap:wrap;
    gap:6px; min-height:24px; padding-top:6px; }
  .sfb-page-area { min-height:0; min-width:0; overflow:hidden; position:relative; }
  .sfb-page-area-inner { height:100%; width:100%; transform:scaleX(-1); touch-action:pan-y pinch-zoom; }
  .sfb-fullscreen-footer { box-sizing:border-box; min-height:calc(100px + env(safe-area-inset-bottom,0px));
    padding:8px max(12px,env(safe-area-inset-right,0px)) calc(8px + env(safe-area-inset-bottom,0px)) max(12px,env(safe-area-inset-left,0px));
    display:flex; align-items:center; justify-content:space-between; gap:10px;
    background:#fffdf5; border-top:1.5px solid #f0e6cf; direction:rtl; }
  @media(max-width:360px) { .sfb-fullscreen { --story-reading-size:1.4rem; }
    .sfb-fullscreen-header .snb-auto,.sfb-back-link { font-size:.76rem; } }
  .sfb-nav { display:inline-flex; align-items:center; justify-content:center; gap:8px; box-sizing:border-box;
    min-height:54px; padding:0 20px; border-radius:16px; font-family:inherit; font-size:1.05rem; font-weight:900;
    cursor:pointer; user-select:none; text-decoration:none; white-space:nowrap; background-repeat:no-repeat;
    transition:transform .08s ease, border-bottom-width .08s ease, box-shadow .08s ease, opacity .15s;
    -webkit-tap-highlight-color:transparent; }
  .sfb-prev { background-color:#FAF7F2; background-image:linear-gradient(180deg,#FFFFFF 0%,#F4EFE6 100%); color:#1A2B4A;
    border:2px solid #EDE5D8; border-bottom:6px solid #D9CBB0; box-shadow:0 8px 16px rgba(26,43,74,.14); }
  .sfb-next { background-color:var(--sfb-accent,#0284c7); background-image:linear-gradient(180deg,rgba(255,255,255,.28) 0%,rgba(255,255,255,0) 70%);
    color:#fff; text-shadow:0 1px 1px rgba(0,0,0,.25);
    border:2px solid rgba(0,0,0,.06); border-bottom:6px solid rgba(0,0,0,.28); box-shadow:0 8px 18px rgba(26,43,74,.24); }
  .sfb-done { background-color:#d1fae5; color:#065f46; border:2px solid #86efac; border-bottom:6px solid #5fcf98; }
  .sfb-nav:not(:disabled):active { transform:translateY(4px); border-bottom-width:2px; box-shadow:0 3px 8px rgba(26,43,74,.16); }
  .sfb-nav:disabled { opacity:.35; cursor:default; box-shadow:none; }
  .sfb-nav:focus-visible { outline:3px solid #1A2B4A; outline-offset:3px; }
  .sfb-immersive .sfb-header-actions { justify-content:flex-start; }
  .sfb-immersive .sfb-exit { display:inline-flex; align-items:center; gap:6px; min-height:44px;
    padding:0 7px; border-radius:10px; color:#1A2B4A; font-size:.85rem; font-weight:700; text-decoration:none; }
  .sfb-immersive .sfb-exit:focus-visible { outline:2px solid #1A2B4A; outline-offset:2px; }
  .sfb-immersive .sfb-fullscreen-footer { min-height:calc(64px + env(safe-area-inset-bottom,0px)); }
  .sfb-immersive[data-story-reading-started="false"] > .sfb-fullscreen-header,
  .sfb-immersive[data-story-reading-started="false"] > .sfb-page-area,
  .sfb-immersive[data-story-reading-started="false"] > .sfb-fullscreen-footer { visibility:hidden; pointer-events:none; }
  .sfb-reading-gate { position:absolute; inset:0; z-index:50; display:grid; place-items:center; padding:24px;
    box-sizing:border-box; background:#fffdf5; text-align:center; }
  .sfb-reading-gate .sfb-exit { position:absolute; top:calc(4px + env(safe-area-inset-top,0px)); inset-inline-start:max(14px,env(safe-area-inset-right,0px)); }
  .sfb-reading-gate-content { display:flex; flex-direction:column; align-items:center; gap:18px; max-width:420px; }
  .sfb-reading-gate h1 { margin:0; color:#1A2B4A; font-size:1.2rem; line-height:1.8; }
  .sfb-reading-gate p { margin:0; color:#756c59; font-size:.86rem; line-height:1.8; }
  .sfb-reading-gate label { display:flex; align-items:center; gap:9px; color:#1A2B4A; font-size:.94rem; min-height:44px; }
  .sfb-reading-gate input { width:19px; height:19px; accent-color:#1A2B4A; }
  .sfb-reading-start { min-width:180px; min-height:52px; border:0; border-radius:14px; padding:8px 24px;
    background:#E8B84B; color:#1A2B4A; font-family:inherit; font-size:1.04rem; font-weight:800; cursor:pointer; }
  .sfb-reading-fallback { background:transparent; border:1px solid #e9e1d0; color:#1A2B4A; min-height:44px;
    padding:8px 14px; border-radius:12px; font-family:inherit; cursor:pointer; }
  .sfb-immersive .sfb-sr-only { position:absolute; width:1px; height:1px; padding:0; margin:-1px;
    overflow:hidden; clip:rect(0,0,0,0); white-space:nowrap; border:0; }
  /* Shared white canvas; transparent scene objects have no colored panel. */
  .sfb-fullscreen.sfb-immersive,
  .sfb-immersive .sfb-quiet-sheet,
  .sfb-immersive .sfb-fullscreen-header,
  .sfb-immersive .sfb-fullscreen-footer,
  .sfb-immersive .sfb-reading-gate { background:#fff!important; }
  @media(orientation:landscape) and (min-width:480px) {
    .sfb-fullscreen.sfb-immersive .story-page-reading { --story-reading-center:1; }
  }
  /* A phone spread gives the scene slightly more room; a comma starts the next
     reading line without changing the source text, speech or timed word spans. */
  @media(orientation:landscape) and (min-width:480px) and (max-width:1023px) {
    .sfb-fullscreen.sfb-immersive .sfb-fullscreen-header { padding-top:env(safe-area-inset-top,0px); }
    .sfb-fullscreen.sfb-immersive .sfb-quiet-sheet { padding-block:0!important; }
    .sfb-fullscreen.sfb-immersive .sfb-fullscreen-footer {
      min-height:calc(54px + env(safe-area-inset-bottom,0px)); }
    .sfb-fullscreen.sfb-immersive .story-page-frame[data-story-content-kind="mixed"] {
      grid-template-columns:minmax(0,1.05fr) minmax(0,.95fr); gap:16px; }
    .sfb-fullscreen.sfb-immersive .story-phone-landscape-break { display:initial; }
  }
  /* Approved desktop spread: one centered pair, illustration right and large
     centered reading left. Keep the existing phone layout and reading pager. */
  @media(orientation:landscape) and (min-width:1024px) {
    .sfb-fullscreen.sfb-immersive { --story-reading-size:clamp(2.75rem,4.5vw,5.5rem); }
    .sfb-fullscreen.sfb-immersive .sfb-quiet-sheet { border:0!important; }
    .sfb-fullscreen.sfb-immersive .story-page-frame {
      width:88%; max-width:1800px; margin-inline:auto; }
    .sfb-fullscreen.sfb-immersive .story-page-frame[data-story-content-kind="mixed"] {
      grid-template-columns:minmax(0,1.05fr) minmax(0,1fr);
      gap:clamp(36px,4vw,96px); }
    .sfb-fullscreen.sfb-immersive .story-page-reading,
    .sfb-fullscreen.sfb-immersive .story-page-reading :where(div,section,article,main,aside,header,footer,figure,p,h1,h2,h3,h4,h5,h6,blockquote) {
      text-align:center!important; }
  }
`;

function NavBtn({ kind = 'prev', onClick, disabled, href, children, style }) {
  const cls = `sfb-nav sfb-${kind}`;
  if (href) return <Link href={href} className={cls} style={style} onClick={onClick}>{children}</Link>;
  return <button type="button" className={cls} onClick={onClick} disabled={disabled} style={style}>{children}</button>;
}

/* Reserve both chrome regions before the first measured viewport is available. */
const FS_BAR_H = 100;
const FS_HEADER_H = 82;

/* حساب الأبعاد — يُستدعى فقط من جانب العميل */
function calcDims(mode) {
  const vw = window.innerWidth;
  const visual = window.visualViewport;
  const vh = visual && visual.scale === 1 ? visual.height : window.innerHeight;
  if (mode === 'fullscreen' || mode === 'quiet') return { w: Math.max(1,vw), h: Math.max(1,Math.floor(vh - FS_BAR_H - FS_HEADER_H)) };
  if (mode === 'spread') {
    const totalW = Math.min(vw - 48, 1100);
    const w = Math.floor((totalW - 12) / 2);
    const h = Math.max(280,Math.min(Math.round(w * 1.42), vh - 230));
    return { w, h };
  }
  const w = Math.min(vw - 32, 500);
  return { w, h: Math.round(w * 1.42) };
}

/* ══════════════════════════════════════════════════════
   المكوّن الرئيسي — mode: 'quiet' | 'fullscreen' | 'spread' | 'default'
══════════════════════════════════════════════════════ */
export default function StoryFlipBook({
  pages: storedPages, accent = '#10b981', onComplete, read, loading, isTeacher, points,
  backHref = '/library',
  backLabel = '→ المكتبة',
  pageAudio: storedAudio = [],
  storyId, shareToken,
  title,
  requireReadProgress = false,
  immersive = false,
  mode = 'default',
}) {
  const learning = useMemo(() => storedPages.map(readStoryLearning), [storedPages]);
  const pages = useMemo(() => storedPages.map(readableStoryPage), [storedPages]);
  const pageAudio = useMemo(() => storedAudio.map((url,index) => learning[index]?.audioEnabled === false ? null : url), [storedAudio,learning]);
  const quiet = mode === 'quiet';
  const vocabularyMode = quiet || mode === 'fullscreen';
  const isImmersive = quiet && immersive;
  const fullscreen = useStoryFullscreen({ enabled:isImmersive });
  const [readingStarted, setReadingStarted] = useState(!isImmersive);
  const [hasBegun, setHasBegun] = useState(false);
  const [audioEnabled, setAudioEnabled] = useState(true);
  const [fullscreenFailed, setFullscreenFailed] = useState(false);
  const wasFullscreen = useRef(false);
  const mounted = useRef(true);
  useEffect(() => { mounted.current = true; return () => { mounted.current = false; }; }, []);
  const bookRef     = useRef(null);
  const isFlipping  = useRef(false);
  const pageAreaRef = useRef(null);
  const [current, setCurrent] = useState(0);
  const resolveAudioSource=useStoryMediaPreload({pages,pageAudio,learning,current,sound:audioEnabled,
    enabled:vocabularyMode});
  const currentRef = useRef(current);
  currentRef.current = current;
  const [vocabularyPage, setVocabularyPage] = useState(null);
  const vocabularyRead = useRef(new Set());
  const imageVocabularySeen = useRef(new Set());
  const wordAudioStops = useRef(new Map());
  const registerWordAudioStop = useCallback((page,stop) => {
    if (stop) wordAudioStops.current.set(page,stop);
    else wordAudioStops.current.delete(page);
  }, []);
  const stopWordAudio = useCallback(() => {
    for (const stop of wordAudioStops.current.values()) stop();
  }, []);
  const narrated = useRef(new Set());
  const learningKey = useMemo(()=>storedPages.join('\u0000') + storedAudio.join('\u0000'),[storedPages,storedAudio]);
  const manualScope = useMemo(() => JSON.stringify([storyId,shareToken,learningKey]), [storyId,shareToken,learningKey]);
  const [manualRead, setManualRead] = useState({ scope:manualScope, pages:new Set() });
  useEffect(() => { vocabularyRead.current.clear(); imageVocabularySeen.current.clear(); narrated.current.clear(); setVocabularyPage(null); stopWordAudio(); }, [storyId,learningKey,stopWordAudio]);
  useEffect(() => { setVocabularyPage(null); }, [current]);
  useEffect(() => { if (isImmersive && !readingStarted) setVocabularyPage(null); }, [isImmersive,readingStarted]);
  const readingPagers = useRef(new Map());
  const pendingPartNarration = useRef(null);
  const visualPages = useRef(new Map());
  const pendingVisualNarration = useRef(null);
  const [visualVersion,refreshVisualState] = useState(0);
  const registerVisualState = useCallback((page,html,state) => {
    const previous = visualPages.current.get(page);
    if (previous?.html === html && previous.status === state.status && previous.retry === state.retry) return;
    visualPages.current.set(page,{html,...state});
    refreshVisualState(value=>value+1);
  }, []);
  const visualStateOf = page => visualPages.current.get(page)?.html === pages[page] ? visualPages.current.get(page) : null;
  const isVisualReady = page => !quiet || visualStateOf(page)?.status === 'ready';
  const currentVisual = visualStateOf(current);
  const currentVisualReady = isVisualReady(current);
  useEffect(() => { pendingVisualNarration.current = null; }, [storyId,learningKey]);
  const quietMenuRef = useRef(null);
  const [,refreshReadingPager] = useState(0);
  const registerReadingPager = useCallback((page, controller) => {
    const previous = readingPagers.current.get(page);
    const snapshot = controller?.snapshot?.() || previous?.snapshot;
    if (!controller) { if (previous) readingPagers.current.set(page, { ...previous, controller: null }); return; }
    readingPagers.current.set(page, { controller, snapshot });
    // موضع الكلمة محفوظ في المرجع؛ إعادة الرسم تلزم فقط عند تغيّر مقطع التنقل.
    const navigation=value=>value && [value.part,value.parts,value.canNext,value.canPrevious].join(',');
    if (!previous || navigation(previous.snapshot) !== navigation(snapshot) || !previous.controller) refreshReadingPager(value => value + 1);
  }, []);
  const getReadingAnchor = useCallback(page => readingPagers.current.get(page)?.snapshot?.anchorWord || 0, []);
  /*
    dims = null حتى يُحسب من العميل (يمنع Hydration mismatch وتهيئة خاطئة)
    key على HTMLFlipBook يجبر إعادة التهيئة كلما تغيّرت الأبعاد
  */
  const [dims, setDims] = useState(null);

  const totalPages = pages.length;
  /* وضع الحاسوب يعرض صفحتين معاً (current وcurrent+1): آخر عرض هو الذي تظهر فيه
     الصفحة الأخيرة — وإلا لا يظهر زر «انتهيت» أبداً في قصة عدد صفحاتها زوجي */
  const step       = mode === 'spread' ? 2 : 1;
  const isLastPage = current + step >= totalPages;
  const currentReading = readingPagers.current.get(current)?.snapshot;
  const hasNextPart = quiet && !!currentReading?.canNext;
  const hasPreviousPart = quiet && !!currentReading?.canPrevious;
  const canComplete = !quiet || (!!currentReading && (!requireReadProgress || (currentReading.part + 1) / currentReading.parts >= .8));

  useEffect(() => {
    if (!quiet) return;
    const body = document.body.style.overflow, html = document.documentElement.style.overflow;
    document.body.style.overflow = 'hidden'; document.documentElement.style.overflow = 'hidden';
    return () => { document.body.style.overflow = body; document.documentElement.style.overflow = html; };
  }, [quiet]);

  /* ── حساب الأبعاد ── */
  useEffect(() => {
    const measure = () => {
      const area = pageAreaRef.current;
      const fallback = calcDims(mode);
      const next = (mode === 'fullscreen' || quiet) && area?.clientWidth && area?.clientHeight
        ? { w: area.clientWidth, h: area.clientHeight } : fallback;
      setDims(previous => {
        if (previous?.w === next.w && previous?.h === next.h) return previous;
        // The keyed book is recreated at this size; its previous turn may never
        // send a final "read" event after the old instance leaves the page.
        isFlipping.current = false;
        return next;
      });
    };
    measure();

    let timer;
    const onResize = () => {
      clearTimeout(timer);
      timer = setTimeout(measure, 140);
    };
    window.addEventListener('resize', onResize);
    window.visualViewport?.addEventListener('resize', onResize);
    const observer = typeof ResizeObserver !== 'undefined' ? new ResizeObserver(measure) : null;
    if (pageAreaRef.current) observer?.observe(pageAreaRef.current);
    return () => { window.removeEventListener('resize', onResize); window.visualViewport?.removeEventListener('resize', onResize); observer?.disconnect(); clearTimeout(timer); };
  }, [mode]);

  /* ── flip آمن ── */
  const safeFlip = useCallback((dir) => {
    if (isFlipping.current) return;
    if (dir === 'next' && current >= totalPages - 1) return;
    if (dir === 'prev' && current <= 0) return;
    stopWordAudio();
    if (quiet) { setCurrent(value => Math.max(0, Math.min(totalPages - 1, value + (dir === 'next' ? 1 : -1)))); return; }
    const flip = bookRef.current?.pageFlip?.();
    if (!flip) return;
    isFlipping.current = true;
    if (dir === 'next') flip.flipNext();
    else               flip.flipPrev();
  }, [current, totalPages, quiet,stopWordAudio]);

  const onFlip        = useCallback((e) => setCurrent(e.data), []);
  const onChangeState = useCallback((e) => { if (e.data === 'read') isFlipping.current = false; }, []);

  /* ── صوت الصفحات: زر مستقل تحت كل صفحة ظاهرة، يشغّل صوت صفحته فقط ── */
  const visiblePages = Array.from({ length: step }, (_, k) => current + k).filter(i => i < totalPages);
  const narr = useStoryNarration({
    pageAudio,
    resolveAudioSource,
    pages, storyId, shareToken,
    visiblePages,
    hasNext: current + step < totalPages,
    onAdvance: () => safeFlip('next'),
    allowAutoAdvance: !isImmersive,
    onPageStarted: page => setManualRead(previous => {
      if (previous.scope !== manualScope || !previous.pages.has(page)) return previous;
      const next = new Set(previous.pages); next.delete(page);
      return { scope:manualScope, pages:next };
    }),
    onPageEnded: page => {
      if (!narrationRef.current?.canInteract(page)) return false;
      narrated.current.add(page);
      if (!vocabularyMode || page !== currentRef.current || (isImmersive && !readingStarted) || !hasStoryVocabulary(learning[page])) return false;
      setVocabularyPage(page);
      return true;
    },
  });
  const narrationRef = useRef(narr);
  narrationRef.current = narr;
  useEffect(() => {
    if (!isImmersive) return;
    const hide = () => {
      if (!document.hidden) return;
      pendingVisualNarration.current = null;
      pendingPartNarration.current = null;
      stopWordAudio(); narrationRef.current.pause(); setReadingStarted(false);
    };
    document.addEventListener('visibilitychange',hide);
    return () => document.removeEventListener('visibilitychange',hide);
  }, [isImmersive,stopWordAudio]);
  const canInteract = page => (!isImmersive || readingStarted) && isVisualReady(page) && (narr.canInteract(page)
    || (manualRead.scope === manualScope && manualRead.pages.has(page)));
  const hasInteractivePage = page => hasStoryVocabulary(learning[page]) || (learning[page]?.imageEnabled
    && (learning[page].imageVocabulary?.enabled || learning[page].imageScene?.enabled));
  const canConfirmRead = page => isVisualReady(page) && hasInteractivePage(page) && !canInteract(page)
    && (!audioEnabled || !narr.stateOf(page).hasAudio || narr.stateOf(page).failed);
  const manualConfirmationPending = (!quiet || !!currentReading) && !hasNextPart && visiblePages.some(canConfirmRead);
  const confirmManualRead = () => {
    if (!manualConfirmationPending) return false;
    narr.pause();
    setManualRead(previous => ({ scope:manualScope,
      pages:new Set([...(previous.scope === manualScope ? previous.pages : []), ...visiblePages.filter(canConfirmRead)]) }));
    return true;
  };
  useEffect(() => {
    if (!isImmersive) return;
    if (fullscreen.fullscreen) { wasFullscreen.current = true; return; }
    if (wasFullscreen.current) {
      wasFullscreen.current = false;
      pendingVisualNarration.current = null;
      stopWordAudio();
      narrationRef.current.pause();
      setReadingStarted(false);
    }
  }, [isImmersive, fullscreen.fullscreen,stopWordAudio]);

  const beginReading = (requestFullscreen = true) => {
    if (!currentVisualReady) { if (currentVisual?.status === 'error') currentVisual.retry?.(); return; }
    stopWordAudio();
    setFullscreenFailed(false);
    setHasBegun(true);
    // Keep both browser APIs inside this real tap, before any promise awaits.
    if (audioEnabled && narr.stateOf(current).hasAudio) {
      const pending = pendingPartNarration.current;
      if (pending?.page === current) {
        if (narr.startAtWord(current, pending.index)) pendingPartNarration.current = null;
      } else narr.start(current);
    }
    const request = requestFullscreen && fullscreen.supported ? fullscreen.request() : null;
    setReadingStarted(true);
    request?.then(success => {
      if (!success && mounted.current) {
        narrationRef.current.pause();
        setReadingStarted(false);
        setFullscreenFailed(true);
      }
    });
  };
  const leaveReading = () => {
    pendingVisualNarration.current = null;
    stopWordAudio();
    setVocabularyPage(null);
    narr.stop();
    void fullscreen.exit();
  };
  const replayCompletedNarration = () => {
    if (!currentVisualReady) return;
    const state = narr.stateOf(current);
    // Screen taps never interrupt an unfinished recording. Starting a replay
    // synchronously clears readingComplete, so repeated taps cannot restart it.
    if (!state.hasAudio || !state.ended || !state.readingComplete
      || state.playing || state.waiting || state.failed) return;
    stopWordAudio();
    pendingPartNarration.current = null;
    narr.start(current, true);
  };
  const exitLink = <Link href={backHref} className="sfb-exit" data-story-exit onClick={leaveReading}>
    خروج <span aria-hidden="true">×</span>
  </Link>;
  const listenBtn = (p, variant) => (
    <PageListenButton state={narr.stateOf(p)} onClick={() => { stopWordAudio(); quietMenuRef.current?.removeAttribute('open'); narr.toggle(p); }} pageNumber={p + 1} variant={variant} />
  );
  const navigateReading = useCallback((dir, confirmedVocabulary = false) => {
    if (dir === 'next' && !isVisualReady(current)) return;
    stopWordAudio();
    quietMenuRef.current?.removeAttribute('open');
    const pager = quiet && isVisualReady(current) ? readingPagers.current.get(current)?.controller : null;
    const snapshot = pager?.snapshot?.();
    if (snapshot && (dir === 'next' ? snapshot.canNext : snapshot.canPrevious)) {
      if (narr.stateOf(current).playing) narr.pause();
      if (dir === 'next' ? pager.next() : pager.previous()) {
        if (isImmersive && audioEnabled && narr.stateOf(current).hasAudio) {
          const index = pager.snapshot().anchorWord;
          pendingPartNarration.current = { page:current, index };
          if (narr.startAtWord(current, index)) pendingPartNarration.current = null;
        }
        return;
      }
    }
    if (dir === 'next' && confirmManualRead()) return;
    if (vocabularyMode && dir === 'next' && !confirmedVocabulary && hasStoryVocabulary(learning[current]) && !vocabularyRead.current.has(current)) {
      if (!canInteract(current)) return;
      narr.pause();
      setVocabularyPage(current);
      return;
    }
    pendingPartNarration.current = null;
    if (isImmersive && audioEnabled) {
      const nextPage = current + (dir === 'next' ? 1 : -1);
      if (nextPage >= 0 && nextPage < totalPages && narr.stateOf(nextPage).hasAudio) {
        narr.pause();
        pendingVisualNarration.current = {page:nextPage,scope:learningKey};
      } else pendingVisualNarration.current = null;
    }
    safeFlip(dir);
  }, [quiet, current, narr, safeFlip, isImmersive, audioEnabled, totalPages, learning, vocabularyMode,stopWordAudio,manualRead,manualScope,hasNextPart,learningKey]);
  useEffect(() => {
    const pending = pendingVisualNarration.current;
    if (!pending || pending.page !== current || pending.scope !== learningKey || !readingStarted || !audioEnabled
      || !isVisualReady(current) || document.hidden) return;
    pendingVisualNarration.current = null;
    narrationRef.current.start(current,true);
  }, [current,visualVersion,readingStarted,audioEnabled,learningKey]);
  const continueVocabulary = () => {
    if (vocabularyPage !== current) { setVocabularyPage(null); return; }
    vocabularyRead.current.add(current);
    setVocabularyPage(null);
    if (!isLastPage || hasNextPart) navigateReading('next',true);
    else if (!isTeacher && !read && canComplete) onComplete?.();
  };
  const vocabularyPending = vocabularyMode && hasStoryVocabulary(learning[current]) && !vocabularyRead.current.has(current);
  const hasReadingAudio = narr.hasAudio || learning.some(page =>
    (hasStoryVocabulary(page) && page.vocabulary.audioEnabled && page.vocabulary.audioUrl)
    || (page.imageEnabled && page.imageScene?.enabled && page.imageScene.audioEnabled
      && page.imageScene.items.some(item=>item.enabled && item.imageEnabled && item.audioEnabled && item.audioUrl))
    || (page.imageEnabled && page.imageVocabulary?.enabled && page.imageVocabulary.audioEnabled
      && page.imageVocabulary.items.some(word=>word.enabled && word.audioEnabled && word.audioUrl)));
  const narrationPending = vocabularyPending && audioEnabled && narr.stateOf(current).hasAudio
    && !canInteract(current) && !narr.stateOf(current).failed && !hasNextPart;
  const finishReading = () => {
    if (!currentVisualReady) return;
    if (confirmManualRead()) return;
    if (vocabularyPending) {
      if (!narrationPending) { narr.pause(); setVocabularyPage(current); }
      return;
    }
    onComplete?.();
  };
  const narrationContext = { ...narr, canInteract, quiet, registerReadingPager, getReadingAnchor,
    registerWordAudioStop, imageVocabularySeen:imageVocabularySeen.current,
    wordSound:audioEnabled, wordInteractionsActive:true,
    registerVisualState,wordVisiblePages:visiblePages, resolveAudioSource };
  // react-pageflip rebuilds its page collection when children change. Keep the
  // collection stable while the context updates only each page's spoken word.
  const bookPages = useMemo(() => pages.map((html, i) => (
    <StoryPage key={i} html={html} pageNum={i + 1} total={totalPages}
      isRight={mode === 'spread' && i % 2 === 0} mirrorX={mode !== 'default'} />
  )), [pages, totalPages, mode]);

  /* لوحة المفاتيح */
  useEffect(() => {
    const fn = (e) => {
      if (e.defaultPrevented || e.ctrlKey || e.metaKey || e.altKey
        || e.target?.closest?.('input,textarea,select,button,a,summary,[contenteditable="true"]')) return;
      if (isImmersive && !readingStarted) return;
      if (vocabularyPage !== null) return;
      if (isImmersive && audioEnabled && e.target?.closest?.('.story-page-reading') && ['Enter',' '].includes(e.key)) {
        e.preventDefault();
        replayCompletedNarration();
        return;
      }
      if (!quiet && e.target?.closest?.('.story-page-reading')) return;
      if (['ArrowLeft','ArrowDown','PageDown'].includes(e.key)) { e.preventDefault(); navigateReading('next'); }
      if (['ArrowRight','ArrowUp','PageUp'].includes(e.key)) { e.preventDefault(); navigateReading('prev'); }
    };
    window.addEventListener('keydown', fn);
    return () => window.removeEventListener('keydown', fn);
  }, [navigateReading, quiet, isImmersive, readingStarted, audioEnabled, narr, current, vocabularyPage]);

  const readingState = narr.stateOf(current);
  const swipeScope = useMemo(() => ({}), [manualScope,current,currentReading?.part,dims?.w,dims?.h]);
  const swipeHandlers = useStorySwipe({
    enabled:(!isImmersive || readingStarted) && currentVisualReady && vocabularyPage === null
      && !readingState.playing && !readingState.waiting
      && (!audioEnabled || !readingState.hasAudio || readingState.failed || readingState.readingComplete),
    resetKey:swipeScope,
    // Preserve text parts, manual confirmation and vocabulary cards. Swiping
    // past the final page never calls the story-completion/points endpoint.
    onSwipe:navigateReading,
  });

  /* HTMLFlipBook props مشتركة */
  const flipProps = (portrait) => ({
    ref: bookRef,
    size: 'fixed',
    flippingTime: 460,
    drawShadow: true,
    startPage: Math.min(currentRef.current,Math.max(0,totalPages - 1)), showCover: false,
    mobileScrollSupport: true,
    useMouseEvents: false, clickEventForward: false,
    usePortrait: portrait,
    onFlip, onChangeState,
  });

  /* ════════════════════════════════════════
     ① وضع الشاشة الكاملة — الهاتف
  ════════════════════════════════════════ */
  if (mode === 'fullscreen' || quiet) {
    return (
      <div className={`sfb-fullscreen${quiet ? ' sfb-quiet' : ''}${isImmersive ? ' sfb-immersive' : ''}`}
        data-story-quiet={quiet || undefined} data-story-immersive={isImmersive || undefined}
        data-story-reading-started={isImmersive ? String(readingStarted) : undefined}
        data-story-native-fullscreen={isImmersive ? String(fullscreen.fullscreen) : undefined}
        style={{ '--sfb-accent': accent }}>
        <style>{NAV_CSS}</style>
        <header className="sfb-fullscreen-header" data-story-header aria-hidden={isImmersive && !readingStarted ? true : undefined}>
          {isImmersive ? <div className="sfb-header-actions">{readingStarted && exitLink}
            <span className="sfb-sr-only" aria-live="polite">الصفحة {displayNumber(current + 1)} من {displayNumber(totalPages)}
              {currentReading?.parts > 1 ? `، المقطع ${displayNumber(currentReading.part + 1)} من ${displayNumber(currentReading.parts)}` : ''}
            </span>
          </div> : quiet ? <div className="sfb-header-actions">
            <div>
              <span className="sfb-quiet-counter" aria-label={`الصفحة ${displayNumber(current + 1)} من ${displayNumber(totalPages)}`} aria-live="polite">{displayNumber(current + 1)} / {displayNumber(totalPages)}</span>
              {currentReading?.parts > 1 && <span className="sfb-quiet-part" aria-live="polite">المقطع {displayNumber(currentReading.part + 1)} / {displayNumber(currentReading.parts)}</span>}
            </div>
            <details className="sfb-quiet-options" data-story-options ref={quietMenuRef} onKeyDown={event => { if (event.key === 'Escape') event.currentTarget.open = false; }}>
              <summary aria-label="خيارات القصة">⋯</summary>
              <div className="sfb-quiet-menu">
                {title && <p className="sfb-quiet-title">{title}</p>}
                {narr.hasAudio && totalPages > 1 && <AutoFlipToggle on={narr.autoFlip} onToggle={narr.toggleAuto} />}
                <Link href={backHref} className="sfb-back-link">{backLabel}</Link>
              </div>
            </details>
          </div> : <>
          <div className="sfb-header-actions">
            <Link href={backHref} className="sfb-back-link">{backLabel}</Link>
            {narr.hasAudio && totalPages > 1 && <AutoFlipToggle on={narr.autoFlip} onToggle={narr.toggleAuto} />}
          </div>
          <div className="sfb-progress-dots" aria-label={`الصفحة ${displayNumber(current + 1)} من ${displayNumber(totalPages)}`}>
            {pages.map((_, i) => <div key={i} aria-hidden="true" style={{
              width: i === current ? 18 : (totalPages > 8 ? 6 : 8), height: 7, borderRadius: 99,
              background: i < current ? `${accent}88` : i === current ? accent : 'rgba(0,0,0,.15)',
              transition: 'all .3s',
            }} />)}
          </div>
          </>}
        </header>

        {/* This measured grid row excludes the header, footer and safe areas. */}
        <div className="sfb-page-area" ref={pageAreaRef} data-story-page-area aria-hidden={isImmersive && !readingStarted ? true : undefined}>
        <div className="sfb-page-area-inner"
          {...swipeHandlers}
          onClick={isImmersive ? event => {
            if (!readingStarted || !audioEnabled || !event.target.closest?.('.story-page-reading')
              || event.target.closest?.('a,button,input,select,textarea')) return;
            replayCompletedNarration();
          } : undefined}
        >
          {quiet ? <StoryNarrationContext.Provider value={narrationContext}>
            <StoryPage key={current} html={pages[current]} pageNum={current + 1} total={totalPages} mirrorX={false} />
          </StoryNarrationContext.Provider> : dims && (
          <StoryNarrationContext.Provider value={narrationContext}>
          <HTMLFlipBook
            key={`fs-${dims.w}x${dims.h}`}
            {...flipProps(true)}
            width={dims.w} height={dims.h}
            minWidth={1} minHeight={1} maxWidth={Math.max(1,dims.w)} maxHeight={Math.max(1,dims.h)}
          >
            {bookPages}
          </HTMLFlipBook>
          </StoryNarrationContext.Provider>
          )}
        </div>
        </div>

        <footer className="sfb-fullscreen-footer" data-story-footer aria-hidden={isImmersive && !readingStarted ? true : undefined}>
          {narr.audioElement}
          <NavBtn kind="prev" onClick={() => navigateReading('prev')} disabled={current === 0 && !hasPreviousPart}
            style={{ flex: '1 1 0', maxWidth: isImmersive ? 104 : 150, minWidth: 0, padding: '0 10px' }}>
            {quiet ? 'رجوع' : '▶ رجوع'}
          </NavBtn>

          {!isImmersive && <div style={{ flex: '0 0 76px', display: 'flex', justifyContent: 'center' }}>
            {narr.stateOf(current).hasAudio && listenBtn(current, 'round')}
          </div>}

          {manualConfirmationPending ? (
            <NavBtn kind="next" onClick={confirmManualRead}
              style={{ flex:'1 1 0', maxWidth:isImmersive ? 104 : 160, minWidth:0, padding:'0 10px' }}>
              أنهيت القراءة
            </NavBtn>
          ) : !isLastPage || hasNextPart ? (
            <NavBtn kind="next" onClick={() => navigateReading('next')} disabled={narrationPending || !currentVisualReady}
              style={{ flex: '1 1 0', maxWidth: isImmersive ? 104 : 150, minWidth: 0, padding: '0 10px' }}>
              {quiet ? 'التالي' : 'التالي ◀'}
            </NavBtn>
          ) : vocabularyPending ? (
            <NavBtn kind="next" onClick={finishReading} disabled={loading || !canComplete || narrationPending}
              style={{ flex:'1 1 0', maxWidth:isImmersive ? 104 : 160, minWidth:0, padding:'0 10px' }}>
              {quiet ? 'التالي' : 'التالي ◀'}
            </NavBtn>
          ) : isTeacher ? (
            <NavBtn kind="next" disabled style={{ flex: '1 1 0', maxWidth: isImmersive ? 104 : 150, minWidth: 0, padding: '0 10px' }}>
              {quiet ? 'التالي' : 'التالي ◀'}
            </NavBtn>
          ) : read ? (
            <NavBtn kind={isImmersive ? 'next' : 'done'} href="/library" onClick={isImmersive ? leaveReading : undefined}
              style={{ flex: '1 1 0', maxWidth: isImmersive ? 104 : 150, minWidth: 0, padding: '0 10px', fontSize: '.95rem' }}>
              {isImmersive ? 'التالي' : '✅ أنهيت'}
            </NavBtn>
          ) : (
            <NavBtn kind="next" onClick={finishReading} disabled={loading || !canComplete || narrationPending}
              style={{ flex: '1 1 0', maxWidth: isImmersive ? 104 : 160, minWidth: 0, padding: '0 10px', fontSize: '.95rem' }}>
              {loading ? '⏳...' : isImmersive ? 'التالي' : quiet ? 'أنهيت القصة' : `🎉 انتهيت! +${points}`}
            </NavBtn>
          )}
        </footer>
        {vocabularyPage !== null && (!isImmersive || readingStarted) && hasStoryVocabulary(learning[vocabularyPage]) &&
          <StoryVocabularyPopup key={`${vocabularyPage}-${learningKey}`}
            vocabulary={learning[vocabularyPage].vocabulary} readAloud={audioEnabled} resolveAudioSource={resolveAudioSource}
            onContinue={continueVocabulary} onClose={() => setVocabularyPage(null)} />}
        {isImmersive && !readingStarted && <div className="sfb-reading-gate" role="dialog" aria-modal="true" aria-label="بدء قراءة القصة">
          {exitLink}
          <div className="sfb-reading-gate-content">
            <h1>{title || 'قراءة هادئة'}</h1>
            {hasReadingAudio && <>
              <label><input type="checkbox" checked={audioEnabled} onChange={event => setAudioEnabled(event.target.checked)} />قراءة بصوت</label>
              {audioEnabled && <p>بعد اكتمال القراءة، المس النص لإعادتها.</p>}
            </>}
            {!fullscreen.supported && <p>إذا لم يدعم متصفحك ملء الشاشة، يمكنك متابعة القراءة هنا.</p>}
            {fullscreenFailed && <p role="status">تعذّر تفعيل ملء الشاشة. حاول مجددًا أو تابع القراءة.</p>}
            <button type="button" className="sfb-reading-start" data-story-start disabled={!currentVisualReady && currentVisual?.status !== 'error'} onClick={() => beginReading()}>
              {!currentVisualReady ? currentVisual?.status === 'error' ? 'إعادة تحميل الصورة' : 'تجهيز الصفحة…' : hasBegun ? 'متابعة القراءة' : 'ابدأ القراءة'}
            </button>
            {fullscreenFailed && <button type="button" className="sfb-reading-fallback" onClick={() => beginReading(false)}>متابعة دون ملء الشاشة</button>}
          </div>
        </div>}
      </div>
    );
  }

  /* ════════════════════════════════════════
     ② وضع الصفحتين — الحاسوب
  ════════════════════════════════════════ */
  if (mode === 'spread') {
    const bookW = dims ? dims.w * 2 + 12 : 840;

    return (
      <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', width: '100%', gap: 0, '--sfb-accent': accent, '--story-reading-size': '1.35rem' }}>
        <style>{NAV_CSS}</style>

        {/* نقاط التقدم */}
        <div style={{ display: 'flex', gap: 8, marginBottom: 18 }}>
          {pages.map((_, i) => (
            <div key={i} style={{
              width: i === current ? 22 : 10, height: 10, borderRadius: 99,
              background: i < current ? `${accent}66` : i === current ? accent : '#e2e8f0',
              transition: 'all .3s',
            }} />
          ))}
        </div>

        {/* غلاف الكتاب المفتوح */}
        {dims && (
          <div
            {...swipeHandlers}
            style={{
              /* ظل الكتاب المفتوح */
              filter: `
                drop-shadow(-4px 0 0 #e0d0a8)
                drop-shadow(-8px 0 0 #d5c49e)
                drop-shadow(4px 0 0 #e0d0a8)
                drop-shadow(8px 0 0 #d5c49e)
                drop-shadow(0 16px 40px rgba(0,0,0,.22))
              `,
              borderRadius: 6,
              position: 'relative',
              touchAction:'pan-y pinch-zoom',
              /* عكس ترتيب الصفحات لتصبح الصفحة 1 يميناً (اتجاه العربية) */
              transform: 'scaleX(-1)',
            }}
          >
            {/* خط الوسط (عمود الكتاب) */}
            <div style={{
              position: 'absolute',
              top: 0, bottom: 0,
              left: '50%', width: 3,
              background: 'linear-gradient(to right, #c4a96d44, #c4a96d88, #c4a96d44)',
              zIndex: 10, pointerEvents: 'none',
            }} />

            <StoryNarrationContext.Provider value={narrationContext}>
            <HTMLFlipBook
              key={`sp-${dims.w}x${dims.h}`}
              {...flipProps(false)}
              width={dims.w} height={dims.h}
              minWidth={200} minHeight={280} maxWidth={560} maxHeight={820}
            >
              {bookPages}
            </HTMLFlipBook>
            </StoryNarrationContext.Provider>
          </div>
        )}

        {/* زر استماع تحت كل صفحة — الأول يميناً تحت الصفحة اليمنى (اتجاه العربية) */}
        {narr.audioElement}
        {narr.hasAudio && dims && (
          <div style={{ display: 'flex', width: bookW, maxWidth: 'calc(100vw - 48px)', marginTop: 26, direction: 'rtl', gap: 12 }}>
            {visiblePages.concat(visiblePages.length < 2 ? [null] : []).map((p, k) => (
              <div key={p ?? `empty-${k}`} style={{ flex: 1, display: 'flex', justifyContent: 'center', minHeight: 64 }}>
                {p !== null && listenBtn(p)}
              </div>
            ))}
          </div>
        )}

        {/* أزرار التنقل */}
        <div style={{
          display: 'flex', alignItems: 'center', justifyContent: 'space-between',
          width: bookW, maxWidth: 'calc(100vw - 48px)',
          marginTop: 20, direction: 'rtl',
        }}>
          <NavBtn kind="prev" onClick={() => safeFlip('prev')} disabled={current === 0}>
            ▶ رجوع
          </NavBtn>

          <span style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
            <span style={{ color: '#94a3b8', fontSize: '.85rem', fontWeight: 700, direction: 'ltr' }}>
              {totalPages}{' / '}
              {current + 1}{current + 1 < totalPages ? `‒${Math.min(current + 2, totalPages)}` : ''}
            </span>
            {narr.hasAudio && <AutoFlipToggle on={narr.autoFlip} onToggle={narr.toggleAuto} />}
          </span>

          {manualConfirmationPending ? (
            <NavBtn kind="next" onClick={confirmManualRead}>أنهيت القراءة</NavBtn>
          ) : !isLastPage ? (
            <NavBtn kind="next" onClick={() => navigateReading('next')}>التالي ◀</NavBtn>
          ) : isTeacher ? (
            <NavBtn kind="next" disabled>التالي ◀</NavBtn>
          ) : read ? (
            <NavBtn kind="done" href="/library">✅ أنهيت القصة</NavBtn>
          ) : (
            <NavBtn kind="next" onClick={onComplete} disabled={loading}>
              {loading ? '⏳...' : `🎉 انتهيت! +${points} نقطة`}
            </NavBtn>
          )}
        </div>
      </div>
    );
  }

  /* ════════════════════════════════════════
     ③ الوضع الافتراضي — صفحة واحدة (موبايل غير fullscreen)
  ════════════════════════════════════════ */
  return (
    <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', width: '100%', '--sfb-accent': accent, '--story-reading-size': '1.45rem' }}>
      <style>{NAV_CSS}</style>
      <div style={{ display: 'flex', gap: 7, marginBottom: 14 }}>
        {pages.map((_, i) => (
          <div key={i} style={{
            width: i === current ? 20 : 9, height: 9, borderRadius: 99,
            background: i < current ? `${accent}66` : i === current ? accent : '#e2e8f0',
            transition: 'all .3s',
          }} />
        ))}
      </div>

      {narr.audioElement}

      {dims && (
        <div
          {...swipeHandlers}
          style={{
            filter: 'drop-shadow(2px 4px 0 #e8d9b8) drop-shadow(4px 8px 0 #ddd0a8) drop-shadow(0 12px 24px rgba(0,0,0,.15))',
            borderRadius: 6, touchAction: 'pan-y pinch-zoom',
          }}
        >
          <StoryNarrationContext.Provider value={narrationContext}>
          <HTMLFlipBook
            key={`df-${dims.w}x${dims.h}`}
            {...flipProps(true)}
            width={dims.w} height={dims.h}
            minWidth={220} minHeight={300} maxWidth={500} maxHeight={720}
          >
            {bookPages}
          </HTMLFlipBook>
          </StoryNarrationContext.Provider>
        </div>
      )}

      {narr.stateOf(current).hasAudio && dims && (
        <div style={{ marginTop: 22 }}>{listenBtn(current)}</div>
      )}

      {dims && (
        <div style={{
          display: 'flex', alignItems: 'center', justifyContent: 'space-between',
          width: dims.w, marginTop: 16, direction: 'rtl',
        }}>
          <NavBtn kind="prev" onClick={() => safeFlip('prev')} disabled={current === 0}>▶ رجوع</NavBtn>
          <span style={{ color: '#94a3b8', fontSize: '.8rem', fontWeight: 700, direction: 'ltr' }}>{totalPages} / {current+1}</span>
          {manualConfirmationPending ? (
            <NavBtn kind="next" onClick={confirmManualRead}>أنهيت القراءة</NavBtn>
          ) : !isLastPage ? (
            <NavBtn kind="next" onClick={() => navigateReading('next')}>التالي ◀</NavBtn>
          ) : isTeacher ? (
            <NavBtn kind="next" disabled>التالي ◀</NavBtn>
          ) : read ? (
            <NavBtn kind="done" href="/library">✅ أنهيت</NavBtn>
          ) : (
            <NavBtn kind="next" onClick={onComplete} disabled={loading}>{loading ? '⏳...' : `🎉 انتهيت! +${points}`}</NavBtn>
          )}
        </div>
      )}
    </div>
  );
}
