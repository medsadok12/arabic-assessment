import { classroomEdits } from './classroom-edits.mjs';
// Operate on the already authorized edition, never on the asset catalog.
import { responseTools } from './m176-responses.mjs';

function baa(text) {
  // Keep the first attempt, independently of support. An absent recording or
  // a cancelled request cannot set the flag. Full words aren't segmentation.
  if (text.includes('function rdPlayParts(which){') && !text.includes('rdSupportLog')) {
    const sequence = "const sequence=data.r.files.map((f,i)=>['parts/'+f,controls[i]]);";
    const score = 'if(!baaScores.has(id))baaScores.set(id,ok)';
    if (text.includes(sequence) && text.includes(score) && text.includes('function readingGrade(mode){')) {
      text=text.replace(sequence, `const row=data.r;
 const sequence=row.files.map((f,i)=>['parts/'+f,controls[i],()=>{
  if(data.r===row&&!data.solved&&rdIsParts()&&current.mode==='parts') rdHeardWords.add(row.word);
 }]);`)
        .replace('function readingGrade(mode){', `const rdSupportLog=new Map(),rdHeardWords=new Set();
function readingGrade(mode){
 if(mode==='parts'&&rdSupportLog.size){
  const a=Array.from(rdSupportLog.values());
  return 'صحيح مستقلّ '+a.filter(v=>v===1).length+' · صحيح بعد سماع المقاطع '+a.filter(v=>v===2).length+' · خطأ في المحاولة الأولى '+a.filter(v=>v===0).length;
 }`)
        .replace(score,`if(!baaScores.has(id)){
  if(current.mode==='parts')rdSupportLog.set(id,!ok?0:rdHeardWords.has(data.r.word)?2:1);
  baaScores.set(id,ok)
 }`);
    }
  }
  return text
   .replace('window.resetBaaAttempts?.();', "window.resetBaaAttempts?.();if(typeof rdSupportLog!=='undefined'){rdSupportLog.clear();rdHeardWords.clear()}")
   .replace('التعليمة مكتوبة، وزرّ الصوت للكلمة وحدها.', 'اضغط على مكبّر التعليمة لسماعها. في «الكلمة والصورة» يتاح نموذج الكلمة بعد المحاولة الأولى، وفي التلوين وتصحيح اللون للكلمة مكبّر مستقلّ.')
   .replace('تُسمع التعليمة المسجّلة مرّة واحدة في النشاط، ويمكن إعادتها من زرّ الصوت.', 'تُسمع التعليمة المسجّلة مرّة واحدة عند كلّ ضغطة، ويمكن إعادتها.')
   .replace(`<b class="count" dir="ltr">'+(p+1)+' / '+group.length+'</b>`,
     `<b class="count" dir="auto">'+(lang==='ar'?'التدريب '+(p+1)+' من '+group.length:(p+1)+' / '+group.length)+'</b>`)
   .replace("$('progressLabel').textContent=(idx+1)+' / '+P.words.length;",
     "$('progressLabel').style.direction=lang==='ar'?'rtl':'ltr';$('progressLabel').textContent=lang==='ar'?'الكلمة '+(idx+1)+' من '+P.words.length:(idx+1)+' / '+P.words.length;");
}

// The three lessons have different clip dictionaries but use the same
// cancellable media channel. Preserve the existing teacher and answer gates.
function series(text, number) {
  if (!text.includes('function sequence5()') || text.includes('function splitSeries5'))return text;
  return text+String.raw`
function splitSeries5(){
 const old=document.querySelector('[data-c="series"]');
 if(!old||!Array.isArray(r?.parts)||r.parts.length!==3)return;
 const clips=r.parts.map(s=>`+(number===5?'wordClip':'readClip')+String.raw`(s));
 if(!clips.every(Boolean))return;
 const owner=round;
 const group=document.createElement('span');
 group.dir='rtl';group.className='orderParts5';group.setAttribute('role','group');
 const label=({ar:'الْمَقْطَعُ',fr:'Syllabe',en:'Syllable'})[lang]||'الْمَقْطَعُ';
 group.setAttribute('aria-label',label);
 const heard=owner.heardParts||(owner.heardParts=new Set());
 clips.forEach((clip,i)=>{
   const b=document.createElement('button');
   b.type='button';b.className='minor';b.title=label+' '+(i+1);
   b.setAttribute('aria-label',b.title);b.innerHTML=icon('sound')+'<b>'+(i+1)+'</b>';
   b.toggleAttribute('data-heard',heard.has(i));
   b.onclick=e=>{
    e.stopPropagation();
    if(round!==owner)return;
    if(b.classList.contains('playing')){stopAudio();return}
    play(clip,b,()=>{
     if(round!==owner||!b.isConnected)return;
     heard.add(i);b.setAttribute('data-heard','');
     if(heard.size===3){round.heard=true;if(!round.solved)feedback('')}
    });
   };
   group.append(b)
 });
 old.replaceWith(group)
}
function watchSeries5(){
 new MutationObserver(splitSeries5).observe(document.querySelector('main')||document.body,{childList:true,subtree:true});
 splitSeries5();
}
if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',watchSeries5,{once:true});else watchSeries5();
`;
}

const seriesCSS=`<style data-order-parts>
.orderParts5{display:inline-flex;gap:10px;align-items:center;justify-content:center}
.orderParts5 button.minor{position:relative;display:grid;place-items:center;width:44px;height:44px;padding:0;min-width:0;border-radius:50%}
.orderParts5 b{position:absolute;left:-4px;bottom:-4px;font:700 13px/19px Cairo,sans-serif;min-width:19px;border-radius:12px;background:white;color:#432588;border:1px solid #cfc6e8}
.orderParts5 [data-heard] b{background:#056754;color:white}
.orderParts5 button:focus-visible{outline:3px solid #9f4800;outline-offset:3px}
</style>`;

export function reviewUnit(name, bytes, params, audience) {
  if(!['teacher','learner','admin'].includes(audience))return bytes;
  bytes=classroomEdits(name,bytes);
  if(/^1\/greetings\/(?:index\.html|(?:reading|lesson|meet|paint)\.js)$/.test(name)){
    const original=bytes.toString('utf8'),out=baa(original);
    return out===original ? bytes : Buffer.from(out);
  }
  // Oral observation and comprehension have different criteria. This is only
  // applied to the teacher's guide. Leave all learner assets and keys intact.
  if((name==='4/lesson13/app.js'||name==='4/lesson13/index.html') && audience!=='learner'){
    const source=bytes.toString('utf8');
    const anchor="const reading=a&&dualMark();";
    const grade="gradeRow(readingKey(),'gradeReading',round.readAloud,";
    const guard="value==='0'&&!round.readAloud";
    if(!source.includes('function lateLetters13()') && ['function guide(){',anchor,grade,guard].every(x=>source.includes(x))){
      bytes=Buffer.from(source.replace(anchor, `const reading=a&&dualMark();
 if(reading&&lateLetters13())text='<b>قراءة بمرافقة المعلّم</b> · من الحروف اللاحقة هنا «'+lateLetters13()+'». اقرأ الجزء الجديد للطفل، ثم اطلب منه إتمام المألوف. قدّر فهمه أو مطابقته للصورة على حدة.<br>'+text;`)
        .replace(grade,"gradeRow(readingKey(),'gradeReading',round.readAloud&&!lateLetters13(),")
        .replace(guard,"value==='0'&&(!round.readAloud||lateLetters13())")
        .replace('function guide(){', `function lateLetters13(){
  return part===2&&({12:['ش','','','ض','ش','ض'],13:['','','ع'],14:['','ع، ط','ق، ح']})[index]?.[sub]
}
function guide(){`));
    }
  }
  const audio=/^2\/lesson([567])\/dialogue\1\.js$/.exec(name);
  if(audio)return Buffer.from(series(bytes.toString('utf8'),Number(audio[1])));
  const match=/^([2-9])\/lesson(\d+)\/(index|try)\.html$/.exec(name);
  if(!match)return bytes;
  const lesson=Number(match[2]);
  if(lesson<5||lesson>28||Math.floor((lesson-5)/3)+2!==Number(match[1]))return bytes;
  let html=bytes.toString('utf8');
  if(html.includes('data-response-review'))return bytes;
  // Only the bundled edition contains sequence5 here. External dialogue scripts
  // are still handled in the dedicated branch above.
  if (lesson<=7 && match[3]==='index' && html.includes('function sequence5()')) {
    html=html.replace(/(<script\b[^>]*>)([\s\S]*?)(<\/script\s*>)/gi,
     (tag,open,body,close)=>/\bsrc\s*=/i.test(open)?tag:open+series(body,lesson)+close);
  }
  // Existing resource paths with their own query/version are left untouched.
  html=html.replace(/(<script\b[^>]*?\bsrc=["'])(?:\.\/)?([\w.-]+\.js)(["'])/gi,
    (tag,start,file,end)=>start+file+'?classroom=57-2'+end);
  return Buffer.from(html.replace(/<\/body>/i,()=> (lesson<=7?seriesCSS:'')+mountPractice(lesson,match[3]==='try')+'</body>'));
}

// A private scratch response. Never turn a recording or typing into a score.
// Recordings stay with this one prompt. A new speaker or exercise gets an empty editor.
// Match the visible Arabic instruction, independently of voice/model controls.
const listenCode=String.raw`
const soundTexts={
 7:[['اِسْتَمِعْ وَرَدِّدْ.','1/instructions/i07.mp3']],
 8:[['رَتِّبِ الْحُرُوفَ مِنَ الْيَمِينِ.','2/voices/h109.mp3'],['اِنْسَخِ الْكَلِمَةَ.','1/greetings/audio/ar-copy.mp3'],['أَسْتَمِعُ إِلَى الْكَلِمَاتِ وَأُرَدِّدُ.','1/instructions/i67.mp3']],
 11:[['اِخْتَرِ الْجَوَابَ الْمُنَاسِبَ.','1/instructions/l08.mp3']]
}[lesson];
let cueOwner=null;
function endCue(){
 if(!cueOwner)return;
 const {node,media}=cueOwner;
 cueOwner=null;
 media.onended=media.onerror=null;media.pause();node.setAttribute('aria-pressed','false')
}
function attachCue(){
 if(!soundTexts)return;
 if(cueOwner&&!cueOwner.node.isConnected)endCue();
 const h=document.querySelector('main .instruction h2[lang="ar"]');
 if(!h||h.parentNode.querySelector('button'))return;
 const match=soundTexts.find(t=>t[0].normalize('NFC')===h.textContent.trim().normalize('NFC'));
 if(!match)return;
 const node=document.createElement('button');
 node.type='button';node.className='readInstruction';node.setAttribute('aria-label','سماع التعليمة');
 node.setAttribute('aria-pressed','false');node.title='سماع التعليمة';
 node.innerHTML='<svg aria-hidden="true" width="23" height="23" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" viewBox="0 0 24 24"><path d="M3 9h4l5-5v16l-5-5H3zM16 8q4 4 0 8M19 5q7 7 0 14"/></svg>';
 node.onclick=event=>{
  event.stopPropagation();
  if(cueOwner?.node===node){endCue();return}
  endCue();
  if(typeof stopAudio==='function')stopAudio();
  document.querySelectorAll('video,audio').forEach(m=>m.pause());
  const media=new Audio(new URL('../../'+match[1],document.baseURI).href);
  cueOwner={node,media};node.setAttribute('aria-pressed','true');
  const fail=()=>{if(cueOwner?.media!==media)return;endCue();node.title='تَعَذَّرَ السَّمَاعُ. أَعِدِ الْمُحَاوَلَةَ.';if(typeof toast==='function')toast(node.title)};
  media.onended=()=>{if(cueOwner?.media===media)endCue()};media.onerror=fail;
  media.play()?.catch(fail)
 };
 h.before(node)
}
if(soundTexts){
 document.addEventListener('click',e=>{if(cueOwner&&!cueOwner.node.contains(e.target))endCue()},true);
 addEventListener('hashchange',endCue);addEventListener('pagehide',endCue);
 document.addEventListener('visibilitychange',()=>{if(document.hidden)endCue()})
}
`;

const practice=String.raw`
const words={
 ar:['إِجَابَتِي','إِغْلَاقٌ','تَبْقَى إِجَابَتِي هُنَا حَتَّى أُغَادِرَ السُّؤَالَ.','مَسْحُ الْكُلِّ'],
 en:['My answer','Close','Your answer stays here until you leave the question.','Clear all'],
 fr:['Ma réponse','Fermer','La réponse reste ici jusqu’au changement de question.','Tout effacer']
};
const sheet=document.createElement('dialog');
sheet.id='answerRoom';sheet.setAttribute('aria-labelledby','answerHeading');
sheet.innerHTML='<div class="answerTitle"><h2 id="answerHeading"></h2><button type="button" data-close>×</button></div><div id="answerBody"></div><footer><small></small><button type="button" data-clear></button></footer>';
document.body.append(sheet);
const mount=sheet.querySelector('#answerBody');
let launch,owner,prior='',returnTo=null;
const dismiss=sheet.querySelector('[data-close]');
const code=()=>typeof lang==='string'&&words[lang]?lang:words[document.documentElement.lang]?document.documentElement.lang:'ar';
function purge(){
 view?.dispose();view=null;
 if(sheet.open)sheet.close();
 returnTo=null;
}
function hide(){
 view?.interrupt();if(sheet.open)sheet.close();
 if(returnTo?.isConnected)returnTo.focus();
}
function show(){
 const c=code(),labels=words[c];
 if(!view)view=build(prior,false);
 view.language(c);view.field.dir='rtl';
 mount.replaceChildren(view.area);
 sheet.lang=c;sheet.dir=c==='ar'?'rtl':'ltr';
 sheet.querySelector('h2').textContent=labels[0];
 dismiss.setAttribute('aria-label',labels[1]);
 sheet.querySelector('small').textContent=labels[2];
 sheet.querySelector('[data-clear]').textContent=labels[3];
 document.querySelectorAll('audio,video').forEach(m=>m.pause());
 if(typeof stopAudio==='function')stopAudio();
 returnTo=launch;
 if(!sheet.open)sheet.showModal();
 view.field.focus();
}
sheet.addEventListener('click',e=>{
 e.stopPropagation();
 if(e.target.closest('[data-close]')){hide();return}
 if(e.target.closest('[data-clear]')){view?.dispose();view=null;show();return}
 const b=e.target.closest('button[data-m176]');
 if(b)view?.action(b);
});
sheet.addEventListener('cancel',e=>{e.preventDefault();hide()});
sheet.addEventListener('close',()=>{if(!sheet.open)view?.interrupt()});
sheet.addEventListener('keydown',e=>e.stopPropagation());
function attach(){
 attachCue();
 const stage=document.querySelector('main .stage,main .activity,main #activity,main .tryActivity,main article')||document.querySelector('main');
 const rail=document.querySelector('main .rail')||(trialPage&&(document.querySelector('main #count')?.parentElement||document.querySelector('main nav,main .progressRow,main .steps,main header,main .info')));
 const hash=location.hash,match=hash.match(/\/(?:s|p)([1-4])\//);
 const second=match?.[1]==='2'||(lesson<=7&&typeof a!=='undefined'&&
  /^(person|model|question|complete|order|address|group|secret|transfer|change|oral|again|verify)$/.test(a?.id));
 // In the first practice templates the question changes inside #activity
 // without a new URL on every subround. Include its visible counter.
 const practiceTurn=trialPage?stage?.querySelector('.current,.roundNo,.roundCount,.sub,.counter,.position,.eyebrow,.eyeline,.partLine,.eyebrowTry,.caption')?.textContent||'':'';
 const task=stage?.querySelector('#prompt,.task,.instruction,h2');
 const oralPractice=trialPage&&({
   5:[5,10],6:[3,4,7,10],7:[2,7,10],8:[2,3,4,8,10],9:[3,4,8,10],
   10:[3,4,8,10],11:[3,4,8,10],12:[8,10],13:[3,4,6,8,10]
 })[lesson]?.includes(Number(hash.slice(1).split('/')[0]));
 const speaks=/(أَقْرَأُ|قَرَأْتُ|أَتَحَدَّثُ|أُجِيبُ|أَقُولُ|أَسْأَلُ|أَصِفُ|أَكْتُبُ|قُلْتُ|أُقَدِّمُ|أُسَمِّي|tell|read|say|ask|answer|répond|je lis|je dis|parle)/i;
 const prompt=(task?.textContent||'').trim();
 const key=hash+'|'+practiceTurn+'|'+prompt+'|'+code()+'|'+(typeof round==='object'&&round?[round.phase,round.turn,round.stage].join('.'):'' );
 if(owner!==stage||key!==prior){purge();owner=stage;prior=key}
 if(!stage||!rail||(!second&&!oralPractice&&!speaks.test(prompt)&&!speaks.test(stage.innerText||stage.textContent))||stage.querySelector('input[type=text],textarea,[data-m176]')){
   if(launch?.isConnected)launch.remove();return
 }
 if(launch?.isConnected&&rail.contains(launch)){
  if(launch.textContent!==words[code()][0])launch.textContent=words[code()][0];
  return
 }
 launch=document.createElement('button');
 launch.type='button';launch.className='ownAnswer';launch.setAttribute('aria-haspopup','dialog');
 launch.textContent=words[code()][0];launch.onclick=e=>{e.stopPropagation();show()};
 if(trialPage&&rail.matches('.info')){rail.insertBefore(launch,rail.lastElementChild);return}
 if(rail.querySelector('.answerSlot')){rail.querySelector('.answerSlot').prepend(launch);return}
 const counter=rail.lastElementChild;
 if(counter&&!counter.matches('button,a')&&rail.matches('.rail')){
  const group=document.createElement('span');group.className='answerSlot';
  counter.replaceWith(group);group.append(launch,counter)
 }else rail.append(launch);
}
function start(){
 const host=document.querySelector('main');
 if(!host)return;
 attach();
 new MutationObserver(attach).observe(host,{childList:true,subtree:true});
}
addEventListener('hashchange',()=>{purge();attach()});
addEventListener('pagehide',purge);
document.addEventListener('visibilitychange',()=>{if(document.hidden)view?.interrupt()});
if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',start,{once:true});else start();
`;
const answerCss=`
@media(max-width:430px){
 #top:has(>.tools) .logo>span,#top:has(>.tools) .logo>.crumb{display:none}
 #top:has(>.tools){padding-inline:6px;gap:3px}
 #top>.tools{gap:5px}
}
@media(max-width:350px){#top>.tools{gap:3px}#top>.tools .modes button{padding-inline:4px}}
.instruction button.readInstruction{display:inline-grid;place-items:center;flex:none;width:44px;height:44px;border:1px solid #5233ae;color:white;background:#5d40bc;box-shadow:0 3px #3c237c;border-radius:50%;margin:2px 6px;padding:0;vertical-align:middle;cursor:pointer}
.instruction button.readInstruction[aria-pressed=true]{background:#086953}
.instruction button.readInstruction:focus-visible{outline:3px solid #985311;outline-offset:3px}
.answerSlot{display:inline-flex;align-items:center;gap:clamp(4px,1vw,14px);white-space:nowrap}
button.ownAnswer,#answerRoom button{flex-shrink:0;padding:5px 12px;border:1px solid #bab1dc;border-radius:12px;font:700 17px/1.4 Cairo,sans-serif;background:#f6f4ff;color:#3b267f;cursor:pointer;min-height:40px}
button.ownAnswer:focus-visible,#answerRoom button:focus-visible{outline:3px solid #a35500;outline-offset:2px}
#answerRoom{box-sizing:border-box;width:min(470px,94vw);height:auto;max-height:92dvh;margin:auto;position:fixed;inset:0;border:0;padding:20px;border-radius:22px;background:#fff;color:#17264c;overflow:auto}
#answerRoom:not([open]){display:none}#answerRoom[open]{display:block}
#answerRoom::backdrop{background:rgba(15,23,53,.55)}
#answerRoom .answerTitle,#answerRoom footer{display:flex;align-items:center;justify-content:space-between;position:static;gap:8px;height:auto;background:transparent;padding:0}
#answerRoom h2{font:700 22px/1.6 Cairo,sans-serif;margin:0}
#answerRoom #answerBody{margin:18px 0}
#answerRoom .m176-response{display:flex;flex-wrap:wrap;gap:9px;justify-content:center}
#answerRoom button{display:inline-flex;gap:5px;align-items:center;justify-content:center}
#answerRoom button[hidden]{display:none}
#answerRoom [aria-pressed=true]{color:#fff;background:#97223b}
#answerRoom button svg{width:19px;height:19px}
#answerRoom [role=status]{width:100%;text-align:center;color:#92274b}
#answerRoom small{font:600 14px/1.7 Cairo,sans-serif;color:#415472;white-space:normal}
#answerRoom footer button{font-size:14px;flex:none}
@media(max-width:560px){button.ownAnswer{font-size:13px;min-height:34px;padding:3px 7px}.answerSlot .count{min-width:0}}
`;
function mountPractice(lesson,trial){
  const tools=responseTools();
  return '<style data-response-review>'+tools.css+answerCss+'</style><script data-response-review>(function(){"use strict";const lesson='+lesson+',trialPage='+trial+';\n'+tools.script+listenCode+practice+'\n})();</script>';
}
