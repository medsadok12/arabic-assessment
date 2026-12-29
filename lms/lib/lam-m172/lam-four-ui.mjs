// The four approved lesson 3 corrections. Apply to the authorized asset
// after the lesson 3 syllable and recording updates (M172).
// Keep the teacher/student versions in place, including inline copies.
const changes = new Map([
  ['1/content.js', { marker: `'inferQ',18,`, edits: [
    [`شغّل الجواب أو اقرأه دون ذكر السؤال. بعد الاختيار تُحجب الأسئلة ليطرح الطفل سؤاله شفهيًّا. عند الإعادة يتبدّل موضع السؤالين.`,
     `شغّل الجواب أو اقرأه دون ذكر السؤال. في الجولات الثلاث الأولى يختار الطفل ثمّ يسأل شفهيًّا. في الرابعة غطِّ ما سبق في ص18 ودعه يسأل مريم من تلقاء نفسه. لا تعرض الخيارين إلّا عند طلب المساعدة.`],
    [`يسأل الأوّل، ويجيب الثاني ثمّ يسأل الثالث. يشارك المعلّم عند الحاجة. اختر الحركة بحسب المخاطَب.`,
     `يسأل الأوّل، ويجيب الثاني ثمّ يسأل الثالث. يشارك المعلّم عند الحاجة. وجّه السؤال إلى المخاطَب الفعليّ. اسأل الولد «كَيْفَ حَالُكَ؟» والبنت «كَيْفَ حَالُكِ؟».`],
    [`وضّح التحام اللام بالألف في المثال. يختار المتعلّم المقطع ثم يقرؤه. سجّل القراءة بعد سماعها.`,
     `وضّح التحام اللام بالألف في الجولتين الأوليين. في الثالثة غطِّ الأسطر السابقة في ص19. لا تعرض المثال إلّا عند طلب المساعدة، ثمّ أخفِه قبل الاختيار. استمع إلى القراءة وسجّل إن قُدّم دعم.`],
    [`'صفحتان للطباعة. تدرّج من التتبّع إلى النسخ،`,
     `A?'يفصل الطفل بين التتبّع والكتابة من الذاكرة. أخفِ النموذج وأثر التتبّع دون مسحهما. عند الإملاء غطِّ ما سبق، وأملِ «لَ»، ثمّ «لِ» للدعم. اترك المحاولة الأولى وصحّح في خانة أخرى.':'صفحتان للطباعة. تدرّج من التتبّع إلى النسخ،`],
    [`أملِ المقطع الظاهر في دليلك. راقب موضع الحركة فوق اللام أو تحتها، ثمّ اطلب المقارنة. استخدم الشاشة أو الورقة بحسب حاجة الطفل. يقيّم المعلّم الخطّ.`,
     `أملِ المقطع قبل عرض النموذج. اطلب المقارنة بعد المحاولة الأولى. أبقِها كما هي، ودع الطفل يصحّح في خانة أخرى. راقب موضع الحركة فوق اللام أو تحتها.`],
  ] }],

  ['1/lam.js', { marker: `function lamPrompt(){`, edits: [
    [`const lamPlaces=[`,
     `const lamShowExample=-1,lamHideExample=-2;
const lamPlaces=[`],
    [` case 'inferQ':
  if(done)`,
     ` case 'inferQ':
  if(r===3){
   if(done)return tr('قَارِنْ سُؤَالَكَ بِالنَّمُوذَجِ.','Compare your question with the example.','Compare ta question avec le modèle.');
   if(mem.selected)return tr('الْآنَ، اسْأَلْ مَرْيَمَ بِنَفْسِكَ.','Now ask Maryam the question aloud.','Maintenant, pose la question à Maryam à voix haute.');
   if(!mem.help)return tr('اِسْتَمِعْ إِلَى الْجَوَابِ، ثُمَّ اسْأَلْ مَرْيَمَ شَفَهِيًّا.','Listen to the answer, then ask Maryam the question aloud.','Écoute la réponse, puis pose la question à Maryam à voix haute.');
  }
  if(done)`],
    [` case 'joinL':if(mem.selected)return tr('اِقْرَأِ الْمَقْطَعَ.','Read the syllable aloud.','Lis la syllabe à voix haute.');break;`,
     ` case 'joinL':
  if(mem.selected)return tr('اِقْرَأِ الْمَقْطَعَ.','Read the syllable aloud.','Lis la syllabe à voix haute.');
  if(r===2)return mem.help
   ?tr('اُنْظُرْ إِلَى الْمِثَالِ.','Look at the example.','Observe l’exemple.')
   :tr('اِجْمَعِ الْحَرْفَيْنِ وَاخْتَرِ الْمَقْطَعَ.','Join the two letters and choose the syllable.','Assemble les deux lettres et choisis la syllabe.');
  break;`],
    [` const order=!!(r%2)!==lamSwap?[1,0]:[0,1];`,
     ` const asked=()=>say(tr('سَأَلْتُ','I asked','J’ai posé la question'));
 const help=()=>btn('help',icon('hint',19)+tr('سَاعِدْنِي','Help me','Aide-moi'),'small help');
 if(r===3&&!done&&!mem.help){
  return dyad(portrait(which,'large',false),stack(hear+asked()+(mem.selected?'':help()),'afterChoose'));
 }
 const order=!!(r%2)!==lamSwap?[1,0]:[0,1];`],
    [`  const model=mem.help?flex(line(ending(questions[q.answer]))+clipButton(recordings[q.answer],questions[q.answer]),'lamInline'):btn('help',icon('hint',19)+tr('سَاعِدْنِي','Help me','Aide-moi'),'small help');
  return stack(model+say(tr('سَأَلْتُ','I asked','J’ai posé la question')),'afterChoose')`,
     `  const model=mem.help?flex(line(ending(questions[q.answer]))+clipButton(recordings[q.answer],questions[q.answer]),'lamInline'):help();
  return stack(model+asked(),'afterChoose')`],
    [`  return stack((mem.selected?'':lamEquation('لَ','ا','لَا',true))+lamEquation(x,y,mem.selected?opts[key]:'')+(mem.selected?readIt():flex(opts.map((v,i)=>lamOption(i,v,'lChunk')).join(''),'lRow')),'lBuilder')`,
     `  if(mem.selected)return stack(lamEquation(x,y,opts[key])+readIt(),'lBuilder');
  if(r===2&&mem.help)return stack(lamEquation(x,y,opts[key],true)+
   btn('lamPick',tr('أُخْفِي الْمِثَالَ وَأُحَاوِلُ','Hide the example and try','Masquer l’exemple et essayer'),'small help',lamHideExample),'lBuilder');
  const example=r===2?'':lamEquation('لَ','ا','لَا',true);
  const choices=flex(opts.map((v,i)=>lamOption(i,v,'lChunk')).join(''),'lRow');
  const help=r===2?btn('lamPick',icon('hint',19)+tr('سَاعِدْنِي','Help me','Aide-moi'),'small help',lamShowExample):'';
  return stack(example+lamEquation(x,y,'')+choices+help,'lBuilder')`],
    [` case 'inferQ':if(i!==lamReplies[r].answer)return wrong(el,tr('اِسْتَمِعْ مَرَّةً أُخْرَى.','Listen again.','Écoute encore.'));mem.selected=true;break;`,
     ` case 'inferQ':
  if(r===3&&!mem.help)return;
  if(i!==lamReplies[r].answer)return wrong(el,tr('اِسْتَمِعْ مَرَّةً أُخْرَى.','Listen again.','Écoute encore.'));
  if(r===3)mem.help=false;
  mem.selected=true;break;`],
    [` case 'joinL':if(i!==lamPairs[r][3])return wrong(el);mem.selected=true;break;`,
     ` case 'joinL':
  if(r===2){
   if(i===lamShowExample){mem.help=true;mem.assisted=true;break}
   if(i===lamHideExample){mem.help=false;break}
   if(mem.help)return;
  }
  if(i!==lamPairs[r][3])return wrong(el,r===2?tr('حَاوِلْ مَرَّةً أُخْرَى.','Try again.','Essaie encore.'):undefined);
  mem.selected=true;break;`],
  ] }],

  ['1/role.js', { marker: `function rolePrompt(){`, edits: [
    [`  if(pair)shared.push(`,
     `  if(act.kind==='circle'){
   // The guide shows both turns, even when the pupil answering is active.
   const example=askHow(b)+'<br>'+answer;
   return shared.map(line=>({...line,example,teacherOnly:true}));
  }
  if(pair)shared.push(`],
    [`const helper=line.example?`,
     `const helper=line.example&&!line.teacherOnly?`],
    [`if(a==='roleHelp'&&line.example)`,
     `if(a==='roleHelp'&&line.example&&!line.teacherOnly)`],
  ] }],

  ['1/activities.js', { marker: `function flexActivity(){`, edits: [
    [`function promptText(){`,
     `function promptText(){
 if(A&&act.kind==='penCompare'&&mem.shown)return done
  ?tr('قَارَنْتُ خَطِّي بِالنَّمُوذَجِ.','I compared my writing with the model.','J’ai comparé mon écriture au modèle.')
  :tr('قَارِنْ خَطَّكَ بِالنَّمُوذَجِ، وَصَحِّحْ إِنْ لَزِمَ.','Compare your writing with the model. Correct it if needed.','Compare ton écriture au modèle. Corrige si nécessaire.');`],
    [`function flexActivity(){`,
     `function lamWritingReview(model,confirm){
 const first=tr('مُحَاوَلَتِي الْأُولَى','My first attempt','Mon premier essai');
 const correction=tr('تَصْحِيحِي','My correction','Ma correction');
 const pad=(label,attr,locked)=>'<div><span>'+icon(locked?'lock':'pen',18)+label+'</span>'+
  '<canvas '+attr+' width="800" height="420" aria-label="'+label+'"'+(locked?' role="img"':'')+'></canvas></div>';
 const clear='<button type="button" data-fp-reset>'+tr('أَمْسَحُ التَّصْحِيحَ','Clear correction','Effacer la correction')+'</button>';
 const retry=btn('fpRetry',tr('أُعِيدُ الْإِمْلَاءَ','Retry dictation','Refaire la dictée'),'fpRetry');
 return '<div class="fpWrite lamWritingReview" lang="'+locale[lang]+'"><div class="lamWritingSamples">'+
  pad(first,'data-fp-ink',true)+'<div><span>'+tr('النَّمُوذَجُ','Model','Modèle')+'</span>'+
  '<div class="fpExample" lang="ar" aria-live="polite">'+model+'</div></div>'+
  pad(correction,'data-fp-correction',done)+'</div><div class="fpTools">'+confirm+(done?'':clear)+retry+'</div></div>'
}
function flexActivity(){`],
    [`  return lessonPen.inkPanel(tr,mem,row[0],btn('fpConfirm',tr('قَارَنْتُ','I compared','J’ai comparé'),'fpAct',0,done?'disabled':''))`,
     `  const confirm=btn('fpConfirm',tr('قَارَنْتُ','I compared','J’ai comparé'),'fpAct',0,done?'disabled':'');
  if(A&&mem.shown)return lamWritingReview(row[0],confirm);
  return lessonPen.inkPanel(tr,mem,row[0],confirm)`],
    [`function flexHandle(a,i,el){`,
     `function flexHandle(a,i,el){
 if(A&&act.kind==='penCompare'&&a==='fpRetry'&&mem.shown){
  mem={};done=false;keep();return render()
 }`],
  ] }],

  ['1/flex.js', { marker: `function connect(record,refresh,done,tr){`, edits: [
    [`  const canvas=document.querySelector('[data-fp-ink]');if(!canvas)return;
  const wrap=canvas.closest('.fpWrite'),q=s=>wrap.querySelector(s);
  const ctx=canvas.getContext('2d'),lines=record.strokes??=[];
  let id=null;
  function paint(){`,
     `  const first=document.querySelector('[data-fp-ink]');if(!first)return;
  const wrap=first.closest('.fpWrite'),q=s=>wrap.querySelector(s);
  const correction=q('[data-fp-correction]'),canvas=correction||first;
  const lines=correction?(record.correction??=[]):(record.strokes??=[]);
  let id=null;
  function draw(ctx,lines){`],
    [`  paint();
  if(done){q('[data-fp-reset]').disabled=true;return}`,
     `  // When a correction pad is present, the original is display-only.
  if(correction)draw(first.getContext('2d'),record.strokes);
  const paint=()=>draw(canvas.getContext('2d'),lines);
  paint();
  if(done){if(!correction)q('[data-fp-reset]').disabled=true;return}`],
    [`  q('[data-fp-reset]').onclick=()=>{record.strokes=[];record.shown=false;refresh()};`,
     `  q('[data-fp-reset]').onclick=()=>{
   if(correction){id=null;lines.length=0;paint();return}
   record.strokes=[];record.shown=false;refresh()
  };`],
  ] }],

  // Keep the other boards' history, selection and pointer logic intact.
  // In particular the optional Mīm transform must still find its own anchors.
  ['1/classroom.js', { marker: `const lamExamples=`, edits: [
    [`  const lead=tr('أَبْدَأُ مِنَ النُّقْطَةِ الْحَمْرَاءِ.','Start at the red dot.','Commence au point rouge.');`,
     `  const lead=l===3?tr('أَتَتَبَّعُ الْخَطَّ مِنَ النُّقْطَةِ الْحَمْرَاءِ.','Trace from the red dot.','Repasse sur le tracé à partir du point rouge.'):tr('أَبْدَأُ مِنَ النُّقْطَةِ الْحَمْرَاءِ.','Start at the red dot.','Commence au point rouge.');`],
    [`  g.scale(2,2);`,
     `  // Lesson 3 keeps the two drawings for each form in the current activity only.
  // Starting the activity again replaces mem, including all its drawings.
  const board=l===3?(typeof mem==='object'?mem:{}):null;
  const lamInk=board&&(board.lamInk??=examples.map(()=>({trace:[],memory:[]})));
  if(lamInk)q('.penUpper span').setAttribute('aria-live','polite');
  g.scale(2,2);`],
    [`   dialog.querySelectorAll('[data-example]').forEach((b,i)=>`,
     `   if(lamInk){active=null;board.lamForm=j;ink=lamInk[j].trace}
   dialog.querySelectorAll('[data-example]').forEach((b,i)=>`],
    [`   q('[data-hide]').textContent=hidden?showLabel:hiddenLabel;
   `,
     `   q('[data-hide]').textContent=hidden?showLabel:hiddenLabel;
   if(lamInk){active=null;ink=hidden?lamInk[ex].memory:lamInk[ex].trace}
   else `],
    [`q('[data-undo]').onclick=()=>{`,
     `q('[data-undo]').onclick=()=>{if(lamInk)active=null;`],
    [`q('[data-clear]').onclick=()=>{`,
     `q('[data-clear]').onclick=()=>{if(lamInk)active=null;`],
    [`  select(0)`,
     `  select(board?.lamForm??0)`],
  ] }],

  ['1/lam.css', { marker: `.lamStage .lamHear172.clipBtn`, edits: [
    [`@media(max-height:560px) and (orientation:landscape){#prompt:not([lang=ar]) .lamInstruction172{font-size:clamp(15px,3.1vw,20px);line-height:1.13}#prompt .lamInstruction172 .clipBtn,.lamStage .lamHear172.clipBtn{width:36px;height:36px}}`,
     `@media(max-height:560px) and (orientation:landscape){#prompt:not([lang=ar]) .lamInstruction172{font-size:clamp(15px,3.1vw,20px);line-height:1.13}#prompt .lamInstruction172 .clipBtn,.lamStage .lamHear172.clipBtn{width:36px;height:36px}}

/* Lesson 3 · P4 T2 · first dictation attempt and independent correction */
.lamWritingReview .lamWritingSamples{
 display:grid;grid-template-columns:minmax(0,1fr) minmax(80px,.4fr) minmax(0,1fr);
 align-items:stretch;gap:clamp(10px,2vw,24px);width:min(100%,1040px,134dvh);direction:rtl
}
.lamWritingSamples>div{display:flex;flex-direction:column;align-items:center;gap:7px;min-width:0}
.lamWritingSamples>div>span{display:flex;align-items:center;gap:6px;color:#344267;font:700 clamp(18px,2vw,25px)/1.5 var(--n)}
.lamWritingSamples>div:last-child>span{color:var(--purple)}
.lamWritingSamples .fpExample{flex:1;min-width:0;font:700 clamp(52px,min(8vw,12dvh),100px)/1.35 var(--n)}
.lamWritingReview .lamWritingSamples canvas{display:block;width:100%;border-color:#7455c9}
.lamWritingReview .lamWritingSamples canvas[role=img]{cursor:default;touch-action:auto;border-color:#bdc9dd;background:#f9fcff;box-shadow:none}
.lamWritingReview .fpTools{gap:clamp(6px,1.2vw,14px)}
.lamWritingReview .fpTools button{min-height:44px;padding:5px 13px}
.lamWritingReview .fpTools .fpRetry{color:#4b32aa;background:transparent;border-color:transparent;box-shadow:none;text-decoration:underline;text-underline-offset:4px}
.lamWritingReview .fpTools button:disabled{background:#e9e4f9;border-color:transparent;color:#5b4d81;box-shadow:none}
.lamWritingReview:not([lang=ar]) :is(.lamWritingSamples>div>span,.fpTools button){direction:ltr;font:700 clamp(14px,1.6vw,19px)/1.4 var(--ui)}
@media(max-width:610px) and (orientation:portrait){
 .lamWritingReview .lamWritingSamples{grid-template-columns:minmax(0,2.3fr) 1fr;width:min(100%,420px,54dvh)}
 .lamWritingSamples>div{gap:2px}
 .lamWritingSamples>div:last-child{grid-column:1/-1;width:78%;justify-self:center}
 .lamWritingReview .fpTools button{padding:4px 8px}
 .lamWritingReview .fpTools{row-gap:5px}
}
@media(max-height:520px) and (orientation:landscape){
 .lamWritingReview{gap:7px}
 .lamWritingSamples>div{gap:2px}
 .lamWritingSamples>div>span{font-size:16px}
 .lamWritingReview .fpTools button{min-height:36px;padding:2px 10px}
 .lamStage.penCompare:has(.lamWritingReview)+#feedback:empty{display:none}
}
@media(max-height:710px) and (orientation:portrait){
 .task:has(.lamWritingReview){padding:3px 0 7px;gap:5px}
 #prompt:has(+ .penCompare .lamWritingReview){font-size:clamp(19px,6.5vw,23px)}
 #prompt[dir=ltr]:has(+ .penCompare .lamWritingReview){font-size:16px}
 .lamStage.penCompare:has(.lamWritingReview)+#feedback:empty{display:none}
 .lamWritingReview{gap:7px}
 .lamWritingReview .lamWritingSamples{width:min(100%,46dvh);gap:6px}
 .lamWritingReview .fpTools{flex-wrap:nowrap}
 .lamWritingReview:not([lang=ar]) .fpTools button{font-size:13px;min-width:0;padding:3px 6px}
}`],
  ] }],

]);

// Reject missing or ambiguous anchors. On a second pass an inserted block
// may itself contain the original anchor, so verify the original position
// against a copy with that one block removed.
function applyEdits(name, text, edits) {
  for (const [before, after] of edits) {
    const updated = text.indexOf(after);
    const original = updated < 0 ? text : text.slice(0, updated) + before + text.slice(updated + after.length);
    const at = original.indexOf(before);
    if (at < 0 || at !== original.lastIndexOf(before) || updated !== text.lastIndexOf(after)) {
      throw new Error('Unexpected lesson 3 source in ' + name + ' near ' + before.slice(0, 40));
    }
    if (updated < 0) text = text.slice(0, at) + after + text.slice(at + before.length);
  }
  return text;
}

export function updateUI(name, text) {
  if (name !== '1/lesson.html') {
    const entry = changes.get(name);
    return entry ? applyEdits(name, text, entry.edits) : text;
  }

  // A bundled page may combine several sources in a script or style tag.
  // Do not touch tags with an external source, or rewrite the enclosing HTML.
  return text.replace(/(<(script|style)\b[^>]*>)([\s\S]*?)(<\/\2>)/gi, (tag, open, kind, body, close) => {
    if (/\ssrc\s*=/i.test(open)) return tag;
    const css = kind.toLowerCase() === 'style';
    for (const [key, { marker, edits }] of changes) {
      if (css === key.endsWith('.css') && body.includes(marker)) body = applyEdits(key, body, edits);
    }
    return open + body + close;
  });
}
