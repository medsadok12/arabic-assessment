'use client';
import { useState, useEffect, useMemo, useRef } from 'react';
import Link from 'next/link';
import StoryReadAlong from '../../../../components/StoryReadAlong';
import StoryFlipBook from '../../../../components/StoryFlipBook';
import { useStoryNarration, PageListenButton } from '../../../../components/StoryNarration';
import { childFetch } from '../../../../lib/child-fetch';
import { splitStoryPages, normalizePageAudio } from '../../../../lib/story-audio';
import { displayNumber } from '../../../../lib/display-number';

const LEVEL_LABELS = { 1: 'مستوى 1', 2: 'مستوى 2', 3: 'مستوى 3' };

export default function StoryReader({ story, alreadyRead, isTeacher, isPublic = false, shareToken }) {
  // isPublic: رابط مشاركة عام (/story/<token>) — قراءة واستماع فقط، بلا نقاط ولا زر «انتهيت»
  const readOnly  = isTeacher || isPublic;
  const backHref  = isPublic ? '/' : '/library';
  const backLabel = isPublic ? '→ أكاديمية عارم' : '→ العودة للمكتبة';
  const pages       = useMemo(() => splitStoryPages(story.content), [story.content]);
  const isMultiPage = pages.length > 1;
  const pageAudio   = useMemo(() => normalizePageAudio(story.page_audio, pages.length), [story.page_audio, pages.length]); // صوت كل صفحة بفهرسها

  const [read,       setRead]       = useState(alreadyRead);
  const [loading,    setLoading]    = useState(false);
  const [showCelebr, setShowCelebr] = useState(false);
  const [earnedPts,  setEarnedPts]  = useState(0);
  const [scrollPct,  setScrollPct]  = useState(0);
  const [btnReady,   setBtnReady]   = useState(alreadyRead);
  const [isMobile,   setIsMobile]   = useState(false);
  const contentRef = useRef(null);

  /* قصة بصفحة واحدة: زر استماع تحت النص (المتعددة الصفحات يتولاها StoryFlipBook) */
  const narr = useStoryNarration({ pageAudio: isMultiPage ? [] : pageAudio, visiblePages: [0],
    pages: isMultiPage ? [] : pages, storyId: story.id, shareToken });

  useEffect(() => {
    const check = () => setIsMobile(window.innerWidth < 640);
    check();
    window.addEventListener('resize', check);
    return () => window.removeEventListener('resize', check);
  }, []);

  /* القارئ المتوازن يمرّر النص داخل مساحة مستقلة تحت الصورة. لا نحتسب
     النص الاحتياطي قبل تنقية الصفحة وتهيئة تقسيمها النهائي كقراءة مكتملة. */
  useEffect(() => {
    if (isMultiPage) return;
    const container = contentRef.current;
    if (!container) return;
    if (!read) { setBtnReady(false); setScrollPct(0); }
    let reading = null;
    const update = () => {
      const frame = container.querySelector('.story-page-frame[data-story-layout-ready="true"]');
      const next = frame?.querySelector('.story-page-reading');
      if (!next) return;
      if (reading !== next) {
        if (reading) resize?.unobserve(reading);
        reading = next;
        resize?.observe(reading);
      }
      const { scrollTop, scrollHeight, clientHeight } = reading;
      if (!reading.hidden && clientHeight <= 0) return;
      const pct = reading.hidden || scrollHeight <= clientHeight + 1
        ? 100
        : Math.max(0, Math.min(100, Math.round((scrollTop / (scrollHeight - clientHeight)) * 100)));
      setScrollPct(pct);
      if (pct >= 80 && !read) setBtnReady(true);
    };
    const resize = typeof ResizeObserver === 'undefined' ? null : new ResizeObserver(update);
    const changes = new MutationObserver(update);
    resize?.observe(container);
    changes.observe(container, { childList: true, subtree: true });
    container.addEventListener('scroll', update, { passive: true, capture: true });
    window.addEventListener('resize', update);
    update();
    return () => {
      resize?.disconnect(); changes.disconnect();
      container.removeEventListener('scroll', update, true);
      window.removeEventListener('resize', update);
    };
  }, [isMultiPage, read, story.id, story.content]);

  const handleComplete = async () => {
    if (read || loading || readOnly) return;
    setLoading(true);
    try {
      const res  = await childFetch(`/api/stories/${story.id}/complete`, { method: 'POST' });
      const json = await res.json();
      if (json.success || json.skipped) {
        setRead(true);
        setEarnedPts(json.earned || 0);
        if (!json.skipped) { setShowCelebr(true); setTimeout(() => setShowCelebr(false), 4500); }
      }
    } catch {}
    setLoading(false);
  };

  const accent = story.accent || '#10b981';

  /* ══════════════════════════════════════
     الهاتف + متعدد الصفحات
     → StoryFlipBook في وضع fullscreen
     (يغطي الشاشة كاملةً بما فيها الشريط)
  ══════════════════════════════════════ */
  if (isMobile && isMultiPage) {
    return (
      <>
        <style>{`
          @keyframes srCelebIn  { from{opacity:0;transform:translateY(-30px) scale(.8)} to{opacity:1;transform:none} }
          @keyframes srBounce   { 0%,100%{transform:scale(1)} 40%{transform:scale(1.3) rotate(-8deg)} 70%{transform:scale(1.1) rotate(5deg)} }
          @keyframes srConfetti { 0%{transform:translateY(-10px) rotate(0);opacity:1} 100%{transform:translateY(130px) rotate(720deg);opacity:0} }
        `}</style>

        <StoryFlipBook
          pages={pages}
          accent={accent}
          onComplete={handleComplete}
          read={read}
          loading={loading}
          isTeacher={readOnly}
          points={story.points || 10}
          pageAudio={pageAudio}
          storyId={story.id}
          shareToken={shareToken}
          backHref={backHref}
          backLabel={isPublic ? '→ الرئيسية' : '→ المكتبة'}
          mode="fullscreen"
        />

        {showCelebr && <Celebration earnedPts={earnedPts} accent={accent} />}
      </>
    );
  }

  /* ══════════════════════════════════════
     CSS مشترك للحاسوب
  ══════════════════════════════════════ */
  const sharedCSS = `
    @keyframes srFadeIn   { from{opacity:0;transform:translateY(16px)} to{opacity:1;transform:none} }
    @keyframes srCelebIn  { from{opacity:0;transform:translateY(-30px) scale(.8)} to{opacity:1;transform:none} }
    @keyframes srBounce   { 0%,100%{transform:scale(1)} 40%{transform:scale(1.3) rotate(-8deg)} 70%{transform:scale(1.1) rotate(5deg)} }
    @keyframes srConfetti { 0%{transform:translateY(-10px) rotate(0);opacity:1} 100%{transform:translateY(130px) rotate(720deg);opacity:0} }
    .sr-wrap { direction:rtl; font-family:inherit; margin:0 auto; padding:20px 16px 60px; animation:srFadeIn .4s ease both; }
    .sr-back { display:inline-flex;align-items:center;gap:6px;color:#64748b;font-size:.82rem;font-weight:700;text-decoration:none;margin-bottom:20px;padding:6px 14px;border-radius:50px;border:1.5px solid #e2e8f0;background:#fff;transition:all .18s; }
    .sr-back:hover { color:#4f46e5;border-color:#a5b4fc;background:#eef2ff; }
    .sr-header { border-radius:22px;padding:26px 24px 20px;margin-bottom:28px;position:relative;overflow:hidden;max-width:760px;margin-left:auto;margin-right:auto; }
    .sr-header-deco { position:absolute;inset:0;pointer-events:none;background:linear-gradient(160deg,rgba(255,255,255,.12) 0%,transparent 60%); }
    .sr-icon  { font-size:3.2rem;line-height:1;margin-bottom:10px;display:block; }
    .sr-title { font-size:1.5rem;font-weight:900;color:#fff;margin:0 0 10px;text-shadow:0 2px 8px rgba(0,0,0,.25);line-height:1.3; }
    .sr-meta  { display:flex;align-items:center;gap:8px;flex-wrap:wrap; }
    .sr-badge { background:rgba(255,255,255,.22);border:1.5px solid rgba(255,255,255,.35);border-radius:20px;padding:3px 12px;font-size:.72rem;font-weight:800;color:#fff; }
    .sr-pts-badge { background:rgba(255,255,255,.9);border-radius:20px;padding:3px 12px;font-size:.72rem;font-weight:900; }
    .sr-prog-bar  { position:sticky;top:0;z-index:10;height:5px;background:rgba(0,0,0,.08);margin-bottom:20px;max-width:760px;margin-left:auto;margin-right:auto; }
    .sr-prog-fill { height:100%;border-radius:99px;transition:width .2s; }
    .sr-scroll-box { background:#fff;border-radius:20px;padding:28px;max-height:60vh;overflow-y:auto;box-shadow:0 4px 24px rgba(0,0,0,.07);border:1.5px solid #f1f5f9;font-size:1.12rem;line-height:2.0;color:#1e293b;direction:rtl;max-width:760px;margin:0 auto; }
    .sr-scroll-box::-webkit-scrollbar { width:6px; }
    .sr-scroll-box::-webkit-scrollbar-thumb { background:#e2e8f0;border-radius:99px; }
    .sr-scroll-box p { margin:0 0 1em; }
    .sr-single { font-family:var(--font-cairo),var(--font-tajawal),sans-serif; }
    .sr-single-top { display:flex;align-items:center;justify-content:space-between;gap:12px;max-width:760px;margin:0 auto 14px; }
    .sr-single-top .sr-back { margin:0;min-height:44px; }
    .sr-single-count { color:#8a7c60;font-size:.8rem;direction:ltr;white-space:nowrap; }
    .sr-single-header { display:grid;grid-template-columns:auto minmax(0,1fr);gap:8px 10px;padding:12px 4px 16px;border-radius:0;margin-bottom:0;overflow:visible; }
    .sr-single-header .sr-icon { font-size:1.55rem;line-height:1.7;margin:0; }
    .sr-single-header .sr-title { color:#1a2b4a;font-size:1.2rem;line-height:1.7;margin:0;text-shadow:none; }
    .sr-single-header .sr-meta { grid-column:1/-1;gap:7px; }
    .sr-single-header .sr-badge { color:#655c49;background:#f4efe5;border-color:#ece3d0;font-size:.78rem;font-weight:700; }
    .sr-single-header .sr-pts-badge { font-size:.78rem; }
    .sr-single .sr-prog-bar { position:static;margin-bottom:12px;height:4px;background:#eee7d8; }
    .sr-balanced-box { --story-reading-size:1.55rem;background:#fffdf5;height:min(660px,70vh);min-height:480px;max-height:none;padding:12px 12px 4px;overflow:hidden;border:1px solid #eee5d5;border-radius:16px;box-shadow:none;min-width:0; }
    .sr-single-audio { display:flex;justify-content:center;padding:20px 0 10px;max-width:760px;margin:0 auto; }
    @media(max-width:639px) {
      .sr-single { padding:14px 12px 36px; }
      .sr-single-top { margin-bottom:8px; }
      .sr-single-top .sr-back { padding:6px 11px;font-size:.8rem; }
      .sr-single-header { padding:9px 2px 13px; }
      .sr-single-header .sr-title { font-size:1.1rem; }
      .sr-balanced-box { height:70vh;min-height:440px;padding:10px 8px 2px; }
    }
    .sr-end-btn { display:flex;align-items:center;justify-content:center;gap:10px;width:100%;max-width:760px;margin:18px auto 0;border:none;border-radius:18px;padding:16px 24px;font-size:1.05rem;font-weight:900;cursor:pointer;color:#fff;font-family:inherit;transition:all .22s;box-shadow:0 6px 24px rgba(0,0,0,.18); }
    .sr-end-btn:disabled { opacity:.55;cursor:not-allowed; }
    .sr-done-card { display:flex;align-items:center;gap:14px;background:#f0fdf4;border:2px solid #86efac;border-radius:18px;padding:16px 20px;margin-top:16px;max-width:760px;margin-left:auto;margin-right:auto; }
  `;

  return (
    <>
      <style>{sharedCSS}</style>

      {/* ══ الحاسوب: صفحة واحدة ══ */}
      {!isMultiPage && (
        <div className="sr-wrap sr-single" style={{ maxWidth: 800 }}>
          <div className="sr-single-top">
            <Link href={backHref} className="sr-back">{backLabel}</Link>
            <span className="sr-single-count">1 / 1</span>
          </div>
          <div className="sr-header sr-single-header">
            <span className="sr-icon">{story.icon || '📖'}</span>
            <h1 className="sr-title">{story.title}</h1>
            <div className="sr-meta">
              <span className="sr-badge">{LEVEL_LABELS[story.level] || 'مستوى 1'}</span>
              <span className="sr-badge">⏱ {story.length || 'قصيرة'}</span>
              {!readOnly && <span className="sr-pts-badge" style={{ color:accent }}>⭐ {displayNumber(story.points || 10)} نقطة</span>}
              {isTeacher && story.status === 'draft' && (
                <span style={{ background:'rgba(251,191,36,.9)', color:'#78350f', borderRadius:20, padding:'3px 12px', fontSize:'.7rem', fontWeight:900 }}>✏️ مسودة</span>
              )}
            </div>
          </div>
          <div className="sr-prog-bar"><div className="sr-prog-fill" style={{ width:`${scrollPct}%`, background:accent }} /></div>
          <div className="sr-scroll-box sr-balanced-box" ref={contentRef}>
            {story.content
              ? <StoryReadAlong key={story.content} balanced html={story.content} enabled={narr.stateOf(0).readAlong} activeWord={narr.stateOf(0).activeWord} />
              : <p style={{ color:'#94a3b8', textAlign:'center', padding:'40px 0' }}>محتوى القصة سيضاف قريباً...</p>
            }
          </div>
          {narr.audioElement}
          {narr.hasAudio && (
            <div className="sr-single-audio">
              <PageListenButton state={narr.stateOf(0)} onClick={() => narr.toggle(0)} pageNumber={1} />
            </div>
          )}
          {!readOnly && (read ? (
            <div className="sr-done-card">
              <span style={{ fontSize:'2.4rem' }}>✅</span>
              <div>
                <h4 style={{ margin:'0 0 3px', color:'#065f46', fontSize:'.95rem', fontWeight:900 }}>أحسنت! لقد أنهيت هذه القصة</h4>
                <p style={{ margin:0, color:'#047857', fontSize:'.78rem' }}>يمكنك إعادة قراءتها في أي وقت</p>
              </div>
            </div>
          ) : (
            <>
              {!btnReady && <p style={{ textAlign:'center', color:'#94a3b8', fontSize:'.78rem', fontWeight:600, margin:'14px 0' }}>📜 اقرأ القصة حتى النهاية ثم اضغط الزر</p>}
              <button className="sr-end-btn" onClick={handleComplete} disabled={loading || !btnReady}
                style={{ background: btnReady ? `linear-gradient(135deg,${accent},${accent}bb)` : '#e2e8f0', color: btnReady ? '#fff' : '#94a3b8' }}>
                {loading ? '⏳ جارٍ الحفظ...' : btnReady ? `🎉 أنهيت القصة! +${story.points || 10} نقطة` : '📜 اقرأ حتى النهاية أولاً'}
              </button>
            </>
          ))}
        </div>
      )}

      {/* ══ الحاسوب: صفحتان جنباً لجنب ══ */}
      {isMultiPage && !isMobile && (
        <div style={{ direction: 'rtl', fontFamily: 'inherit', padding: '20px 24px 60px', animation: 'srFadeIn .4s ease both' }}>

          {/* رأس محدود العرض */}
          <div style={{ maxWidth: 760, margin: '0 auto 28px' }}>
            <Link href={backHref} className="sr-back">{backLabel}</Link>
            <div className="sr-header" style={{ background:`linear-gradient(135deg,${accent}ee,${accent})`, marginBottom: 0 }}>
              <div className="sr-header-deco" />
              <span className="sr-icon">{story.icon || '📖'}</span>
              <h1 className="sr-title">{story.title}</h1>
              <div className="sr-meta">
                <span className="sr-badge">{LEVEL_LABELS[story.level] || 'مستوى 1'}</span>
                <span className="sr-badge">⏱ {story.length || 'قصيرة'}</span>
                <span className="sr-badge">📄 {pages.length} صفحات</span>
                {!readOnly && <span className="sr-pts-badge" style={{ color:accent }}>⭐ {story.points || 10} نقطة</span>}
                {isTeacher && story.status === 'draft' && (
                  <span style={{ background:'rgba(251,191,36,.9)', color:'#78350f', borderRadius:20, padding:'3px 12px', fontSize:'.7rem', fontWeight:900 }}>✏️ مسودة</span>
                )}
              </div>
            </div>
          </div>

          {/* الكتاب — أكبر قدر ممكن */}
          <StoryFlipBook
            pages={pages}
            accent={accent}
            onComplete={handleComplete}
            read={read}
            loading={loading}
            isTeacher={readOnly}
            points={story.points || 10}
            pageAudio={pageAudio}
            storyId={story.id}
            shareToken={shareToken}
            mode="spread"
          />
        </div>
      )}

      {showCelebr && <Celebration earnedPts={earnedPts} accent={accent} />}
    </>
  );
}

function Celebration({ earnedPts, accent }) {
  return (
    <div style={{ position:'fixed', inset:0, zIndex:10000, display:'flex', alignItems:'center', justifyContent:'center', pointerEvents:'none' }}>
      {[...Array(14)].map((_, i) => (
        <div key={i} style={{
          position:'absolute',
          width:8+(i%4)*4, height:8+(i%4)*4,
          left:`${8+i*6}%`, top:`${15+(i%4)*8}%`,
          borderRadius:2,
          background:['#10b981','#f59e0b','#6366f1','#ec4899','#22d3ee','#f97316'][i%6],
          animation:'srConfetti 2.5s ease forwards',
          animationDelay:`${i*.1}s`,
        }} />
      ))}
      <div style={{
        background:'#fff', borderRadius:28, padding:'38px 48px', textAlign:'center',
        boxShadow:'0 20px 60px rgba(0,0,0,.25)',
        animation:'srCelebIn .5s cubic-bezier(.34,1.56,.64,1) both',
        pointerEvents:'auto',
      }}>
        <span style={{ fontSize:'4.5rem', display:'block', marginBottom:12, animation:'srBounce 1.1s ease infinite' }}>🎉</span>
        <h3 style={{ fontSize:'1.3rem', fontWeight:900, color:'#1e293b', margin:'0 0 6px' }}>أحسنت! أنهيت القصة</h3>
        <p style={{ fontSize:'1rem', fontWeight:800, margin:0, color:accent }}>+{earnedPts} نقطة</p>
      </div>
    </div>
  );
}
