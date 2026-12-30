// Same private recorder on both pages. Only the answer anchor differs.
export const responseStyle = String.raw`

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
export function responseScript(practice) {
  return String.raw`(function(){ "use strict";const lesson=4;
class TurnRecorder {
  constructor(onChange = () => {}, onError = () => {}) {
    this.onChange = onChange;
    this.onError = onError;
    this.available = !!(navigator.mediaDevices?.getUserMedia && window.MediaRecorder);
    this.status = 'idle';
    this.seconds = 0;
    this.url = '';
    this._take = null;
  }

  async toggle() {
    if (this.status === 'pending') return this.cancel();
    if (this.status === 'recording') return this._stop(this._take);
    if (this.status === 'finishing') return;
    if (!this.available) return this.onError(new Error('Recording unavailable'));

    const take = this._take = { chunks: [] };
    this.status = 'pending';
    this.onChange();
    try {
      const stream = await navigator.mediaDevices.getUserMedia({audio: true});
      // A permission request may resolve after leaving the exercise.
      if (this._take !== take) {
        stream.getTracks().forEach(track => track.stop());
        return;
      }
      take.stream = stream;
      // Let the browser select its native container, including MP4 on Safari.
      const rec = take.rec = new MediaRecorder(stream);
      rec.ondataavailable = event => {
        if (this._take === take && event.data?.size) take.chunks.push(event.data);
      };
      rec.onerror = event => this._finish(take, false, event.error || new Error('Recording failed'));
      rec.onstop = () => this._finish(take, true);
      rec.start();
      this.status = 'recording';
      const start = performance.now();
      take.tick = setInterval(() => {
        if (this._take !== take || this.status !== 'recording') return;
        this.seconds = Math.min(30, Math.floor((performance.now() - start) / 1000));
        this.onChange();
      }, 1000);
      take.limit = setTimeout(() => this._stop(take), 30000);
      this.onChange();
    } catch (error) {
      this._finish(take, false, error);
    }
  }

  _stop(take) {
    if (this._take !== take || this.status !== 'recording') return;
    this.status = 'finishing';
    clearInterval(take.tick);
    clearTimeout(take.limit);
    // Wait for the final data event. Do not block navigation on a stalled recorder.
    take.flush = setTimeout(() => this._finish(take, false, new Error('Recording timed out')), 5000);
    try {
      if (take.rec.state !== 'inactive') take.rec.stop();
      this._release(take);
    } catch (error) {
      return this._finish(take, false, error);
    }
    if (this._take === take) this.onChange();
  }

  _release(take) {
    take.stream?.getTracks().forEach(track => track.stop());
    take.stream = null;
  }

  _finish(take, save, error) {
    if (this._take !== take) return;
    this._take = null;
    clearTimeout(take.limit);
    clearTimeout(take.flush);
    clearInterval(take.tick);
    const rec = take.rec;
    if (rec) {
      rec.ondataavailable = rec.onstop = rec.onerror = null;
      if (rec.state !== 'inactive') {
        try { rec.stop(); } catch { /* Still release every microphone track. */ }
      }
    }
    this._release(take);
    if (save) {
      try {
        if (!take.chunks.length) throw new Error('Empty recording');
        const type = take.chunks[0].type || rec.mimeType;
        const next = URL.createObjectURL(new Blob(take.chunks, {type}));
        if (this.url) URL.revokeObjectURL(this.url);
        this.url = next;
      } catch (err) { error = err; }
    }
    this.status = 'idle';
    this.seconds = 0;
    this.onChange();
    if (error) this.onError(error);
  }

  cancel() {
    if (this._take) this._finish(this._take, false);
  }

  clear() {
    const hadUrl = !!this.url;
    if (hadUrl) URL.revokeObjectURL(this.url);
    this.url = '';
    if (this._take) this.cancel();
    else if (hadUrl) this.onChange();
  }
};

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

// A consent click is never a score or a completed answer. Only mount alongside
// an existing spoken-response action; listening, models, choices and handoffs
// are excluded even if they happen to share the same outer activity.
` + (practice ? String.raw`function locate(){
 const anchor=document.querySelector('#activity [data-respond]');
 if(anchor)return {key:anchor.dataset.respond,anchor,code:document.documentElement.lang,attempt:anchor.dataset.respond};
}
` : String.raw`function locate(){
 const work=document.getElementById('work');
 if(!work||!act||done)return;
 const {kind}=act,step=mem.rpStep||0;
 let anchor;
 if(kind==='warm'||kind==='complete'||kind==='guestListen'&&mem.selected)
  anchor=work.querySelector('[data-do="said"]');
 if(['pair','circle','mission','reverse'].includes(kind)){
  const turn=roleModel()[step];
  if(turn?.action==='roleNext'&&turn?.label?.[1]==='chat'&&!work.querySelector('.rpHandOff')&&!(kind==='circle'&&step===1))
    anchor=work.querySelector('.rpTools')
 }
 if(!anchor)return;
 if(anchor.parentElement.classList.contains('flex'))anchor=anchor.parentElement;
 return {key:[idx,r,kind,step].join('/'),anchor,code:locale[lang],attempt:mem};
}
`) + String.raw`function clear(){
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
window.responseTurn={refresh,interrupt:()=>view?.interrupt(),clear};
window.addEventListener('click',outsideClick,true);
window.addEventListener('hashchange',()=>{view?.interrupt();refresh()});
window.addEventListener('pagehide',()=>{away=true;clear()});
window.addEventListener('pageshow',()=>{away=false;refresh()});
document.addEventListener('lessonclip',e=>{if(e.detail==='start')view?.interrupt()},true);
document.addEventListener('play',()=>view?.interrupt(),true);
document.addEventListener('visibilitychange',()=>{if(document.hidden)view?.interrupt()});
function watch(){
 
 refresh()
}

if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',watch,{once:true});else watch();
})();`;
}
