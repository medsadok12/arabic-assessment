'use client';
import { useEffect, useRef, useState } from 'react';

export default function StoryVocabularyPopup({ vocabulary, readAloud = true, onContinue, onClose, resolveAudioSource = source=>source }) {
  const dialog = useRef(null), audio = useRef(null);
  const shouldPlay = readAloud && vocabulary.audioEnabled && !!vocabulary.audioUrl;
  const [source]=useState(()=>resolveAudioSource(vocabulary.audioUrl));
  const [complete, setComplete] = useState(!shouldPlay);
  const [failed, setFailed] = useState(false);
  const request = useRef(0);
  const play = () => {
    if (!shouldPlay || !audio.current) return;
    const own = ++request.current;
    setFailed(false);
    audio.current.currentTime = 0;
    audio.current.play().catch(() => { if (request.current === own) setFailed(true); });
  };
  useEffect(() => {
    const element = dialog.current;
    const sound = audio.current;
    if (typeof element?.showModal === 'function') element.showModal();
    else element?.setAttribute('open', '');
    play();
    return () => { request.current++; sound?.pause(); };
  }, []); // كل فتح/تغيير صفحة يركّب بطاقة جديدة ويوقف الصوت السابق.
  return <dialog ref={dialog} className="story-vocabulary-card" aria-labelledby="story-vocabulary-title"
    data-story-vocabulary onCancel={event => { event.preventDefault(); audio.current?.pause(); onClose(); }}>
    <style>{`
      .story-vocabulary-card{position:fixed;inset:0;margin:auto;height:fit-content;border:1px solid #EDE5D8;border-radius:28px;background:#FAF7F2;color:#1A2B4A;
        width:min(440px,92vw);max-height:90dvh;padding:16px 20px 22px;box-shadow:0 18px 70px #1A2B4A40;direction:rtl}
      .story-vocabulary-card::backdrop{background:#1A2B4A80;backdrop-filter:blur(4px)}
      .story-vocabulary-close{display:block;margin-inline-start:auto;background:transparent;color:#1A2B4A;
        border:0;width:44px;height:44px;font-size:28px;border-radius:50%;cursor:pointer}
      .story-vocabulary-image{display:block;width:100%;height:min(38dvh,300px);object-fit:contain}
      .story-vocabulary-word{font:700 clamp(42px,9vw,66px)/1.8 var(--font-naskh),'Noto Naskh Arabic',serif;text-align:center;margin:4px 0 12px}
      .story-vocabulary-actions{display:flex;gap:12px;justify-content:center;flex-wrap:wrap}
      .story-vocabulary-actions button{min-height:48px;padding:10px 24px;border-radius:14px;border:1px solid #EDE5D8;
        font:700 17px/1.5 Cairo,Tajawal,sans-serif;cursor:pointer;background:#F4EFE6;color:#1A2B4A}
      .story-vocabulary-actions button:last-child{background:#E8B84B;border-color:#E8B84B}
      .story-vocabulary-actions button:disabled{opacity:.4;cursor:default}
      .story-vocabulary-card button:focus-visible{outline:3px solid #1A2B4A;outline-offset:3px}
      .story-vocabulary-message{text-align:center;font-size:16px;line-height:1.8}
      @media(orientation:landscape) and (max-height:500px){.story-vocabulary-card{width:min(720px,94vw)}
        .story-vocabulary-body{display:grid;grid-template-columns:1fr 1fr;align-items:center;gap:16px}
        .story-vocabulary-image{height:52dvh}.story-vocabulary-word{font-size:44px}}
    `}</style>
    <button type="button" className="story-vocabulary-close" aria-label="إغلاق بطاقة الكلمة" onClick={() => { audio.current?.pause(); onClose(); }}>×</button>
    <div className="story-vocabulary-body">
      {vocabulary.imageEnabled && vocabulary.imageUrl && <img className="story-vocabulary-image"
        src={vocabulary.imageUrl} alt={vocabulary.word} onClick={shouldPlay ? play : undefined} />}
      <div>
        <h2 id="story-vocabulary-title" className="story-vocabulary-word">{vocabulary.word}</h2>
        {shouldPlay && <audio ref={audio} src={source} preload="auto" data-story-vocabulary-audio data-story-audio-source={vocabulary.audioUrl}
          onEnded={() => setComplete(true)} onError={() => setFailed(true)} />}
        {failed && <p className="story-vocabulary-message" role="status">اضغط «استمع» للمحاولة مجددًا، أو تابع القراءة.</p>}
        <div className="story-vocabulary-actions">
          {shouldPlay && <button type="button" onClick={play}>استمع</button>}
          <button type="button" disabled={!complete && !failed} onClick={() => { audio.current?.pause(); onContinue(); }}>
            {failed && !complete ? 'متابعة دون صوت' : 'التالي'}
          </button>
        </div>
      </div>
    </div>
  </dialog>;
}
