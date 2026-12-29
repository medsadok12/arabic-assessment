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
  if (name === '1/introductions/lesson.js') return reset(text);
  if (name !== '1/introductions/index.html' && sources[name] !== id) return text;
  const body = ma(sami(wasl(discoverNote(text))));
  return name.endsWith('/index.html') ? reset(body) : body;
}
