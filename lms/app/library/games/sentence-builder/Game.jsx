'use client';
import {useEffect,useLayoutEffect,useRef,useState} from 'react';
import Link from 'next/link';
import {childFetch,getActiveChildTab} from '../../../../lib/child-fetch';
import {freshFetch,freshUrl} from '../../../../lib/fresh-fetch';
import {activeSentences,publicSentence,sentenceRight,sentenceHint,sentenceRequestId,sentencePrompt,sentenceAnswerAudio} from '../../../../lib/sentence-builder';
import {sentenceAudio} from '../../../../lib/sentence-builder-audio';
import {useStoryFullscreen} from '../../../../lib/use-story-fullscreen';
import './sentence.css';
const requestId=sentenceRequestId;
const focusMedia='(max-width:700px), (max-height:500px) and (max-width:980px)';
export default function Game({initialContent=null,staff=false,previewConfig=null,previewIndex=0,embedded=Boolean(previewConfig)}){
 const [content,setContent]=useState(initialContent),[session,setSession]=useState(null),[picked,setPicked]=useState([]),[phase,setPhase]=useState('loading'),[message,setMessage]=useState(''),[points,setPoints]=useState(null),[muted,setMuted]=useState(false),[reward,setReward]=useState(0),[sentence,setSentence]=useState(''),[retry,setRetry]=useState(false),[listening,setListening]=useState(false),[heard,setHeard]=useState(false);
 const config=previewConfig||content?.config,settings=config?.settings,question=session?.question,preview=staff||Boolean(previewConfig);
 const [answerAudio,setAnswerAudio]=useState(''),[readingAnswer,setReadingAnswer]=useState(false);
 const prompt=sentencePrompt(question);
 const configRef=useRef(config);configRef.current=config;
 const busy=useRef(false),generation=useRef(0),identity=useRef(null),pending=useRef(null),player=useRef(null),motion=useRef(null),finishFrom=useRef([]),answerRef=useRef(null),bankRef=useRef(null),sentenceRef=useRef(null),previewCursor=useRef(previewIndex),live=useRef(true),again=useRef(false),fullscreenTried=useRef(false);
 const screen=useStoryFullscreen({enabled:!embedded});
 function enterFullscreen(){if(embedded||fullscreenTried.current||!window.matchMedia(focusMedia).matches)return;fullscreenTried.current=true;void screen.request()}
 const reduced=()=>!settings?.animate||window.matchMedia('(prefers-reduced-motion: reduce)').matches;
 function audio(){return player.current ||=sentenceAudio()}
 function fx(kind,step=0){if(muted||!settings?.sound){player.current?.stop();return}const url=settings.sounds?.[kind];if(!url){if(kind!=='wrong')audio().effect(kind,step);return}audio().clip(url).then(ok=>{if(ok===false&&kind!=='wrong'&&live.current)audio().effect(kind,step)})}
 async function api(body){const response=await childFetch('/api/games/sentence-builder/session',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(body)}),data=await response.json();if(!response.ok)throw new Error(data.error||'أعد المحاولة.');return data}
 function install(data){setSession(data);setListening(false);setHeard(false);setAnswerAudio('');setReadingAnswer(false);setPicked([]);setPoints(data.points);setPhase(data.finished?'finish':'play');setMessage('');setRetry(false);setSentence('');setReward(0);pending.current=null}
 // mode==='replay': «العب مجدداً» بعد إكمال كل الجمل — جولة مراجعة بلا نقاط جديدة (الخادم يقرر)
 async function begin(mode){
  if(busy.current)return;const action=mode==='replay'?'replay':'start';busy.current=true;const token=++generation.current;setPhase('loading');player.current?.stop();
  try{const current=configRef.current;if(preview){if(!current)return;const items=activeSentences(current),item=items[previewCursor.current];install({finished:!item,question:item?publicSentence(item):null,index:previewCursor.current,total:items.length,points:null});return}
   let data=await api({action});
   // الوصول من زر «العب مجدداً» في المكتبة (?again=1) يبدأ المراجعة مباشرة بدل شاشة «أكملت»
   if(action==='start'&&data.finished&&again.current){again.current=false;if(live.current&&token===generation.current)data=await api({action:'replay'})}
   if(live.current&&token===generation.current)install(data);
  }catch(e){if(token===generation.current){setMessage(e.message||'لنفتح التدريب من جديد.');setPhase('load-error')}}finally{if(token===generation.current)busy.current=false}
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
  if(motion.current){const {slot,from,target}=motion.current,container=target==='answer'?answerRef.current:bankRef.current,to=container?.querySelector(`[data-slot="${slot}"]`);motion.current=null;if(to&&from){const d=to.getBoundingClientRect();to.animate([{transform:`translate(${from.left-d.left}px,${from.top-d.top}px) scale(.92)`},{transform:'translate(0,-12px) scale(1.06)',offset:.72},{transform:'translate(0,3px) scale(.98)',offset:.89},{transform:'translate(0,0) scale(1)'}],{duration:500*settings.speed,easing:'ease-out'})}}
  if(phase==='right'&&sentenceRef.current){const box=sentenceRef.current;box.animate([{transform:'scale(.97)'},{transform:'scale(1.025)',offset:.65},{transform:'scale(1)'}],{duration:550*settings.speed,easing:'ease-out'});box.querySelectorAll('span').forEach((span,i)=>{const d=span.getBoundingClientRect(),from=finishFrom.current[i]||d;span.animate([{transform:`translate(${from.left-d.left}px,${from.top-d.top}px)`},{transform:'translate(0,-9px) scale(1.08)',offset:.7},{transform:'translate(0,0) scale(1)'}],{duration:460*settings.speed,delay:i*90*settings.speed,fill:'backwards',easing:'ease-out'})})}
 },[picked,phase,sentence]);
 // مساحة لعب ثابتة على الهاتف في الاتجاهين؛ لا تمتد إلى معاينة لوحة التحرير.
 useEffect(()=>{if(embedded)return;const root=document.documentElement;root.classList.add('sb-focus');return()=>root.classList.remove('sb-focus')},[]);// eslint-disable-line react-hooks/exhaustive-deps
 const exit=embedded?null:<Link href="/library" className="sb-exit" aria-label="الخروج إلى المكتبة" title="خروج">✕</Link>;
 const interactive=phase==='play'||phase==='wrong',board=Boolean(question)&&!['loading','load-error','finish'].includes(phase);
 // الصورة زر الاستماع: حلقات تدعو للضغط حتى أول استماع لكل جملة، وموجات أثناء القراءة؛ الضغط أثناء القراءة لا يعيدها من أولها
 async function listen(){if(!prompt.audioUrl||listening)return;enterFullscreen();setHeard(true);setListening(true);setMessage('');if(await audio().recording(prompt.audioUrl,reason=>{if(live.current){setListening(false);if(reason==='error')setMessage(prompt.english?'Please tap the picture to listen again.':'أعد الضغط على الصورة للاستماع.')}})===false&&live.current)setMessage(prompt.english?'Please tap the picture to listen again.':'أعد الضغط على الصورة للاستماع.')}
 async function hearAnswer(url=answerAudio){if(!url||readingAnswer)return;setReadingAnswer(true);setMessage('');const ok=await audio().clip(url,()=>{if(live.current)setReadingAnswer(false)});if(ok===false&&live.current){setReadingAnswer(false);setMessage('أعد الضغط لسماع الجملة العربية. / Tap to hear the Arabic sentence.')}}
 function choose(slot,event,remove=false){if(!interactive||busy.current||retry||!question)return;if(!remove&&picked.length>=question.length)return;enterFullscreen();motion.current={slot,from:event.currentTarget.getBoundingClientRect(),target:remove?'bank':'answer'};setPicked(remove?picked.filter(x=>x!==slot):[...picked,slot]);setPhase('play');setMessage('');fx(remove?'undo':'tap',picked.length)}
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
 const style=settings?{'--sb-bg':settings.background,'--sb-ink':settings.ink,'--sb-gold':settings.gold,'--sb-selected':settings.selected,'--sb-success':settings.success,'--sb-picture':`${settings.pictureSize}px`,'--sb-word':`${settings.wordSize}px`}:{};
 return <div className="sb-wrap" dir="rtl" style={style}>
  <section className={`sb-app ${phase==='right'?'sb-right':''}${prompt.english?' sb-english':''}${settings&&!settings.animate?' sb-still':''}${board?' sb-board':''}`} aria-label={config?.title||'تدريب بناء الجملة'}>
   {phase==='loading'||phase==='load-error'?<div className="sb-loading">{exit}<p role="status">{message||'نجهّز كلماتك…'}</p>{phase==='load-error'&&<button onClick={begin}>أعد المحاولة ↻</button>}</div>:phase==='finish'?<div className="sb-finish">{exit}<div aria-hidden="true">🏆</div><h1>{settings?.finishText}</h1><p>أكملتَ جميع الجمل المتاحة.</p>{preview?<button onClick={()=>{previewCursor.current=0;begin()}}>نجرّب من جديد ↻</button>:<><button onClick={()=>begin('replay')}>العب مجدداً ↻</button><Link href="/library">العودة للألعاب ←</Link></>}</div>:question&&<>
    {/* sb-side: الصورة وزر الاستماع، sb-play: الجملة والكلمات — عمودان على الشاشات العريضة (sentence.css) */}
    <div className="sb-main"><div className="sb-side"><div className="sb-top"><button className="sb-sound" aria-label={muted?'تشغيل المؤثرات':'كتم المؤثرات'} aria-pressed={muted} onClick={()=>{setMuted(!muted);if(!listening&&!readingAnswer)player.current?.stop()}}>{muted?'🔇':'🔊'}</button><div className="sb-progress" role="progressbar" aria-label="تقدم التدريب" aria-valuemin={0} aria-valuemax={session.total} aria-valuenow={session.index+(phase==='right'?1:0)}><div style={{width:`${(session.index+(phase==='right'?1:0))/session.total*100}%`}}/></div><span className="sb-count" dir="ltr">{session.index+1} / {session.total}</span>{staff&&!embedded&&<Link className="sb-manage" href="/library/games/sentence-builder/manage" aria-label="تعديل التدريب" title="تعديل التدريب — معاينة بلا خصم نقاط أو تسجيل نتائج">⚙</Link>}{!embedded&&screen.supported&&!screen.fullscreen&&<button type="button" className="sb-fullscreen" aria-label="ملء الشاشة" title="ملء الشاشة" onClick={()=>{fullscreenTried.current=true;void screen.request()}}>⛶</button>}{exit}</div>
    <div className="sb-instructions"><h1>{prompt.english?(prompt.audioUrl?'اسمع بالإنجليزية ورتّب بالعربية':'رتّب الترجمة بالعربية'):prompt.audioUrl?config.title:config.title.replace(/^استمع و/,'')}</h1>{prompt.english&&<p className="sb-language-instruction" lang="en" dir="ltr"><span className="sb-instruction-full">{prompt.audioUrl?'Listen in English. Build the sentence in Arabic.':'Build the sentence in Arabic.'}</span><span className="sb-instruction-short">{prompt.audioUrl?'Listen and arrange in Arabic.':'Arrange the Arabic words.'}</span></p>}{config.subtitle&&<p className="sb-subtitle">{config.subtitle}</p>}{session.review&&<p className="sb-review">🔁 جولة مراجعة: تدرّب واستمتع، ونجومك السابقة محفوظة ⭐</p>}</div>
    <div className={'sb-dialogue'+(prompt.audioUrl||prompt.english?' sb-dialogue-listen':'')}>{prompt.audioUrl?<><div className="sb-artwork"><button type="button" className={'sb-picture sb-picture-btn'+(listening?' sb-playing':heard?'':' sb-invite')} disabled={readingAnswer} aria-label={prompt.english?'Listen in English':'اضغط الصورة لتسمع الجملة: '+question.alt} onClick={listen}>{question.image_url?<img src={question.image_url} alt=""/>:<span aria-hidden="true">{question.emoji}</span>}<span className="sb-badge" aria-hidden="true">{listening?<span className="sb-bars"><i/><i/><i/><i/></span>:'🔊'}</span></button></div><p className="sb-listen-cap" aria-live="polite" lang={prompt.english?'en':'ar'} dir={prompt.english?'ltr':'rtl'}>{prompt.english?(listening?'🎧 Listen carefully…':heard?'👆 Tap to listen again':'👆 Tap to listen in English'):(listening?'🎧 استمع جيدًا…':heard?'👆 اضغط الصورة لتسمع مرة أخرى':'👆 اضغط الصورة لتسمع')}</p></>:<div className="sb-artwork"><div className="sb-picture" role="img" aria-label={question.alt}>{question.image_url?<img src={question.image_url} alt=""/>:question.emoji}</div></div>}{prompt.english&&(question.show_english_text||!prompt.audioUrl||phase==='right')&&<p className="sb-english-text" lang="en" dir="ltr">{prompt.text}</p>}</div></div>
    <div className="sb-play"><div className="sb-answer" aria-label="جملتك" ref={answerRef}>{phase==='right'?<p className="sb-sentence" ref={sentenceRef}>{sentence.split(' ').map((w,i)=><span key={i}>{w}{i<sentence.split(' ').length-1?' ':''}</span>)}</p>:picked.map(slot=><button key={slot} data-slot={slot} className="sb-word" disabled={!interactive||retry} aria-label={'إعادة كلمة '+question.bank[slot]} onClick={e=>choose(slot,e,true)}>{question.bank[slot]}</button>)}</div>
    {phase==='right'&&answerAudio&&<button type="button" className="sb-answer-audio" disabled={readingAnswer} onClick={()=>hearAnswer()} aria-label="Hear the Arabic sentence"><span>🔊 {readingAnswer?'استمع بالعربية…':'استمع بالعربية'}</span><span lang="en" dir="ltr">Hear Arabic</span></button>}
    <div className="sb-bank" aria-label="الكلمات المتاحة" ref={bankRef}>{question.bank.map((word,slot)=><button key={slot} data-slot={slot} className={'sb-word'+(picked.includes(slot)?' sb-used':'')} aria-label={'اختيار '+word} disabled={!interactive||retry||picked.includes(slot)||picked.length>=question.length} onClick={e=>choose(slot,e)}>{word}</button>)}</div>
    <div className="sb-tools">{settings.hintMode!=='off'&&phase!=='right'&&<div className="sb-help-row"><button className="sb-help" disabled={!interactive||retry} onClick={help}><span>💡 {settings.helpText}</span>{prompt.english&&<span lang="en" dir="ltr">Help</span>}</button><span>{settings.helpCost===0||session.review?'مجانًا':<><bdi>{settings.helpCost}</bdi> نقاط لكل مساعدة</>}</span></div>}
<div className="sb-wallet">{preview?'معاينة المعلم':<><span aria-hidden="true">⭐ </span><bdi>{points??'…'}</bdi></>}</div></div></div></div>
    <div className="sb-action-slot"><div className="sb-action"><div className="sb-feedback" role="status" aria-live="polite">{phase==='right'?<>✓ {settings.successText}{(reward>0||preview)&&<> <strong dir="rtl">+<bdi>{reward}</bdi> نقاط ⭐{preview?' (معاينة)':''}</strong></>}{message&&<span>{message}</span>}</>:message}</div><button className="sb-cta" disabled={phase==='right'?readingAnswer:!interactive||picked.length!==question.length} onClick={check}><span>{phase==='right'?settings.nextText:retry?'أعد التأكيد ↻':settings.checkText}</span>{prompt.english&&<span lang="en" dir="ltr">{phase==='right'?'Continue':'Check'}</span>}</button>{retry&&<button className="sb-refresh" onClick={()=>{pending.current=null;begin()}}>جدّد التدريب</button>}</div></div>
   </>}
  </section>
 </div>;
}
