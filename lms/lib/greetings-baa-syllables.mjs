// M172 · The archive shares the same reading controller between audiences.
// Change only the joining and cutting rounds. Other modes still use the
// original words, sounds, and first-attempt scoring in rdMark.
const rounds = String.raw`// Cuts count base letters. Recordings follow the spoken pronunciation, including tāʾ marbūṭa.
const rdTanween={
 am:    {text:'صَبَاحٌ',cuts:[1,3],files:['sa','baa','hun']},
 owl:   {text:'بُومَةٌ',cuts:[2,3],files:['buu','ma','tun']},
 bilal: {text:'بِلَالٌ',cuts:[1,3],files:['bi','laa','lun']},
 doctor:{text:'طَبِيبٌ',cuts:[1,3],files:['ta','bii','bun']}
};
function rdIsParts(){
 return current?.kind==='literacy'&&current.mode==='parts'&&!current.comparison
}
function rdPartsDraw(){
 const r=data.r, chosen=data.chosen, solved=data.solved;
 const word=btn('rdReplay','<span class="rdWritten" dir="rtl" lang="ar">'+r.text+'</span>'+icon('sound',23),'rdReplay rdUtter','سماع '+r.text);
 const symbol='<svg aria-hidden="true" width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round"><circle cx="5.5" cy="18" r="3.2"/><circle cx="18.5" cy="18" r="3.2"/><path d="M7.8 15.7 20 3M16.2 15.7 4 3"/></svg>';
 const cutters=r.letters.slice(0,-1).map((g,i)=>{
  const mark=chosen.includes(i+1);
  return btn('rdCut',mark?icon('tick',22):symbol,'rdBlade'+(mark?' placed':''),langText('اِقْطَعْ بَعْدَ '+g,'Cut after '+g,'Coupe après '+g),i+1,mark?'disabled aria-pressed="true"':'aria-pressed="false"')
 }).join('');
 const lead=solved?'':'<div class="rdBlades">'+cutters+'</div>';
 const prompt=chosen.length?rdText('أَيْنَ الْقَصُّ الثَّانِي؟','Where is the second cut?','Où est la deuxième coupure ?'):rdText('اِخْتَرْ مَوْضِعَيْنِ لِلْقَصِّ.','Choose two places to cut.','Choisis deux endroits où couper.');
 const samples=r.parts.map((s,i)=>{
  const known=solved;
  const label=known?langText('سماع '+s,'Hear '+s,'Écouter '+s):langText('سماع المقطع '+['الأوّل','الثاني','الثالث'][i],'Hear syllable '+(i+1),'Écouter la syllabe '+(i+1));
  const body=known?'<span lang="ar">'+s+'</span>':'<b>'+(i+1)+'</b>';
  return btn('rdOne',body+icon('sound',23),'rdSample'+(known?' shown':''),label,i)
 }).join('');
 const listen=btn('rdSeries',icon('play',16)+'<span>'+langText('أَسْمَعُ الْمَقَاطِعَ','Play syllables','Écouter les syllabes')+'</span>','rdAll');
 const again=solved?btn('rdRestart',langText('أُعِيدُ الْقَصَّ','Cut again','Recommencer'),'rdRetry'):'';
 return '<div data-lang="'+lang+'" class="rdBoard'+(solved?' finished':'')+'">'+
  '<div class="rdCutWord">'+word+lead+'</div>'+(solved?'':prompt)+
  '<div class="rdSoundBox"><div class="rdSamples" dir="rtl" aria-live="polite">'+samples+'</div>'+
  '<div class="rdOptions">'+listen+again+'</div></div></div>'
}
// Keep the actual word in a single Arabic text run, including the lam-alif.
// Point at the measured grapheme boundaries without inserting any visible gaps.
function rdAlignCuts(){
 const run=$('.rdWritten'),blades=$$('.rdBlade');
 if(!run||!run.isConnected||!blades.length||!rdIsParts())return;
 const range=document.createRange(),node=run.firstChild,letters=data.r.letters;
 if(!range.getBoundingClientRect)return;
 let offset=0;
 const boxes=letters.map(g=>{
  range.setStart(node,offset);offset+=g.length;range.setEnd(node,offset);
  return range.getBoundingClientRect()
 });
 const markers=blades.map((button,i)=>{
  const a=boxes[i],b=boxes[i+1],rect=button.getBoundingClientRect();
  const boundary=(a.left+b.right)/2;
  return [button,boundary-(rect.left+rect.width/2)]
 });
 markers.forEach(([button,d])=>button.style.setProperty('--dx',d+'px'))
}
window.addEventListener('resize',()=>{if(document.querySelector('.rdBlades'))rdAlignCuts()});
function rdPlayParts(which){
 const controls=$$('.rdSample');
 const sequence=data.r.files.map((f,i)=>['parts/'+f,controls[i]]);
 if(which===undefined)return play(sequence);
 if(sequence[which])return play([sequence[which]])
}
function rdPartsAction(a,k,el){
 if(a==='rdSeries'){rdPlayParts();return true}
 if(a==='rdOne'){rdPlayParts(+k);return true}
 if(a==='rdRestart'){
  data.r.marked=[];data.solvedRounds.delete(data.round);rdRound(data.round);$('.rdBlade')?.focus({preventScroll:true});return true
 }
 if(a!=='rdCut')return false;
 const index=+k,r=data.r;
 if(data.solved||data.chosen.includes(index))return true;
 const keyboard=el?.matches(':focus-visible');
 hush();
 if(!r.cuts.includes(index)){
  rdMark(false);
  wrong(el,langText('حَاوِلْ مَرَّةً أُخْرَى.','Try again.','Essaie encore.'));
  return true
 }
 data.chosen.push(index);r.marked=[...data.chosen];
 if(data.chosen.length===r.cuts.length){
  data.solved=true;data.solvedRounds.add(data.round);rdMark(true);rdDraw();
  if(data.solvedRounds.size===data.sequence.length){
   if(data.round===data.sequence.length-1)complete('أَحْسَنْتَ!',false);
   else{done.add(pos);message('أَحْسَنْتَ!','yes');nextAble()}
  }
  else {message('أَحْسَنْتَ!','yes');if(data.round!==data.sequence.length-1)nextAble()}
  if(keyboard)$('.rdSample')?.focus({preventScroll:true});
  if(auto)rdPlayParts();
 }else{
  message();rdDraw();
  if(keyboard)$('.rdBlade:not(:disabled)')?.focus({preventScroll:true});
  if(auto)rdPlayParts(index===r.cuts[0]?0:2)
 }
 return true
}

function rdRoundItem(word,mode){
 if((mode==='parts'||mode==='join')&&!current?.comparison){
  const spec=rdTanween[word],letters=baaLetters(spec.text);
  const parts=[...spec.cuts,letters.length].map((end,i)=>letters.slice(i?spec.cuts[i-1]:0,end).join(''));
  const row={word,...spec,letters,parts,marked:[]};
  if(mode==='parts')return row;
  const distractor={owl:'بُ',bilal:'بِي',am:'بَ',doctor:'بِ'}[word];
  const pieces=[...parts,distractor];
  const order=baaMix(pieces.map((_,i)=>i));
  const actual=order.filter(key=>key<parts.length);
  if(actual.every((key,i)=>i===key)){
   const a=order.indexOf(0),b=order.indexOf(1);
   [order[a],order[b]]=[order[b],order[a]]
  }
  return {...row,pieces,order}
 }`;
const resume = String.raw` if(rdIsParts()){
  data.chosen=[...data.r.marked];data.solved=data.chosen.length===data.r.cuts.length;
  if(data.solved)nextAble(data.round===data.sequence.length-1?'الجزء التالي':'التَّالِي')
 }`;
const draw = String.raw` if(rdIsParts()){
  $('#game').dataset.read='tanween';
  game(rdMarkers()+rdPartsDraw());
  rdAlignCuts();
  document.fonts?.ready.then(rdAlignCuts);
  return
 }`;

// Use callbacks when inserting code (including the lesson's $$ selector).
// Match every anchor in the same controller before making any changes.
const updates = [
  ['function rdRoundItem(word,mode){', rounds],
  [" if(current.mode==='join')$('.instruct').innerHTML=langCue();", resume + "\n if(current.mode==='join')$('.instruct').innerHTML=langCue();"],
  ["prompt.push([data.r.word,$('.rdReplay')", "prompt.push([data.r.files?'parts/'+data.r.word:data.r.word,$('.rdReplay')"],
  ['let s=words[word];', 'let s=data.r.text||words[word];'],
  ["'rdReplay rdFull','سماع '+words[word]", "'rdReplay rdFull','سماع '+(data.r.text||words[word])"],
  ["size=letters?r.letters.length:2", "size=letters?r.letters.length:r.parts.length"],
  ["rdText('اِلْمِسِ الْمَقْطَعَ الْأَوَّلَ، ثُمَّ الثَّانِيَ.','Tap the first syllable, then the second.','Touche la première syllabe, puis la deuxième.')",
   "rdText('اِلْمِسِ الْمَقَاطِعَ الثَّلَاثَةَ بِالتَّرْتِيبِ.','Tap the three syllables in order.','Touche les trois syllabes dans l’ordre.')"],
  [" $('#game').dataset.read=m;", draw + "\n $('#game').dataset.read=m;"],
  ['function readingAction(a,k,el){', 'function readingAction(a,k,el){\n if(rdIsParts()&&rdPartsAction(a,k,el))return true;'],
  ["current.mode==='letters'?item.letters.length:2", "current.mode==='letters'?item.letters.length:item.parts.length"],
];

function upgradeReading(source) {
  const start = source.indexOf(updates[0][0]);
  if (start < 0 || source.includes('const rdTanween=')) return source;
  const end = source.indexOf('</script>', start);
  let reading = source.slice(start, end < 0 ? undefined : end);
  if (!updates.every(([anchor]) => reading.includes(anchor))) return source;
  for (const [anchor, replacement] of updates) {
    reading = reading.replace(anchor, () => replacement);
  }
  return source.slice(0, start) + reading + (end < 0 ? '' : source.slice(end));
}

// Load the scoped styles once, whether reading.js is inlined or deferred.
// These are the two exercise styles from the approved comparison, without
// its navigation or any changes to the separate letter-analysis exercise.
const style = String.raw`<style data-baa-syllables>
/* Dictated syllables. Keep letter shaping intact above the cutting tools. */
.game.literacy[data-read=tanween]{--rh:clamp(8px,1.6svh,19px);gap:var(--rh);padding-block:var(--rh);min-width:0}
.rdBoard,.rdSoundBox,.rdCutWord,.rdSamples,.rdOptions,.rdAll,.rdBlades,.rdSample,.rdBlade,.rdUtter{display:flex;align-items:center;justify-content:center}
.rdBoard,.rdSoundBox,.rdCutWord{flex-direction:column;direction:rtl}
.rdBoard{width:100%;gap:var(--rh);--rise:clamp(16px,2.8svh,30px)}
.rdBoard .rdUtter{min-height:0;position:relative;padding:0 .06em 0;gap:0;font:750 clamp(62px,min(23vw,12svh),134px)/1.29 Naskh,serif}
.rdUtter .rdWritten{display:block;white-space:nowrap}
.rdUtter svg{position:absolute;right:calc(100% + 6px);width:clamp(21px,3.15svh,32px);height:auto}
.rdBlades{direction:rtl;gap:clamp(20px,5.2vw,58px);margin-top:var(--rise)}
.rdBlade{position:relative;isolation:isolate;width:clamp(44px,6.1svh,61px);aspect-ratio:1;border-radius:50%;border:1.5px solid #c8b9ef;box-shadow:0 3px #d8d1ec;color:var(--purple);background:white}
.rdBlade:before{content:'';position:absolute;left:calc(50% - 1px);bottom:calc(100% + 3px);height:var(--rise);width:0;border-left:2px dashed #8e7cc5;transform-origin:bottom center;transform:skewX(atan2(calc(-1 * var(--dx,0px)),var(--rise)))}
.rdBlade:after{content:'';position:absolute;left:calc(50% + var(--dx,0px) - 3px);bottom:calc(100% + var(--rise));width:6px;height:6px;border-radius:50%;background:currentColor}
.rdBlade.placed{color:var(--green);border-color:#38a390;background:#ebfbf5;box-shadow:0 3px #b2e6d9}
.rdBlade.placed:before{border-left:2px solid currentColor}
.rdBoard .rdHint{font-size:clamp(19px,2.9svh,27px);line-height:1.32}
.rdBoard .rdHint:not([lang=ar]){font-size:clamp(14px,2.1svh,21px)}
.rdSoundBox{gap:var(--rh)}
.rdSamples{gap:clamp(9px,1.6vw,19px)}
.rdSample{color:var(--purple);width:clamp(84px,min(26vw,17svh),174px);height:clamp(65px,10svh,98px);border-radius:18px;border:1.5px solid #d2cee9;box-shadow:0 4px #dcd8ee;background:white;gap:clamp(5px,1.2vw,15px);font:750 clamp(33px,min(9vw,5.7svh),60px)/1.38 Naskh,serif}
.rdSample b{font:800 clamp(16px,2.5svh,26px)/1.35 UI,sans-serif;min-width:1.4em;border-radius:50%;background:#f0ebff;color:#533cab}
.rdSample.shown{color:var(--green);background:#f1fffa;box-shadow:0 4px #b6e8da;border-color:#41a996}
.rdOptions{gap:clamp(12px,2.5vw,28px);min-height:44px}
.rdAll,.rdRetry{padding:5px 17px;font:700 clamp(17px,2.7svh,25px)/1.42 Naskh,serif;color:var(--purple);min-height:44px}
.rdAll{gap:10px;border-radius:28px;background:#ede8ff}
.rdAll svg{fill:currentColor}
.rdRetry{text-decoration:underline;text-underline-offset:5px}
.rdBoard[data-lang=en] :is(.rdAll,.rdRetry),.rdBoard[data-lang=fr] :is(.rdAll,.rdRetry){font:700 clamp(14px,2svh,18px)/1.25 UI,sans-serif;padding-inline:10px}
.rdBoard.finished{gap:clamp(19px,4svh,49px)}
.rdBoard.finished .rdSample{height:clamp(80px,14svh,137px);width:clamp(87px,min(27vw,20svh),193px);font-size:clamp(37px,min(10vw,7.3svh),72px)}
@media(hover:hover){.rdBlade:not(:disabled):hover,.rdSample:hover,.rdAll:hover{background:#f1efff;border-color:#8d75d8}}
.rdBoard .rdSample.talking{background:#5940bc;color:white;box-shadow:0 4px #452a9e;border-color:#5940bc}
@media(max-width:560px){
 .rdSample svg{width:19px}
 .rdSample.shown{flex-direction:column;gap:0;line-height:1.27}
 .rdSample.shown svg{width:17px;height:18px}
 .rdBoard .rdOptions{gap:7px}
 .rdBoard .rdUtter{font-size:min(22vw,11svh)}
 .rdBoard .rdSample,.rdBoard.finished .rdSample{width:27vw}
 .rdBoard[data-lang=fr] .rdOptions button{max-width:45vw}
}
@media(max-height:730px){
 .game.literacy[data-read=tanween]{--rh:7px}
 .rdBoard{--rise:16px}
 .rdBoard .rdUtter{font-size:min(21vw,10.4svh)}
 .rdBoard .rdSample{height:64px}
 .rdBoard .rdOptions{min-height:40px}
}
@media(max-height:540px) and (orientation:landscape){
 .game.literacy[data-read=tanween]{display:flex;flex-direction:column;padding:2px 0}
 .rdBoard,.rdBoard.finished{display:grid;grid-template-columns:auto auto;gap:6px 6vw}
 .rdBoard .rdUtter{font-size:min(11vw,15svh)}
 .rdBoard .rdHint{grid-row:2;grid-column:1;font-size:16px}
 .rdBoard .rdBlades{gap:21px}
 .rdBoard .rdBlade{width:40px}
 .rdBoard .rdSoundBox{grid-row:1/3;grid-column:2}
 .rdBoard .rdSample,.rdBoard.finished .rdSample{width:min(13vw,110px);height:clamp(58px,15svh,82px);font-size:clamp(28px,8svh,38px);gap:5px}
 .rdBoard .rdSample svg{width:16px}
 .rdBoard .rdOptions button{font-size:15px;padding:4px 7px}
}

/* Four tiles in the assembly task. Leave the separate letters task alone. */
.game.literacy[data-read=join] .rdPieces .rdPiece{width:min(20.4vw,17.5svh,180px)}
.game.literacy[data-read=join] .rdPieces{gap:min(2.2vw,19px)}
.game.literacy[data-read=join] .rdSlots .rdSlot{width:min(22vw,19svh,196px)}
.game.literacy[data-read=tanween] .rdSample{padding-inline:3px}
.game.literacy[data-read=tanween] .rdBlades{direction:rtl}
.game.literacy[data-read=tanween] .rdWritten{unicode-bidi:isolate}
@media(max-height:540px) and (orientation:landscape){
 .game.literacy[data-read=join] .rdPiece{width:min(13.8vw,18svh)}
 .game.literacy[data-read=join] .rdSlots .rdSlot{width:min(14.8vw,18svh)}
}
@media(max-width:520px) and (max-height:670px){
 .game.literacy[data-read=tanween]{--rh:5px}
 .rdBoard .rdSample{height:56px}
 .rdBoard .rdOptions button{min-height:36px;padding-block:3px}
 .rdBoard .rdHint{font-size:18px}
}
/* Keep the lesson navigation visible on small landscape screens. */
@media(max-height:350px) and (orientation:landscape){
 .game.literacy[data-read=tanween]{--rh:4px}
 .rdBoard{--rise:12px;gap:3px 4vw}
 .rdBoard .rdUtter{font-size:11svh}
}
</style>`;

export function withBaaSyllables(source) {
  const updated = upgradeReading(source);
  if (!updated.includes('</head>') || updated.includes('<style data-baa-syllables>')) return updated;
  const external = /<script\b[^>]*\bsrc=["'](?:\.\/)?reading\.js[?"']/.test(updated);
  if (!external && !updated.includes('const rdTanween=')) return updated;
  return updated.replace('</head>', () => style + '</head>');
}
