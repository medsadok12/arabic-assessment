import { cueMap } from './m178-assets.mjs';

// The server has already selected teacher or learner content. Keep its
// links, activity definitions, progress, and answer checks intact.
const styles = String.raw`<style data-m178-practice>input[data-m176=answer]{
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

#activity .m176-response button{box-sizing:border-box;display:inline-flex;align-items:center;justify-content:center;gap:5px;
 min-width:42px;min-height:42px;padding:5px 12px;border:1.5px solid #beb2eb;border-radius:13px;
 font:750 clamp(17px,2.7dvh,22px)/1.4 var(--n,Naskh,serif);color:#473193;background:#f4f1ff;box-shadow:0 2px #dbd2f9}
#activity .m176-response button:hover{background:#eae5ff}
#activity .m176-response button[aria-pressed=true]{background:#a4233c;border-color:#97223b;color:white;box-shadow:0 2px #81162f}
#activity .m176-response button[hidden]{display:none}
#activity .m176-response svg{flex:none;width:20px;height:20px;pointer-events:none}
#activity .m176-response [role=status]{flex-basis:100%;color:#7f3020;font:700 17px/1.4 var(--n,Naskh,serif)}
#activity .m176-response [role=status]:empty{display:none}
#activity .m176-response:not([lang=ar]) :is(button,[role=status]){font:700 14px/1.4 var(--ui,sans-serif)}
body .speak4{display:inline-flex;align-items:center;justify-content:center;gap:4px;vertical-align:middle;margin-inline-end:9px;width:44px;min-width:44px;height:44px;min-height:44px;padding:0;border:0;border-radius:50%;background:#5a3ab8;color:white;box-shadow:0 3px #372574}
body .speak4 svg{height:24px;width:24px;flex:none}
body .speak4[aria-pressed=true]{background:#a12343;box-shadow:0 3px #831632}
.fail4{background:#8a1635;color:white;border-radius:10px;padding:10px;position:fixed;bottom:2vh;left:50%;transform:translateX(-50%);z-index:50}
#activity .m176-response{--n:Naskh,serif;--ui:Cairo,sans-serif;margin-block:5px 12px}
#activity .m176-response button[hidden]{display:none}
#activity:has(.m176-response){height:auto;gap:9px}
#activity:has(.m176-response) :is(.cue,h2){margin-block:6px}
</style>`;

function controls(json) {
  return String.raw`<script data-m178-practice>
(()=>{
"use strict";
// Register before the Lam player consumes clicks, including editions
// where try.js is deferred and the course state does not yet exist.
let handleControl;
window.addEventListener('click',event=>handleControl?.(event),true);
function install(){
if(typeof draw!=='function'||typeof lesson==='undefined'||![1,2,3].includes(lesson))return;
const voice=${json};
const normalize=t=>t.normalize('NFC').replace(/\s+/g,' ').trim();
// A direct link selects the initial step only. Navigation stays with the course.
const at=Number(new URLSearchParams(location.search).get('step'));
if(Number.isInteger(at)&&at>1&&at<=course.steps.length+1){index=at-1;draw(false)}
const originalDraw=draw;

// Keep M176 recording and text in the current attempt only. A recording
// neither unlocks a listening question nor submits an answer.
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



let view=null;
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



const icons4={speaker:'<svg aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M3 9h4l5-4v14l-5-4H3zM16 8a6 6 0 0 1 0 8M19 5a10 10 0 0 1 0 14"/></svg>',stop:'<svg aria-hidden="true" viewBox="0 0 24 24"><rect x="5" y="5" height="14" width="14" rx="2" fill="currentColor"/></svg>'};
let active=null;
function paint(b,playing){
 const label=playing?'إِيقَافُ التَّعْلِيمَةِ':'سَمَاعُ التَّعْلِيمَةِ';
 b.setAttribute('aria-pressed',String(playing));b.setAttribute('aria-label',label);b.title=label;
 b.innerHTML=icons4[playing?'stop':'speaker']
}
function silence4(){
 if(!active)return;
 const {el,clip}=active;active=null;
 clip.onerror=clip.onended=null;clip.pause();paint(el,false)
}
function haltOthers(){
 stopAudio();window.Arem174?.stop();window.Arem175?.stop()
}
function listen4(el){
 const id=el.dataset.cue4,src=voice[id]?.src;
 const same=active?.el===el;
 silence4();haltOthers();
 if(same||el.disabled||!src||!el.isConnected)return;
 const clip=new Audio(new URL(src,document.baseURI).href);
 const t=active={el,clip};paint(el,true);
 const bad=()=>{if(active===t){silence4();const m=document.createElement('div');m.className='fail4';m.setAttribute('role','alert');m.textContent='تَعَذَّرَ سَمَاعُ التَّعْلِيمَةِ.';document.body.append(m);setTimeout(()=>m.remove(),3400)}};
 clip.onended=()=>{if(active===t)silence4()};clip.onerror=bad;try{clip.play()?.catch(bad)}catch{bad()}
}
function speaker4(host,id){
 if(!host||host.querySelector('button[data-cue4],button[data-m175]'))return;
 const row=voice[id];if(!row)return;
 const b=document.createElement('button');b.type='button';b.dataset.cue4=id;b.className='speak4';
 // A changed instruction must never play an unrelated clip.
 if(!row.src||normalize(host.textContent)!==normalize(row.text))return;
 paint(b,false);
 host.prepend(b)
}
function display(){
 if(lesson<3){
   if(index<course.steps.length){
    const h=activity.querySelector('#prompt'),k='a'+lesson+'-'+(index+1);
    if(h&&voice[k]&&['a2-6','a1-7'].includes(k)&&!h.querySelector('button')&&h.textContent.replace(/[ً-ْ]/gu,'')===voice[k].text.replace(/[ً-ْ]/gu,''))h.textContent=voice[k].text;
    speaker4(h,k)
   }
   else if(attempts.some(a=>!a.done))speaker4(activity.querySelector('#prompt'),'resume');
   if((lesson===1&&index===3)||(lesson===2&&index===2))speaker4(activity.querySelector('p.cue'),'side'+lesson);
 }
 const requireAnswer=['1-4','2-3','3-3','3-4'].includes(lesson+'-'+(index+1));
 const finish=activity.querySelector('[data-action=confirm]');
 if(requireAnswer&&finish&&!attempts[index].done){
  view=build(lesson+'-'+index,false);view.language('ar');finish.before(view.area);
 }
}
function clear4(){silence4();view?.dispose();view=null}
draw=function(focus=true){clear4();haltOthers();originalDraw(focus);display()};
const originalMessage=showMessage;
showMessage=function(message,good=false){
 if(active?.el.closest('#feedback'))silence4();
 originalMessage(message,good);
 if(good)return;
 if(message==='حَاوِلْ مَرَّةً أُخْرَى.'&&lesson!==3)speaker4(feedback,'retry');
 if(message.endsWith('حَاوِلْ مَرَّةً أُخْرَى.')&&message.startsWith('تَعَذَّرَ')){
  const i=message.indexOf('حَاوِلْ'),part=document.createElement('span');part.textContent=message.slice(i);
  feedback.textContent=message.slice(0,i);feedback.append(part);speaker4(part,'retry')
 }
};
handleControl=e=>{
 const el=e.target.closest?.('button,a,input,select,summary');if(!el)return;
 const ctl=el.closest('[data-m176]');
 if(ctl&&ctl.tagName==='BUTTON'&&view?.area.contains(ctl)){
   e.preventDefault();e.stopImmediatePropagation();silence4();haltOthers();view.action(ctl);return
 }
 if(el===view?.field)return;
 view?.interrupt();
 if(el.matches('[data-cue4]')){e.preventDefault();e.stopImmediatePropagation();listen4(el);return}
 silence4();
 if(el.closest('[data-m174]')){stopAudio();window.Arem175?.stop()}
 if(el.matches('[data-action="play"]')){window.Arem174?.stop();window.Arem175?.stop()}
};
const stopAll=()=>{silence4();haltOthers();view?.interrupt()};
window.addEventListener('pagehide',()=>{stopAll();clear4()});
window.addEventListener('pageshow',e=>{if(e.persisted&& !view)display()});
document.addEventListener('visibilitychange',()=>{if(document.hidden)stopAll()});
document.addEventListener('play',()=>{silence4();view?.interrupt()},true);
display();
}
if(typeof draw==='function')install();
else document.addEventListener('DOMContentLoaded',install,{once:true});
})();
</script>`;
}

export function withPracticeCues(html, params) {
  const lesson = params.get('lesson') || '1';
  if (!['1', '2', '3'].includes(lesson) || html.includes('data-m178-practice')) return html;
  // Install first so the shared recorder also stops for M177 speaker clicks.
  const anchor = lesson === '3' ? '<script data-m175-player>' : '</body>';
  if (!html.includes('</head>') || !html.includes(anchor)) {
    throw Error('M178 unexpected practice page');
  }
  const selected = Object.fromEntries(Object.entries(cueMap('')).filter(([key]) =>
    key === 'retry' || (lesson !== '3' &&
      (key === 'resume' || key === 'side' + lesson || key.startsWith('a' + lesson + '-')))));
  const json = JSON.stringify(selected).replace(/</g, '\\u003c');
  return html.replace('</head>', () => styles + '\n</head>')
    .replace(anchor, () => controls(json) + '\n' + anchor);
}
