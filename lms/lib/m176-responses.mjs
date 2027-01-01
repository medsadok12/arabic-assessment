import { withTalkRoles } from './greetings-talk-roles.mjs';

// Reuse the reviewed client-only recorder of lesson 1 (30 s, native MIME,
// permission cancellation, track cleanup, URL disposal). Never inline the
// surrounding lesson, its teacher tools or an additional recorder in Baa.
function turnRecorder() {
  const script = withTalkRoles({
    name: '1/greetings/talk.js',
    id: 'ad2bfa74daab658e046c29d275af8f4381ede1371301512b6caae91c589c15c4',
  }, '');
  const recorder = script.match(/class TurnRecorder \{[\s\S]*?\n\};/u)?.[0];
  if (!recorder || !recorder.includes('URL.revokeObjectURL')) throw Error('Review lesson 1 recorder for M176');
  return recorder;
}

const inputStyle = String.raw`
input[data-m176=answer]{
 display:block;box-sizing:border-box;min-width:0;max-width:100%;width:100%;margin:0;
 border:2px solid #9580df;border-radius:14px;background:white;color:#382479;
 min-height:44px;font:700 clamp(22px,3.4dvh,31px)/1.45 var(--n,Naskh,serif);
 text-align:center;padding:3px 10px;user-select:text;-webkit-user-select:text;touch-action:manipulation
}
input[data-m176=answer]::placeholder{color:#6c618c;opacity:1;font-size:.8em}
input[data-m176=answer]:not([lang=ar])::placeholder{font:600 15px var(--ui,sans-serif)}
input[data-m176=answer]:focus-visible,.m176-response button:focus-visible{outline:3px solid #684cc7;outline-offset:3px}
.m176-response{display:flex;justify-content:center;flex-wrap:wrap;align-items:center;gap:7px;
 box-sizing:border-box;max-width:100%;min-width:0;width:min(100%,420px);margin:0 auto}
`;

const style = String.raw`
${inputStyle}
#game .meStation:has([data-m176]){gap:9px;min-width:0}
#game .meName:has([data-m176]){display:flex;align-items:center;gap:9px}
#game .meName input[data-m176]{width:min(42vw,240px)}
#task .m176-response{width:min(92%,420px)}
@media(max-height:650px){
 .lesson:has(.m176-response) .work,.task:has(.m176-response){overflow-y:auto}
 .board .task:has(.m176-response){gap:6px;padding-bottom:6px}
 #work:has(.m176-response) .duo .scene{max-height:26dvh}
 #work:has(.m176-response) .rpDuo{max-height:23dvh}
 .m176-response input[data-m176]{min-height:37px;font-size:21px}
}
#work.myname .tagName:has([data-m176]){
 display:flex;align-items:center;gap:clamp(9px,2.6vw,24px);box-sizing:border-box;
 width:min(100%,550px);min-width:0;padding:clamp(9px,2vw,24px);min-height:clamp(78px,15dvh,145px)}
#work.myname .tagName>svg{flex:none;width:clamp(30px,5.1vw,48px)}
#work.myname .tagName input[data-m176]{flex:1 1 0;border:0;border-bottom:3px dotted #9481df;border-radius:3px;font-size:clamp(22px,4.4dvh,40px)}
:is(#work,#game) .m176-response button{box-sizing:border-box;display:inline-flex;align-items:center;justify-content:center;gap:5px;
 min-width:42px;min-height:42px;padding:5px 12px;border:1.5px solid #beb2eb;border-radius:13px;
 font:750 clamp(17px,2.7dvh,22px)/1.4 var(--n,Naskh,serif);color:#473193;background:#f4f1ff;box-shadow:0 2px #dbd2f9}
:is(#work,#game) .m176-response button:hover{background:#eae5ff}
:is(#work,#game) .m176-response button[aria-pressed=true]{background:#a4233c;border-color:#97223b;color:white;box-shadow:0 2px #81162f}
:is(#work,#game) .m176-response button[hidden]{display:none}
:is(#work,#game) .m176-response svg{flex:none;width:20px;height:20px;pointer-events:none}
:is(#work,#game) .m176-response [role=status]{flex-basis:100%;color:#7f3020;font:700 17px/1.4 var(--n,Naskh,serif)}
:is(#work,#game) .m176-response [role=status]:empty{display:none}
:is(#work,#game) .m176-response:not([lang=ar]) :is(button,[role=status]){font:700 14px/1.4 var(--ui,sans-serif)}
#work .rpWrap:has(.m176-response),#work .stack:has(>.m176-response){gap:clamp(7px,1.4dvh,18px);min-width:0}
#work.warm:has(.m176-response) .questionMark,#work.complete:has(.m176-response) .unfinished{display:none}
@media(max-width:650px),(max-height:565px){
 :is(#work,#game) .m176-response button{padding:4px 8px;min-height:40px}
 :is(#work,#game) .m176-response{gap:5px}
 #work .warmup .stack:has(.m176-response){flex-wrap:wrap}
 #work .duo:has(.m176-response) .scene{max-height:22dvh}
 #work.myname .tagName:has([data-m176]){gap:8px;font-size:clamp(23px,7vw,32px)}
 #work.myname .tagName input[data-m176]{font-size:23px;padding-inline:3px}
}
`;

const common = String.raw`
const strings = {
 ar:['إِجَابَتِي','اِسْمِي','أُسَجِّلُ صَوْتِي','إِيقَافٌ','إِلْغَاءٌ','أُعِيدُ التَّسْجِيلَ','أَسْمَعُ صَوْتِي','أَمْسَحُ التَّسْجِيلَ','التَّسْجِيلُ غَيْرُ مُتَاحٍ. يُمْكِنُنِي الْكِتَابَةُ أَوِ الْمُتَابَعَةُ.','تَعَذَّرَ تَشْغِيلُ التَّسْجِيلِ.','يَجْرِي إِنْهَاءُ التَّسْجِيلِ'],
 en:['My answer','My name','Record my voice','Stop','Cancel','Record again','Play my voice','Delete recording','Recording unavailable. You can type or continue.','Recording could not be played.','Finishing recording'],
 fr:['Ma réponse','Mon prénom','Enregistrer ma voix','Arrêter','Annuler','Réenregistrer','Écouter ma voix','Effacer l’enregistrement','Micro indisponible. Tu peux écrire ou continuer.','Lecture impossible.','Fin de l’enregistrement']
};
function makeInput(personal){
 const input=document.createElement('input');
 input.dataset.m176='answer';
 input.type='text';input.maxLength=personal?48:160;
 input.autocomplete='off';input.spellcheck=false;
 input.setAttribute('autocorrect','off');input.setAttribute('autocapitalize','off');
 input.dir='auto';input.enterKeyHint='done';
 // Let learners use the keyboard freely, without firing exercise shortcuts.
 input.addEventListener('keydown',event=>{
  event.stopPropagation();
  if(event.key==='Enter'&&!event.isComposing){event.preventDefault();input.blur()}
 });
 return input
}
function labelInput(input,code,personal){
 input.lang=code;
 const label=strings[code][personal?1:0];
 input.placeholder=personal?{ar:'أَكْتُبُ اسْمِي هُنَا',en:'Type my name here',fr:'Écrire mon prénom ici'}[code]:label;
 input.setAttribute('aria-label',label)
}
`;

const baa = String.raw`
// Existing first-lesson controllers retain their own voice controls and
// progression. No new recording is created alongside a native recorder.
const fieldStyle=${JSON.stringify(inputStyle)};
let shadow;
const shadowObserver=new MutationObserver(refresh);
// Changing a prior role, scene or display language is not a request to
// listen. Only those legacy callbacks call the shared play() unconditionally.
// Do not change the sound or picture buttons, or any scoring handlers.
function changeSilently(event,update){
 event.preventDefault();event.stopImmediatePropagation();hush();
 const original=play;
 try{play=()=>{};update()}
 finally{play=original;hush()}
 refresh()
}
window.addEventListener('click',event=>{
 // A restart can revisit the same line in the same scene. Its old draft
 // must not survive merely because the scene number did not change.
 if(shadow&&event.composedPath().some(el=>el.matches?.('#again,#reset,#restartPair,#newPair,#begin,#jump [data-scene]')&&el.getRootNode()===shadow))clear();
 const prior=event.target.closest?.('#task #initiate,#task #reply,#task #rail button');
 if(prior&&!prior.disabled&&typeof prior.onclick==='function'){
  changeSilently(event,()=>prior.onclick(event));return
 }
 const key=event.composedPath().find(el=>el.dataset?.a==='lang'||el.matches?.('button[data-lang]'));
 if(!key||key.disabled||typeof current==='undefined'||typeof hush!=='function')return;
 if(!['prior','morning','evening','echo','roles','reply11','finalTask'].includes(current?.mode))return;
 view?.interrupt();
 if(key.dataset.a==='lang'&&['prior','finalTask'].includes(current.mode))
  changeSilently(event,()=>meAction('lang',key.dataset.key,key));
 else hush()
},true);
function baaTarget(){
 const scope=document.querySelector('#desk .lesson');
 const root=scope&&Array.from(scope.children).find(node=>node.shadowRoot)?.shadowRoot;
 if(root!==shadow){
  clear();
  shadowObserver.disconnect();shadow=root;
  if(root)shadowObserver.observe(root,{childList:true,subtree:true,attributes:true,
   attributeFilter:['data-phase','data-stage','data-assist','data-ready','data-lang','lang','hidden']})
 }
 const prior=document.querySelector('#task #utterance');
 const code=document.querySelector('#top [data-a="lang"][aria-pressed="true"]')?.lang||'ar';
 const target=(key,anchor,language=code)=>anchor&&({key,anchor,native:true,code:strings[language]?language:'ar'});
 if(prior){
  const picture=document.querySelector('#task #picture')?.dataset.scene;
  const reply=document.querySelector('#task #reply')?.getAttribute('aria-pressed');
  return target('prior/'+picture+'/'+reply,document.querySelector('#task .actions'),document.querySelector('#task #question')?.lang)
 }
 const final=document.querySelector('#game[data-mode="finalTask"] .meStation');
 if(final){
  const key='final/'+final.querySelector('.meBadge')?.textContent;
  const anchor=final.querySelector('.meGuide');
  if(anchor)return {key,anchor,code,personal:true};
 }
 // Class project: the first child has already concealed the picture, or
 // the second has been prompted to reply. Never copy the hidden cue.
 const sealed=scope?.querySelector('#game .turn .secretCard.sealed');
 if(sealed&&['secret','hidden'].includes(scope.dataset.kind)){
  const turn=sealed.parentElement;
  let anchor=turn.querySelector('[data-a="peek"],.m176-project');
  const legacy=turn.querySelector('.recbox');
  if(legacy){
   // The old response recorder had no delete action. Replace it in this
   // turn only, so the two controls cannot request the mic simultaneously.
   anchor=document.createElement('span');anchor.hidden=true;
   anchor.className='m176-project';legacy.replaceWith(anchor)
  }
  if(anchor)return {key:'project/'+scope.dataset.kind+'/'+(typeof pos==='number'?pos:0),anchor,code}
 }
 if(!root)return;
 // Personal response in 1.11 already has #selfName and #micControls.
 if(root.querySelector('#selfName'))return;
 const greeting=root.querySelector('#lesson[data-stage="2"][data-ready="true"]');
 if(greeting){
  const key='greeting/'+location.hash;
  if(greeting.dataset.assist==='true')return {key,hold:true};
  return target(key,greeting.querySelector('#recordRow'),root.querySelector('#replyPrompt')?.lang||root.querySelector('[data-lang][aria-pressed="true"]')?.dataset.lang)
 }
 const turn=root.querySelector('.talk-body[data-phase="turn"]');
 if(turn)return target('talk/'+turn.querySelector('#count')?.textContent,turn.querySelector('#actions'),turn.dataset.lang);
 // The first unconfirmed line owns the draft. The highlighted line can
 // briefly point to another speaker during replay of an earlier line.
 const line=root.querySelector('#lines .line:not(.spoken)');
 const controls=line?.querySelector('.turn-card .take-controls');
 if(controls&&!line.closest('[hidden]')){
  const key=['role',root.querySelector('#badge')?.textContent,root.querySelector('#steps [aria-current="step"]')?.textContent,
   controls.querySelector('[data-line]')?.dataset.line].join('/');
  if(!line.classList.contains('active'))return {key,hold:true};
  return target(key,controls,root.querySelector('#instruction')?.lang||code)
 }
}
`;

const controls = String.raw`
let view=null,away=false;
const icons={
 record:'<rect x="9" y="3" width="6" height="12" rx="3"/><path d="M5 10a7 7 0 0 0 14 0M12 17v5m-4 0h8"/>',
 play:'<path d="M6 4v16l13-8z" fill="currentColor"/>',
 stop:'<rect x="5" y="5" width="14" height="14" rx="2" fill="currentColor"/>',
 erase:'<path d="M3 6h18M9 6V3h6v3M5 6l1.5 15h11L19 6m-9 4v7m4-7v7"/>'
};
function button(action){
 const node=document.createElement('button');node.type='button';node.dataset.m176=action;
 return node
}
function updateButton(node,icon,label,pressed){
 const title=label;
 if(node.title!==title){
  node.title=title;node.setAttribute('aria-label',title);
  node.innerHTML='<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">'+icons[icon]+'</svg>';
  if(icon!=='erase')node.append(document.createTextNode(title));
 }
 if(pressed!==undefined)node.setAttribute('aria-pressed',String(pressed))
}
function build(key,personal){
 const area=document.createElement('div'),field=makeInput(personal);
 area.className='m176-response';
 const record=button('record'),play=button('play'),erase=button('erase');
 const notice=document.createElement('div');notice.setAttribute('role','status');
 if(!personal)area.append(field);
 area.append(record,play,erase,notice);
 let labels,player=null;
 const recorder=new TurnRecorder(render,()=>{notice.textContent=labels[8]});
 function render(){
  const {url,status,seconds}=recorder;
  const live=status==='recording',pending=status==='pending',finishing=status==='finishing';
  const busy=status!=='idle';
  record.disabled=finishing;
  updateButton(record,busy?'stop':'record',live?labels[3]+' · '+seconds:labels[pending?4:finishing?10:url?5:2],live);
  play.hidden=erase.hidden=!url||busy;
  updateButton(play,player?'stop':'play',labels[player?3:6],!!player);
  updateButton(erase,'erase',labels[7])
 }
 function language(code){
  labels=strings[code];area.lang=code;area.dir=code==='ar'?'rtl':'ltr';
  labelInput(field,code,personal);
  notice.textContent='';render()
 }
 function silence(){
  if(!player)return;
  const a=player;player=null;
  a.onended=a.onerror=null;a.pause();a.removeAttribute?.('src');render()
 }
 function interrupt(){
  silence();recorder.cancel()
 }
 function dispose(){
  silence();recorder.clear();field.value='';
  if(personal&&lesson===2&&field.isConnected)field.replaceWith(document.createElement('i'));
  else field.remove();
  area.remove()
 }
 function playback(){
  if(player){silence();return}
  if(!recorder.url||recorder.status!=='idle')return;
  const a=player=new Audio(recorder.url);
  const fail=()=>{if(player===a){silence();notice.textContent=labels[9]}};
  a.onended=()=>{if(player===a)silence()};
  a.onerror=fail;render();
  try{a.play()?.catch(fail)}catch{fail()}
 }
 function action(node){
  if(node.disabled)return;
  notice.textContent='';
  if(lesson===1&&typeof hush==='function')hush();
  window.Arem175?.stop();window.Arem174?.stop();window.stopLessonClip?.();
  if(node===record){silence();recorder.toggle()}
  if(node===play)playback();
  if(node===erase){silence();recorder.clear();record.focus()}
 }
 return {key,area,field,action,dispose,interrupt,language}
}

`;
const responses = controls + String.raw`// A consent click is never a score or a completed answer. Only mount alongside
// an existing spoken-response action; listening, models, choices and handoffs
// are excluded even if they happen to share the same outer activity.
function locate(){
 if(lesson===1)return baaTarget();
 const work=document.getElementById('work');if(!work)return;
 const state=typeof mem==='object'&&mem?mem:{};
 const kind=typeof act==='object'&&act?act.kind:work.classList[1];
 const step=state.rpStep||0;
 let command;
 if(lesson===2){
  if(['warm','myname','complete'].includes(kind)||kind==='partner'&&state.stage!=='swap')command='said';
  if(['give','switch'].includes(kind))command=state.stage==='talk'?'talked':state.stage==='repeat'?'repeated':'';
  if(kind==='meetTwo'&&!state.waiting)command='mimAsked';
 }else{
  if(['warm','complete','inferQ'].includes(kind))command='said';
  if(kind==='pair'&&step<3||['circle','mission','reverse'].includes(kind)&&step<2)command='roleNext'
 }
 if(!command)return;
 const round=typeof r==='number'?r:document.querySelector('#round .num')?.textContent;
 const key=[location.hash,typeof idx==='number'?idx:0,kind,round,step,state.turn,state.stage,state.delivery].join('/');
 // The fourth question temporarily replaces the open response with a
 // choice scaffold. Do not expose any part of the draft on that screen.
 if(lesson===3&&kind==='inferQ'&&round===3&&state.help&&!state.selected&&work.querySelector('.askL [data-do="lamPick"]'))
  return {key,hold:true,attempt:state};
 const control=work.querySelector('[data-do="'+command+'"]');
 if(!control)return;
 const anchor=control.closest('.rpTools,.mSpeak')||
   (control.parentElement.classList.contains('flex')&&!control.parentElement.classList.contains('stack')?control.parentElement:control);
 const code=document.getElementById('prompt')?.lang;
 return {key,anchor,personal:kind==='myname',code:strings[code]?code:'ar',attempt:typeof mem==='object'?state:undefined}
}
function nativeInput(key,personal){
 const field=makeInput(personal),area=document.createElement('div');
 area.className='m176-response m176-writing';
 const css=document.createElement('style');css.textContent=fieldStyle;
 area.append(css,field);
 return {key,area,field,interrupt(){},language(code){area.lang=code;labelInput(field,code,personal)},
  dispose(){field.value='';area.remove()}}
}
function clear(){
 const old=view;view=null;old?.dispose()
}
function refresh(){
 if(away||!document?.body)return;
 const target=locate();
 if(!target){clear();return}
 const {key,anchor,personal,code}=target;
 if(view&&(view.key!==key||view.attempt!==target.attempt))clear();
 if(target.hold){
  // Keep a single detached field, never copy an answer into lesson state.
  if(view){view.interrupt();view.area.remove()}
  return
 }
 if(!view){
  view=target.native?nativeInput(key,personal):build(key,personal);
  view.attempt=target.attempt
 }
 const {field,area}=view;
 if(area.lang!==code){view.interrupt();view.language(code)}
 if(area.parentNode!==anchor.parentNode||area.nextSibling!==anchor){
  if(personal&&lesson===2)document.querySelector('#work .tagName > i')?.replaceWith(field);
  if(personal&&lesson===1){
   const name=document.querySelector('#game .meName');
   if(name){name.textContent='اِسْمِي';name.append(field)}
  }
  anchor.before(area);
 }
}
function outsideClick(event){
 if(!view)return;
 const element=event.target;
 const control=element.closest?.('button[data-m176]');
 if(control&&view.area.contains(control)){
  event.preventDefault();event.stopImmediatePropagation();view.action(control);return
 }
 if(!element.closest?.('button,a,[role="button"],summary,select,[data-clip],[data-unit]'))return;
 if(element.closest?.('[data-do="again"],[data-a="reset"]'))clear();
 else view.interrupt()
}
// Install before m175 (its capture listener consumes instruction presses).
window.addEventListener('click',outsideClick,true);
window.addEventListener('hashchange',()=>{view?.interrupt();refresh()});
window.addEventListener('pagehide',()=>{away=true;clear()});
window.addEventListener('pageshow',()=>{away=false;refresh()});
document.addEventListener('lessonclip',e=>{if(e.detail==='start')view?.interrupt()},true);
document.addEventListener('play',()=>view?.interrupt(),true);
document.addEventListener('visibilitychange',()=>{if(document.hidden)view?.interrupt()});
function watch(){
 new MutationObserver(refresh).observe(document.body,{childList:true,subtree:true,attributes:true,attributeFilter:['lang']});
 refresh()
}
`;

// Share the existing in-memory recorder and translated buttons with the other
// units. Do not ship the first unit's activity selectors or teacher controls.
export function responseTools(){
  return {script:[turnRecorder(),common,controls].join('\n'),css:inputStyle};
}

const targets = new Map([
  ['1/greetings/index.html',1],
  ['1/introductions/index.html',2],
  ['1/lesson.html',3],
]);

export function withM176Responses(name, html) {
  const lesson=targets.get(name);
  if(!lesson || html.includes('data-m176-responses'))return html;
  if(!/<head\b[^>]*>/i.test(html))throw Error('M176 expected an HTML document');
  // Register before other capture listeners and defer mounting until the
  // original inline scripts or deferred lesson files have initialized.
  const js = [
    '(function(){ "use strict";const lesson='+lesson+';',
    lesson===3?"if(new URLSearchParams(location.search).get('lesson')==='4')return;":'',
    turnRecorder(), common,lesson===1?baa:'',responses,
    "if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',watch,{once:true});else watch();",
    '})();'
  ].join('\n');
  const insert='<script data-m176-responses>'+js+'</script><style data-m176-responses>'+style+'</style>';
  return html.replace(/<head\b[^>]*>/i,open=>open+'\n'+insert+'\n');
}
