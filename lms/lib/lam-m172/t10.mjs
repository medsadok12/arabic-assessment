// Lesson 3, part 3, exercise 10. Keep the shared tile handler and all lesson 4 data intact.
const oldContent = ` add(2,7,'مَقْطَعَانِ','form',10,['رَتِّبِ الْمَقْطَعَيْنِ.','Put the two syllables in order.','Remets les deux syllabes dans l’ordre.'],['بِ، لَال. بِلَال.'],'دعه يحاول أوّلًا. ادمج المقطعين دون فصل الباء عن حركتها.');`;
const newContent = ` const lamParts10=['بِ','لَا','لٌ'];
 add(2,7,'أُرَكِّبُ الْكَلِمَةَ','form',10,['رَتِّبِ الْمَقَاطِعَ لِتُكَوِّنَ الْكَلِمَةَ.','Put the syllables in order to make the word.','Remets les syllabes dans l’ordre pour former le mot.'],[lamParts10.join(' / ')+' ← '+lamParts10.join('')],'انطق «بِلَالٌ» بالتنوين دون تقطيع. دع الطفل يختار المقاطع من اليمين إلى اليسار، ثمّ يقرأ الاسم موصولًا. عند الحاجة، انطق المقاطع الثلاثة ثمّ صِلْها. نسمع نون التنوين ونكتب علامته على اللّام الأخيرة دون إضافة نون.');
 steps.at(-1).lamParts=lamParts10;`;

const oldPool = `  case 'form':if(A||r===2)return [['لَال','بِ'],['بِ','لَال']];`;
const newPool = `  case 'form':
    if(A){const parts=act.lamParts;return [[parts[1],parts[2],parts[0]],parts]}
    if(r===2)return [['لَال','بِ'],['بِ','لَال']];`;

const oldPrompt = ` case 'orderL':if(done)return tr('اِقْرَأِ الْمَقَاطِعَ بِالتَّرْتِيبِ.','Read the syllables in order.','Lis les syllabes dans l’ordre.');break;`;
const newPrompt = `${oldPrompt}
 case 'form':if(done)return tr('اِقْرَأِ الْكَلِمَةَ بِالتَّنْوِينِ.','Read the word with its final tanwīn.','Lis le mot en prononçant le tanwīn final.');break;`;

const oldPanel = ` case 'orderL':return lamPickSlots();`;
const newPanel = `${oldPanel}
 case 'form':{
  const [pool,parts]=tilepool(),used=mem.used||[],word=parts.join('');
  const group=(box,sound)=>'<div class="lamPart10">'+box+(sound?lamAudioButton(sound):'')+'</div>';
  const slots=parts.map((v,n)=>{
   const filled=n<used.length;
   const box='<div class="spot '+(filled?'filled':n===used.length?'pending':'')+'">'+(filled?pool[used[n]]:'<small>'+(n+1)+'</small>')+'</div>';
   return group(box,done?v:'')
  }).join('');
  const next=done?flex(line(word,'assembled')+lamAudioButton(word),'lamResult10'):
   '<div class="bank">'+pool.map((t,i)=>group(btn('tile',t,'piece',i,used.includes(i)?'disabled':''),t)).join('')+'</div>';
  return stack(imgs(photos[1],tr('صُورَةُ وَلَدٍ','A boy','Un garçon'),'tinyObject')+'<div class="spots">'+slots+'</div>'+next,'building lamBuild10')
 }`;

const cssAnchor = '.lamStage .lBuilder .piece:disabled{opacity:.20}';
const css = `${cssAnchor}
.lamBuild10 .lamPart10{display:flex;flex-direction:column;align-items:center;gap:11px}
.lamBuild10 .piece:disabled{visibility:visible;opacity:.42;box-shadow:none}
.lamBuild10 :is(.spot,.piece){width:clamp(66px,21vw,124px)}
.lamBuild10 .lamResult10{gap:14px}
.lamBuild10 .lamResult10 .assembled{font-size:clamp(36px,6.3dvh,65px)}
.lamBuild10.stack{gap:clamp(10px,1.7dvh,20px)}
.lamBuild10 .tinyObject{height:min(12dvh,24vw,152px)}
@media(max-height:700px) and (orientation:landscape) {
 .lamBuild10.stack{display:grid;grid-template-columns:auto auto;gap:8px 4vw}
 .lamBuild10 .tinyObject{grid-row:1/3;height:25dvh}
}
@media(max-height:560px) and (orientation:landscape) {
 .lamBuild10 .lamPart10{flex-direction:row;gap:5px}
 .lamBuild10.building:not(.sentences) :is(.spot,.piece){width:11vw;min-width:44px;min-height:42px;padding:1px 3px;font-size:clamp(24px,6.5dvh,34px)}
 .lamBuild10 .lamResult10 .assembled{font-size:clamp(26px,7.8dvh,36px)}
}`;

const edits = new Map([
 ['1/content.js', [[oldContent,newContent]]],
 ['1/activities.js', [[oldPool,newPool]]],
 ['1/lam.js', [[oldPrompt,newPrompt],[oldPanel,newPanel]]],
 ['1/lam.css', [[cssAnchor,css]]]
]);

export function patch10(name,source){
 for(const [before,after] of edits.get(name)??[]){
  const hit=source.indexOf(after);
  const original=hit<0?source:source.slice(0,hit)+before+source.slice(hit+after.length);
  const pos=original.indexOf(before);
  if(pos<0||pos!==original.lastIndexOf(before)||hit!==source.lastIndexOf(after))
   throw new Error('Unexpected lam t10 anchor in '+name+' '+before.slice(0,40));
  if(hit<0)source=source.slice(0,pos)+after+source.slice(pos+before.length);
 }
 return source;
}
