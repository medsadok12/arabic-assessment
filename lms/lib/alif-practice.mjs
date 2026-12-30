// The shared assessment remains unchanged for lessons 1–3.
export const practiceStyle = String.raw`.site-header{padding:5px 4%;min-height:52px}#language{font:700 15px Cairo,sans-serif;border:1px solid #ded9ec;background:white;color:#3a2084;border-radius:9px;padding:4px 6px}
main{margin:10px auto;padding:clamp(9px,1.5vw,18px)}.heading h1{font-size:1.28rem}progress{height:7px;margin:0}#activity{padding:8px 0;min-height:0}#prompt,.check,.cue{display:flex;align-items:center;justify-content:center;gap:.65rem;margin:.4rem auto .7rem}
button.say{align-items:center;justify-content:center;display:inline-flex;flex:none;gap:5px;color:#fff;background:#5838b2;padding:9px;min-width:46px;min-height:46px;border:0;border-radius:28px;vertical-align:middle;font:700 1rem Cairo,sans-serif}button.say[aria-pressed=true]{background:#007663}button.say[aria-pressed=true] svg{background:white;border-radius:2px;stroke:#fff;transform:scale(.62)}button.say small{font:700 10px Cairo}
#numbered{display:flex;gap:4px;justify-content:center;flex-wrap:wrap}#numbered button{min-width:34px;font:700 .92rem Cairo;padding:0 6px;min-height:33px;border-radius:9px}#numbered button[aria-current=step]{background:#4f33ac;color:white;border-color:#4f33ac}#activity button{margin:4px}.actions{margin-top:4px;padding-top:8px}.portrait img{max-height:18vh;object-fit:contain}#pad{display:block;touch-action:none;width:min(98%,570px);margin:6px auto;border:1px solid #cec2e9;background:linear-gradient(#fff 72%,#b1bbd8 72.5%,white 74%);border-radius:10px}
[dir=ltr] #prompt,[dir=ltr] .check{font:700 1.25rem/1.45 Cairo,sans-serif}.m176-response{max-width:580px;margin:4px auto}#feedback{margin:0}#activity .choices{margin:.3rem auto}
@media(max-width:570px){.brand{font-size:.85rem}.brand img{width:25px;height:25px}.site-header{gap:4px;padding:4px 9px}.site-header nav{gap:5px;font-size:12px}.heading h1{font-size:17px}#numbered{gap:2px}#numbered button{padding:0 4px;min-width:25px;font-size:13px}#prompt{font-size:1.35rem}.lesson-name{font-size:13px}#step-count{font-size:14px}#activity .choices{flex-direction:row}.choices .portrait{min-width:0;max-width:43%;padding:3px}}
#step-count{unicode-bidi:isolate}#numbered button[aria-current=step]{color:#fff}.say:not(:disabled):hover{background:#422795;color:white}.say[aria-pressed=true]:not(:disabled):hover{background:#05695e}#activity button[data-m176][hidden]{display:none}.choices .token{font-size:2.2rem}
`;
export const languageSelector = String.raw`<select id="language" aria-label="اللغة"><option value="ar">عربي</option><option value="en">EN</option><option value="fr">FR</option></select>`;
export function practiceScript(staff) {
  return String.raw`const words4={"t3": "حَاوِلْ مَرَّةً أُخْرَى.", "t50": "اِخْتَرْ صُورَةً سِرًّا.", "t89": "اِسْتَمِعْ. أَشِرْ إِلَى مَا سَمِعْتَ.", "t90": "اِسْتَمِعْ. أَشِرْ إِلَى الْمَقْطَعِ الَّذِي تَسْمَعُهُ.", "t91": "اِقْرَأْ بِصَوْتٍ مَسْمُوعٍ.", "t92": "اُكْتُبْ مَا تَسْمَعُ عَلَى الْوَرَقِ.", "t93": "أُكْمِلُ مَا تَرَكْتُ.", "t94": "تَذَكَّرِ الِاسْمَ.", "t95": "قَدِّمْ زَمِيلَتَكَ لِلضَّيْفِ.", "t96": "يَا ضَيْفَنَا، اِخْتَرْ مَنْ سَمِعْتَ اسْمَهُ.", "t97": "رَحِّبْ بِزَمِيلَتِكَ بِاسْمِهَا.", "t98": "قَدِّمْ زَمِيلَكَ لِلضَّيْفِ.", "t99": "رَحِّبْ بِزَمِيلِكَ بِاسْمِهِ.", "t100": "اِخْتَرِ الصُّورَةَ الَّتِي تَدُلُّ عَلَى مَا قَرَأْتَ.", "t101": "قَارِنْ خَطَّكَ بِالنَّمُوذَجِ.", "t102": "هَلْ فَصَلْتَ الْبَاءَ الْأَخِيرَةَ عَنِ الْأَلِفِ؟", "w1": "أَهْلًا يَا بِلَالُ!", "w2": "أَهْلًا يَا مَرْيَمُ!"};` + '\nconst teacher=' + staff + ';\n' + String.raw`'use strict';
const lesson=4;
const $=s=>document.querySelector(s),args=new URLSearchParams(location.search),course=practice[4];
const activity=$('#activity'),feedback=$('#feedback'),next=$('#next'),previous=$('#previous'),progress=$('#progress'),stepCount=$('#step-count');
const fresh=()=>({phase:0,heard:false,done:false}), attempts=course.steps.map(fresh);
let index=Math.max(0,Math.min(11,Math.floor(+args.get('step')||1)-1)),current=null,lang=Math.max(0,['ar','en','fr'].indexOf(args.get('lang')));
const tr=(...s)=>s[lang],L=()=>['ar','en','fr'][lang];
const translations={
t3:['Try again.','Essaie encore.'],t50:['Choose a picture in secret.','Choisis une image en secret.'],t89:['Listen and point to what you hear.','Écoute et montre ce que tu entends.'],t90:['Listen and point to the syllable you hear.','Écoute et montre la syllabe entendue.'],t91:['Read aloud.','Lis à voix haute.'],t92:['Write what you hear on paper.','Écris sur ta feuille ce que tu entends.'],t93:['I finish the steps I skipped.','Je termine les étapes laissées de côté.'],t94:['Remember the name.','Retiens le prénom.'],t95:['Introduce your classmate to the guest.','Présente ta camarade à l’invité.'],t96:['Guest, choose the person whose name you heard.','À toi, l’invité. Choisis la personne dont tu as entendu le prénom.'],t97:['Welcome her by name.','Accueille ta camarade en disant son prénom.'],t98:['Introduce your classmate to the guest.','Présente ton camarade à l’invité.'],t99:['Welcome him by name.','Accueille ton camarade en disant son prénom.'],t100:['Choose the picture that matches the word.','Choisis l’image qui correspond au mot lu.'],t101:['Compare your writing with the model.','Compare ton écriture au modèle.'],t102:['Did you separate the last bāʾ from the alif?','As-tu séparé le dernier bāʾ de l’alif ?']};
const soundIcon='<svg viewBox="0 0 24 24" width="23" height="23" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="2" stroke-linejoin="round" stroke-linecap="round"><path d="M3 9h4l5-4v14l-5-4H3zM16 8q4 4 0 8m3-11q7 7 0 14"/></svg>';
const sp=(id,act='voice',label='')=>'<button type="button" data-action="'+act+'" data-voice="'+id+'" class="say" aria-pressed="false" aria-label="'+(label||tr('سماع النصّ','Listen in Arabic','Écouter en arabe'))+'">'+soundIcon+(lang?' <small>AR</small>':'')+(label?' '+label:'')+'</button>';
const phrase=id=>sp(id)+'<span>'+tr(words4[id],...(translations[id]||[words4[id],words4[id]]))+'</span>';
const btn=(a,t,v='',extra='')=>'<button type="button" data-action="'+a+'" data-value="'+v+'" '+extra+'>'+t+'</button>';
const word=t=>'<p class="word" dir="rtl" lang="ar">'+t+'</p>';
const pic=(p,show)=>'<img src="'+p.image+'" alt="'+(show?p.name:'')+'">'+(show?'<span>'+p.name+'</span>':'');
function choices(s,a,act='pick',reverse=false,blocked=false){
 const items=s.options.map((v,i)=>btn(act,typeof v==='string'?v:pic(v,act==='hide'),i,'aria-label="'+(typeof v==='string'?v:v.name)+'" class="'+(typeof v==='string'?'token':'portrait')+(a.done&&s.answer===i?' right':'')+'" '+(blocked||a.done?'disabled':'')));
 return '<div class="choices" dir="rtl">'+(reverse?items.reverse():items).join('')+'</div>'
}
function stopAudio(){
 if(!current)return;
 const {clip,b}=current;current=null;b.setAttribute('aria-pressed','false');clip.onended=clip.onerror=null;clip.pause();clip.removeAttribute('src');
}
window.stopLessonClip=stopAudio;
function silence(){stopAudio();window.responseTurn?.interrupt()}
function enable(){
 const a=attempts[index];if(!a||a.done)return;a.heard=true;
 activity.querySelectorAll('[data-action=pick],[data-action=confirm]').forEach(b=>b.disabled=false);
` + (staff ? String.raw` const b=activity.querySelector('[data-action=teacher]');if(b)b.disabled=true;` : '') + String.raw`
}
function hear(b){
 if(current?.b===b){stopAudio();return}
 silence();const clip=new Audio(alifClip(b.dataset.voice));current={clip,b};b.setAttribute('aria-pressed','true');
 const fail=()=>{if(current?.clip!==clip)return;stopAudio();feedback.textContent=tr('الصوت غير متاح.','Audio unavailable.','Audio indisponible.')};
 clip.onended=()=>{if(current?.clip!==clip)return;stopAudio();if(b.dataset.action==='play')enable()};
 clip.onerror=fail;try{clip.play()?.catch(fail)}catch(e){fail()}
}
function draw(){
 silence();const a=attempts[index],s=course.steps[index],count=attempts.filter(x=>x.done).length;
 document.documentElement.lang=L();document.documentElement.dir=lang?'ltr':'rtl';
 $('#language').value=L();$('#lesson-name').textContent=tr(course.title,'Introducing a classmate · Long alif','Présenter un camarade · Alif long');
 $('#lesson-link').textContent=tr('العودة إلى الدرس','Back to lesson','Retour à la leçon');$('#lesson-link').href='lesson.html?lesson=4';
 $('h1').textContent=tr('أُجَرِّبُ مَا تَعَلَّمْتُ','My practice','Je m’entraîne');
 progress.max=11;progress.value=count;stepCount.textContent=tr('أنجزتُ ','Done ','Terminé ')+'\u2066'+count+' / 11\u2069';stepCount.dir=lang?"ltr":"rtl";
 $('#numbered').innerHTML=attempts.map((x,i)=>btn('jump',(x.done?'✓ ':'')+(i+1),i,'aria-current="'+(i===index?'step':'false')+'"')).join('');
 next.hidden=!s;previous.disabled=!index;previous.textContent=tr('السَّابِقُ','Back','Retour');next.textContent=index===10?tr('أَرَى تَقَدُّمِي','Review','Bilan'):tr('التَّالِي','Next','Suite');
 let h='',html='';feedback.textContent='';feedback.className='';
 if(!s){
  h=count<11?phrase('t93'):tr('أَتْمَمْتُ الْمُهِمَّةَ.','Completed!','Terminé !');
  if(count<11)html='<div class="choices">'+attempts.map((t,i)=>t.done?'':btn('jump',i+1,i)).join('')+'</div>'+btn('resume',tr('أُتَابِعُ','Continue','Continuer'),'','class="primary"');
  html+=btn('restart',tr('أُعِيدُ الْمُهِمَّةَ','Start over','Recommencer'));
 }else if(s.secret){
  const p=s.options[a.answer],female=a.answer===1;
  h=phrase(['t50','t94',female?'t95':'t98','t96',female?'t97':'t99'][a.phase]);
  if(a.phase===0)html=choices(s,a,'hide');
  if(a.phase===1)html=word(p.name)+btn('conceal',tr('أُخْفِي الشَّارَةَ','Hide the badge','Je cache le badge'));
  if(a.phase===2)html=btn('tell',tr(female?'قَدَّمْتُ زَمِيلَتِي':'قَدَّمْتُ زَمِيلِي','Introduced','Présentation faite'),'','class="primary" data-respond="present"');
  if(a.phase===3)html=choices(s,a,'pick',true);
  if(a.phase===4)html=a.done?'<p class="cue" dir="rtl" lang="ar">'+phrase(female?'w2':'w1')+'</p>':'<div class="choices"><div class="portrait">'+pic(p,false)+'</div></div>'+btn('confirm',tr('رَحَّبْتُ','Welcomed','Accueil fait'),'','class="primary" data-respond="welcome"');
 }else if(s.readFirst){
  h=phrase(a.phase?'t100':'t91');
  html=!a.phase?word(s.word)+btn('read',tr('قَرَأْتُ','I have read it','J’ai lu'),'','class="primary"'):choices(s,a)+sp(['noun2','noun4','noun6'][index-7],'model',tr('سماع الكلمة','Hear the word','Écouter le mot'));
 }else{
  const dict=!!s.reveal;
  h=phrase(dict?(a.done?'t101':'t92'):([1,5].includes(index)?'t89':'t90'));
  if(!dict||!a.done)html=sp(dict?'noun2':['p2','p3','p5','p4','p1','p6'][index-1],'play',tr(dict?'الكلمة':'المقطع',dict?'Word':'Syllable',dict?'Mot':'Syllabe'))` + (staff ? String.raw`+(teacher&&!a.done?btn('teacher',tr('ألقيتُه بنفسي','I read it aloud','Je l’ai prononcé'),'',a.heard?'disabled':''):'')` : '') + String.raw`;
  if(!dict)html+=choices(s,a,'pick',false,!a.heard);
  else if(a.done)html+=word(s.reveal)+'<p class="check">'+phrase('t102')+'</p><a class="sheet" href="docs/writing4.pdf" target="_blank" rel="noopener">'+tr('ورقة الكتابة','Writing sheet','Fiche d’écriture')+'</a>';
  else html+='<canvas id="pad" width="880" height="190" aria-label="'+tr('مساحة الكتابة','Writing space','Espace d’écriture')+'"></canvas>'+btn('undo',tr('تراجع','Undo','Annuler'))+btn('erase',tr('مسح','Clear','Effacer'))+btn('confirm',tr(s.confirm,'I wrote it','J’ai écrit'),'','class="primary" '+(!a.heard?'disabled':''));
 }
 activity.innerHTML='<h2 tabindex="-1" id="prompt">'+h+'</h2>'+html;
 if(a?.done){feedback.textContent=tr('أَحْسَنْتَ!','Well done!','Bravo !');feedback.className='positive'}
 window.responseTurn?.refresh();if($('#pad'))pad();
}
let strokes=[];
function pad(){
 const c=$('#pad');let line;
 const xy=e=>{const r=c.getBoundingClientRect();return [(e.clientX-r.left)*880/r.width,(e.clientY-r.top)*190/r.height]};
 c.onpointerdown=e=>{if(!attempts[index].heard)return;silence();c.setPointerCapture(e.pointerId);line=[xy(e)];strokes.push(line);paint()};
 c.onpointermove=e=>{if(line&&c.hasPointerCapture(e.pointerId)){line.push(xy(e));paint()}};
 c.onpointercancel=c.onpointerup=()=>line=null;paint()
}
function paint(){const c=$('#pad');if(!c)return;const g=c.getContext('2d');if(!g)return;
 g.clearRect(0,0,880,190);g.lineCap='round';g.lineJoin='round';g.lineWidth=6;g.strokeStyle='#251952';for(const l of strokes){g.beginPath();g.moveTo(...l[0]);g.lineTo(l[0][0]+.01,l[0][1]);for(const p of l)g.lineTo(...p);g.stroke()}}
function moveTo(i){if(i<0||i>11)return;window.responseTurn?.clear();if(!index&&!attempts[0].done)attempts[0]=fresh();strokes=[];index=i;draw();window.scrollTo(0,0)}
document.addEventListener('click',e=>{
 const b=e.target.closest('button[data-action]');if(!b||b.disabled)return;
 const {action,value}=b.dataset, a=attempts[index],s=course.steps[index];
 if(b.dataset.voice)return hear(b);
 silence();if(action==='jump')return moveTo(+value);
 if(action==='resume')return moveTo(attempts.findIndex(t=>!t.done));
 if(action==='restart'){attempts.forEach((x,i)=>attempts[i]=fresh());return moveTo(0)}
` + (staff ? String.raw` if(teacher&&action==='teacher')return enable();
` : '') + String.raw` if(action==='undo'){strokes.pop();return paint()}
 if(action==='erase'){strokes=[];return paint()}
 if(action==='hide'){a.answer=+value;a.phase=1}
 if(action==='conceal'||action==='read'||action==='tell')a.phase++;
 if(action==='pick'){
  if(+value!==(s.secret?a.answer:s.answer)){feedback.innerHTML=phrase('t3');feedback.className='retry';return}
  if(s.secret)a.phase=4;else a.done=true;
 }
 if(action==='confirm')a.done=true;draw()
});
previous.onclick=()=>moveTo(index-1);next.onclick=()=>moveTo(index+1);
$('#language').onchange=e=>{lang=['ar','en','fr'].indexOf(e.target.value);draw()};
document.addEventListener('visibilitychange',()=>{if(document.hidden)silence()});
window.addEventListener('pagehide',()=>{silence();strokes=[]});draw();
`;
}
