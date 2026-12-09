'use client';
import {useEffect,useLayoutEffect,useRef,useState} from 'react';
import Link from 'next/link';
import {childFetch,getActiveChildTab} from '../../../../lib/child-fetch';
import {freshFetch,freshUrl} from '../../../../lib/fresh-fetch';
import {activeSentences,publicSentence,sentenceRight,sentenceHint,sentenceRequestId,sentencePrompt,sentenceAnswerAudio} from '../../../../lib/sentence-builder';
import {sentenceAudio} from '../../../../lib/sentence-builder-audio';
import {LearningExample,VocabularyBridge} from './LearningExample';
import {displayNumber} from '../../../../lib/display-number';
import './sentence.css';
const requestId=sentenceRequestId;
function SpeakerIcon(){return <svg viewBox="0 0 24 24" aria-hidden="true"><path fill="currentColor" d="M3 9v6h4l5 4V5L7 9H3Z"/><path d="M16 8a6 6 0 0 1 0 8m3-11a10 10 0 0 1 0 14" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round"/></svg>}
function CheckIcon(){return <svg viewBox="0 0 24 24" aria-hidden="true"><path d="m5 12 4 4L19 6" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round"/></svg>}
function ArrowIcon(){return <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M19 12H5m6-6-6 6 6 6" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round"/></svg>}
function HintIcon(){return <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M8 15c-4-4-1-11 4-11s8 7 4 11l-1 3H9l-1-3Z" fill="#ffe39c" stroke="currentColor" strokeWidth="1.6"/><path d="M10 21h4m-4-3v-6m4 6v-6m-4 0 2 2 2-2" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round"/></svg>}

export default function Game({initialContent=null,staff=false,previewConfig=null,previewIndex=0,embedded=Boolean(previewConfig)}){
 const [content,setContent]=useState(initialContent),[session,setSession]=useState(null),[picked,setPicked]=useState([]),[phase,setPhase]=useState('loading'),[message,setMessage]=useState(''),[points,setPoints]=useState(null),[reward,setReward]=useState(0),[sentence,setSentence]=useState(''),[retry,setRetry]=useState(false),[listening,setListening]=useState(false),[heard,setHeard]=useState(false);
 const config=previewConfig||content?.config,settings=config?.settings,question=session?.question,preview=staff||Boolean(previewConfig);
 const [answerAudio,setAnswerAudio]=useState(''),[readingAnswer,setReadingAnswer]=useState(false);
 const prompt=sentencePrompt(question);
 const configRef=useRef(config);configRef.current=config;
 const busy=useRef(false),generation=useRef(0),identity=useRef(null),pending=useRef(null),player=useRef(null),motion=useRef(null),finishFrom=useRef([]),answerRef=useRef(null),bankRef=useRef(null),sentenceRef=useRef(null),previewCursor=useRef(previewIndex),live=useRef(true),again=useRef(false);
 const previewIntroductions=useRef(new Set());
 const reduced=()=>!settings?.animate||window.matchMedia('(prefers-reduced-motion: reduce)').matches;
 function audio(){return player.current ||=sentenceAudio()}
 function fx(kind,step=0){if(!settings?.sound){player.current?.stop();return}const url=settings.sounds?.[kind];if(!url){if(kind!=='wrong')audio().effect(kind,step);return}audio().clip(url).then(ok=>{if(ok===false&&kind!=='wrong'&&live.current)audio().effect(kind,step)})}
 async function api(body){const response=await childFetch('/api/games/sentence-builder/session',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(body)}),data=await response.json();if(!response.ok)throw new Error(data.error||'أعد المحاولة.');return data}
 function install(data){setSession(data);setListening(false);setHeard(false);setAnswerAudio('');setReadingAnswer(false);setPicked([]);setPoints(data.points);setPhase(data.blocked?'blocked':data.introduction?'intro':data.finished?'finish':'play');setMessage('');setRetry(false);setSentence('');setReward(0);pending.current=null}
 // mode==='replay': «العب مجدداً» بعد إكمال كل الجمل — جولة مراجعة بلا نقاط جديدة (الخادم يقرر)
 async function begin(mode){
  if(busy.current)return;const action=mode==='replay'?'replay':'start';busy.current=true;const token=++generation.current;setPhase('loading');player.current?.stop();
  try{const current=configRef.current;if(preview){if(!current)return;const items=activeSentences(current),item=items[previewCursor.current],unit=current.learning?.units.find(unit=>unit.id===item?.learning?.unit),intro=current.learning?.enabled&&current.learning.introductionsEnabled&&unit?.introduction?.enabled&&!previewIntroductions.current.has(unit.id)?{unitId:unit.id,...unit.introduction}:null;install({finished:!item,question:item?publicSentence(item):null,introduction:intro,index:previewCursor.current,total:items.length,points:null});return}
   let data=await api({action});
   // الوصول من زر «العب مجدداً» في المكتبة (?again=1) يبدأ المراجعة مباشرة بدل شاشة «أكملت»
   if(action==='start'&&data.finished&&again.current){again.current=false;if(live.current&&token===generation.current)data=await api({action:'replay'})}
   if(live.current&&token===generation.current)install(data);
  }catch(e){if(token===generation.current){setMessage(e.message||'لنفتح التدريب من جديد.');setPhase('load-error')}}finally{if(token===generation.current)busy.current=false}
 }
 async function learned(){
  if(busy.current)return;busy.current=true;const token=generation.current;
  try{if(preview){previewIntroductions.current.add(session.introduction.unitId);install({...session,introduction:null});return}
   const data=await api({action:'learn',sessionId:session.sessionId});if(live.current&&token===generation.current)install(data);
  }catch(e){if(live.current&&token===generation.current)setMessage(e.message||'أعد المحاولة.')}finally{if(token===generation.current)busy.current=false}
 }
 useEffect(()=>{live.current=true;busy.current=false;identity.current=getActiveChildTab();let seq=0;
  try{const q=new URLSearchParams(window.location.search);if(q.get('again')==='1'){again.current=true;q.delete('again');window.history.replaceState(window.history.state,'',window.location.pathname+(q.toString()?'?'+q:''))}}catch{}
  async function refresh(){if(document.hidden)return;const tick=++seq,scope=getActiveChildTab();if(scope!==identity.current){identity.current=scope;generation.current++;busy.current=false;setSession(null);setPoints(null);pending.current=null;await begin()}
   if(previewConfig)return;
   try{const r=await freshFetch('/api/games/sentence-builder'),d=await r.json();if(!r.ok)throw new Error();if(live.current&&tick===seq)setContent(d);if(!preview){const b=await childFetch(freshUrl('/api/points'));const p=await b.json();if(live.current&&tick===seq&&scope===getActiveChildTab()&&b.ok)setPoints(p.points)}}catch{if(live.current&&!configRef.current){setMessage('لنفتح التدريب من جديد.');setPhase('load-error')}}
  }
  function visibility(){if(document.hidden)player.current?.stop();else refresh()}
  if(initialContent||previewConfig)begin();else refresh();
  const interval=setInterval(refresh,15000);window.addEventListener('focus',refresh);window.addEventListener('pageshow',refresh);document.addEventListener('visibilitychange',visibility);
  return()=>{live.current=false;busy.current=false;generation.current++;seq++;clearInterval(interval);window.removeEventListener('focus',refresh);window.removeEventListener('pageshow',refresh);document.removeEventListener('visibilitychange',visibility);player.current?.dispose();player.current=null};
 },[]);
 useEffect(()=>{if(config&&phase==='loading'&&!session&&!busy.current)begin()},[config]);
 // أصوات المعلم تُجلب مسبقًا لتُسمع فور اللمس
 const soundUrls=settings?.sound?Object.values(settings.sounds||{}).filter(Boolean).join('\n'):'';
 useEffect(()=>{if(soundUrls)(player.current ||=sentenceAudio()).preload(soundUrls.split('\n'))},[soundUrls]);
 useLayoutEffect(()=>{
  if(!question||reduced())return;
  if(motion.current){const {slot,from,target}=motion.current,container=target==='answer'?answerRef.current:bankRef.current,to=container?.querySelector(`[data-slot="${slot}"]`);motion.current=null;if(to&&from){const d=to.getBoundingClientRect();to.animate([{transform:`translate(${from.left-d.left}px,${from.top-d.top}px) scale(.92)`,pointerEvents:'none'},{transform:'translate(0,-12px) scale(1.06)',offset:.72,pointerEvents:'none'},{transform:'translate(0,3px) scale(.98)',offset:.89,pointerEvents:'none'},{transform:'translate(0,0) scale(1)',pointerEvents:'none'}],{duration:500*settings.speed,easing:'ease-out'})}}
  if(phase==='right'&&sentenceRef.current){const box=sentenceRef.current;box.animate([{transform:'scale(.97)'},{transform:'scale(1.025)',offset:.65},{transform:'scale(1)'}],{duration:550*settings.speed,easing:'ease-out'});box.querySelectorAll('span').forEach((span,i)=>{const d=span.getBoundingClientRect(),from=finishFrom.current[i]||d;span.animate([{transform:`translate(${from.left-d.left}px,${from.top-d.top}px)`},{transform:'translate(0,-9px) scale(1.08)',offset:.7},{transform:'translate(0,0) scale(1)'}],{duration:460*settings.speed,delay:i*90*settings.speed,fill:'backwards',easing:'ease-out'})})}
 },[picked,phase,sentence]);
 // الكلمات في صف واحد؛ قِس النسخ الفعلي بعد تحميل الخط ثم خفّض الحشو قبل حجم الخط.
 useLayoutEffect(()=>{
  const bank=bankRef.current;if(!bank)return;let alive=true,lastWidth=bank.clientWidth;
  function fit(){if(!alive||!bank.clientWidth)return;bank.style.removeProperty('--sb-bank-font');bank.style.removeProperty('--sb-bank-pad');
   const words=[...bank.querySelectorAll('button')];if(!words.length)return;
   const css=getComputedStyle(words[0]),gap=parseFloat(getComputedStyle(bank).columnGap)||0;
   let font=parseFloat(css.fontSize),padding=parseFloat(css.paddingInlineStart);
   const width=()=>words.reduce((sum,word)=>sum+word.getBoundingClientRect().width,0)+gap*(words.length-1);
   while(width()>bank.clientWidth+1&&padding>4){padding--;bank.style.setProperty('--sb-bank-pad',padding+'px')}
   while(width()>bank.clientWidth+1&&font>18){font=Math.max(18,font-1);bank.style.setProperty('--sb-bank-font',font+'px')}
   bank.dataset.scroll=width()>bank.clientWidth+1?'true':'false';
  }
  fit();const resized=()=>{if(Math.abs(bank.clientWidth-lastWidth)>.5){lastWidth=bank.clientWidth;fit()}};
  const observer=typeof ResizeObserver==='function'?new ResizeObserver(resized):null;observer?.observe(bank);window.addEventListener('resize',resized);
  document.fonts?.ready.then(()=>{if(alive)fit()});document.fonts?.addEventListener?.('loadingdone',fit);
  return()=>{alive=false;observer?.disconnect();window.removeEventListener('resize',resized);document.fonts?.removeEventListener?.('loadingdone',fit)};
 },[question?.id,question?.bank,settings?.wordSize,phase==='right',phase==='loading',phase==='intro']);
 // مساحة لعب ثابتة على الهاتف في الاتجاهين؛ لا تمتد إلى معاينة لوحة التحرير.
 useEffect(()=>{if(embedded)return;const root=document.documentElement;root.classList.add('sb-focus');return()=>root.classList.remove('sb-focus')},[]);// eslint-disable-line react-hooks/exhaustive-deps
 const exit=embedded?null:<Link href="/library" className="sb-exit" aria-label="الخروج إلى المكتبة" title="خروج">✕</Link>;
 const interactive=phase==='play'||phase==='wrong',board=(Boolean(question)||phase==='blocked')&&!['loading','load-error','finish'].includes(phase);
 // الصورة زر الاستماع: حلقات تدعو للضغط حتى أول استماع لكل جملة، وموجات أثناء القراءة؛ الضغط أثناء القراءة لا يعيدها من أولها
 async function listen(){if(!prompt.audioUrl||listening)return;setHeard(true);setListening(true);setMessage('');if(await audio().recording(prompt.audioUrl,reason=>{if(live.current){setListening(false);if(reason==='error')setMessage(prompt.english?'Please tap the picture to listen again.':'أعد الضغط على الصورة للاستماع.')}})===false&&live.current)setMessage(prompt.english?'Please tap the picture to listen again.':'أعد الضغط على الصورة للاستماع.')}
 async function hearAnswer(url=answerAudio){if(!url||readingAnswer)return;setReadingAnswer(true);setMessage('');const ok=await audio().clip(url,()=>{if(live.current)setReadingAnswer(false)});if(ok===false&&live.current){setReadingAnswer(false);setMessage('أعد الضغط لسماع الجملة العربية. / Tap to hear the Arabic sentence.')}}
 function choose(slot,event,remove=false){if(!interactive||busy.current||retry||!question)return;if(!remove&&picked.length>=question.length)return;motion.current={slot,from:event.currentTarget.getBoundingClientRect(),target:remove?'bank':'answer'};setPicked(remove?picked.filter(x=>x!==slot):[...picked,slot]);setPhase('play');setMessage('');fx(remove?'undo':'tap',picked.length)}
 async function check(){
  if(busy.current||!question)return;
  if(phase==='right'){if(readingAnswer)return;previewCursor.current++;await begin();return}
  if(picked.length!==question.length)return;if(prompt.english&&question.answer_audio_enabled!==false)audio().unlock();busy.current=true;setPhase('checking');setMessage('');const token=generation.current;
  finishFrom.current=[...answerRef.current.querySelectorAll('button')].map(el=>el.getBoundingClientRect());
  const body=pending.current||{action:'answer',sessionId:session.sessionId,requestId:requestId(),slots:picked};pending.current=body;
  try{let data;if(preview){const item=activeSentences(config)[session.index];data={right:sentenceRight(item,picked),sentence:item.words.join(' ')+item.end,answerAudioUrl:sentenceAnswerAudio(item),reward:settings.reward,points:null}}else data=await api(body);if(!live.current||token!==generation.current)return;
   pending.current=null;setRetry(false);setPoints(data.points);if(data.right){setSentence(data.sentence);setReward(data.reward);setPhase('right');setAnswerAudio(data.answerAudioUrl||'');if(data.answerAudioUrl)hearAnswer(data.answerAudioUrl);else fx('success');window.dispatchEvent(new Event('points-updated'))}else{setPhase('wrong');setMessage(settings.retryText+(prompt.english?' / Try a different order.':''));fx('wrong')}
  }catch(e){if(token===generation.current){setRetry(true);setPhase('play');setMessage(e.message||'أعد تأكيد الجملة.')}}finally{if(token===generation.current)busy.current=false}
 }
 async function help(){
  if(busy.current||!interactive||retry||!question)return;busy.current=true;setPhase('helping');setMessage('');const token=generation.current;
  try{let data;if(preview){const hint=sentenceHint(activeSentences(config)[session.index],picked,settings.hintMode);if(!hint){setPhase('play');setMessage('جرّب ترتيب الجملة ثم اضغط تحقّق.');return}data={state:'done',slots:hint.slots,points:null}}else data=await api({action:'hint',sessionId:session.sessionId,slots:picked,expectedCost:settings.helpCost});if(!live.current||token!==generation.current)return;setPoints(data.points);
   if(data.state==='cost_changed'){setContent(old=>({...old,config:{...old.config,settings:{...old.config.settings,helpCost:data.cost}}}));setMessage('تغيّرت تكلفة المساعدة إلى '+data.cost+' نقاط. اضغط مجدّدًا إن رغبت.');setPhase('play');return}
   if(data.state==='insufficient'){setMessage('اجمع نقاطًا أكثر من الألعاب ثم عد للمساعدة ⭐');setPhase('play');return}
   const slot=data.slots.at(-1),from=bankRef.current.querySelector(`[data-slot="${slot}"]`)?.getBoundingClientRect();motion.current={slot,from,target:'answer'};setPicked(data.slots);setPhase('play');fx('tap',data.slots.length-1);window.dispatchEvent(new Event('points-updated'));
  }catch(e){if(token===generation.current){setMessage(e.message||'أعد الضغط على المساعدة.');setPhase('play')}}finally{if(token===generation.current)busy.current=false}
 }
 const helpCost=preview||session?.review||session?.practiceAgain?0:settings?.helpCost||0;
 const helpLabel=prompt.english?(helpCost?`Help — ${helpCost} points`:'Help (free)'):(settings?.helpText||'ساعدني')+(helpCost?` — ${helpCost} نقاط`:'');
 const style=settings?{'--sb-bg':settings.background,'--sb-ink':settings.ink,'--sb-gold':settings.gold,'--sb-selected':settings.selected,'--sb-success':settings.success,'--sb-picture':`${settings.pictureSize}px`,'--sb-word':`${settings.wordSize}px`}:{};
 return <div className={'sb-wrap'+(embedded?' sb-embedded':'')} dir="rtl" style={style}>
  <section className={`sb-app ${phase==='right'?'sb-right':''}${prompt.english?' sb-english':''}${settings&&!settings.animate?' sb-still':''}${board?' sb-board':''}${['intro','blocked'].includes(phase)?' sb-learning-board':''}`} aria-label={prompt.english?'Listen in English and arrange the Arabic words.':config?.title||'تدريب بناء الجملة'}>
   {phase==='loading'||phase==='load-error'?<div className="sb-loading">{exit}<p role="status">{message||'نجهّز كلماتك…'}</p>{phase==='load-error'&&<button onClick={begin}>أعد المحاولة ↻</button>}</div>:phase==='blocked'?<VocabularyBridge missing={session.missing||[]} exit={exit} onRetry={()=>begin()}/>:phase==='intro'?<LearningExample key={session.introduction.unitId} introduction={session.introduction} audio={audio()} exit={exit} manage={staff&&!embedded?<Link className="sb-manage" href="/library/games/sentence-builder/manage" aria-label="تعديل التدريب" title="تعديل التدريب">⚙</Link>:null} onContinue={learned} serverError={message}/>:phase==='finish'?<div className="sb-finish">{exit}<div aria-hidden="true">🏆</div><h1>{settings?.finishText}</h1><p>أكملتَ جميع الجمل المتاحة.</p>{preview?<button onClick={()=>{previewCursor.current=0;previewIntroductions.current.clear();begin()}}>نجرّب من جديد ↻</button>:<><button onClick={()=>begin('replay')}>العب مجدداً ↻</button><Link href="/library">العودة للألعاب ←</Link></>}</div>:question&&<>
    <header className="sb-top">{exit}{staff&&!embedded&&<Link className="sb-manage" href="/library/games/sentence-builder/manage" aria-label="تعديل التدريب" title="تعديل التدريب">⚙</Link>}<div className="sb-progress" role="progressbar" aria-label="تقدم التدريب" aria-valuemin={0} aria-valuemax={session.total} aria-valuenow={session.index+(phase==='right'?1:0)}><div style={{width:`${(session.index+(phase==='right'?1:0))/session.total*100}%`}}/></div><span className="sb-count" dir="ltr">{displayNumber(session.index+1)} / {displayNumber(session.total)}</span></header>
    <div className="sb-main"><div className="sb-visual"><div className="sb-artwork">{prompt.audioUrl?<button type="button" className={'sb-picture sb-picture-btn'+(listening?' sb-playing':heard?'':' sb-invite')} disabled={readingAnswer} aria-label={prompt.english?'Listen in English':'اضغط الصورة لتسمع الجملة: '+question.alt} aria-busy={listening} onClick={listen}>{question.image_url?<img src={question.image_url} alt=""/>:<span className="sb-emoji" aria-hidden="true">{question.emoji}</span>}<span className="sb-badge" aria-hidden="true">{listening?<span className="sb-bars"><i/><i/><i/></span>:<SpeakerIcon/>}<b className="sb-language-badge">{prompt.english?'EN':'AR'}</b></span></button>:<div className="sb-picture" role="img" aria-label={question.alt}>{question.image_url?<img src={question.image_url} alt=""/>:<span className="sb-emoji">{question.emoji}</span>}</div>}</div>{prompt.english&&(question.show_english_text||!prompt.audioUrl)&&<p className="sb-english-text" lang="en" dir="ltr">{prompt.text}</p>}</div>
    <div className="sb-play"><div className={'sb-answer'+(phase==='right'?' sb-complete':'')} aria-label="جملتك" ref={answerRef}>{phase==='right'?<><p className="sb-sentence" ref={sentenceRef}>{sentence.split(' ').map((word,i)=><span key={i}>{word}{i<sentence.split(' ').length-1?' ':''}</span>)}</p><div className="sb-answer-actions"><span className="sb-correct-mark" role="img" aria-label={settings.successText}><CheckIcon/></span>{answerAudio&&<button type="button" className={'sb-answer-audio'+(readingAnswer?' sb-audio-active':'')} disabled={readingAnswer} onClick={()=>hearAnswer()} aria-label="Hear the Arabic sentence" aria-busy={readingAnswer}><SpeakerIcon/></button>}</div></>:picked.map(slot=><button key={slot} data-slot={slot} className="sb-word" disabled={!interactive||retry} aria-label={'إعادة كلمة '+question.bank[slot]} onClick={event=>choose(slot,event,true)}>{question.bank[slot]}</button>)}</div>
    {phase!=='right'&&<><div className="sb-bank" aria-label="الكلمات المتاحة" ref={bankRef}>{question.bank.map((word,slot)=><button key={slot} data-slot={slot} className={'sb-word'+(picked.includes(slot)?' sb-used':'')} aria-label={'اختيار '+word} disabled={!interactive||retry||picked.includes(slot)||picked.length>=question.length} onClick={event=>choose(slot,event)}>{word}</button>)}</div>{settings.hintMode!=='off'&&<div className="sb-tools"><button className="sb-help" disabled={!interactive||retry} onClick={help} aria-label={helpLabel} aria-description={!preview&&points!==null?(prompt.english?`${points} points available`:`رصيدك ${points} نقطة`):undefined} title={helpLabel}><HintIcon/>{helpCost>0&&<span className="sb-help-cost" aria-hidden="true">{helpCost}</span>}</button></div>}</>}
    </div></div>
    <div className="sb-action-slot"><div className="sb-action">{message&&<p className="sb-feedback" role="status" aria-live="polite">{message}</p>}{phase==='right'&&<span className="sb-sr-only" role="status" aria-live="polite">{settings.successText}{!preview&&reward>0?` +${reward} نقاط`:null}</span>}<button className="sb-cta" disabled={phase==='right'?readingAnswer:!interactive||picked.length!==question.length} onClick={check} aria-label={prompt.english?(phase==='right'?'Continue':retry?'Confirm answer again':'Check answer'):undefined}><span>{phase==='right'?settings.nextText:retry?'أعد التأكيد ↻':settings.checkText}</span>{phase==='right'?<ArrowIcon/>:<CheckIcon/>}</button>{retry&&<button className="sb-refresh" onClick={()=>{pending.current=null;begin()}}>جدّد التدريب</button>}</div></div>
   </>}
  </section>
 </div>;
}
