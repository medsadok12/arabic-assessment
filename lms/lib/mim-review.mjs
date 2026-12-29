// Apply only after the earlier lesson 2 corrections. An older release can
// contain external scripts or a role-specific copy of their inline equivalents.
const sources = {
  '1/introductions/activities.js': 'a53dd6bf41b750b23be837fbe29444372f9b1c0a6ceb1459c6f100814ed6ae72',
  '1/introductions/content.js': 'd8f371ae4574acf8824c1adaa9344e6641ce20790f4edf1b27e9fbb086335bdf',
  '1/introductions/mim.js': 'c8225d95e54f96201072af158e79a1122566dd49b816acd831afe67935f759dc',
};

// The checklist also feeds the final review, independently of the round cache.
function reset(source) {
  return source.replace(
    'if(reset)delete cache[to];',
    "if(reset){delete cache[to];if(steps[to]?.kind==='check')marks=[];}"
  );
}

// Use the on-screen position (like Lam). Keep the source IDs for workbook
// references and routing. In dictation, bind each fresh canvas to its round.
function lessonNavigation(source) {
  let out = source
    .replace("const count=u===3?(act.id?act.id+' / 8':''):((part+1)+' / '+g.length);", "const count=(part+1)+' / '+g.length;")
    .replace("const pct=u===3?(!act.id?100:part===0?50:Number(act.id)*12.5):((part+1)*100/g.length);", "const pct=(part+1)*100/g.length;")
    .replace("'التدريب <bdi>'+act.id+'</bdi>'", "'التدريب <bdi>'+(part+1)+'</bdi>'")
    .replace("x.id?'<bdi>'+x.id+'</bdi>'","x.id?'<bdi>'+(groups[x.unit].indexOf(x)+1)+'</bdi>'");
  if (!out.includes('lessonPen.connect(mem,')) {
    out = out.replace("$('#work').innerHTML=activity();", line => line +
      "\n if(act.kind==='penCompare')lessonPen.connect(mem,render,done,tr);");
  }
  if (!out.includes('data-unit-fit="2"')) out = out.replace('</head>', `<style data-unit-fit="2">
@media screen and (orientation:landscape) and (max-height:560px) and (min-width:520px) {
 #work.penCompare:not(.lamStage,.alifStage) .fpWrite {
  display:grid;grid-template-columns:auto minmax(0,36vw);grid-template-rows:1fr auto 1fr;
  justify-content:center;justify-items:center;gap:5px 3vw
 }
 #work.penCompare:not(.lamStage,.alifStage) .fpPair {grid-area:1/1/4/2}
 #work.penCompare:not(.lamStage,.alifStage) .fpTools {grid-area:2/2;flex-wrap:nowrap}
 #work.penCompare:not(.lamStage,.alifStage) .fpNote {grid-area:3/2;align-self:start}
 #work.penCompare:not(.lamStage,.alifStage) + #feedback:empty {display:none}
}
@media screen and (orientation:landscape) and (max-height:450px) and (min-width:520px) {
 #work:is(.whose,.read) > .stack {flex-direction:row;gap:4vw}
 #work.whose .voiceM .portrait img {width:18dvh;height:18dvh}
 #work.whose .voiceM .lineM {flex-direction:row;gap:6px}
 #work.whose .mNames {flex-direction:column}
 #work.discover .duo > .stack:has(.singleLetter) {
  display:grid;grid-template-columns:auto auto;gap:4px 4vw;justify-items:center;width:auto
 }
 #work.discover .singleLetter {grid-area:1/2/3/3}
 #work.read .plainRead {padding-block:2px}
}
@media screen and (orientation:portrait) and (max-height:680px) {
 #work.discover .duo:has(.singleLetter) {flex-direction:row;gap:3vw}
 #work.discover .portrait.large img {width:29vw;height:29vw}
 #work.discover .duo > .stack:has(.singleLetter) {width:auto}
}
@media screen and (orientation:landscape) and (max-height:380px) and (min-width:520px) {
 #work.discover .wordPair .wordCard {display:grid;grid-template-columns:1fr 1fr;justify-items:center}
 #work.discover .wordCard img {grid-row:1/3;width:15vw;height:20dvh}
}
</style></head>`);
  return out;
}

// Preserve the eight cards in the guide's first reading. A new reading
// starts on explicit replay only. Rerendering or moving back keeps the deck.
function readingOrder(source) {
  const original = '(mem.reading||read[r])';
  if (!source.includes(original)) return source;
  return source.replace('function openCourseSession(){', () => `document.addEventListener('click', event => {
 if (act?.kind !== 'read' || !event.target.closest('button[data-do="again"]:enabled')) return;
 const cards = (cache.mimReadingCards || read).slice();
 for (let i = 0; i < cards.length - 1; i++) {
   const from = Math.max(1, i);
   const j = from + Math.floor(Math.random() * (cards.length - from));
   [cards[i], cards[j]] = [cards[j], cards[i]];
 }
 cache.mimReadingCards = cards;
}, true);
function openCourseSession(){`).replace(original, '(mem.reading||(cache.mimReadingCards||read)[r])');
}

// Only the two Maryam activities. The other roles keep their original cues.
function maryam(source) {
  return source
    .replace("phrase+mimAudio(r?'lines/F-nameM.wav':'ismMaryam')",
      "phrase+mimAudio(r?'introductions/maryam-ask.wav':'introductions/maryam-self.wav')")
    .replace("mimAudio('ismMaryam')+say('رَدَّدْتُ')",
      "mimAudio('introductions/maryam-self.wav')+say('رَدَّدْتُ')");
}

function sami(source) {
  // Sami is owner 0. Keep the shared player and the two existing recordings.
  return source.replace(
    "mimNames[id]+(id?mimAudio('meeting/'+(id===1?'maryam':'bilal')):'')",
    "mimNames[id]+(id?mimAudio('meeting/'+(id===1?'maryam':'bilal')):mimAudio('salama-t6/sami.wav'))"
  );
}

function wasl(source) {
  const prefix = "item(1,'4b','اِسْمِي وَاسْمُكَ','whose',2,18,['";
  return source.replaceAll(
    prefix + "عَنْ اسْمِ مَنْ تَتَكَلَّمُ مَرْيَمُ؟'",
    prefix + "عَنِ اسْمِ مَنْ تَتَكَلَّمُ مَرْيَمُ؟'"
  );
}

// Lesson 2, part 3, activity 6. The model is also the third answer.
// Keep only the use of help in the round cache. Re-entering a round must
// never restore the example, even if it was visible when the teacher left.
const guide = [
  'مرّر إصبعك على المثال من اليمين. يجمع الطفل الحرفين ويختار المقطع الناتج ثم يقرؤه بصوت مسموع. لا تؤكّد القراءة قبل سماعها.',
  'في الجولتين الأولى والثانية، مرّر إصبعك على المثال من اليمين. في الثالثة، اترك للطفل فرصة ليجمع الحرفين بنفسه. عند الحاجة اضغط «عرض المثال»، ثمّ أخفِه قبل الاختيار. تدلّ علامة «بمساعدة» على أنّ الطفل رأى المثال في هذه الجولة. لا تؤكّد القراءة قبل سماعها.'
];

const help = [
  "case 'help':mem.help=true;mem.assisted=true;render();break;",
  "case 'help':if(act.kind==='joinM')return toggleJoinExample(el);mem.help=true;mem.assisted=true;render();break;"
];

const prompt = [
  "if(act.kind==='joinM'&&mem.joined)return tr('اِقْرَأِ الْمَقْطَعَ.','Read the syllable aloud.','Lis la syllabe à voix haute.');",
  `if(act.kind==='joinM'){
  if(mem.joined)return tr('اِقْرَأِ الْمَقْطَعَ.','Read the syllable aloud.','Lis la syllabe à voix haute.');
  if(r===2)return tr('اِجْمَعِ الْحَرْفَيْنِ وَاخْتَرِ الْمَقْطَعَ.','Join the letters and choose the syllable.','Assemble les lettres et choisis la syllabe.');
 }`
];

const exercise = [
  `function joinM(){
 const [x,y,choices,answer]=joinRows[r];
 return stack((!mem.joined?mEquation('مَ','ا','مَا',true):'')+mEquation(x,y,mem.joined?choices[answer]:'')+
 (mem.joined?say('قَرَأْتُ','book'):flex(choices.map((v,j)=>mimPick(j,v,'pairM')).join(''),'mNames')),'mStack')
}`,
  `function toggleJoinExample(el){
 if(r!==2||mem.joined||done)return;
 const show=el.getAttribute('aria-expanded')!=='true';
 mem.assisted=true;
 $('#feedback').textContent='';
 $('#prompt').textContent=show?tr('اُنْظُرْ إِلَى الْمِثَالِ.','Look at the example.','Observe l’exemple.'):promptText();
 $('#work').innerHTML=joinM(show);
 $('#work .help').focus({preventScroll:true})
}
function joinM(show=false){
 const [x,y,choices,answer]=joinRows[r];
 const example=()=>mEquation('مَ','ا','مَا',true);
 const assisted=r===2&&mem.assisted?'<span class="badge">'+tr('بِمُسَاعَدَةٍ','With help','Avec aide')+'</span>':'';
 const label=show?tr('إِخْفَاءُ الْمِثَالِ','Hide example','Masquer l’exemple'):tr('عَرْضُ الْمِثَالِ','Show example','Voir l’exemple');
 const controls=r===2&&!mem.joined?flex(btn('help',icon('hint',20)+label,'small help','','aria-expanded="'+show+'"')+assisted,'mSpeak'):assisted;
 if(show)return stack(example()+controls,'mStack');
 return stack((r!==2&&!mem.joined?example():'')+mEquation(x,y,mem.joined?choices[answer]:'')+
 (mem.joined?say('قَرَأْتُ','book'):flex(choices.map((v,j)=>mimPick(j,v,'pairM')).join(''),'mNames'))+controls,'mStack')
}`
];

function ma(source) {
  const edits = [];
  if (source.includes("'joinM',3,19,") && source.includes(guide[0])) edits.push(guide);
  if (source.includes("case 'joinM':return joinM();")) edits.push(help);
  if (source.includes('function joinM(){')) edits.push(prompt, exercise);
  let result = source;
  for (const [before, after] of edits) {
    const start = source.indexOf(before);
    if (start < 0 || start !== source.lastIndexOf(before)) return source;
    result = result.replace(before, () => after);
  }
  return result;
}

// These words are in the teacher notes only. Never add guide notes to a learner edition.
function discoverNote(source) {
  return source.replace('انطق كلّ كلمة ثمّ مقطعها من اليمين.',
    'اقرأ الكلمات من اليمين وردّد مع الطفل كلّ كلمة ثمّ ما تحتها. في «مَدْرَسَة» الميم بفتحتها «مَ»، والمقطع الأوّل «مَدْ».');
}

export function withMimReview({name, id}, text) {
  // introductionsDelivery has already matched the index and lesson IDs.
  if (name === '1/introductions/lesson.js') return lessonNavigation(reset(text));
  if (name !== '1/introductions/index.html' && sources[name] !== id) return text;
  const body = readingOrder(maryam(ma(sami(wasl(discoverNote(text))))));
  return name.endsWith('/index.html') ? lessonNavigation(reset(body)) : body;
}
