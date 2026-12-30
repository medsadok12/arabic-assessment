// The original shared edition still supplies its shell, schedule, pictures,
// chapter metadata, navigation, lesson 3 helpers and base styles.
// These stage rows come from the approved lesson 4 exercise list only.
// Omit teacher notes from the learner response, including unused rows.
export function activityRows(staff, {stages, staffNotes}) {
  return staff ? stages + staffNotes : stages;
}
export function classroom(staff) {
  return String.raw` const rows=window.AremParts,base=new URL('.',location.href);
 const href=s=>new URL(s,base).href;
 const pages=['greetings/index.html','introductions/index.html','lesson.html?lesson=3','lesson.html?lesson=4'];
 const names=['الباء','الميم','اللّام','الألف'];
 const dialog=document.createElement('dialog');
 dialog.className='studio80';
 dialog.setAttribute('aria-labelledby','studioTitle');
 document.body.append(dialog);
 let previousFocus;
 function stop(){window.stopLessonClip();window.responseTurn.interrupt()}
 function popup(title,inside,cls){
  stop();previousFocus=document.activeElement;
  dialog.className='studio80 '+cls;
  dialog.innerHTML='<div class="studioHead"><h2 id="studioTitle">'+title+'</h2><button type="button" data-x aria-label="إغلاق">×</button></div><div class="studioBody">'+inside+'</div>';
  dialog.showModal();dialog.scrollTop=0;
 }
 dialog.addEventListener('close',()=>{dialog.replaceChildren();previousFocus?.focus({preventScroll:true})});
 dialog.addEventListener('click',e=>{
  if(e.target.closest('a, [data-x]'))dialog.close()
 });
 window.addEventListener('pagehide',stop);
 const wordRows=[[["بَطَّة", "بَ", "art/baa-0.jpg", "discover/duck.wav"], ["بُنِّيّ", "بُ", "art/baa-1.jpg", "discover/brown.wav"], ["بِنْت", "بِ", "art/baa-2.jpg", "discover/girl.wav"], ["بَاب", "بَا", "art/baa-3.jpg", "discover/door.wav"], ["بُومَة", "بُو", "art/baa-4.jpg", "discover/owl.wav"], ["طَبِيب", "بِي", "art/baa-5.jpg", "discover/doctor.wav"]], [["مَدْرَسَة", "مَ", "introductions/art/w0.webp", ""], ["مُعَلِّم", "مُ", "introductions/art/w4.webp", ""], ["مِفْتَاح", "مِ", "introductions/art/w2.webp", ""], ["مَامَا", "مَا", "introductions/art/w1.webp", ""], ["لَيْمُون", "مُو", "introductions/art/w5.webp", ""], ["قَمِيص", "مِي", "introductions/art/w3.webp", ""]], [["لَبَن", "لَ", "art/yogurt.webp", ""], ["لُعْبَة", "لُ", "art/toy.webp", ""], ["لِسَان", "لِ", "art/tongue.webp", ""], ["بِلَال", "لَا", "art/bilal.webp", "bilal"], ["بَالُون", "لُو", "art/balloon.webp", ""], ["حَلِيب", "لِي", "art/milk.webp", ""]], [["بَطَّة", "بَ", "art/baa-0.jpg", "discover/duck.wav"], ["مَدْرَسَة", "مَ", "introductions/art/w0.webp", ""], ["لَبَن", "لَ", "art/yogurt.webp", ""], ["بَاب", "بَا", "art/door.webp", "discover/door.wav"], ["مَامَا", "مَا", "art/mama.webp", ""], ["بِلَال", "لَا", "art/bilal.webp", "bilal"]]];
 const letterTitle='أَسْتَمِعُ إِلَى الْكَلِمَاتِ وَأُرَدِّدُ';
 const symbol='<svg aria-hidden="true" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M11 4 5 9H2v6h3l6 5Z M15 9q3 3 0 6 M18 5q7 7 0 14"/></svg>';
 function styleSound(s){
  return '<span class="sound6">'+s.slice(0,2)+'</span>'+(s.length>2?'<span class="length6">'+s.slice(2)+'</span>':'')
 }
 function card(word,syll,img){
  const key=1+['بَ','بَا','مَ','مَا','لَ','لَا'].indexOf(syll);
  return '<div class="card6" lang="ar"><img alt="" src="'+href(img)+'"><b dir="rtl">'+loud('noun'+key,word)+word.split(syll).join(styleSound(syll))+'</b><span class="part6" dir="rtl">'+loud('p'+key,syll)+styleSound(syll)+'</span></div>'
 }
 function openWords(k){
  popup(spokenLine('t22',tr(letterTitle,'I listen to the words and repeat','J’écoute les mots et je répète')),'<div class="wordsGrid6" dir="rtl">'+wordRows[k-1].map(row=>card(...row)).join('')+'</div>','wordsPanel6')
 }
 window.sixPairs=i=>'<div class="contrast6" dir="rtl">'+card(...wordRows[3][i])+card(...wordRows[3][i+3])+'</div>';
 window.sixGrid=k=>'<div class="wordsGrid6" dir="rtl">'+wordRows[k-1].map(row=>card(...row)).join('')+'</div>';
 window.openWords=openWords;
 function teacherLink(k){
  return '<button class="showWords6" type="button" data-openwords="'+k+'" aria-label="'+letterTitle+'">'+letterTitle+'</button>'
 }
 window.wordButton=teacherLink;
 document.addEventListener('click',e=>{
  let b=e.target.closest('[data-openwords]');
  if(b){openWords(+b.dataset.openwords);return}
  b=e.target.closest('[data-oral]');if(!b)return;
  if(!b.hasAttribute('data-clip'))stop();
  for(const card of dialog.querySelectorAll('[data-oral]'))card.setAttribute('aria-pressed',String(card===b))
 });
 dialog.addEventListener('close',()=>{
  if(!dialog.classList.contains('wordsPanel6'))return;
  stop();
  if(location.hash==='#words')location.replace('#p3-t1')
 });
 function fromLink(){
  if(location.hash!=='#words'){if(dialog.open&&dialog.classList.contains('wordsPanel6'))dialog.close();return}
  const k=pages.findIndex(s=>new URL(href(s)).pathname.replace(/index\.html$/,'')===location.pathname.replace(/index\.html$/,''));
  if(k>=0)openWords(4)
 }
 window.addEventListener('hashchange',fromLink);
 fromLink();

 function schedule(l){
  const units=[4];
  let body=units.map(k=>{
   const set=rows.filter(r=>r.l===k),r=set[0],p=pages[k-1];
   return '<section class="part80"><h3><span>الدرس '+k+' · '+r.lesson+'</span><b>'+names[k-1]+'</b></h3>'+
    set.map((a,i)=>'<div class="row80"><a class="start80" href="'+href(p)+'#p'+(i+1)+'-t1"><b>'+a.n+'</b><strong>'+a.part+'</strong></a><span>'+a.goal+'</span></div>').join('')+
    '<details><summary>معايير التحقّق وملفّات الدرس</summary>'+set.map((a,i)=>'<div class="proof80"><strong>الجزء '+a.n+'</strong><span>'+a.check+'</span></div>').join('')+
    '<div class="jump80"><a href="'+href(p)+'#p2-t1">المحادثة</a><a href="'+href(p)+'#words">أستمع إلى الكلمات وأردّد</a>'` + (staff ? String.raw`+(teacher?'<a href="'+href('docs/teacher4.pdf')+'" target="_blank" rel="noopener">دليل المعلّم</a>':'')` : '') + String.raw`+'<a href="'+href(k===1?'greetings/workbook.pdf':k===2?'introductions/docs/workbook.pdf':'docs/book'+k+'.pdf')+'" target="_blank" rel="noopener">كرّاسة المتعلّم</a></div></details></section>'
  }).join('');
  popup(l?'خريطة الدرس':'خريطة الوحدة الأولى','<p class="time80">يختار المعلّم موضع التوقّف والاستئناف بحسب مستوى المتعلّمين وعددهم وتقدّمهم.</p>'+body,'schedule80')
 }
 // Dotted main strokes run in pen order. The pupil supplies dots and vowel signs.
 const shorts=[
  ['بَ','M393 99 C404 139 424 176 400 194 C374 215 265 224 217 219 C155 215 124 189 147 127'],
  ['مَ','M298 194 C323 128 363 145 365 211 C340 210 305 199 276 191 C250 185 231 196 236 219 L254 309'],
  ['لَ','M345 43 C350 132 369 216 340 242 C288 288 158 283 213 160']
 ];
 const alifExamples=[
['ا','M268 46 C272 82 274 152 272 217'],
['ـا','M236 55 C238 99 239 141 243 194 C245 216 254 221 276 221 M335 221 C315 221 296 221 276 221'],
shorts[0],['بَا','M312 138 C314 157 331 196 318 208 C308 218 283 221 267 221 M227 55 C229 99 230 141 234 194 C236 216 245 221 267 221'],
shorts[1],['مَا','M281 207 C302 216 328 221 345 220 C351 193 334 145 317 148 C285 153 291 221 242 221 M202 55 C204 99 205 141 209 194 C210 216 220 221 242 221'],
shorts[2],['لَا','M305 50 C313 124 329 145 248 217 C264 220 308 217 323 213 C311 171 246 118 217 94'],
['بَاب','M420 138 C422 157 439 196 426 208 C416 218 391 221 375 221 M335 55 C337 99 338 141 342 194 C344 216 353 221 375 221 M272 127 C276 146 289 180 281 193 C271 209 211 221 173 221 C126 221 107 203 115 158'],
['مَامَا','M380 207 C401 216 428 221 444 220 C450 193 433 145 416 148 C385 153 390 221 341 221 M301 55 C303 99 304 141 308 194 C310 216 319 221 341 221 M182 207 C203 216 229 221 245 220 C252 193 235 145 217 148 C186 153 191 221 142 221 M103 55 C105 99 105 141 110 194 C111 216 121 221 142 221'],
['بِلَال','M445 138 C448 157 464 196 451 208 C441 218 416 221 400 221 M400 221 C367 221 367 207 364 160 C362 128 362 92 361 55 M361 55 C350 164 365 207 266 226 M249 94 C273 105 308 165 319 195 M185 56 C189 102 199 184 206 241 C209 283 90 330 90 239 C90 230 91 224 92 219'],
 ];
 function write(l){
  const langCode=document.querySelector('.languages [aria-pressed="true"],.modes [aria-pressed="true"]')?.getAttribute('lang')||document.querySelector('#prompt,.paperDetails')?.lang||'ar';
  const tr=(ar,en,fr)=>({ar,en,fr}[langCode]||ar);
  const examples=alifExamples;
  const hiddenLabel=tr('أُخْفِي الْمِثَالَ','Hide model','Masquer le modèle'),showLabel=tr('أُظْهِرُ الْمِثَالَ','Show model','Voir le modèle');
  const lead=tr('أَبْدَأُ مِنَ النُّقْطَةِ الْحَمْرَاءِ.','Start at the red dot.','Commence au point rouge.');
  const memory=tr('أَكْتُبُ مِنْ ذَاكِرَتِي.','Write from memory.','Écris de mémoire.');
  popup(tr('لَوْحَةُ الْكِتَابَةِ','Writing board','Ardoise'),'<div class="penUpper"><div class="ex80">'+examples.map(([w],i)=>'<button aria-pressed="'+(!i)+'" data-example="'+i+'">'+w+'</button>').join('')+'</div><span>'+lead+'</span></div><div class="boardHint"></div><canvas width="1080" height="660" aria-label="مساحة الكتابة بالقلم أو الإصبع"></canvas><div class="ink80"><button data-hide>'+hiddenLabel+'</button><button data-undo>'+tr('تَرَاجَعْ','Undo','Annuler')+'</button><button data-clear>'+tr('اِمْسَحْ','Clear','Effacer')+'</button><button data-x>'+tr('تَمَّ','Done','Terminé')+'</button></div>','writing80'+(l===4?' alifBoard':''));
  const canvas=dialog.querySelector('canvas'),g=canvas.getContext('2d'),q=s=>dialog.querySelector(s);
  let ex=0,hidden=false,ink=[],active=null;
  const history=examples.map(()=>[[],[]]);
  function boardTitle(){
   const extended=ex>7&&!hidden;
   q('.penUpper>span').innerHTML=spokenLine(hidden?'t44':'t43',hidden?memory:lead);
   q('.boardHint').innerHTML=extended?
    spokenLine('fix4',tr(trackText.fix4,'Do not join alif to the next letter.','Ne relie pas l’alif à la lettre suivante.'))+
    spokenLine('fix3',tr(trackText.fix3,'Underline each alif.','Souligne chaque alif.'))+
    loud('noun'+[2,4,6][ex-8],examples[ex][0]):'';
   q('.boardHint').hidden=!extended
  }
  g.scale(2,2);g.lineWidth=1;g.lineCap='round';g.lineJoin='round';
  function draw(){
   g.clearRect(0,0,540,330);
   for(const y of [47,121,221,292]){
    g.lineWidth=y===221?1.7:1;g.strokeStyle=y===221?'#89a0bf':'#d4deed';g.setLineDash(y===121?[5,6]:[]);
    g.beginPath();g.moveTo(0,y);g.lineTo(540,y);g.stroke()
   }
   if(!hidden){
    const p=examples[ex][1],start=p.match(/M(\d+) (\d+)/);
    g.strokeStyle='#8799b2';g.setLineDash([.1,10]);g.lineWidth=5;g.stroke(new Path2D(p));g.fillStyle='#dc2c45';
    g.beginPath();g.arc(+start[1],+start[2],6.7,0,Math.PI*2);g.fill()
   }
   g.setLineDash([]);g.strokeStyle='#41329c';g.lineWidth=7;
   for(const line of ink){g.beginPath();g.moveTo(...line[0]);for(const p of line)g.lineTo(...p);g.stroke()}
   q('[data-undo]').disabled=q('[data-clear]').disabled=!ink.length
  }
  function point(e){const rect=canvas.getBoundingClientRect();return [(e.clientX-rect.left)*540/rect.width,(e.clientY-rect.top)*330/rect.height]}
  canvas.onpointerdown=e=>{
   if(active!==null||e.button!==0)return;
   canvas.setPointerCapture(e.pointerId);active=e.pointerId;const [x,y]=point(e);ink.push([[x,y],[x+.1,y]]);draw()
  };
  canvas.onpointermove=e=>{if(active===e.pointerId){ink.at(-1).push(point(e));draw()}};
  canvas.onlostpointercapture=canvas.onpointercancel=canvas.onpointerup=e=>{if(active===e.pointerId)active=null};
  function select(j){
   active=null;ex=j;ink=history[j][0];hidden=false;
   dialog.querySelectorAll('[data-example]').forEach((b,i)=>b.setAttribute('aria-pressed',String(j===i)));
   q('.ex80').style.visibility='visible';boardTitle();q('[data-hide]').textContent=hiddenLabel;draw()
  }
  dialog.querySelectorAll('[data-example]').forEach((b,i)=>b.onclick=()=>select(i));
  q('[data-hide]').onclick=()=>{
   hidden=!hidden;q('.ex80').style.visibility=hidden?'hidden':'visible';
   active=null;boardTitle();
   q('[data-hide]').textContent=hidden?showLabel:hiddenLabel;
   ink=history[ex][Number(hidden)];
   draw()
  };
  q('[data-undo]').onclick=()=>{ink.pop();draw()};
  q('[data-clear]').onclick=()=>{ink.length=0;draw()};
  select(0)
 }
 document.addEventListener('click',e=>{
  const b=e.target.closest('[data-schedule],[data-pen],[data-clip]');
  if(!b)return;
  if(b.hasAttribute('data-clip'))return;
  if(b.hasAttribute('data-schedule'))return schedule(Number(b.dataset.schedule));
  write(Number(b.dataset.pen))
 })
})();
`;
}
// The route already applied the original shared M172 edits.
export const activityEdits = [
  [String.raw`   if(id!==null||e.button>0)return;`,
   String.raw`   if(id!==null||e.button>0||canvas.getAttribute('aria-disabled')==='true')return;`],
  [String.raw`  if(i!==mem.rpTarget){wrong(el,tr('اِسْتَمِعْ إِلَى الِاسْمِ مَرَّةً أُخْرَى.','Listen to the name again.','Écoute encore le prénom.'));return}`,
   String.raw`  if(i!==mem.rpTarget){wrong(el,tr(personal[act.kind==='mission'?1:0].sex?trackText.t11:trackText.fix1,'Listen to the name again.','Écoute encore le prénom.'));return}`],
  [String.raw` mem.rpHelp=false;`,
   String.raw` mem.rpHelp=false;delete mem.trySupport;`],
  [String.raw`function maybeCue(){
`,
   String.raw`function maybeCue(){
 if(!done&&!mem.attempted)return "";
`],
  [String.raw`function clipButton(key,text,lead=false){return '<button class="clipBtn'+(lead?' clipLead':'')+'" type="button" aria-label="'+(lead?text:tr('سماع ','Listen to ','Écouter ')+text)+'" data-clip="'+key+'"><svg viewBox="0 0 24 24" width="24" height="24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><path d="M11 4 5 9H2v6h3l6 5Z M15 9q3 3 0 6 M18 5q7 7 0 14"/></svg>'+(lead?'<span>'+text+'</span>':'')+'</button>'}`,
   String.raw`function clipButton(key,text,lead=false){if(!A)return loud({welcome:'r6',bye:'r7',marhabankum:'r11'}[key],text);return '<button class="clipBtn'+(lead?' clipLead':'')+'" type="button" aria-label="'+(lead?text:tr('سماع ','Listen to ','Écouter ')+text)+'" data-clip="'+key+'"><svg viewBox="0 0 24 24" width="24" height="24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><path d="M11 4 5 9H2v6h3l6 5Z M15 9q3 3 0 6 M18 5q7 7 0 14"/></svg>'+(lead?'<span>'+text+'</span>':'')+'</button>'}`],
  [String.raw` case 'listen':return dyad(scene(),(mem.shown?'<div class="transcript">'+dialog.map((s,i)=>'<p><b>'+speakers[i]+'</b> '+s+'</p>').join('')+'</div>':btn('cue',icon('eye',21)+tr('أَرَى الْحِوَارَ','Show dialogue','Voir le dialogue'),'small reveal'))+say(tr('اِسْتَمَعْتُ','I listened','J’ai écouté'),'tick'));`,
   String.raw` case 'listen':return dyad(scene(),listenPanel4());`],
  [String.raw` case 'complete':return dyad(portrait(A?1:r,'large',false),line(A?ask[1]:whoQ[r])+(mem.help||done?line(A?dialog[1]:intro[r],'assembled'):line(A?'…':intro[r].split(' ')[0]+' …','unfinished'))+flex((done||mem.help?'':hint(''))+say()));`,
   String.raw` case 'complete':return dyad(portrait(A?1:r,'large',false),line(A?ask[1]:whoQ[r])+(mem.help||done?line(A?dialog[1]:intro[r],'assembled'):line(A?'…':intro[r].split(' ')[0]+' …','unfinished'))+flex((done||mem.help?'':supportAfterTry(''))+say()));`],
  [String.raw` case 'closeWord':return dyad(imgs('door','باب','jumbo'),flex(done?green('بَابْ'):'بَا'+'<span class="spot pending">…</span>','bigExtract')+flex(['بَ','بْ'].map((s,i)=>choice(i,s)).join(''),'options'));`,
   String.raw` case 'closeWord':return dyad(imgs('door','باب','jumbo'),flex(mem.reading?green('بَابْ'):'بَا'+'<span class="spot pending">…</span>','bigExtract')+(mem.reading?readIt():flex(['بَ','بْ'].map((s,i)=>choice(i,s)).join(''),'options')));`],
  [String.raw`function handle(a,i,el){
`,
   String.raw`function handle(a,i,el){
 if(a==='dialogueText'&&act?.kind==='listen'&&done){
  mem.shown=!mem.shown;render();$('#work [data-do="dialogueText"]')?.focus({preventScroll:true});return
 }
 if(!act||done)return;
 if(needsAudio()&&!mem.heard&&['alifPick','pick','fpPick','alifStep'].includes(a))return;
 if(a==='readFirst'||a==='alifPick'||a==='pick'||a==='said'||a==='rolePick'||a==='alifStep'||a==='tile')delete mem.wrongId;
 if(a==='said'&&['whereA','orderA','closeWord'].includes(act.kind)&&!mem.reading)return;
 if(a==='said'&&['guestListen','joinA'].includes(act.kind)&&!mem.selected)return;
 if(a==='pick'&&act.kind==='picturePick'&&!mem.readFirst)return;
`],
  [String.raw`  if(i!==correct())return wrong(el);mem.picked=i;right();break;`,
   String.raw`  if(i!==correct())return wrong(el);
  mem.picked=i;
  if(act.kind==='closeWord'){mem.reading=true;render();return}
  right();break;`],
];
