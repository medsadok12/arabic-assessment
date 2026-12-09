'use client';
import {useEffect,useRef,useState} from 'react';
import Link from 'next/link';

export function LearningExample({introduction,audio,onContinue,exit,manage=null,serverError=''}){
 const hasAudio=introduction.lines.some(line=>line.audioEnabled&&line.audio_url);
 const [reading,setReading]=useState(false),[heard,setHeard]=useState(!hasAudio),[at,setAt]=useState(0),[error,setError]=useState('');
 const ticket=useRef(0);
 useEffect(()=>{audio.preload(introduction.lines.filter(line=>line.audioEnabled).map(line=>line.audio_url).filter(Boolean));return()=>{ticket.current++;audio.stop()}},[audio,introduction]);
 async function listen(){
  if(reading)return;const token=++ticket.current;setReading(true);setHeard(false);setError('');
  async function play(index){
   if(token!==ticket.current)return;
   const line=introduction.lines[index];if(!line){setReading(false);setHeard(true);return}
   setAt(index);if(!line.audioEnabled||!line.audio_url){await play(index+1);return}
   const started=await audio.clip(line.audio_url,reason=>{if(token!==ticket.current)return;if(reason==='ended')play(index+1);else{setReading(false);setHeard(false);if(reason==='error')setError('أعد الضغط لسماع المثال.')}});
   if(started===false&&token===ticket.current){setReading(false);setError('أعد الضغط لسماع المثال.')}
  }
  await play(0);
 }
 const current=introduction.lines[at]||introduction.lines[0];
 return <><header className="sb-top">{exit}{manage}<span className="sb-sr-only">مثال جديد / New example</span></header><div className="sb-example">
  <button className={'sb-example-picture'+(reading?' sb-audio-active':'')} onClick={listen} disabled={reading||!hasAudio} aria-label="اسمع المثال بالعربية" aria-busy={reading}>
   {current.imageEnabled&&current.image_url&&<img src={current.image_url} alt=""/>}<span className="sb-example-speaker" aria-hidden="true">🔊<b className="sb-language-badge">AR</b></span>
   {introduction.lines.length===1&&<span className="sb-example-point" aria-hidden="true">☝️</span>}
  </button>
  <div className="sb-example-lines">{introduction.lines.map((line,i)=><div key={i} className={i===at?'sb-example-current':''}><p lang="ar">{line.text}</p>{line.gloss&&<p lang="en" dir="ltr">{line.gloss}</p>}</div>)}</div>
  {introduction.explanation&&<p className="sb-example-explanation" dir={introduction.explanation==='ـي = my'?'ltr':'auto'}>{introduction.explanation==='ـي = my'?<><bdi dir="rtl">ـي</bdi><span> = my</span></>:introduction.explanation}</p>}
 </div><div className="sb-action-slot"><div className="sb-action">{(error||serverError)&&<p className="sb-feedback" role="status">{error||serverError}</p>}<button className="sb-cta" disabled={reading||!heard} onClick={onContinue} aria-label="ابدأ الترتيب">لنجرّب</button></div></div></>;
}
export function VocabularyBridge({missing,onRetry,exit}){
 return <div className="sb-bridge">{exit}<h1>كلمات الجملة</h1><p lang="en" dir="ltr">Practise these words first.</p><div className="sb-bridge-words">{missing.slice(0,8).map(word=><span key={word.id}>{word.label}</span>)}</div>
 <div className="sb-bridge-links">{missing.some(word=>!word.picture)&&<Link className="sb-cta" href="/library/games/picture-quest/topics">اكتشف الصورة</Link>}{missing.some(word=>!word.letter)&&<Link className="sb-cta" href="/library/games/letter-catcher">صياد الحروف</Link>}<button className="sb-refresh" onClick={onRetry}>أكملت الكلمات، لنتابع ↻</button></div></div>;
}
