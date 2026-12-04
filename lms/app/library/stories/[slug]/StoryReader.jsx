'use client';
import { useMemo, useState } from 'react';
import StoryFlipBook from '../../../../components/StoryFlipBook';
import { childFetch } from '../../../../lib/child-fetch';
import { splitStoryPages, normalizePageAudio } from '../../../../lib/story-audio';

const CELEBRATION_CSS = `
  @keyframes srCelebIn { from{opacity:0;transform:translateY(-30px) scale(.8)} to{opacity:1;transform:none} }
  @keyframes srBounce { 0%,100%{transform:scale(1)} 40%{transform:scale(1.3) rotate(-8deg)} 70%{transform:scale(1.1) rotate(5deg)} }
  @keyframes srConfetti { 0%{transform:translateY(-10px) rotate(0);opacity:1} 100%{transform:translateY(130px) rotate(720deg);opacity:0} }
`;

export default function StoryReader({ story, alreadyRead, isTeacher, isPublic = false, shareToken }) {
  // Shared links and staff previews remain reading-only, without crediting points.
  const readOnly = isTeacher || isPublic;
  const pages = useMemo(() => splitStoryPages(story.content), [story.content]);
  const pageAudio = useMemo(() => normalizePageAudio(story.page_audio, pages.length), [story.page_audio, pages.length]);
  const [read, setRead] = useState(alreadyRead);
  const [loading, setLoading] = useState(false);
  const [showCelebr, setShowCelebr] = useState(false);
  const [earnedPts, setEarnedPts] = useState(0);

  const handleComplete = async () => {
    if (read || loading || readOnly) return;
    setLoading(true);
    try {
      const res = await childFetch(`/api/stories/${story.id}/complete`, { method: 'POST' });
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
  return (
    <>
      <StoryFlipBook
        pages={pages}
        pageAudio={pageAudio}
        storyId={story.id}
        shareToken={shareToken}
        title={story.title}
        accent={accent}
        onComplete={handleComplete}
        read={read}
        loading={loading}
        isTeacher={readOnly}
        points={story.points || 10}
        backHref={isPublic ? '/' : '/library'}
        backLabel={isPublic ? '→ أكاديمية عارم' : '→ العودة للمكتبة'}
        requireReadProgress={pages.length === 1 && !readOnly && !alreadyRead}
        mode="quiet"
        immersive
      />
      {showCelebr && (
        <>
          <style>{CELEBRATION_CSS}</style>
          <Celebration earnedPts={earnedPts} accent={accent} />
        </>
      )}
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
