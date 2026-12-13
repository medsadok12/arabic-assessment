'use client';
import { useCallback, useEffect, useRef, useState } from 'react';
import Link from 'next/link';
import { ArrowLeft, BookOpen, Check, CircleHelp, Home, LayoutGrid, LoaderCircle, Play, RotateCcw, Settings, Sparkles, Star, Volume2, X } from 'lucide-react';
import { displayNumber } from '../../lib/display-number';
import JourneyArt from '../library/games/picture-quest/topics/JourneyArt';
import useJourney from './use-journey';
import BaaLesson from './BaaLesson';
import useLearningAudio from './use-learning-audio';

const teachingKinds = new Set(['discover', 'word-teach', 'letter-teach', 'sentence-teach','baa-practice']);
const lettersOnly = text => String(text || '').replace(/[\u064b-\u065f\u0670\u0640]/g, '');
const array = value => Array.isArray(value) ? value : [];

function preparedSuccessor(session, prepared) {
  if (!session || !prepared || session.status !== 'active' || prepared.status !== 'active' || session.unavailable || session.needsRestart || prepared.unavailable || prepared.needsRestart) return null;
  return prepared.id === session.id && prepared.moduleId === session.moduleId && prepared.contentVersion === session.contentVersion
    && prepared.stepIndex === session.stepIndex + 1 && prepared.total === session.total && prepared.currentStep
    ? prepared : null;
}

function Artwork({ src, alt = '', className = '', onLoad, onError }) {
  const [ready, setReady] = useState(false), [failed, setFailed] = useState(false);
  const imageRef = useRef(null), callbacks = useRef({onLoad,onError});
  callbacks.current = {onLoad,onError};
  useEffect(() => {
    let active = true;
    setReady(false); setFailed(false);
    // A cached image can load before passive effects reset the step. Recheck
    // after that reset, so its visible state and the parent's media gate agree.
    queueMicrotask(() => {
      const img = imageRef.current;
      if (active && img?.complete && img.naturalWidth > 0) {
        setReady(true); callbacks.current.onLoad?.();
      }
    });
    return () => { active = false; };
  }, [src]);
  return <span className={`sl-artwork ${className}${ready ? ' is-ready' : ''}`}>
    {src && !failed && <img ref={imageRef} src={src} alt={alt} draggable={false} decoding="async" onLoad={() => { setReady(true); callbacks.current.onLoad?.(); }} onError={() => { setFailed(true); callbacks.current.onError?.(); }}/>}
    {!ready && !failed && <span className="sl-image-wait" aria-label="الصورة تتحمل"><LoaderCircle/></span>}
    {failed && <span className="sl-image-error" role="status"><RotateCcw/><span>أعد الصورة</span></span>}
  </span>;
}

function SoundIcon({ playing }) {
  return playing ? <span className="sl-sound-bars" aria-hidden="true"><i/><i/><i/><i/></span> : <Volume2 aria-hidden="true"/>;
}

function WorldArt({ module }) {
  if (module.id === 'foundation-baa') return <span className="sl-baa-cover" aria-hidden="true">ب</span>;
  if (module.mapImageEnabled === false) return <BookOpen aria-hidden="true"/>;
  return module.topicId || module.sourceTopicId || module.mapImageUrl
    ? <JourneyArt topic={{ id: module.topicId || module.sourceTopicId, title: module.title, map_image_url: module.mapImageUrl }}/>
    : <Artwork src={module.imageUrl} alt=""/>;
}

function WordDisplay({ text, focusLetter }) {
  if (!focusLetter || !text) return <>{text}</>;
  // Keep each Arabic letter, its dot(s) and its vowel marks together.
  const clusters = text.normalize('NFC').match(/[^\p{M}]\p{M}*/gu) || [];
  const target = lettersOnly(focusLetter);
  return <>{clusters.map((cluster, index) => lettersOnly(cluster) === target
    ? <span key={index} className="sl-focus-letter">{cluster}</span>
    : cluster)}</>;
}

export default function SelfLearningApp() {
  const journey = useJourney('/api/learning-journey/self');
  const { data, loading, busy, error, send, load, canRetry, retry } = journey;
  const audio = useLearningAudio();
  const [screen, setScreen] = useState('home');
  const [bank, setBank] = useState([]), [selectedChoice, setSelectedChoice] = useState(null);
  const [successHeard, setSuccessHeard] = useState(false), [showExit, setShowExit] = useState(false);
  const [readyVisual, setReadyVisual] = useState(null), [choiceReady, setChoiceReady] = useState({});
  const [imageError, setImageError] = useState(false);
  const [pendingAction, setPendingAction] = useState(null);
  const [heardStep, setHeardStep] = useState(null);
  const [provisional, setProvisional] = useState(null);
  const pendingRequest = useRef(null);
  const navigation = useRef(null);
  const displayedOwner = useRef(null);
  const latest = useRef(null), autoplayed = useRef(null), successPlayed = useRef(null);
  const [mediaRetry, setMediaRetry] = useState(0);
  const settings = data?.settings || {};
  const modules = array(data?.catalog?.modules).filter(module => module.available !== false && module.enabled !== false);
  const savedSession = data?.state?.session;
  const prepared = preparedSuccessor(savedSession, data?.state?.preparedNext);
  const preview = provisional?.ownerId === data?.identity?.id && provisional?.session.id === savedSession?.id
    && provisional?.session.contentVersion === savedSession?.contentVersion ? provisional : null;
  const session = preview?.session || savedSession;
  const resumable = session?.status === 'active' && !session.unavailable && !session.needsRestart;
  const step = session?.currentStep;
  const stepKey = session && step ? `${session.id}:${step.id}` : null;
  const feedback = session?.feedback || step?.feedback;
  const correct = feedback?.kind === 'correct' || feedback?.correct === true;
  const helped = feedback?.kind === 'help';
  const teaching = teachingKinds.has(step?.kind);
  const imageQuestion = step?.kind === 'listen-pick';
  const sentence = step?.kind === 'sentence-build';
  const visualKey = stepKey ? `${stepKey}:${mediaRetry}` : null;
  // A prior step's loaded image cannot open the new step's audio gate.
  const visualReady = !step?.imageUrl || imageQuestion || readyVisual === visualKey;
  const soundUrl = step?.promptAudioUrl || step?.audioUrl || null;
  const soundAllowed = settings.soundEnabled !== false && step?.audioEnabled !== false;
  const motion = settings.motionEnabled !== false;
  const mascot = settings.mascotEnabled !== false;
  const activeModule = modules.find(module => module.id === session?.moduleId);
  const recommendedId = typeof data?.recommendations?.[0] === 'string' ? data.recommendations[0] : data?.recommendations?.[0]?.moduleId || data?.recommendations?.[0]?.id;
  const nextModule = modules.find(module => module.id === recommendedId) || modules.find(module => module.unlocked !== false && data?.state?.progress?.[module.id]?.status !== 'completed') || modules[0];
  const choices = array(step?.choices), tokens = array(step?.tokens);
  const answerLength = step?.answerLength || step?.requiredTokenCount || tokens.length;
  const selectedTokens = bank.map(id => tokens.find(token => token.id === id)).filter(Boolean);
  const progress = data?.state?.progress || {};
  const completed = modules.filter(module => progress[module.id]?.status === 'completed').length;
  const audioPending = ['playing','paused','blocked','error'].includes(audio.status);
  const audioReady = step?.audioReady === true || Boolean(stepKey && heardStep === stepKey);
  const waiting = busy || pendingAction !== null || Boolean(preview);
  const canAct = !showExit && !waiting && !audioPending && (audioReady || !soundUrl) && visualReady;
  const canNext = step?.canNext || teaching && audioReady;
  const nextAudio = screen === 'play' && !showExit && soundAllowed && prepared?.currentStep
    ? prepared.currentStep.promptAudioUrl || prepared.currentStep.audioUrl : null;
  latest.current = { send, session, step, soundAllowed, screen, busy, showExit, heardStep, provisional: Boolean(preview) };

  useEffect(() => {
    document.documentElement.classList.add('sl-focus');
    return () => { document.documentElement.classList.remove('sl-focus'); pendingRequest.current = null; navigation.current = null; latest.current = null; };
  }, []);

  useEffect(() => {
    audio.stop();
    setBank([]); setSelectedChoice(null); setSuccessHeard(false);
    setReadyVisual(null); setChoiceReady({});
    setImageError(false);
    setHeardStep(null);
    // A prepared successor can render while the previous step's one save is
    // in flight. Keep that request locked until its acknowledgement settles.
    if (!navigation.current || navigation.current.session.currentStep.id !== step?.id || screen !== 'play') {
      pendingRequest.current = null; setPendingAction(null);
    }
    autoplayed.current = null; successPlayed.current = null;
    // Each content step owns its voice and touch state, including after resume.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [stepKey, screen]);

  const sendStepAction = useCallback(async (action, extra = {}, expectedKey) => {
    const current = latest.current;
    if (!current?.session || !current.step || current.screen !== 'play' || current.showExit || current.busy || current.provisional || pendingRequest.current) return null;
    const key = `${current.session.id}:${current.step.id}`;
    if (expectedKey && expectedKey !== key) return null;
    // Acknowledge the touch before the network round trip. This is only a
    // pending selection; correctness still comes from the saved server result.
    const request = { key, action };
    pendingRequest.current = request; setPendingAction(action);
    try {
      // Natural listening completion travels with the meaningful action: the
      // first answer/help, or Next for a teaching step. No extra save blocks it.
      const reportAction = teachingKinds.has(current.step.kind) ? action === 'next' : ['answer', 'help'].includes(action);
      const audioCompleted = reportAction && !current.step.audioReady && current.heardStep === key;
      return await current.send({ action, sessionId: current.session.id, stepId: current.step.id, ...extra, ...(audioCompleted ? { audioCompleted: true } : {}) });
    } finally {
      if (pendingRequest.current === request) {
        pendingRequest.current = null; setPendingAction(null);
      }
    }
  }, []);

  const completeAudio = useCallback((key) => {
    const current = latest.current;
    if (!current?.session || !current.step || key !== `${current.session.id}:${current.step.id}` || current.screen !== 'play' || current.showExit) return;
    setHeardStep(key);
  }, []);

  const listen = useCallback(() => {
    const current = latest.current;
    if (!current?.soundAllowed || !current.step || !current.session) return;
    const key = `${current.session.id}:${current.step.id}`;
    const url = current.step.promptAudioUrl || current.step.audioUrl;
    if (url) void audio.play(url, () => completeAudio(key));
  }, [audio.play, completeAudio]);

  useEffect(() => {
    if (screen !== 'play' || showExit || !stepKey || !visualReady || !soundAllowed || !soundUrl || correct || helped || autoplayed.current === stepKey || imageQuestion && !choices.every(choice => choiceReady[choice.id])) return;
    autoplayed.current = stepKey;
    listen();
  }, [screen, showExit, stepKey, visualReady, soundAllowed, soundUrl, listen, correct, helped, imageQuestion, choices, choiceReady]);

  useEffect(() => {
    if (screen !== 'play' || showExit || !correct || !stepKey || successPlayed.current === stepKey) return;
    successPlayed.current = stepKey;
    const url = feedback?.audioUrl || soundUrl;
    if (url && soundAllowed) void audio.play(url, () => setSuccessHeard(true));
    else setSuccessHeard(true);
  }, [screen, showExit, correct, stepKey, feedback?.audioUrl, soundUrl, soundAllowed, audio.play]);

  useEffect(() => {
    if (!step) return;
    const nextStep = prepared?.currentStep;
    const assets = [...choices.map(choice => choice.imageUrl), nextStep?.imageUrl, ...array(nextStep?.choices).map(choice => choice.imageUrl)].filter(Boolean);
    for (const url of new Set(assets)) { const img = new Image(); img.src = url; }
    // Warm only the current choices and the one server-projected successor.
  }, [stepKey, prepared?.currentStep?.id]); // eslint-disable-line react-hooks/exhaustive-deps

  useEffect(() => {
    if (provisional && !preview) {
      navigation.current = null; setProvisional(null); audio.stop();
    }
  }, [provisional, preview, audio.stop]);

  useEffect(() => {
    const owner = data?.identity?.id;
    if (!owner) return;
    if (displayedOwner.current && displayedOwner.current !== owner) {
      audio.stop(); navigation.current = null; pendingRequest.current = null;
      setProvisional(null); setPendingAction(null); setShowExit(false); setScreen('home');
    }
    displayedOwner.current = owner;
  }, [data?.identity?.id, audio.stop]);

  async function start(module) {
    if (!module || busy || module.unlocked === false) return;
    audio.stop();
    const value = await send({ action: 'start', moduleId: module.id });
    if (value) { setShowExit(false); setScreen('play'); }
  }
  async function resume() {
    const value = await send({ action: 'resume', ...(session?.id ? { sessionId: session.id } : {}) });
    if (value) { setShowExit(false); setScreen('play'); }
  }
  async function act(action, extra = {}) {
    return sendStepAction(action, extra);
  }
  async function choose(choice) {
    if (!canAct || pendingRequest.current || correct || helped || !choiceReady[choice.id] && imageQuestion) return;
    setSelectedChoice(choice.id);
    await act('answer', { choiceId: choice.id });
  }
  async function help() {
    if (waiting || audio.playing) return;
    const key = stepKey;
    const result = await act('help');
    const helpFeedback = result?.state?.session?.feedback;
    const current = latest.current;
    if (helpFeedback?.audioUrl && current?.soundAllowed && current.screen === 'play' && !current.showExit && key === `${current.session?.id}:${current.step?.id}`) void audio.play(helpFeedback.audioUrl);
  }
  async function retryStep() {
    audio.stop();
    const value = await act('retry');
    if (value) { setBank([]); setSelectedChoice(null); successPlayed.current = null; setSuccessHeard(false); }
  }
  async function next() {
    if (waiting || !canNext || showExit || audioPending || correct && !successHeard || !visualReady) return;
    audio.stop();
    const promise = act('next');
    // This is presentation only. The acknowledged state/progress remain in
    // useJourney; no next-step answer is accepted before its save succeeds.
    const transition = prepared && pendingRequest.current?.action === 'next'
      ? { ownerId: data.identity.id, session: prepared } : null;
    if (transition) { navigation.current = transition; setProvisional(transition); }
    const result = await promise;
    if (transition && navigation.current === transition) {
      navigation.current = null;
      if (!result) audio.stop();
      setProvisional(null);
    }
  }
  async function pauseAtBoundary() {
    if (!prepared || waiting || !canNext || showExit || audioPending || correct && !successHeard || !visualReady) return;
    audio.stop();
    const result = await act('next');
    if (result) leave();
  }
  function openExit() {
    if (step?.baa) {
      if (!audioReady) autoplayed.current = null;
      if (!successHeard) successPlayed.current = null;
    }
    audio.stop(); navigation.current = null; setProvisional(null); setShowExit(true); }
  function leave() { audio.stop(); navigation.current = null; setProvisional(null); setShowExit(false); setScreen('home'); }
  const activityTotal = step?.baa?.count || session?.total || session?.totalSteps || 1;
  const activityIndex = step?.baa?.index || (session?.stepIndex || 0) + 1;
  const primaryModule = resumable ? activeModule || nextModule : nextModule;

  if (loading && !data) return <main className="sl-root sl-loading" dir="rtl">{mascot && <img src="/faheem-loading-sm.webp" alt="فهيم"/>}<span className="sl-loading-dots" aria-label="نستعد للعب"><i/><i/><i/></span><Link className="sl-icon sl-close" href="/dashboard" aria-label="العودة إلى الرئيسية"><X/></Link></main>;
  if (!data) return <main className="sl-root sl-loading" dir="rtl"><img src="/faheem-loading-sm.webp" alt="فهيم"/><p>نحاول مرة أخرى؟</p><button className="sl-cta" onClick={load}><RotateCcw/>حاول مجدداً</button><Link className="sl-text-link" href="/dashboard">الرئيسية</Link></main>;

  return <main className={`sl-root ${motion ? '' : 'sl-still'} ${screen === 'play' ? 'sl-playing' : 'sl-browsing'}`} dir="rtl" data-self-learning="true">
    {nextAudio && <audio key={nextAudio} src={nextAudio} preload="auto" hidden aria-hidden="true"/>}
    {error && <div className="sl-error" role="alert"><span>{error}</span><button onClick={canRetry ? retry : load} disabled={busy}><RotateCcw/>أعد المحاولة</button><button onClick={leave} aria-label="العودة إلى العوالم"><Home/></button></div>}
    {screen !== 'play' ? <>
      <header className="sl-home-header"><Link href="/dashboard" className="sl-icon" aria-label="الرئيسية"><Home/></Link><h1>رحلتي</h1><div className="sl-header-actions">{data.identity?.preview && <Link className="sl-icon sl-staff" href="/journey/manage" aria-label="إدارة الرحلة"><Settings/></Link>}<button className={`sl-icon ${screen === 'worlds' ? 'selected' : ''}`} aria-label="كل العوالم" onClick={() => setScreen(screen === 'worlds' ? 'home' : 'worlds')}><LayoutGrid/></button></div></header>
      {settings.enabled === false ? <section className="sl-loading"><img src="/faheem-loading-sm.webp" alt="فهيم"/><p>سنعود للعب قريباً</p><Link className="sl-cta" href="/library"><BookOpen/>المكتبة</Link></section> : <>
        {screen === 'home' && primaryModule && <section className="sl-welcome" aria-label="ابدأ رحلتك">
          <div className="sl-welcome-art"><span className="sl-welcome-halo"/>{mascot && <img className="sl-fahim" src="/faheem-sm.webp" alt="فهيم"/>}<span className="sl-hero-world"><WorldArt module={primaryModule}/></span><span className="sl-floating-star sl-star-one"><Star/></span><span className="sl-floating-star sl-star-two"><Sparkles/></span></div>
          <div className="sl-welcome-action"><span className="sl-home-caption">هيا نلعب ونتعلّم</span><h2>{primaryModule.title}</h2><button className="sl-cta sl-main-start" disabled={busy} onClick={() => resumable ? resume() : start(primaryModule)}>{busy ? <LoaderCircle/> : <Play fill="currentColor"/>}{resumable ? 'نكمل' : 'ابدأ'}</button><div className="sl-journey-icons" aria-label="أسمع ثم أختار وأركب"><Volume2/><span/><span className="sl-mini-pictures"><i/><i/></span><span/><span className="sl-mini-letters">ب</span><span/><span className="sl-mini-words">هذا</span></div></div>
        </section>}
        <section className="sl-world-section" aria-label="عوالم رحلتي"><div className="sl-section-heading"><h2>عوالمك</h2>{completed > 0 && <span><Star fill="currentColor"/>{displayNumber(completed)}</span>}</div><div className="sl-worlds">{modules.map((module,index) => {
          const done = progress[module.id]?.status === 'completed';
          const isCurrent = module.id === primaryModule?.id;
          const moduleDone = progress[module.id]?.completedSteps || 0;
          const total = progress[module.id]?.totalSteps || module.totalSteps || module.stepCount || 0;
          return <button key={module.id} type="button" className={`sl-world ${done ? 'sl-world-done' : ''} ${isCurrent ? 'sl-world-current' : ''}`} disabled={busy || module.unlocked === false} onClick={() => start(module)} aria-label={`${module.title}${done ? '، مراجعة' : ''}`}>
            <span className="sl-world-art"><WorldArt module={module}/></span><strong>{module.title}</strong><span className="sl-world-bottom">{done ? <Check/> : <Play fill="currentColor"/>}{total > 0 && <span className="sl-world-progress" aria-label={`${displayNumber(moduleDone)} من ${displayNumber(total)}`}><i style={{width:`${Math.min(100,moduleDone/total*100)}%`}}/></span>}</span>
          </button>;
        })}</div>{!modules.length && <div className="sl-empty"><img src="/faheem-loading-sm.webp" alt="فهيم"/><p>نجهّز مغامرتك</p><button className="sl-cta" onClick={load}><RotateCcw/>حاول مجدداً</button></div>}</section>
        <footer className="sl-home-footer"><Link href="/library"><BookOpen/>مكتبتي</Link>{data.identity?.preview && <span>معاينة مستقلة عن الطلاب</span>}</footer>
      </>}
    </> : session?.status === 'completed' ? <section className="sl-finished"><button className="sl-icon sl-close" onClick={leave} aria-label="العودة إلى العوالم"><X/></button>{mascot && <img src="/faheem-sm.webp" alt="فهيم"/>}<div className="sl-finish-stars" aria-hidden="true"><Star fill="currentColor"/><Star fill="currentColor"/><Star fill="currentColor"/></div><h1>أحسنت!</h1><p>{activeModule?.title || 'خطوة جديدة'}</p><button className="sl-cta" onClick={() => session.moduleId !== 'foundation-baa' && nextModule && nextModule.id !== session.moduleId ? start(nextModule) : leave()}><Play fill="currentColor"/>{session.moduleId==='foundation-baa'?'أَعُودُ إِلَى رِحْلَتِي':'نكمل اللعب'}</button>{session.moduleId!=='foundation-baa' && <button className="sl-text-button" onClick={leave}><LayoutGrid/>العوالم</button>}</section> : step ? <section className={`sl-board ${imageQuestion ? 'sl-picture-question' : ''} ${teaching ? 'sl-teaching' : ''} ${correct ? 'sl-success' : ''} ${helped ? 'sl-helping' : ''}`} aria-label="نشاط التعلم" data-step-kind={step.kind} data-pending-action={preview ? undefined : pendingAction || undefined} data-navigation-pending={preview ? "true" : undefined}>
      <header className="sl-top">
        <button className="sl-icon" onClick={openExit} aria-label="الخروج وحفظ مكاني"><X/></button>
        <div className="sl-step-progress" role="progressbar" aria-label={step.baa?.phase || "تقدم النشاط"} aria-valuemin={0} aria-valuemax={activityTotal} aria-valuenow={activityIndex}>
          <i style={{width:`${Math.min(100,activityIndex / activityTotal * 100)}%`}}/>
        </div>
        <span className="sl-counter">{displayNumber(activityIndex)}<small> / {displayNumber(activityTotal)}</small></span>
        {mascot && !step.baa && <img className="sl-small-fahim" src="/faheem-loading-sm.webp" alt=""/>}
      </header>
      {step.baa ? <BaaLesson key={stepKey} {...{step,feedback,waiting,audio,audioPending,soundAllowed,canAct,successHeard,listen,next,help,retryStep,act,motion,Artwork,imageError,mediaRetry}}
        pause={prepared ? pauseAtBoundary : null}
        canNext={canNext && visualReady} onReady={()=>setReadyVisual(visualKey)}
        onChoiceReady={id=>setChoiceReady(old=>old[id]?old:{...old,[id]:true})}
        onImageError={()=>setImageError(true)}
        retryImage={()=>{setImageError(false);setReadyVisual(null);setChoiceReady({});setMediaRetry(value=>value+1);}}
        replayFeedback={()=>audio.play(feedback?.audioUrl || soundUrl,()=>setSuccessHeard(true))}/>
        : <><div className="sl-main">
        <div className={`sl-stimulus ${imageQuestion && !correct && !helped ? 'sl-stimulus-listening' : ''}`}>
          {imageQuestion && !correct && !helped ? <button className={`sl-big-listen ${audio.playing ? 'is-playing' : ''}`} onClick={listen} disabled={waiting || audio.playing || !soundAllowed} aria-label="اسمع ثم اختر الصورة"><SoundIcon playing={audio.playing}/>{!audioReady && !audio.playing && <span className="sl-touch-hand" aria-hidden="true">☝️</span>}</button> : <button className={`sl-picture-button ${audio.playing ? 'is-playing' : ''}`} onClick={() => correct ? audio.play(feedback?.audioUrl || soundUrl,() => setSuccessHeard(true)) : listen()} disabled={audio.playing || !soundAllowed} aria-label={correct ? 'اسمع الإجابة' : 'اسمع وانظر'}>
            <Artwork key={`${stepKey}:${mediaRetry}`} src={correct || helped ? feedback?.imageUrl || step.imageUrl : step.imageUrl} alt="" onLoad={() => setReadyVisual(visualKey)} onError={() => setImageError(true)}/>
            {soundAllowed && <span className="sl-sound-badge"><SoundIcon playing={audio.playing}/></span>}{teaching && !audioReady && !audio.playing && <span className="sl-touch-hand" aria-hidden="true">☝️</span>}
          </button>}
          {teaching && step.showText !== false && (step.displayText || step.label) && <div className="sl-word-model"><WordDisplay text={step.displayText || step.label} focusLetter={step.focusLetter}/></div>}
          {step.kind === 'letter-pick' && step.displayText && !correct && !helped && <div className="sl-letter-prompt"><WordDisplay text={step.displayText}/></div>}
        </div>
        <div className="sl-response">
          {correct ? <div className="sl-correct-card" role="status"><Check/><span>{feedback?.label || step.successText || 'أحسنت!'}</span><button className="sl-icon" onClick={() => audio.play(feedback?.audioUrl || soundUrl, () => setSuccessHeard(true))} disabled={audio.playing || !soundAllowed} aria-label="اسمع مرة أخرى"><SoundIcon playing={audio.playing}/></button></div> : helped ? <div className="sl-help-model"><span className="sl-help-glow"><Sparkles/></span>{feedback?.label && <span className="sl-word-model">{feedback.label}</span>}<button className="sl-text-button" onClick={retryStep} disabled={waiting || audio.playing}>{pendingAction === 'retry' ? <LoaderCircle className="sl-request-spinner"/> : <RotateCcw/>}أجرّب</button></div> : teaching ? <div className="sl-learn-mark" aria-live="polite">{audioReady ? <Check/> : <Volume2/>}<span className="sl-sr-only">{audioReady ? 'اكتمل الاستماع' : 'اسمع المثال أولاً'}</span></div> : sentence ? <>
            <div className="sl-answer-tray" aria-label="رتب الكلمات هنا">{selectedTokens.map(token => <button className="sl-token" key={token.id} onClick={() => setBank(items => items.filter(id => id !== token.id))} disabled={waiting || audio.playing}>{token.text || token.label}</button>)}{!selectedTokens.length && Array.from({length:answerLength},(_,i) => <span className="sl-token-slot" key={i} aria-hidden="true">{displayNumber(i+1)}</span>)}</div>
            <div className="sl-token-bank" aria-label="الكلمات">{tokens.map(token => <button className={`sl-token ${bank.includes(token.id) ? 'sl-token-used' : ''}`} key={token.id} disabled={!canAct || bank.includes(token.id) || bank.length >= answerLength} onClick={() => setBank(items => [...items,token.id])}>{token.text || token.label}</button>)}</div>
          </> : <div className={`sl-choices sl-choices-${choices.length} ${imageQuestion ? 'sl-image-choices' : 'sl-text-choices'}`} aria-label={imageQuestion ? 'اختر الصورة' : 'اختر الإجابة'}>{choices.map((choice,index) => <button key={choice.id} type="button" className={`sl-choice ${selectedChoice === choice.id && pendingAction === 'answer' ? 'sl-choice-pending' : selectedChoice === choice.id && feedback?.kind === 'try-again' ? 'sl-try-again' : ''}`} aria-busy={selectedChoice === choice.id && pendingAction === 'answer'} disabled={!canAct || imageQuestion && !choiceReady[choice.id]} onClick={() => choose(choice)} aria-label={imageQuestion ? `الصورة ${displayNumber(index+1)}` : choice.label || choice.text || `الخيار ${displayNumber(index+1)}`}>
            {imageQuestion ? <Artwork key={`${choice.id}:${mediaRetry}`} src={choice.imageUrl} alt="" onLoad={() => setChoiceReady(old => ({...old,[choice.id]:true}))} onError={() => setImageError(true)}/> : <span>{choice.label || choice.text}</span>}
            {selectedChoice === choice.id && pendingAction === 'answer' && <span className="sl-choice-pending-mark" aria-hidden="true"><LoaderCircle/></span>}
          </button>)}</div>}
          {feedback?.kind === 'try-again' && pendingAction !== 'answer' && !correct && !helped && <div className="sl-encourage" role="status"><RotateCcw/><span>جرّب مرة أخرى</span></div>}
        </div>
      </div>
      <footer className="sl-bottom">
        {imageError && <button className="sl-audio-retry" onClick={() => { setImageError(false); setReadyVisual(null); setChoiceReady({}); setMediaRetry(value => value+1); }}><RotateCcw/>أعد الصور</button>}
        {(['error','blocked','paused'].includes(audio.status)) && <button className="sl-audio-retry" onClick={() => correct ? audio.play(feedback?.audioUrl || soundUrl,() => setSuccessHeard(true)) : listen()}><Volume2/>{audio.status === 'blocked' ? 'اسمع' : 'أعد الصوت'}</button>}
        {!soundAllowed && <div className="sl-audio-retry" role="status"><Volume2/>الصوت غير متاح لهذا النشاط</div>}
        {teaching || correct ? <button className="sl-cta" onClick={next} disabled={waiting || audioPending || !canNext || correct && !successHeard || !visualReady}>{waiting && !preview ? <LoaderCircle className="sl-request-spinner"/> : <ArrowLeft/>}{correct ? 'التالي' : 'نجرّب'}</button> : helped ? <span/> : sentence ? <div className="sl-sentence-tools"><button className="sl-icon sl-help" onClick={help} disabled={!canAct} aria-label="ساعدني"><CircleHelp/></button><button className="sl-cta" disabled={!canAct || bank.length !== answerLength} onClick={() => act('answer',{tokenIds:bank})}>{waiting && !preview ? <LoaderCircle className="sl-request-spinner"/> : <Check/>}تحقّق</button></div> : <div className="sl-choice-tools"><button className="sl-icon sl-help" onClick={help} disabled={!canAct} aria-label="ساعدني"><CircleHelp/></button><span className="sl-sr-only">{imageQuestion ? 'المس الصورة التي سمعتها' : step.kind === 'letter-pick' ? 'اختر الحرف الذي تعلمته' : 'اختر الكلمة التي تعلمتها'}</span>{pendingAction && !preview && <span className="sl-request-status" role="status"><LoaderCircle aria-hidden="true"/><span className="sl-sr-only">{pendingAction === 'answer' ? 'نحفظ اختيارك' : pendingAction === 'audio-ended' ? 'نجهّز الاختيارات' : 'لحظة واحدة'}</span></span>}<button className="sl-icon sl-listen-again" onClick={listen} disabled={waiting || audio.playing || !soundAllowed} aria-label="أعد الاستماع"><SoundIcon playing={audio.playing}/></button></div>}
      </footer></>}
    </section> : <section className="sl-loading"><img src="/faheem-loading-sm.webp" alt="فهيم"/><button className="sl-cta" onClick={leave}><Home/>العوالم</button></section>}
    {showExit && <div className="sl-modal-backdrop"><section className="sl-exit-dialog" role="dialog" aria-modal="true" aria-label="حفظ مكاني"><Check/><h2>مكانك محفوظ</h2><button className="sl-cta" onClick={leave}><Home/>العوالم</button><button className="sl-text-button" onClick={() => setShowExit(false)}><Play/>أكمل اللعب</button></section></div>}
  </main>;
}
