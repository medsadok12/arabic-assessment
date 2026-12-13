'use client';
import { useState } from 'react';
import { ArrowLeft, Check, CircleHelp, Home, LoaderCircle, Pointer, RotateCcw, Volume2 } from 'lucide-react';
import BaaWriting from './BaaWriting';
import BaaMatch from './BaaMatch';
import s from './BaaLesson.module.css';

const motor = ['demo','paint','dot','guided','trace','write'];
const emptyLinks = [null, null, null];

function Letters({ tokens, marked, disabled, pick, model }) {
  // Inline spans preserve the joins and the vowel marks in a single Arabic run.
  return <div className={s.letters} dir="rtl">{tokens.map(({id,text},index)=>{
    const tap = () => !disabled && pick?.(id);
    return <span key={id} className={marked.includes(id) ? (model ? s.focus : s.selected) : undefined}
      {...(pick ? {role:'button',tabIndex:disabled ? -1 : 0,'aria-pressed':marked.includes(id),
        'aria-label':text+' '+(index+1),'aria-disabled':disabled,onClick:tap,
        onKeyDown:e=>{if([' ','Enter'].includes(e.key)){e.preventDefault();tap();}}} : {})}>{text}</span>;
  })}</div>;
}

function Example({text, last=false}) {
  const tokens = (text.normalize('NFC').match(/[^\p{M}]\p{M}*/gu)||[]).map((str,id)=>({id,text:str}));
  const marked = tokens.filter(token=>token.text.startsWith('ب')).map(t=>t.id);
  return <Letters tokens={tokens} marked={last ? marked.slice(-1) : marked} model/>;
}

export default function BaaLesson({ step, feedback, waiting, audio, audioPending, soundAllowed, canAct, canNext,
  successHeard, listen, next, help, retryStep, act, pause, motion, Artwork, onReady, onChoiceReady,
  onImageError, imageError, retryImage, mediaRetry, replayFeedback }) {
  const { mode, phase, index, count, compareLabel, compareAudio, examples, wordAudio } = step.baa;
  const tokens = step.tokens || [], choices = step.choices || [];
  const [value,setValue] = useState(mode==='match' ? emptyLinks : []);
  const [finished,setFinished] = useState(false);
  const [hint,setHint] = useState(false);
  const [chosen,setChosen] = useState(null);
  const [heard,setHeard] = useState([]);
  const [imageIds,setImageIds] = useState([]);
  const correct = feedback?.kind==='correct';
  const helped = feedback?.kind==='help';
  const wrong = feedback?.kind==='try-again';
  const model = correct || helped;
  const practice = step.kind==='baa-practice';
  const drawing = motor.includes(mode);
  const pictures = ['meaning','listen'].includes(mode);
  const requiredImages = pictures ? choices : mode==='match' ? tokens : mode==='compare' ? examples : [];
  const ready = !imageError && requiredImages.every(item=>imageIds.includes(item.id || item.label));
  const locked = !canAct || model || !ready;
  const reveal = model ? feedback.tokenIds : value;
  const selected = !model && (waiting ? chosen : feedback?.choiceId);
  const canSpeak = soundAllowed && !audio.playing && !waiting;
  const play = (url,onEnd) => { if (canSpeak && url) void audio.play(url,onEnd); };
  const trigger = (id) => { if (!locked) { setChosen(id); void act('answer',{choiceId:id}); } };
  const makeReady = id => {
    setImageIds(old=>old.includes(id)?old:[...old,id]);
    if (pictures) onChoiceReady(id);
  };
  const check = ids => { if(!locked) void act('answer',{tokenIds:ids}); };
  const pick = id => {
    if (locked) return;
    if(mode==='find' && step.answerLength===1){setValue([id]);check([id]);return;}
    const next = value.includes(id) ? value.filter(item=>item!==id) : [...value,id];
    if(next.length > step.answerLength) return;
    setValue(next);
    if(mode==='build' && next.length>value.length) play(tokens.find(t=>t.id===id)?.audioUrl);
  };
  const replay = () => correct ? replayFeedback() : helped ? play(feedback.audioUrl) : listen();
  const showCheck = mode==='build' || mode==='match' || mode==='find' && step.answerLength>1;
  const practiceReady = !(drawing || mode==='say') || finished;
  const allowSkip = hint && ['guided','trace','write'].includes(mode);
  const nextLocked = waiting || audioPending || !canNext || !ready || correct && !successHeard || !practiceReady && !allowSkip;
  const failedAudio = ['blocked','error','paused'].includes(audio.status);
  const [lastCheck,setLastCheck]=useState(null);
  const showError=wrong && !waiting && (!showCheck || !lastCheck || lastCheck===value.join('/'));
  const player = <button className={s.sound} type="button" onClick={replay} disabled={!canSpeak}
    aria-label={failedAudio?'تشغيل الصوت':'إعادة الاستماع'} data-playing={audio.playing}><Volume2/></button>;
  const image = step.imageUrl && <div className={s.visual}>
    <Artwork key={mediaRetry} src={step.imageUrl} onLoad={onReady} onError={onImageError}/>
    {(mode==='point' || mode==='say' && !finished) && <Pointer className={s.point} aria-hidden="true"/>}
    {wordAudio && <button className={s.wordSound} aria-label="اسمع الكلمة" onClick={()=>play(wordAudio)} disabled={!canSpeak || model || !canAct}><Volume2/></button>}
  </div>;
  const slots = Array.from({length:step.answerLength||0},(_,i)=>tokens.find(t=>t.id===reveal?.[i]));
  const finishSay = () => play(compareAudio,()=>setFinished(true));
  const sayOrRetry = mode==='say' && !finished && !failedAudio;
  return <>
    <div className={s.lesson} data-mode={mode} data-motion={motion}>
      <div className={s.prompt}>
        {player}
        <div><small>{phase}</small>
          <h2>{failedAudio ? 'اِضْغَطْ لِلاِسْتِمَاعِ' : step.prompt}</h2>
        </div>
      </div>
      <div className={s.content} data-split={Boolean(image && mode!=='picture')}>
        {drawing && <BaaWriting mode={mode==='guided'?'trace':mode} guided={mode==='guided'}
          disabled={!canAct} hint={hint} onComplete={()=>setFinished(true)}/>}
        {image}
        {mode==='model' && <Example text={step.displayText}/>}
        {mode==='point' && <div className={s.statement}>{step.displayText}</div>}
        {mode==='vowel' && <div className={s.giant}>{step.displayText}</div>}
        {mode==='say' && <div className={s.say}>
          {step.displayText && <div className={s.giant}>{step.displayText}</div>}
          {finished && compareLabel && <div className={s.statement}>{compareLabel}</div>}
          {finished && <button className={s.sound} aria-label="اسمع النموذج" disabled={!canSpeak} onClick={finishSay}><Volume2/></button>}
        </div>}
        {mode==='find' && <div className={s.findArea}>
          <Letters tokens={tokens} marked={reveal || []} disabled={locked} model={model} pick={pick}/>
          {step.answerLength>1 && <div className={s.dots}>{slots.map((item,i)=><i key={i} data-filled={!!item}/>)}</div>}
        </div>}
        {mode==='compare' && <div className={s.grid}>{examples.map(item=><button key={item.label}
          className={s.tile} onClick={()=>play(item.audioUrl)} disabled={!canAct || !ready}>
          <Artwork src={item.imageUrl} key={mediaRetry} onLoad={()=>makeReady(item.label)} onError={onImageError}/><Example text={item.label} last/>
          <Volume2/></button>)}</div>}
        {mode==='match' && <BaaMatch key={mediaRetry} items={tokens} onLoad={makeReady} onError={onImageError} value={reveal || emptyLinks} onChange={setValue}
          playWord={play} disabled={locked} hint={helped} correct={correct} motion={motion}/>}
        {pictures && <div className={s.grid}>{choices.map((item,i)=>
          <div key={item.id} className={s.tile} data-state={model && item.id===feedback.choiceId?'right':item.id===selected?(waiting?'pending':'miss'):''}>
            <button aria-label={'الصورة '+(i+1)} className={s.photo} onClick={()=>trigger(item.id)}
              disabled={locked || mode==='listen' && heard.length!==choices.length}>
              <Artwork key={mediaRetry} src={item.imageUrl} onLoad={()=>makeReady(item.id)} onError={onImageError}/>
            </button>
            {item.audioUrl && <button className={s.sound} disabled={locked} data-heard={heard.includes(item.id)}
              aria-label={'استمع للكلمة '+(i+1)} onClick={()=>play(item.audioUrl,()=>setHeard(old=>old.includes(item.id)?old:[...old,item.id]))}><Volume2/></button>}
          </div>)}</div>}
        {mode==='symbol' && <div className={s.symbols}>{choices.map(item=><button className={s.symbol} key={item.id}
          data-state={model && feedback.choiceId===item.id?'right':item.id===selected?(waiting?'pending':'miss'):''}
          disabled={locked} onClick={()=>trigger(item.id)}>{item.label}</button>)}</div>}
        {mode==='complete' && <div className={s.build}>
          <div className={s.row}><span>هَذَا</span><span className={s.slot}>{model?choices.find(c=>c.id===feedback.choiceId)?.label:''}</span></div>
          <div className={s.row}>{choices.map(item=><div key={item.id} className={s.withSound}>
            <button className={s.word} data-state={model && feedback.choiceId===item.id?'right':item.id===selected?(waiting?'pending':'miss'):''}
              disabled={locked} onClick={()=>trigger(item.id)}>{item.label}</button>
            <button className={s.tiny} aria-label={'اسمع '+item.label} disabled={locked} onClick={()=>play(item.audioUrl)}><Volume2/></button>
          </div>)}</div>
        </div>}
        {mode==='build' && <div className={s.build}>
          <div className={s.row}>{slots.map((item,i)=>item?<button key={i} className={s.word} data-state={model?'right':'pending'} onClick={()=>pick(item.id)} disabled={locked}>{item.text}</button>:<span className={s.slot} key={i}/>)}</div>
          <div className={s.row}>{tokens.map(item=><button key={item.id} className={s.word} disabled={locked || reveal?.includes(item.id)}
            aria-hidden={reveal?.includes(item.id)} data-used={reveal?.includes(item.id)} onClick={()=>pick(item.id)}>{item.text}</button>)}</div>
        </div>}
      </div>
      <div className={s.status} role="status">
        {imageError ? <button onClick={()=>{setImageIds([]);retryImage();}}><RotateCcw/> أعد الصورة</button>
          : showError ? <button onClick={async()=>{await retryStep();setValue(mode==='match'?emptyLinks:[]);setChosen(null);}}><RotateCcw/> جَرِّبْ مَرَّةً أُخْرَى</button>
          : correct ? <span className={s.ok}><Check/> {mode==='meaning'|| mode==='build'||mode==='complete'?feedback.label:'أَحْسَنْتَ!'}</span>
          : helped ? 'اُنْظُرْ ثُمَّ جَرِّبْ' : mode==='listen' && heard.length!==choices.length ? 'اِسْمَعِ الْكَلِمَتَيْنِ' : ''}
      </div>
    </div>
    <footer className={s.footer} data-success={correct}>
      {helped ? <button className="sl-cta" disabled={waiting || audio.playing} onClick={async()=>{await retryStep();setValue(mode==='match'?emptyLinks:[]);setChosen(null);}}><RotateCcw/>أُجَرِّبُ</button> :
        correct || practice ? <>
          {drawing && !['demo','paint'].includes(mode) && !finished && !hint && <button className="sl-icon" disabled={!canAct} onClick={()=>setHint(true)} aria-label="أظهر الدليل"><CircleHelp/></button>}
          {index===count && pause && practiceReady && <button className="sl-icon" onClick={pause} disabled={nextLocked} aria-label="أحفظ المرحلة وأعود إلى رحلتي"><Home/></button>}
          {failedAudio ? <button className="sl-cta" onClick={replay} disabled={!canSpeak}><Volume2/>اسمع</button>
          : sayOrRetry ? <button className="sl-cta" disabled={!canAct} onClick={finishSay}><Volume2/>أَسْمَعُ وَأُقَارِنُ</button>
          : <button className="sl-cta" onClick={next} disabled={nextLocked}>
            {waiting?<LoaderCircle className="sl-request-spinner"/>:<ArrowLeft/>}{!practiceReady && allowSkip?'أَتَخَطَّى': 'التَّالِي'}</button>}
        </> : <>
          <button className="sl-icon sl-help" disabled={!canAct || !ready} aria-label="ساعدني" onClick={help}><CircleHelp/></button>
          {showCheck ? <button className="sl-cta" disabled={locked || value.filter(Boolean).length!==step.answerLength}
            onClick={()=>{setLastCheck(value.join('/'));check(value);}}>{waiting?<LoaderCircle className="sl-request-spinner"/>:<Check/>}تَحَقَّقْ</button> :
          <span className={s.gesture}>{waiting?<LoaderCircle className="sl-request-spinner"/>:<Pointer/>}</span>}
        </>}
    </footer>
  </>;
}
