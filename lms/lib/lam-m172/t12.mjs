// Lesson 3, part 3, activity 12. The workbook uses reference 9.
const beforeContent = ` add(2,9,'مَقَاطِعُ الْكَلِمَةِ','clap',10,['صَفِّقْ مَرَّةً لِكُلِّ مَقْطَعٍ.','Clap once for each syllable.','Frappe dans tes mains une fois par syllabe.'],['بِلَال','حَال'],'اقرأ الكلمة كاملة عند الوقف. يصفّق الطفل ثمّ يختار العدد. بلال مقطعان، حال مقطع واحد.');`;
const afterContent = ` const lamClapParts=[['بِ','لَا','لٌ'],['حَا','لٌ']];
 add(2,9,'مَقَاطِعُ الْكَلِمَةِ','clap',10,
  ['صَفِّقْ مَرَّةً لِكُلِّ مَقْطَعٍ.','Clap once for each syllable.','Frappe dans tes mains une fois par syllabe.'],
  lamClapParts.map(parts=>parts.join('')),
  lamClapParts.map(parts=>'انطق «'+parts.join('')+'» كاملةً دون تقطيع مع تنوين الضمّ. يمكنك تشغيل التسجيل إن وُجد. عند غياب زرّ الصوت، اقرأ بنفسك. دَعِ الطفل يردّد الكلمة ثمّ ينطق كلّ مقطع مع تصفيقة ويختار العدد. بعد الصواب، راجعا المقاطع معًا ثمّ اطلب منه وصلها ونطق الكلمة كاملةً بالتنوين. تتكوّن الكلمة من «'+parts.join(' / ')+'» ('+(parts.length===3?'ثلاث تصفيقات':'تصفيقتان')+').'));
 steps.at(-1).clapParts=lamClapParts;`;

const beforePrompt = ` if(act.kind==='clap'&&mem.clapped)return tr('كَمْ مَرَّةً صَفَّقْتَ؟','How many times did you clap?','Combien de fois as-tu frappé dans tes mains ?');`;
const afterPrompt = ` if(A&&act.kind==='clap'&&done)return tr('صِلِ الْمَقَاطِعَ وَانْطِقِ الْكَلِمَةَ كَامِلَةً.','Blend the syllables and say the whole word.','Réunis les syllabes et dis le mot en entier.');
 if(A&&act.kind==='clap'&&mem.clapped)return tr('كَمْ مَرَّةً صَفَّقْتَ؟','How many times did you clap?','Combien de fois as-tu frappé dans tes mains ?');`;

const beforePanel = ` case 'clap':return stack(line(A&&done?(r?'حَالْ':'بِ &nbsp; | &nbsp; لَالْ'):cue,'wordCue')+(mem.clapped?flex([1,2].map(n=>choice(n,'<bdi>'+n+'</bdi>'+'<div class="place">'+'<i class="hot"></i>'.repeat(n)+'</div>','posBtn')).join(''),'options'):btn('clapped',icon('tick')+tr('صَفَّقْتُ','I clapped','J’ai frappé dans mes mains'),'spoken')));`;
const afterPanel = ` case 'clap':{
  const sound=text=>(typeof lamAudioButton==='function'&&lamAudioButton(text))||
   '<span class="lamClapTeacher" lang="'+locale[lang]+'">'+tr('مَعَ مُعَلِّمِي','With my teacher','Avec mon professeur')+'</span>';
  const word=flex(line(cue,'wordCue')+sound(cue),'lamClapWord');
  if(done){
   const n=act.clapParts[r].length;
   const count=tr(n===3?'ثَلَاثُ تَصْفِيقَاتٍ!':'تَصْفِيقَتَانِ!',n+' claps!',n+' fois !');
   mem.feedback='<bdi lang="'+locale[lang]+'" dir="'+(lang?'ltr':'rtl')+'">'+count+'</bdi>';
   const parts=act.clapParts[r].map(text=>stack('<bdi dir="rtl">'+text+'</bdi>'+sound(text),'lamClapPart')).join('');
   return stack(flex(parts,'lamClapParts')+word,'lamClapResult');
  }
  const counts=()=>flex([1,2,3].map(n=>choice(n,'<bdi>'+n+'</bdi><div class="place" aria-hidden="true">'+'<i class="hot"></i>'.repeat(n)+'</div>','posBtn')).join(''),'options');
  return stack(word+(mem.clapped?counts():btn('clapped',icon('tick')+tr('صَفَّقْتُ','I clapped','J’ai frappé dans mes mains'),'spoken')));
 }`;

const beforeAnswer = ` case 'clap':return 2-r;`;
const afterAnswer = ` case 'clap':return act.clapParts[r].length;`;

const beforePick = ` case 'pick':if(i!==correct())return wrong(el);mem.picked=i;right();break;`;
const afterPick = ` case 'pick':
  if(A&&act.kind==='clap'){
   if(!mem.clapped)return;
   const label=text=>'<bdi lang="'+locale[lang]+'" dir="'+(lang?'ltr':'rtl')+'">'+text+'</bdi>';
   if(i!==correct())return wrong(el,label(tr('صَفِّقْ مَرَّةً أُخْرَى وَعُدَّ.','Clap again and count.','Frappe encore et compte.')));
   mem.picked=i;
   return right('');
  }
  if(i!==correct())return wrong(el);mem.picked=i;right();break;`;

const cssAnchor = '.lamStage .clipBtn{flex-shrink:0}';
const css = `.lamStage.clap .lamClapParts{direction:rtl;gap:clamp(8px,2vw,24px)}
.lamStage.clap .lamClapPart{
 width:clamp(84px,24vw,155px);gap:4px;align-self:stretch;justify-content:space-between;
 font-size:clamp(42px,min(7vw,8dvh),76px);line-height:1.4;
 padding:6px 4px 10px;background:white;border:2px solid var(--line);border-radius:18px;
}
.lamStage.clap .lamClapWord{gap:clamp(10px,2vw,22px);direction:rtl}
.lamStage.clap .lamClapResult .wordCue{color:var(--green)}
.lamStage.clap .lamClapTeacher{max-width:9em;color:#514380;font:700 17px/1.5 var(--n);text-wrap:balance}
.lamStage.clap .lamClapTeacher:not([lang=ar]){font:600 14px/1.25 var(--ui);direction:ltr}
.lamStage.clap .spoken{min-height:44px;height:auto}
.lamStage.clap .lamHear172{min-width:44px;min-height:44px}
.lamStage.clap + #feedback bdi:not([lang=ar]){font:700 clamp(17px,2.5dvh,24px)/1.3 var(--ui)}
@media(max-height:375px) and (orientation:landscape){
 #prompt[lang=en]:has(+ .lamStage.clap){font-size:18px;line-height:1.2}
}
@media(max-height:600px) and (orientation:landscape){
 .lamStage.clap .lamClapResult{flex-direction:row;gap:4vw}
 .lamStage.clap .lamClapPart{padding:3px;width:min(16vw,110px);font-size:9dvh}
 .lamStage.clap .posBtn{gap:4px;padding:4px 10px}
}
@media(max-height:375px) and (orientation:landscape){
 .lamStage.clap>.stack{flex-direction:row;gap:3vw}
 .lamStage.clap .options{width:min(53vw,360px);gap:8px}
 .lamStage.clap .posBtn{min-width:0;flex:1;padding:3px 4px;line-height:1.2}
 .lamStage.clap .place i{width:clamp(12px,2.3vw,18px)}
 .lamStage.clap .lamClapTeacher{max-width:6em}
 .lamStage.clap .lamClapPart{gap:1px;line-height:1.25}
 .lamStage.clap .spoken{max-width:48vw}
}`;

const changes = new Map([
 ['1/content.js', [[beforeContent,afterContent]]],
 ['1/activities.js', [[beforePrompt,afterPrompt],[beforePanel,afterPanel],[beforeAnswer,afterAnswer],[beforePick,afterPick]]],
 ['1/lam.css', [[cssAnchor,cssAnchor+'\n'+css]]]
]);

export function patch12(name,source){
 const edits=changes.get(name);
 if(!edits)return source;
 for(const [before,after] of edits){
  const conflict=()=>new Error('Lam T12, missing or duplicate anchor in '+name+' – '+before.slice(0,50));
  if(source.includes(after)){
   const rest=source.replace(after,'');
   if(rest.includes(before)||rest.includes(after))throw conflict();
   continue;
  }
  if(source.split(before).length!==2)throw conflict();
  source=source.replace(before,()=>after);
 }
 return source;
}
