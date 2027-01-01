// The approved Arabic cue sheet is independent of the UI language.
export const studioStyle = String.raw`/* Arabic instructional speech and local-only practice in the fourth lesson. */
button.loud4, .studio80 button.loud4 {
 --side:clamp(40px,5.4dvh,50px);
 flex:none; position:relative; display:inline-grid; place-items:center;
 box-sizing:border-box; width:var(--side); height:var(--side); min-width:0; min-height:0; margin:0 5px;
 border:1px solid #c3bce3; border-radius:50%; padding:6px; background:#f6f4ff;
 color:#5238a7; box-shadow:0 2px #d1caeb; line-height:1; vertical-align:middle;
}
button.loud4 svg{width:70%;height:auto;min-width:19px}
#prompt .loud4{--side:clamp(45px,5.6dvh,56px);color:#fff;background:#5639bf;border-color:#5639bf;box-shadow:0 3px #392487}
button.loud4:hover,.studio80 button.loud4:hover{background:#e9e3ff}
#prompt button.loud4:hover{background:#4829a5}
button.loud4[aria-pressed=true],#prompt button.loud4[aria-pressed=true],.studio80 button.loud4[aria-pressed=true]{background:#087a68;color:#fff;border-color:#086757;box-shadow:0 2px #00594c}
button.loud4[aria-pressed=true] svg{visibility:hidden}
button.loud4[aria-pressed=true]::after{position:absolute;content:"";background:currentColor;inset:33%;border-radius:2px}
button.loud4 small, .studio80 button.loud4 small{position:absolute;inset:auto -5px -4px auto;background:#fff;color:#34207c;border:1px solid #beb0f0;border-radius:6px;padding:1px 3px;font:800 10px/1.1 var(--ui)}
.spokenLine,.audioRow4,.listening4,.checked4,.voicedOption4,.boardHint,.wordToggle4{display:flex;flex-wrap:wrap;align-items:center;justify-content:center;gap:8px}
.spokenLine{display:inline-flex;flex-wrap:nowrap;max-width:100%;vertical-align:middle}
.spokenLine>span{min-width:0;text-wrap:balance}
#prompt,.task,#work{min-width:0;max-width:100%}
#prompt{display:flex;flex-wrap:wrap;gap:7px 17px;justify-content:center}
#prompt .spokenLine{text-align:start;line-height:1.45}
#prompt .spokenLine[dir=ltr]{font:750 clamp(17px,2.6dvh,26px)/1.4 var(--ui)}
#feedback .spokenLine[dir=ltr],.audioRow4 .spokenLine[dir=ltr],.listening4[lang=en],.listening4[lang=fr],.studio80 .penUpper .spokenLine[dir=ltr] span{font:700 16px/1.45 var(--ui)}
.wordToggle4{gap:4px!important}
#work .audioRow4,#work .listening4,.rpTools>.spokenLine,.boardHint,.dialog4{color:#3a426c;font:700 clamp(19px,2.7dvh,25px)/1.5 var(--n)}
.audioRow4,.listening4,.boardHint{gap:9px 17px;margin:8px auto}
.listening4{width:fit-content;padding:7px 11px;background:#fff;border:1px solid #dbe2ed;border-radius:19px;margin-bottom:17px}
[data-delivered]{font:700 .88em/1.5 var(--n);background:#e8f5f1;padding:5px 12px;color:#106257}
#work .listenParts4{max-width:100%;gap:7px 14px;padding:7px 13px}
.parts4{display:inline-flex;align-items:center;gap:10px;direction:rtl;flex-wrap:nowrap}
.parts4 .loud4{--side:44px;margin:0;padding:7px;position:relative}
.parts4 button.loud4[aria-pressed=false][data-heard]{background:#ebfaf5;color:#056956;border-color:#76c6b1;box-shadow:0 2px #8cd2c1}
.parts4 .loud4 b{position:absolute;right:-4px;top:-3px;border:1.5px solid white;font:800 12px/17px var(--ui);color:white;background:#583bb8;min-width:19px;border-radius:20px}
.parts4 [data-heard] b{background:#07785e}
.parts4 [data-heard]:before{content:"";position:absolute;bottom:-2px;left:0;width:8px;height:4px;border:solid #08745d;border-width:0 0 2px 2px;transform:rotate(-45deg)}
.parts4 .loud4:focus-visible{outline:3px solid #ba700d;outline-offset:3px}
@media(max-width:520px){#work .listenParts4{padding:6px 9px;gap:5px 10px}#work .listenParts4 [data-delivered]{padding:4px 7px;font-size:14px}}
@media(max-height:520px){.parts4 .loud4{--side:38px}#work .listenParts4{padding:3px 10px;margin:1px auto 6px}}
.checked4{font-size:.83em;color:#007263;gap:4px}
#work [data-waiting]:disabled{opacity:.63;cursor:default;box-shadow:none}
.voicedOption4{flex-wrap:nowrap;gap:4px;max-width:100%;min-width:0}
.voicedOption4 .option,.voicedOption4 .piece{min-width:0}
#work .dialog4{display:grid;gap:clamp(8px,1.7dvh,16px);justify-items:center;max-width:100%;width:100%}
.dialogueTurns4{display:grid;grid-template-columns:1fr 1fr;gap:9px;width:min(100%,334px)}
.dialog4[dir=ltr]{font:700 clamp(15px,2dvh,19px)/1.4 var(--ui)}
.dialog4 [data-voice]:has(>span){display:flex;align-items:center;justify-content:center;gap:8px;min-height:44px;height:auto;width:100%;margin:0;padding:6px 10px;border-radius:14px}
.dialog4 [data-voice]:has(>span) svg{width:21px}
.dialog4 [data-voice=dialogue]:has(>span){background:#5639bf;color:white;border-color:#49329b;box-shadow:0 3px #392487;width:fit-content;min-width:min(265px,100%);padding-inline:18px}
.dialog4 [data-voice=dialogue]:not([aria-pressed=true]):hover{background:#4829a5}
.dialog4 [data-voice][aria-pressed=true]:has(>span){background:#087a68;color:white;border-color:#086757;box-shadow:0 2px #00594c}
.dialog4 [data-voice][aria-pressed=true]:has(>span) svg{display:none}
.dialog4 [data-voice][aria-pressed=true]:has(>span)::after{position:static;order:-1;width:14px;height:14px;margin:0 3.5px}
.dialog4 .transcript{font-family:var(--n);font-size:clamp(19px,min(2.1vw,3.1dvh),30px);line-height:1.56;color:var(--ink);padding:8px 12px}
.dialog4 .transcript p{display:flex;align-items:center;gap:.35em}
.dialog4 .transcript .loud4{margin:0;--side:clamp(36px,5dvh,44px)}
.dialog4[dir=ltr] :is(.spoken,.small){font:700 16px/1.4 var(--ui)}
@media(max-width:720px),(max-aspect-ratio:4/5){
 #work.listen .duo{gap:1.3dvh}
 #work.listen .duo .scene{max-height:min(22dvh,50vw)}
 #work.listen .duo:has(.transcript) .scene{max-height:14dvh}
 .dialog4 .transcript{font-size:clamp(17px,4.8vw,23px);width:100%}
 .dialog4 .transcript p+p{padding-top:3px;margin-top:3px}
 .dialogueTurns4{gap:8px}
 #work .dialog4{gap:9px}
 .dialog4 [data-voice]:has(>span){padding:5px;gap:5px}
}
@media(max-height:650px) and (orientation:portrait){
 #work.listen .duo:has(.transcript) .scene{display:none}
 #work.listen .duo .scene{max-height:14dvh}
}
@media(max-height:560px) and (orientation:landscape){
 #work .dialog4{gap:6px;font-size:16px}
 .dialogueTurns4{gap:5px}
 .dialog4 [data-voice]:has(>span){padding-block:1px;min-height:32px}
 .dialog4 .transcript{padding:4px;border-radius:10px;font-size:16px}
 .dialog4 .transcript p+p{margin:0;padding:0}
 .dialog4 .transcript .loud4{--side:31px}
}
.rpTools:has([data-support]) [data-support],.firstTry4{font:700 clamp(17px,2.4dvh,22px)/1.5 var(--n)}
#work .m176-response{margin:4px auto 7px}
#work .m176-response~.rpTools{margin:0}
#work.complete .stack{gap:8px}
#work.complete .unfinished{display:block!important}
#work.warm .duo>.stack,#work.guestListen .duo>.stack,#work.complete .duo>.stack{column-gap:7px}
#work [data-badge]{min-width:0;width:min(340px,84vw);padding:6px 12px;text-align:center;background:#fff;border:2px solid #9c8bdd;border-radius:14px;font:700 29px/1.5 var(--n);user-select:text;-webkit-user-select:text}
#work .writingParts{font:700 19px/1.5 var(--n);color:#525479}
#work .slate4{width:min(410px,89vw);margin:auto;gap:6px}
#work .slate4 canvas{touch-action:none;display:block;box-sizing:border-box;background:white;width:100%;height:auto;border:2px solid #a6b5d3;border-radius:17px}
#work .slate4 canvas[aria-disabled=true]{background:#e8eef7}
#work .slate4 .fpTools{gap:9px;justify-content:center}
#work .slate4 .fpTools button{font:700 18px/1.4 var(--n);min-height:36px;background:#f6f2ff;border:1px solid #d8d0ec;padding:4px 14px}
#work .slate4 .fpTools button:disabled{opacity:.6}
#work.dictA .aRecall,#work.liftA .liftResult{gap:7px}
#work .aRecall .plainRead,#work .liftResult .aClean{font-size:clamp(44px,7dvh,71px)}
.studio80.alifBoard .ex80{display:flex;flex-wrap:wrap;gap:6px;width:100%;justify-content:center}
.studio80.alifBoard .ex80 button{min-width:44px;min-height:40px;width:auto;padding:3px 10px;font-size:24px}
.studio80 .boardHint{font-size:19px;margin-block:3px 9px}
.studio80 .soundError{padding:7px 12px;color:#963615}
.card6 .loud4,.studio80 .card6 button.loud4{--side:39px;margin-inline:2px 7px}
.card6>b,.card6>.part6{white-space:nowrap}
#work .contrast6{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));width:min(700px,96%)}
#work .contrast6 .card6{width:100%}
#work .contrast6 .card6 img{max-width:min(30vw,180px)}
#work .wordsGrid6 .card6,.studio80 .wordsGrid6 .card6{min-width:0}
#work .wordsGrid6 .card6{padding:6px 14px}
#work .wordsGrid6 .card6 img{max-height:12dvh}
#work .wordsGrid6 .card6 .loud4{--side:37px}
#work .rpWrap:has(.m176-response){flex-wrap:wrap}
#work .rpTools:has(.m176-response){min-width:0}
@media(max-width:690px){
 .board .topic{flex-wrap:wrap;gap:6px}
 .board .topic .wordToggle4{width:100%;order:4}
 .wordToggle4 .showWords6{margin-inline:0}
 #work .wordsGrid6,.studio80 .wordsGrid6{grid-template-columns:repeat(2,minmax(0,1fr));width:min(100%,580px)}
 #work .wordsGrid6 .card6,.studio80 .wordsGrid6 .card6{font-size:22px;gap:4px;padding:8px 4px}
 .studio80 .wordsGrid6 .card6 img{height:min(22vw,90px)}
 #work .wordsGrid6 .card6 img{max-height:min(17vw,80px)}
 #work .contrast6 .card6{font-size:clamp(22px,6.3vw,29px)}
 #work .contrast6 .card6 img{height:min(27vw,135px)}
 #work .card6 .loud4,.studio80 .card6 button.loud4{--side:36px}
 #work .voicedOption4{min-width:0;max-width:100%}
 #work .options:has(.voicedOption4){flex-wrap:wrap}
 #work.gap .voicedOption4 .option{width:min(31vw,125px);padding-inline:7px}
 #work .sentences .voicedOption4 .piece{font-size:clamp(20px,6vw,27px);width:min(72vw,320px);min-width:0}
 #work .voicedOption4 .loud4{margin-inline:0 4px}
 #work.culture .voicedOption4 .option{width:min(75vw,315px);font-size:clamp(19px,5.2vw,24px)}
 .task:has(.m176-response) .duo>.portrait.large,.task:has(.m176-response) .duo>.portrait.large img{width:min(42vw,18dvh);height:auto}
 .studio80.alifBoard .ex80 button{padding:2px 5px;font-size:21px}
 #work .audioRow4,#work .listening4{margin:6px auto 10px}
 #work .rpTools{max-width:100%}
}
@media(max-height:550px) and (orientation:landscape){
 #work .rpWrap:has(.m176-response){flex-wrap:wrap;gap:10px}
 #work .rpWrap:has(.m176-response)>.m176-response{width:min(45vw,330px)}
 #work .rpWrap:has(.m176-response)>.rpTools{flex-direction:row;max-width:100%}
}
`;
const tools = String.raw`'use strict';
let flipRead=false;
const nameRead4=['noun6','r12','r13'];
const wordRead4=word=>['noun2','noun4','noun6'][vocab.indexOf(word)];
const modelLabel4=()=>tr('النَّمُوذَجُ','Model','Modèle');
function supportAfterTry(){
 return mem.trySupport?hint(''):'<button type="button" class="textBtn firstTry4" data-support="tried">'+tr('حَاوَلْتُ','I tried','J’ai essayé')+'</button>'
}
function supportChoice(code,label){
 return '<button type="button" data-support="'+code+'" class="small help">'+icon('hint',19)+label+'</button>'
}
function practiceCanvas(container){
 const tools='<div class="fpWrite slate4"><canvas data-dict data-fp-ink width="800" height="420" aria-label="'+tr('مَسَاحَةُ الْكِتَابَةِ','Writing area','Ardoise')+'"></canvas><div class="fpTools"><button type="button" data-ink-undo>'+tr('تَرَاجُعٌ','Undo','Annuler')+'</button><button type="button" data-fp-reset>'+tr('أَمْسَحُ','Clear','Effacer')+'</button></div></div>';
 container.insertAdjacentHTML('beforebegin',tools);
 const canvas=$('[data-dict]');
 if(act.kind==='dictA'&&mem.step===1&&!mem.heard)canvas.setAttribute('aria-disabled','true');
 lessonPen.connect(mem,render,done,tr);
 $('[data-ink-undo]').disabled=done;
 $('[data-ink-undo]').onclick=()=>{if(!done&&mem.strokes?.length){mem.strokes.pop();render()}}
}
function annotateTurn(){
 const parent=$('.rpTools');if(!parent)return;
 const step=mem.rpStep||0;
 const turn=roleModel()[step];
 if(turn.action==='roleCopy'){
  parent.insertAdjacentHTML('beforebegin','<input type="text" dir="auto" data-badge maxlength="36" autocomplete="off" autocorrect="off" spellcheck="false" placeholder="'+tr('الشَّارَةُ','Badge','Badge')+'" aria-label="'+tr('الِاسْمُ عَلَى الشَّارَةِ','Name on the badge','Prénom sur le badge')+'">');
  return
 }
 if(act.kind==='circle'){
  if(step===1)$('.rpLine').insertAdjacentHTML('afterbegin',loud('m5',trackText.m5));
  return
 }
 if(act.kind==='pair'){
  const help=$('.rpTools .rpLine');
  if(help)help.insertAdjacentHTML('afterbegin',loud([['q2','m24','w4'],['q1','m13','w3']][r][step],help.textContent));
  return
 }
 if(turn.label?.[1]!=='chat'||$('.rpHandOff'))return;
 const v=mem.rpTarget;
 const pos=step-(mem.prepare?2:0);
 const key=['r9','r10',v===1?'r4':'r3',nameRead4[v],v===1?'r2':'r1','r5',['m13','m24','m73'][v],null,null,null,['w1','w2','w5'][v],'r7','r8'][pos];
 if(!key)return;
 const model=mem.trySupport?spokenLine(key,modelLabel4(),'data-model'):supportChoice('role',tr('حَاوَلْتُ، أَسْمَعُ النَّمُوذَجَ','I tried · Model','J’ai essayé · Modèle'));
 parent.insertAdjacentHTML('afterbegin',model);
}
// One manual channel for the complete recording and the four dialogue turns.
function lineSpeaker4(i){
 return i%2?tr('سَامِي','Sami','Sami'):tr('الضَّيْفِ','Guest','Invité')
}
function listenPanel4(){
 const shown=done&&mem.shown;
 const turn=i=>(i+1)+' · '+(i%2?tr('سَامِي','Sami','Sami'):tr('الضَّيْفُ','Guest','Invité'));
 const button=(id,label,accessible=label)=>loud(id,accessible,'data-model').replace('</button>','<span>'+safe(label)+'</span></button>');
 const full=button('dialogue',tr('الْحِوَارُ الْكَامِلُ','Full dialogue','Dialogue complet'),tr('الْحِوَارِ الْكَامِلِ','Full dialogue','Dialogue complet'));
 const parts=shown?
  '<div class="transcript" dir="rtl" lang="ar">'+dialog.map((line,i)=>'<p>'+loud('d'+(i+1),turn(i),'data-model')+'<span><b>'+speakers[i]+'</b> '+line+'</span></p>').join('')+'</div>':
  '<div class="dialogueTurns4">'+dialog.map((_,i)=>button('d'+(i+1),turn(i))).join('')+'</div>';
 const control=done?btn('dialogueText',icon('eye',19)+(shown?tr('أُخْفِي الْحِوَارَ','Hide text','Masquer le texte'):tr('أَرَى الْحِوَارَ','Show text','Voir le texte')),'small reveal','','aria-expanded="'+!!shown+'"'):
  say(tr('اِسْتَمَعْتُ','I listened','J’ai écouté'),'tick');
 return '<div class="dialog4" dir="'+(lang?'ltr':'rtl')+'" lang="'+locale[lang]+'">'+full+parts+control+'</div>'
}
function decorateStage(){
 const work=$('#work'),kind=act.kind;
 const first=(sel,html)=>work.querySelector(sel)?.insertAdjacentHTML('afterbegin',html);
 const last=(sel,html)=>work.querySelector(sel)?.insertAdjacentHTML('beforeend',html);
 const model=(id,label=modelLabel4())=>spokenLine(id,label,'data-model');
 const row=html=>work.insertAdjacentHTML('beforeend','<div class="audioRow4">'+html+'</div>');
 const options=(sel,ids)=>{
  work.querySelectorAll(sel).forEach((el,i)=>{
   const box=document.createElement('div');box.className='voicedOption4';
   el.before(box);box.innerHTML=loud(ids[i],el.textContent);box.append(el)
  })
 };
 if(mem.wrongId&&!done)feedback(retryPrompt(mem.wrongId),false);
 if(['discover','contrast','lex'].includes(kind)){
  const toggle=$('.showWords6');
  if(toggle&&!$('.topic [data-voice]')){
   const wrap=document.createElement('div');wrap.className='wordToggle4';toggle.before(wrap);
   wrap.innerHTML=loud('t22',toggle.textContent);wrap.append(toggle)
  }
 }
 switch(kind){
 case 'warm':
  if(mem.help||done){
   if(act.id==='1')row(model('r1',tr('السُّؤَالُ','Question','Question'))+model('r5',tr('الْجَوَابُ','Answer','Réponse')));
   else row(model('m'+(r+1))+model(nameRead4[r],tr('الِاسْمُ','Name','Prénom')))
  }
  break;
 case 'peoplePick':
  if(act.id==='4'&&(mem.attempted||done))row(model(r?'d4':'d2',tr('كَلَامُ سَامِي','Sami’s line','Réplique de Sami')));
  if(act.id==='5'&&!mem.attempted&&!done){
   work.querySelectorAll('img').forEach((img,i)=>img.alt=tr('صُورَةٌ ','Picture ','Photo ')+(i+1))
  }
  break;
 case 'echoLine':first('.speechSample',loud('d'+(r+1),lineSpeaker4(r),'data-model'));break;
 case 'repeatQ':first('.speechSample',loud(r?'m24':'m13',tr('التَّقْدِيمُ','Introduction','Présentation')));break;
 case 'gap':{
  const demonstrative=act.id==='2';
  options('[data-do="pick"]',demonstrative?['c1','c2']:['c3','c4']);
  first('.speechSample',loud(demonstrative?nameRead4[1-r]:'m'+(r+1),tr(demonstrative?'الِاسْمُ':'التَّقْدِيمُ',demonstrative?'Name':'Introduction',demonstrative?'Prénom':'Présentation')));
  if(done||mem.attempted)row(model(demonstrative?['m2','m1'][r]:['m3','m4'][r]));
  break
 }
 case 'complete':
  first('.lineQ',loud(r?'q2':'q1',whoQ[r]));
  if(!mem.help&&!done)work.querySelectorAll('img').forEach(img=>img.alt=tr('الزَّمِيلُ','Friend','Camarade'));
  else first('.assembled',loud('m'+(r+1),intro[r]));
  break;
 case 'guestListen':
  if(mem.selected&&(mem.help||done))row(model(['w4','w3','fix2','w4'][r]));
  if(!mem.selected&&!mem.attempted)work.querySelectorAll('[data-do="alifPick"]').forEach((el,i)=>{
    el.setAttribute('aria-label',tr('صُورَةٌ ','Picture ','Photo ')+(i+1));el.querySelector('img').alt=''
  });
  break;
 case 'sequence':
  options('[data-do="tile"]',['w1','m1','q1']);
  if(done)work.querySelectorAll('.spot').forEach((spot,i)=>spot.insertAdjacentHTML('afterbegin',loud(['q1','m1','w1'][i],spot.textContent)));
  break;
 case 'pair':case 'mission':case 'reverse':case 'circle':case 'badge':if(!done)annotateTurn();break;
 case 'discover':
  work.querySelectorAll('.bigExtract>div').forEach((el,i)=>el.insertAdjacentHTML('afterbegin',loud(i?'p6':'noun6',el.textContent)));break;
 case 'contrast':first('.stack',window.sixPairs(r));work.querySelector('.bigExtract')?.remove();work.querySelector('.aWordRead')?.remove();break;
 case 'orderA':
  if(mem.reading||done)row(partButtons4('order'+(r+1)));
  break;
 case 'joinA':if(done){
   const keys=[['p3','p4'],['p5','p6'],['p1','p2']][r];
   row(keys.map(id=>model(id,trackText[id])).join(''))
  }break;
 case 'paint':if(done&&r!==1)row(model(wordRead4(paintWords[r])));break;
 case 'whereA':case 'countLong':case 'breakWord':
  if(done)row(model(wordRead4(act.cues[r])));break;
 case 'closeWord':if(done)row(model('p1',trackText.p1)+model('p2',trackText.p2)+model('noun2','بَابْ'));break;
 case 'form':
  first('.building','<span class="writingParts">'+tr('بِطَاقَاتُ الرَّسْمِ','Written parts','Éléments écrits')+'</span>');
  if(done)row((r<2?model(r?'p4':'p2',r?'مَا':'بَا'):'')+model(wordRead4(vocab[r]),vocab[r]));break;
 case 'picturePick':
  if(done)row(model(wordRead4(vocab[r])));
  else if(mem.readFirst&&mem.attempted)row(supportChoice('distractor',mem.support?tr('الصُّوَرُ الثَّلَاثُ','All three pictures','Les trois images'):tr('صُورَتَانِ','Two pictures','Deux images')));
  break;
 case 'interiorLong':if(done)row(model(['p6','p4','p2'][r],tr('الْمَدُّ','Long vowel','Voyelle longue'))+model(wordRead4(act.cues[r])));break;
 case 'readOwn':if(done)row(model(wordRead4(act.cues[r])));break;
 case 'liftA':if(mem.selected){first('.aClean',loud('noun2',trackText.noun2));practiceCanvas(work.querySelector('[data-do="said"]'))}break;
 case 'dictA':if(mem.step)practiceCanvas(work.querySelector('[data-do="alifStep"],[data-do="noteDone"]'));break;
 case 'check':first('.selfQ',loud('e'+(r+1),checkItems[r]));break;
 case 'culture':options('[data-do="pick"]',['v1','v2']);break;
 case 'lex':if(r!==1)work.querySelectorAll('.cardLex .lineQ').forEach((el,i)=>el.insertAdjacentHTML('afterbegin',loud((r?['m2','m6']:['m13','m24'])[i],el.textContent)));break
 }
 audioGate()
}
document.addEventListener('click',e=>{
 const support=e.target.closest('[data-support]')?.dataset.support;
 if(!support||done)return;
 if(support==='distractor'){mem.support=!mem.support;mem.assisted=true}
 else{mem.trySupport=true;if(support==='role')mem.assisted=true}
 render()
});
`;
export function studioScript(staff, cues) {
  const player = String.raw`'use strict';
// A single channel for requested Arabic speech. A finished sequence may count
// as material heard; an instruction, a failed request and a stopped clip cannot.
const speakIcon='<svg viewBox="0 0 24 24" width="23" height="23" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M11 4 5 9H2v6h3l6 5Z M15 9q3 3 0 6 M18 5q7 7 0 14"/></svg>';
function loud(id,label='',flags=''){
 if(!id||(!trackText[id]&&!trackSequence[id]&&!['s1','s2'].includes(id)))throw Error('Unknown track '+id);
 const name=tr('سَمَاعُ ','Listen in Arabic · ','Écouter en arabe · ')+(label||tr('التَّعْلِيمَةِ','Instruction','Consigne'));
 return '<button class="loud4" type="button" data-voice="'+id+'" '+flags+' title="'+safe(name)+'" aria-label="'+safe(name)+'" aria-pressed="false">'+speakIcon+(lang?'<small aria-hidden="true">AR</small>':'')+'</button>'
}
function spokenLine(id,text,flags=''){
 return '<span class="spokenLine" lang="'+locale[lang]+'" dir="'+(lang?'ltr':'rtl')+'">'+loud(id,text,flags)+'<span>'+text+'</span></span>'
}
function spokenPrompt(){
 const code=lang; let arText;
 try{lang=0;arText=promptText()}finally{lang=code}
 const text=promptText();
 if(act.kind==='peoplePick'&&act.id==='5'){
  return spokenLine('t4',tr(trackText.t4,'Listen to your teacher.','Écoute ton professeur.'))+' '+spokenLine('q5',tr(trackText.q5,'Who is Sami talking about?','De qui parle Sami ?'))
 }
 if(done&&act.kind==='badge')return text;
 const id=Object.keys(trackText).find(key=>/^[tq]/.test(key)&&trackText[key]===arText);
 if(!id)throw Error('Unmapped prompt '+arText+' in '+act.kind);
 const spoken=({
  t10:['Listen, then choose the matching picture.','Écoute, puis choisis la bonne image.'],
  t24:['Listen. Point to what you heard.','Écoute. Montre ce que tu as entendu.'],
  t25:['Listen. Point to the syllable you hear.','Écoute. Montre la syllabe que tu entends.'],
  t26:['Listen to your teacher, then put the syllables in the order you heard.','Écoute ton professeur, puis remets les syllabes dans l’ordre entendu.'],
  t49:['Compare your handwriting with the model.','Compare ton écriture au modèle.']
 })[id];
 return spokenLine(id,spoken?tr(trackAlternates[id],...spoken):text)
}
function retryPrompt(id){
 const translations={
  t3:['Try again.','Essaie encore.'],t11:['Listen to the name again.','Écoute encore le prénom.'],
  t45:['Look at the first bāʾ and the alif.','Observe le premier bāʾ et l’alif.']
 };
 return spokenLine(id,tr(trackText[id],...translations[id==='fix1'?'t11':id]))
}
function needsAudio(){
 if(!act||done)return '';
 switch(act.kind){
 case 'peoplePick':return act.id==='5'?['s1','s2','s2','s1'][r]:'';
 case 'hearWelcome':return ['w1','w2'][r];
 case 'guestListen':return mem.selected?'':['m24','m13','m73','m24'][r];
 case 'length':return ['p2','p3','p6','p1','p4','p5'][r];
 case 'orderA':return mem.reading?'':'order'+(r+1);
 case 'readOwn':return r===3?'noun2':'';
 case 'dictA':return mem.step===1?'noun2':'';
 default:return ''
 }
}
function partButtons4(sequence){
 const title=tr('الْمَقَاطِعُ','Syllables','Syllabes');
 const controls=trackSequence[sequence].map((clip,i)=>{
  const name=tr('الْمَقْطَعِ ','Syllable ','Syllabe ')+(i+1);
  const flags='data-part="'+i+'" data-sequence="'+sequence+'"'+(mem.listened4?.[i]?' data-heard':'');
  return loud(clip,name,flags).replace(/<small[^>]*>AR<\/small>/,'').replace('</button>','<b aria-hidden="true">'+(i+1)+'</b></button>');
 }).join('');
 return '<div dir="rtl" role="group" class="parts4" aria-label="'+title+'">'+controls+'</div>'
}
function heardPart4(button){
 const group=button.dataset.sequence, index=Number(button.dataset.part);
 if(group!==needsAudio()||trackSequence[group]?.[index]!==button.dataset.voice)return;
 const listened=mem.listened4??={};
 listened[index]=true;
 button.setAttribute('data-heard','');
 if(trackSequence[group].every((_,i)=>listened[i]))confirmHearing('clip')
}
function audioGate(){
 const id=needsAudio();if(!id)return;
 const work=$('#work');
 const s=tr('الْمَسْمُوعُ','Listening','Écoute');
 const played=tr('تَمَّ السَّمَاعُ','Heard','Écouté');
` + (staff ? String.raw` const confirmed=tr('أَلْقَيْتُهُ بِنَفْسِي','I read it aloud','J’ai lu à voix haute');
` : '') + String.raw` const split=act.kind==='orderA';
 const controls=split?partButtons4(id):spokenLine(id,s,'data-question');
 work.insertAdjacentHTML('afterbegin','<div class="listening4'+(split?' listenParts4':'')+'" lang="'+locale[lang]+'">'+controls+(mem.heard?'<span class="checked4" role="status">'+icon('tick',17)+played+'</span>'` + (staff ? String.raw`:teacher?'<button type="button" data-delivered>'+confirmed+'</button>'` : '') + String.raw`:'')+'</div>');
 if(!mem.heard)work.querySelectorAll('[data-do="alifPick"],[data-do="pick"],[data-do="fpPick"],[data-do="alifStep"]').forEach(el=>{el.disabled=true;el.dataset.waiting=''});
}
function confirmHearing(source){
 if(!needsAudio()||mem.heard)return;
 mem.heard=source;
 $('[data-dict]')?.removeAttribute('aria-disabled');
 $('#work').querySelectorAll('[data-waiting]').forEach(el=>{el.disabled=false;delete el.dataset.waiting});
 $('#work [data-delivered]')?.remove();
 $('#work .listening4')?.insertAdjacentHTML('beforeend','<span class="checked4" role="status">'+icon('tick',17)+tr('تَمَّ السَّمَاعُ','Heard','Écouté')+'</span>')
}
(()=>{
 let channel=null;
 function stop(){
  const old=channel;channel=null;
  if(!old)return;
  old.button.setAttribute('aria-pressed','false');
  old.button.setAttribute('aria-label',old.button.title);
  old.player.onended=old.player.onerror=null;old.player.pause();
  old.player.removeAttribute('src');
 }
 window.stopLessonClip=stop;
 function play(button){
  const same=button===channel?.button;stop();
  if(same)return;
  const id=button.dataset.voice,items=trackSequence[id]||[id];
  const live=channel={button,player:new Audio(),round:mem};
  button.setAttribute('aria-pressed','true');
  button.setAttribute('aria-label',tr('إِيقَافُ الصَّوْتِ','Stop audio','Arrêter le son'));
  const a=live.player;
  const failed=()=>{
    if(channel!==live)return;
    stop();
    const warning=tr('تَعَذَّرَ تَشْغِيلُ الصَّوْتِ.','Audio unavailable.','Lecture indisponible.');
    const dialog=button.closest('dialog');
    if(!dialog){message(warning);return}
    let notice=dialog.querySelector('.soundError');
    if(!notice){notice=document.createElement('div');notice.setAttribute('role','status');notice.className='soundError';dialog.prepend(notice)}
    notice.textContent=warning
  };
  const part=n=>{
    if(channel!==live)return;
    a.onended=()=>{
      if(channel!==live||live.round!==mem||!button.isConnected||document.hidden){if(channel===live)stop();return}
      if(n+1<items.length){part(n+1);return}
      stop();
      if(button.hasAttribute('data-part'))heardPart4(button);
      else if(button.hasAttribute('data-question')&&id===needsAudio())confirmHearing('clip')
    };
    a.onerror=failed;
    a.src=button.hasAttribute('data-part')?'alif/audio/clear/'+id+'.wav?v=3':alifClip(items[n]);
    try{a.play()?.catch(failed)}catch{failed()}
  };
  part(0)
 }
 window.addEventListener('click',e=>{
  const button=e.target.closest('button[data-voice]');
  if(button){e.stopImmediatePropagation();e.preventDefault();if(!button.disabled)play(button);return}
  if(e.target.closest('button,a,[role=button],summary,select,[data-unit],canvas'))stop();
` + (staff ? String.raw`  if(teacher&&e.target.closest('[data-delivered]')){e.preventDefault();confirmHearing('teacher')}
` : '') + String.raw` },true);
 window.addEventListener('pagehide',stop);
 window.addEventListener('hashchange',stop);
 document.addEventListener('close',stop,true);
 document.addEventListener('visibilitychange',()=>{if(document.hidden)stop()});
})();
`;
  return cues + '\n' + player + '\n' + tools;
}
