// Lesson 2, after the pronunciation, worksheet and session corrections.
// All buttons use the shared player. Listening is never a lesson action.
function edit(source, from, to) {
  if (source.split(from).length !== 2) throw Error('Unexpected Mim source near ' + from.slice(0, 50));
  return source.replace(from, () => to);
}

const audio = String.raw`
function m174MeemAudio(){
 const player=window.Arem174;
 if(!player)return;
 player.stop();
 const work=$('#work');
 const keys={
  'مَ':'ma','مِ':'mi','مُ':'mu','مَا':'maa','مِي':'mee','مُو':'moo','مَرْ':'mar','يَ':'ya',
  'مَدْرَسَة':'madrasa','مَامَا':'mama','مِفْتَاح':'miftah','قَمِيص':'qamees',
  'مُعَلِّم':'muallim','لَيْمُون':'laymoon','قَمَر':'qamar','قَلَم':'qalam','مَرْيَمُ':'maryam',
  'بَ':'ba','بَا':'baa','بِي':'bii','بُ':'bu','بَاب':'door'
 };
 const listen=tr('أَسْتَمِعُ','Listen','Écouter');
 const hear=word=>keys[word]?player.button(keys[word],listen+' · '+word):'';
 const pair=word=>'<span class="m174-pair" dir="rtl">'+word+hear(word)+'</span>';
 const row=words=>'<div class="m174-row" dir="rtl">'+words.map(pair).join('')+'</div>';
 const append=(el,html)=>el.insertAdjacentHTML('beforeend',html);
 // A listening question has a neutral label, away from the choices.
 const cue=word=>append($('#prompt'),player.button(Array.isArray(word)?word.map(w=>keys[w]):keys[word],listen));
 const spots=()=>work.querySelectorAll('.spot.filled').forEach(el=>append(el,hear(el.textContent)));
 const reviewChoice=(option,text)=>{
  const box=document.createElement('div');
  box.className='m174-choice';
  option.replaceWith(box);box.append(option);append(box,hear(text));
 };
 switch(act.kind){
 case 'discover':
  // Keep the two listen buttons outside the original picture/attempt button.
  work.querySelectorAll('.wordCard').forEach(card=>{
   const i=+card.dataset.i,box=document.createElement('div');
   box.className='m174-card';
   card.replaceWith(box);
   box.append(card);
   append(box,'<div class="m174-calls">'+hear(vocab[i])+hear(sounds[i])+'</div>');
  });
  break;
 // The task says to listen, then pick the picture. Never mark a picture.
 case 'picture':append(work.querySelector('.wordCue'),hear(vocab[r]));break;
 case 'paint':
  // The name without a final vowel is not the clapping exercise's مَرْيَمُ.
  if(done&&keys[variants[r]])append($('#prompt'),hear(variants[r]));
  break;
 case 'length':
  if(!done)cue(pairWords[r]);
  else work.querySelectorAll('.letterChoices .option').forEach((option,i)=>reviewChoice(option,stems[r][i]));
  break;
 case 'orderM':{
  const row=soundRows[r];
  append($('#prompt'),player.parts(row.key.map(i=>keys[row.cards[i]]),tr('الْمَقْطَعُ','Syllable','Syllabe')));
  if(done)spots();
  break;
 }
 case 'joinM':
  // In round 3 the example would speak the answer, even in help mode.
  work.querySelectorAll('.mSum').forEach(sum=>{
   const first=sum.querySelector('span'),result=sum.querySelector('.mergedM');
   append(first,hear(first.textContent));
   if(result&&(done||(r!==2&&sum.classList.contains('modelM'))))append(result,hear(result.textContent));
  });
  break;
 case 'locate':cue(vocab[where[r]]);break;
 case 'position':cue(vocab[order[r]]);break;
 case 'blend':cue(vocab[1]);if(done)spots();break;
 case 'split':append(work.querySelector('.wordCue'),hear(vocab[1]));break;
 case 'clap':{
  const item=splitRows[1-r];
  cue(item.word);
  if(done)work.querySelector('.wordCue').innerHTML=item.parts.map(pair).join(' / ');
  break;
 }
 case 'boundary':
  append(work.querySelector('.mWord'),hear(splitRows[r].word));
  if(done)spots();
  break;
 case 'flexM':
  if(done){
   const [from,choices,answer]=act.extra.rows[r];
   append(work.querySelector('.fpStem'),hear(from));
   reviewChoice(work.querySelector('.fpCorrect'),choices[answer]);
  }
  break;
 case 'read':
  // A second pass shuffles the cards. Use the actual displayed card.
  if(done){
   const card=work.querySelector('.plainRead');
   append(card,hear(card.textContent));
  }
  break;
 case 'writing':{
  const copy=tr('النَّسْخُ','Copying','Copie'),dict=tr('الْإِمْلَاءُ','Dictation','Dictée');
  const sheet=(title,body)=>'<details name="m174-writing"><summary>'+title+'</summary>'+body+'</details>';
  const copyRows=row(['مَ','مُ','مِ','مَا','مُو','مِي'])+row(['مِفْتَاح','قَمَر','قَلَم']);
  const dictation='<div class="m174-row" dir="rtl">'+['ma','maa'].map((key,i)=>
   '<span class="m174-pair">'+(i+1)+player.button(key,dict+' '+(i+1))+'</span>').join('')+'</div>';
  work.querySelector('.writingTitle').insertAdjacentHTML('afterend',
   '<div class="m174-sheet">'+sheet(copy,copyRows)+sheet(dict,dictation)+'</div>');
  break;
 }
 case 'penCompare':cue(act.extra.rows[r][0]);break;
 case 'check':
  if(done&&r===3)work.querySelector('.questionLine').insertAdjacentHTML('afterend',row(['مَ','مُ','مِ','مَا','مُو','مِي']));
  if(done&&r===4)append(work.querySelector('.questionLine'),hear('مَ'));
  break;
 case 'gloss':
  if(r===2){
   work.querySelectorAll('.dictionary > div > b').forEach(word=>append(word,hear(word.textContent)));
   const forms=work.querySelector('.lexline.forms');
   forms.innerHTML=forms.innerHTML.replace(/مِفْتَاح|قَمَر|قَلَم/g,pair);
  }
  break;
 }
}
`;

function lesson(source) {
  if (source.includes('function m174MeemAudio()')) return source;
  const prompt = 'prompt.innerHTML=promptText();';
  return edit(edit(source, 'function render(){', audio+'function render(){'), prompt, prompt+'\n m174MeemAudio();');
}

function example(source) {
  const show = "$('#work').innerHTML=joinM(show);";
  if (source.includes(show+'\n m174MeemAudio();')) return source;
  return edit(source, show, show+'\n m174MeemAudio();');
}

function board(source) {
  const select = 'function select(j){';
  // The abbreviated learner script can omit the entire writing board.
  if (!source.includes('const mimAttempts=') || !source.includes(select) ||
      !source.includes('hidden=!hidden;') || source.includes('function mimBoardAudio174(')) return source;
  // Remove the replay button in memory mode. Do not touch the drawing state.
  return edit(edit(source, select, String.raw`function mimBoardAudio174(j,hide){
   if(l!==2||!window.Arem174)return;
   window.Arem174.stop();
   q('#studioTitle [data-m174]')?.remove();
   if(hide)return;
   const text=examples[j][0],key={'مَ':'ma','مِ':'mi','مُ':'mu','مَا':'maa','مُو':'moo','مِي':'mee'}[text];
   if(key)q('#studioTitle').insertAdjacentHTML('beforeend',window.Arem174.button(key,tr('سَمَاعُ ','Listen to ','Écouter ')+text));
  }
  function select(j){
   mimBoardAudio174(j,false);`), 'hidden=!hidden;', 'hidden=!hidden;mimBoardAudio174(ex,hidden);');
}

const style = `<style data-m174-meem>
#prompt [data-m174],#work :is(.wordCue,.plainRead,.mWord,.fpStem,.questionLine,.dictionary b) [data-m174]{vertical-align:middle;margin-inline-start:.24em}
#work .m174-card{position:relative;width:min(32vw,455px);--line174:clamp(46px,8.7dvh,83px)}
#work .m174-card .wordCard{box-sizing:border-box;width:100%;min-width:0;gap:0;padding:8px 4px}
#work .m174-card .wordCard :is(strong,.syll){display:block;box-sizing:border-box;width:100%;height:var(--line174);line-height:var(--line174);padding:0 0 0 42px}
#work .m174-calls{position:absolute;left:8px;bottom:10px;display:grid;grid-auto-rows:var(--line174);align-items:center}
#work .m174-choice,#work .m174-pair,#work .m174-row,#work .mSum :is(span,strong){display:inline-flex;align-items:center;justify-content:center;gap:6px}
#work .m174-choice{flex-direction:column}
#work .m174-row{display:flex;gap:6px 14px;flex-wrap:wrap;font-size:clamp(24px,4dvh,36px)}
#work .m174-sheet{font:700 clamp(20px,3.4dvh,29px)/1.5 var(--n)}
#work .m174-sheet summary{cursor:pointer;color:var(--purple)}
#work .m174-sheet details[open]{padding-block-end:6px}
#work .m174-sheet .m174-row{margin-top:6px}
#work .m174-pair{white-space:nowrap}
#work .dictionary>div>b{font:inherit}
#work .mSum :is(span,strong):has([data-m174]){flex-direction:column;gap:0}
#work .mSum{align-items:baseline}
.studio80 #studioTitle [data-m174]{vertical-align:middle;margin-inline-start:8px}
@media(max-width:720px){
 #work .m174-card{width:47%;--line174:clamp(44px,6.6dvh,65px)}
 #work .m174-card .wordCard{font-size:clamp(25px,7.6vw,40px)}
 #work .m174-calls{left:5px}
 #work .dictionary{column-gap:3px}
 #work .dictionary [data-m174]{display:flex;margin:auto}
 #work .wordCue:has(.m174-pair){font-size:clamp(30px,9vw,52px)}
 #work .m174-row{gap:5px 10px}
}
@media(orientation:landscape) and (max-height:520px){
 #work .m174-card{--line174:40px}
 #work .mSum :is(span,strong):has([data-m174]){flex-direction:row;gap:4px}
 #work .m174-sheet,#work .m174-row{font-size:20px}
}
</style>`;

export function withM174Meem(name, source) {
  if (name === '1/classroom.js') return board(source);
  if (name === '1/introductions/lesson.js') return lesson(source);
  if (name === '1/introductions/mim.js') return example(source);
  if (name !== '1/introductions/index.html' || source.includes('data-m174-meem')) return source;
  // Both audience builds can deliver inline scripts or separate resources.
  const page=source.replace(/(<script\b[^>]*>)([\s\S]*?)(<\/script>)/gi, (tag, open, body, close) => {
    if (/\ssrc\s*=/i.test(open)) return tag;
    if (body.includes('function render(){') && body.includes('prompt.innerHTML=promptText();')) body=lesson(body);
    if (body.includes('function toggleJoinExample(el){')) body=example(body);
    if (body.includes('const mimAttempts=')) body=board(body);
    return open+body+close;
  });
  return edit(page, '</head>', style+'</head>');
}
