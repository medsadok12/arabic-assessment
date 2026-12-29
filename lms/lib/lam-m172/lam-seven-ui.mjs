// Apply the approved lesson 3 edits to the authorized lam-four result.
// Keep the edition's login, navigation, links and private resources in place.
const changes = new Map([
  ['1/content.js', { marker: `'toneL',18,`, edits: [
    [`انطلق من الحوار الذي سمعه الطفل. شغّل العبارة دون عرضها. قل العبارة بعد الإجابة واطلب محاكاة نغمتها.`,
     `شغّل العبارة كاملةً، أو اقرأها دون عرضها للطفل ثمّ أكّد إلقاءك. بعد الإجابة اطلب منه محاكاة النغمة.`],
    [`ابدأ بآخر «حَال» ثمّ أشر إلى اللامين في الاسم. قل الكلمة ثم المقطع الملوّن. أحمر للحرف وحركته وأخضر لحرف المدّ.`,
     `ابدأ بآخر «حَال» ثمّ أشر إلى اللامين في الاسم. قل الكلمة، ثمّ انطق اللام بحركتها أو مع حرف المدّ. في «لُعْبَة» نُسمِع الطفلَ «لُ» لتمييز اللام المضمومة. المقطع الأوّل الكامل هو «لُعْ». الأحمر للحرف وحركته والأخضر لحرف المدّ.`],
    [`دون صورة أو إلقاء مسبق. إذا تعثّر، قدّم نموذجًا بعد المحاولة ثمّ اعرض المقطع مجدّدًا.`,
     `اعرض البطاقات الثماني دون صورة أو إلقاء مسبق. إذا تعثّر الطفل، قدّم نموذجًا بعد المحاولة. عند إعادة النشاط يتغيّر ترتيب البطاقات.`],
  ] }],

  ['1/activities.js', { marker: `function flexActivity(){`, edits: [
    [`const ticked=t=>`,
     `// Keep one deck per lesson run, shared by the learner and the teacher's example.
const lamReadingCards=()=>cache.lamReadingCards||act.cues;
if(A)document.addEventListener('click',e=>{
 if(act?.kind!=='readOwn'||!e.target.closest('button[data-do="again"]:enabled'))return;
 const cards=lamReadingCards().slice();
 for(let i=0;i<cards.length-1;i++){
  const start=Math.max(1,i); // Exclude the previous first card only on the first draw.
  const j=start+Math.floor(Math.random()*(cards.length-start));
  [cards[i],cards[j]]=[cards[j],cards[i]];
 }
 cache.lamReadingCards=cards;
},true);
const ticked=t=>`],
    [`function scriptLine(){`,
     `function scriptLine(){
 if(A&&act.kind==='readOwn')return lamReadingCards()[r];`],
    [` let cue=act.cues[r]||act.cues[0]||'';`,
     ` let cue=act.cues[r]||act.cues[0]||'';
 if(A&&act.kind==='toneL')return cue+lamToneGuide();`],
    [`  return stack('<div class="plainRead">'+cue+'</div>'+readIt());`,
     `  return stack('<div class="plainRead">'+(A?lamReadingCards()[r]:cue)+'</div>'+readIt());`],
  ] }],

  ['1/lam.js', { marker: `function lamPrompt(){`, edits: [
    [`const lamTone=['howF','well','goodMe','youM'];`,
     `const lamTone=['howF','well','goodMe','youM'];
// A completed listen belongs to one round. Starting a replay closes the choices again.
function lamToneGuide(){
 if(!teacher||done||mem.toneSource)return '';
 return '<button type="button" class="small toneRead" data-tone-read="'+r+'" lang="'+locale[lang]+'" dir="'+(lang?'ltr':'rtl')+'">'+
  icon('teacher',20)+tr('قَرَأْتُ الْعِبَارَةَ لِلْمُتَعَلِّمِ','I read the phrase aloud to the learner','J’ai lu la phrase à voix haute à l’élève')+'</button>'
}
function lamToneStatus(text){
 return '<bdi lang="'+locale[lang]+'" dir="'+(lang?'ltr':'rtl')+'">'+text+'</bdi>'
}
function lamToneReady(source){
 if(done)return;
 mem.toneSource=source;
 document.querySelectorAll('#work .lTone').forEach(button=>button.disabled=!source);
 $('#feedback').innerHTML=source?lamToneStatus(tr('اِخْتَرِ الْآنَ.','Choose now.','Choisis maintenant.')):'';
 $('#feedback').className=''
}
document.addEventListener('lessonclip',e=>{
 if(act?.kind!=='toneL'||e.target!==$('#work .clipLead')||e.target.dataset.clip!==lamTone[r])return;
 if(e.detail==='start'){
  if(done)$('#feedback').innerHTML='';
  else lamToneReady(null)
 }
 if(e.detail==='ended')lamToneReady('recording');
 if(e.detail==='error')feedback(lamToneStatus(tr('تَعَذَّرَ التَّشْغِيلُ. أَعِدِ الْمُحَاوَلَةَ.','Audio unavailable. Try again.','Lecture impossible. Réessaie.')),false)
});
document.addEventListener('click',e=>{
 const button=e.target.closest('[data-tone-read]');
 if(!button||!teacher||act?.kind!=='toneL'||done||!sheet.open||!sheet.contains(button)||+button.dataset.toneRead!==r)return;
 closeSheet();
 lamToneReady('teacher')
});`],
    [`  const opts=[0,1].map(i=>lamOption(i,icon(i?'chat':'hint',30)+(i?'جَوَابٌ':'سُؤَالٌ'),'lTone')).join('');`,
     `  const locked=!done&&!mem.toneSource?'disabled':'';
  const opts=[0,1].map(i=>lamOption(i,icon(i?'chat':'hint',30)+(i?'جَوَابٌ':'سُؤَالٌ'),'lTone',locked)).join('');`],
    [` case 'toneL':if(i!==[0,1,1,0][r])return wrong(el);`,
     ` case 'toneL':
  if(!mem.toneSource)return;
  if(i!==[0,1,1,0][r])return wrong(el,lamToneStatus(tr('حَاوِلْ مَرَّةً أُخْرَى.','Try again.','Essaie encore.')));`],
  ] }],

  ['1/classroom.js', { marker: `const lamExamples=`, edits: [
    [`  audio=new Audio(href('greetings/audio/'+file+(file.endsWith('.wav')?'':'.mp3')));
  audio.onended=stop;audio.onerror=stop;audio.play().catch(stop)`,
     `  const notify=state=>el.dispatchEvent(new CustomEvent('lessonclip',{bubbles:true,detail:state}));
  notify('start');
  // Only the current clip can signal completion. An old rejection must not stop its replacement.
  let current;
  const finish=state=>{
   if(audio!==current)return;
   stop();notify(state)
  };
  try{
   current=audio=new Audio(href('greetings/audio/'+file+(file.endsWith('.wav')?'':'.mp3')));
   current.onended=()=>finish('ended');
   current.onerror=()=>finish('error');
   current.play()?.catch(()=>finish('error'))
  }catch{stop();notify('error')}`],
    [`  if(lamInk)q('.penUpper span').setAttribute('aria-live','polite');`,
     `  const instruction=q('.penUpper span');
  if(lamInk){
   dialog.classList.add('lamBoard');
   instruction.setAttribute('aria-live','polite');
   instruction.lang=langCode;
   instruction.dir=langCode==='ar'?'rtl':'ltr'
  }
  function traceInstruction(){
   if(!lamInk)return lead;
   const body=tr('أَتَتَبَّعُ الْجِسْمَ مِنَ النُّقْطَةِ الْحَمْرَاءِ.','Trace the letters from the red dot.','Trace les lettres à partir du point rouge.');
   switch(examples[ex][0]){
    case 'لَا':return body+' '+tr('ثُمَّ أَضَعُ الْفَتْحَةَ فَوْقَ اللَّامِ.','Then add the fatḥa above lām.','Puis ajoute la fatḥa au-dessus du lām.');
    case 'لُو':return body+' '+tr('ثُمَّ أَضَعُ الضَّمَّةَ فَوْقَ اللَّامِ.','Then add the ḍamma above lām.','Puis ajoute la ḍamma au-dessus du lām.');
    case 'لِي':return body+' '+tr('ثُمَّ أَضَعُ الْكَسْرَةَ تَحْتَ اللَّامِ وَنُقْطَتَيْنِ تَحْتَ الْيَاءِ.','Then add the kasra below lām and two dots below yāʾ.','Puis ajoute la kasra sous le lām et deux points sous le yāʾ.');
    default:return lead
   }
  }`],
    [`   q('.ex80').style.visibility='visible';q('.penUpper span').textContent=lead;q('[data-hide]').textContent=hiddenLabel;draw()`,
     `   q('.ex80').style.visibility='visible';instruction.textContent=traceInstruction();q('[data-hide]').textContent=hiddenLabel;draw()`],
    [`   q('.penUpper span').textContent=hidden?memory:lead;`,
     `   instruction.textContent=hidden?memory:traceInstruction();`],
  ] }],

  ['1/role.js', { marker: `function rolePrompt(){`, edits: [
    [` const pupil=i=>{`,
     ` const pupil=(i,arabic=false)=>{`],
    [`  return tr(personal[i].sex?'الْمُتَعَلِّمُ ':'الْمُتَعَلِّمَةُ ','Learner ','Élève ')+(i+1);`,
     `  const label=personal[i].sex?'الْمُتَعَلِّمُ ':'الْمُتَعَلِّمَةُ ';
  return (arabic?label:tr(label,'Learner ','Élève '))+(i+1);`],
    [`   return shared.map(line=>({...line,example,teacherOnly:true}));`,
     `   shared.forEach(line=>Object.assign(line,{example,teacherOnly:true}));`],
    [`  return shared;`,
     `  // Keep the teacher's record aligned with the active speaker, even when portraits swap sides.
  if(teacher){
   const participant=i=>({slot:i+1,name:pupil(i,true),sex:personal[i].sex});
   const first=participant(a),second=participant(b);
   shared.forEach((line,j)=>line.turn=j===1?{speaker:second,partner:first}:{speaker:first,partner:second});
  }
  return shared;`],
    [` mem.rpHelp=false;`,
     ` if(!(L===3&&p+1>=lines.length&&line.action!=='rolePick'))mem.rpHelp=false;`],
  ] }],

  ['1/lesson.js', { marker: `class="nowGuide"`, edits: [
    [`returnPoint=null,noticeTimer;`,
     `returnPoint=null,noticeTimer;
const turnNotes=new Map();`],
    [`function saveNote(){`,
     `function saveNote(e){
 if(!teacher||e.target.closest('.roleJournal'))return;`],
    [`function guide(){`,
     `function performanceLevels(female=false){
 return ['لم أدوّن بعد',female?'مستقلّة':'مستقلّ','بعد إشارة','بعد نموذج',female?'تحتاج إلى إعادة':'يحتاج إلى إعادة'];
}
function observationFields(value,skill='',suffix='',female=false){
 const label=skill?'ملاحظة عن '+skill:'ملاحظة لهذا التدريب';
 const options=performanceLevels(female).map((s,i)=>'<option value="'+i+'" '+(+value?.level===i?'selected':'')+'>'+s+'</option>').join('');
 return '<div class="observation"><label for="rating'+suffix+'">'+(skill||'الأداء')+'</label><select id="rating'+suffix+'">'+options+'</select></div>'+
 '<textarea id="note'+suffix+'" maxlength="600" placeholder="'+label+'" aria-label="'+label+'">'+safe(value?.text||'')+'</textarea>';
}
function observedTurn(){
 if(!teacher||!A||!['pair','circle','mission','reverse'].includes(act?.kind))return;
 const step=mem.rpStep||0,{speaker,partner}=roleModel()[step].turn;
 const pair=act.kind==='pair';
 const skills=[
  pair?['السؤال عن الحال']:['السؤال عن الحال','تغيير المخاطَب وضبط الكاف'],
  pair?['الجواب','ردّ السؤال']:['الجواب'],
  [pair?'الجواب عن السؤال المرتدّ':'انتظار الجواب'],
  ['تمرير البطاقة للمجيب']
 ][step];
 // Snapshot both participants. Replacing a name or changing the direction must not relabel past work.
 return skills.map((skill,part)=>({
  key:JSON.stringify([idx,r,step,part,speaker,partner]),
  idx,round:r,step,part,speaker,partner,skill,model:!!mem.rpHelp
 }));
}
function turnHeading(turn){
 const person=p=>'<bdi>'+p.name+'</bdi> <small>('+(p.sex?'ولد':'بنت')+' · '+p.slot+')</small>';
 return '<div class="turnHeading"><strong>'+person(turn.speaker)+'</strong> مع '+person(turn.partner)+' · الجولة '+(turn.round+1)+' من '+steps[turn.idx].rounds+'</div>';
}
function turnFields(turns){
 const first=turns[0];
 return '<div class="roleJournal">'+turnHeading(first)+
 (first.model?'<p class="quiet">عُرض نموذج هذا الدور على شاشة المتعلّم.</p>':'')+
 turns.map(t=>'<div class="turnEntry">'+observationFields(turnNotes.get(t.key),t.skill,t.part?'-'+t.part:'',!t.speaker.sex)+'</div>').join('')+'</div>';
}
function bindTurnFields(turns){
 sheet.querySelectorAll('.turnEntry').forEach((entry,i)=>{
  const turn=turns[i];
  entry.addEventListener('input',()=>{
   if(!teacher)return;
   const level=entry.querySelector('select').value,text=entry.querySelector('textarea').value;
   if(+level||text.trim())turnNotes.set(turn.key,{...turn,level,text});
   else turnNotes.delete(turn.key);
  })
 });
}
function guide(){`],
    [` const cue=act?scriptLine():'';`,
     ` const turns=observedTurn(),cue=act?scriptLine():'';`],
    [` (mem.assisted?'<p class="quiet">استُخدم نموذج أو تلميح في هذه الجولة.</p>':'')+'<div class="observation"><label for="rating">الأداء</label><select id="rating">'+['لم أدوّن بعد','مستقلّ','بعد إشارة','بعد نموذج','يحتاج إلى إعادة'].map((s,i)=>'<option value="'+i+'" '+(+notes[idx]?.level===i?'selected':'')+'>'+s+'</option>').join('')+'</select></div><textarea id="note" maxlength="600" placeholder="ملاحظة لهذا التدريب" aria-label="ملاحظة لهذا التدريب">'+safe(notes[idx]?.text||'')+'</textarea></section>':`,
     ` (turns?turnFields(turns):(mem.assisted?'<p class="quiet">استُخدم نموذج أو تلميح في هذه الجولة.</p>':'')+observationFields(notes[idx]))+'</section>':`],
    [`}
function report(){`,
     ` if(turns)bindTurnFields(turns);
}
function report(){`],
    [` const levels=['','مستقلّ','بعد إشارة','بعد نموذج','يحتاج إلى إعادة'];
 modal('سجلّ الملاحظة','<div class="reviews">'+steps.map((a)=>{let x=notes[a.idx];return x&&(+x.level||x.text)?'<div><b>'+chapters[a.unit]+' · '+a.title+'</b><p>'+levels[x.level]+'</p><p>'+safe(x.text)+'</p></div>':''}).join('')+'</div>'+(!Object.values(notes).some(n=>+n.level||n.text)?'<p>اختر التدريب وافتح دفتر المعلّم لتدوين ملاحظتك.</p>':btn('print','طباعة الملاحظات','small'))+btn('guide','عودة إلى الدفتر','textBtn'))`,
     ` if(!teacher)return;
 const records=[...turnNotes.values()].sort((a,b)=>a.round-b.round||a.step-b.step||a.part-b.part);
 const rows=steps.map(a=>{
  const x=notes[a.idx],heading=chapters[a.unit]+' · '+a.title;
  if(x&&(+x.level||x.text))return '<div><b>'+heading+'</b><p>'+(+x.level?performanceLevels()[x.level]:'')+'</p><p>'+safe(x.text)+'</p></div>';
  return records.filter(t=>t.idx===a.idx).map(t=>
   '<div class="turnReview"><b>'+chapters[a.unit]+' · التدريب '+a.number+' · '+a.title+'</b>'+turnHeading(t)+
   '<p>'+t.skill+' · '+(+t.level?performanceLevels(!t.speaker.sex)[t.level]:'دون تقدير للأداء')+(t.model?' · عُرض نموذج هذا الدور على الشاشة':'')+'</p>'+
   '<p class="turnText">'+safe(t.text)+'</p></div>').join('');
 }).join('');
 modal('سجلّ الملاحظة','<div class="reviews">'+rows+'</div>'+(!rows?'<p>اختر التدريب وافتح دفتر المعلّم لتدوين ملاحظتك.</p>':btn('print','طباعة الملاحظات','small'))+btn('guide','عودة إلى الدفتر','textBtn'),A?'lamReport':'')`],
    [`function roster(){`,
     `function roster(){
 if(!teacher)return;`],
  ] }],

  ['1/lam.css', { marker: `.lamWritingReview .lamWritingSamples`, edits: [
    [` .lamWritingReview:not([lang=ar]) .fpTools button{font-size:13px;min-width:0;padding:3px 6px}
}`,
     ` .lamWritingReview:not([lang=ar]) .fpTools button{font-size:13px;min-width:0;padding:3px 6px}
}

.lamStage.toneL:not(:has(.lResult)) .lTone:disabled{background:#eef1f8;color:#586580;box-shadow:none}
.lamStage.toneL .lTone:disabled:not(.correct) svg{color:#677394}
.lamStage.toneL + #feedback bdi:not([lang=ar]){font:700 clamp(16px,2.5dvh,23px)/1.3 var(--ui)}
.script .toneRead{display:flex;height:auto;min-height:44px;max-width:100%;margin:8px auto 2px;font:700 20px/1.5 var(--n)}
.script .toneRead:not([lang=ar]){font:700 16px/1.4 var(--ui)}
@media(max-height:600px) and (orientation:landscape){
 .lamStage.toneL .lTone{padding-inline:24px}
}
@media(max-width:375px),(max-height:600px) and (orientation:landscape){
 .lamStage.toneL .lTone.correct:after{width:24px;font:800 16px/24px Arial;left:-8px;bottom:-7px}
}
@media(max-height:375px) and (orientation:landscape){
 #prompt[dir=ltr]:has(+ .toneL){font-size:17px}
 .lamStage.toneL .lBuilder:has(.lResult){display:grid;grid-template-columns:auto auto;justify-items:center}
 .lamStage.toneL .lRow{grid-column:1/-1}
}

/* Keep each writing hint centred between the model and the tracing area. */
.studio80.lamBoard .penUpper{justify-content:center;gap:6px}
.studio80.lamBoard .penUpper span{width:100%;text-align:center;text-wrap:balance;color:#076658}
.studio80.lamBoard .penUpper span[dir=ltr]{font:650 clamp(16px,1.45vw,19px)/1.45 var(--ui)}
@media(max-height:880px){
 .studio80.lamBoard .studioHead{padding:5px 16px}
 .studio80.lamBoard .studioBody{padding:10px 12px 12px}
 .studio80.lamBoard .ink80{margin-top:10px}
 .studio80.lamBoard canvas{max-width:min(100%,calc((91dvh - 255px)*1.63))}
}
@media(max-height:520px) and (orientation:landscape){
 .studio80.lamBoard .studioBody{display:grid;grid-template-columns:1fr 1fr;gap:6px 12px;align-items:center}
 .studio80.lamBoard canvas{grid-column:2;grid-row:1/3;max-width:min(100%,calc((91dvh - 80px)*1.63))}
 .studio80.lamBoard .penUpper,.studio80.lamBoard .ink80{margin:0}
 .studio80.lamBoard .ex80{gap:4px;width:100%}
 .studio80.lamBoard .ex80 button{min-width:0;width:calc((100% - 24px)/7);padding:0;font-size:21px}
 .studio80.lamBoard .ink80{gap:5px}
 .studio80.lamBoard .ink80 button{min-width:46px;font-size:16px;padding:1px 6px}
}

.roleJournal{margin-block:14px;border-block-start:1px solid var(--line);padding-block-start:10px}
.turnHeading{overflow-wrap:anywhere;color:var(--ink);line-height:1.85}
.turnHeading strong,.turnReview b{color:#483598}
.turnHeading small{font-size:.88em;color:var(--sub);font-weight:650}
.roleJournal .observation{margin:8px 0;gap:6px;flex-wrap:wrap}
.roleJournal select{padding:6px 10px;min-height:42px}
.roleJournal textarea{min-height:58px;padding:6px 10px}
.roleJournal .turnEntry+.turnEntry{margin-top:12px}
.turnReview .turnText{white-space:pre-wrap}
@media print{
 body:has(#sheet.lamReport[open]){overflow:visible}
 #sheet.lamReport[open]{margin:0;inset:0;max-width:none;border-radius:0}
 #sheet.lamReport::backdrop{display:none}
 #sheet.lamReport .modalBody{padding:0}
}
@media print{
 #sheet.lamReport[open],#sheet.lamReport[open] .modalBody{position:static;max-height:none;height:auto;overflow:visible;display:block}
 #sheet.lamReport[open] .turnReview{overflow-wrap:anywhere}
}`],
  ] }],
]);

// Some teacher builds retain the original form handler, others remove its
// login branch. Guard only existing handlers and never add a teacher form.
const journalActions = [
  ['function clearRun(){', 'function clearRun(){\n turnNotes.clear();'],
  ["if(e.target.id==='pairForm')", "if(teacher&&e.target.id==='pairForm')"],
  ["case 'print':window.print();break;", "case 'print':if(teacher)window.print();break;"],
];

// Require one unambiguous occurrence. Reconstruct the original match when
// checking a second pass, since insertions retain their original anchor.
function applyEdits(name, text, edits) {
  for (const [before, after] of edits) {
    const index = text.indexOf(after);
    const original = index < 0 ? text : text.slice(0, index) + before + text.slice(index + after.length);
    const start = original.indexOf(before);
    if (start < 0 || start !== original.lastIndexOf(before) || index !== text.lastIndexOf(after)) {
      throw Error('Unexpected lesson 3 source in ' + name + ' near ' + before.slice(0, 40));
    }
    if (index < 0) text = text.slice(0, start) + after + text.slice(start + before.length);
  }
  return text;
}

function applySource(name, text, entry) {
  if (name === '1/lesson.js') {
    // Never restore a journal stripped from a learner edition.
    if (!text.includes(entry.marker) || !text.includes('function saveNote(')) return text;
    if (text.includes('function clearRun(){')) {
      const actions = journalActions.filter(([from, to]) => text.includes(from) || text.includes(to));
      text = applyEdits(name, text, actions);
    }
  } else if (name === '1/classroom.js' && !text.includes('function hear(')) {
    // A standalone writing board may omit the entire clip player.
    return applyEdits(name, text, entry.edits.slice(1));
  }
  return applyEdits(name, text, entry.edits);
}

export function updateSevenUI(name, text) {
  if (name !== '1/lesson.html') {
    const entry = changes.get(name);
    return entry ? applySource(name, text, entry) : text;
  }

  // Some pages combine multiple sources in one inline script or style.
  // External links are versioned separately by the lesson 3 delivery layer.
  return text.replace(/(<(script|style)\b[^>]*>)([\s\S]*?)(<\/\2>)/gi, (tag, open, kind, body, close) => {
    if (/\ssrc\s*=/i.test(open)) return tag;
    const css = kind.toLowerCase() === 'style';
    for (const [key, entry] of changes) {
      if (css === key.endsWith('.css') && body.includes(entry.marker)) body = applySource(key, body, entry);
    }
    return open + body + close;
  });
}
