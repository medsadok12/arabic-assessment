// Keep the lesson's own audio queue, completion callbacks and role-specific
// scoring. Apply the same rules to the optional scripts and the bundled page.
const styles = `<style data-m174-baa>
.rdSlot.rdJoined,.syTile.sySet,.baaPick.soundTile{position:relative}
:is(.rdJoined,.syTile.sySet,.baaPick.soundTile)>.baaSpeaker{
 position:absolute;inset-inline-start:4px;bottom:3px;display:flex;pointer-events:none
}
.baaSpeaker svg{width:clamp(13px,2.4svh,20px);height:auto}
.rdSlots .rdJoined.talking,.syGrid .sySet.talking{background:var(--purple);color:white}
.multi .baaChoice{display:flex;align-items:center;gap:5px;min-width:0}
.multi .baaChoice .choice{flex:1;min-width:0;padding-inline:3px}
.multi .baaChoice .speaker{flex:0 0 40px;width:40px;height:40px}
</style>`;

// In a listening question a premature choice is neither a request for audio
// nor a graded response. Point the learner back to the explicit audio button.
function listenFirst(selector) {
  return `if(!$('${selector}.talking')){
   message(langText('اِضْغَطْ عَلَى زِرِّ السَّمَاعِ أَوَّلًا.','Press Listen first.','Appuie d’abord sur Écouter.'));
   $('${selector}')?.focus({preventScroll:true})
  }`;
}
const speaker = `'<span class="baaSpeaker" aria-hidden="true">'+icon('sound',18)+'</span>'`;

function reading(source) {
  // T16 uses the same voiced tanween as T18. Turn only already assembled
  // pieces into replay buttons. Never play or mark a distractor on selection.
  return source
    .replace("if(auto)rdSpeak('auto')", '')
    .replace("rdSpeak('auto');", '')
    .replace("\n rdSpeak(false)\n}", "\n}")
    .replace(/rdDraw\(\);(?:if\(!auto&&current\.phase===2[^\n]+?\{hush\(\)\}else )?rdSpeak\(true\);return true/, 'rdDraw();hush();return true')
    .replace("if(!$('.rdReplay.talking'))rdSpeak(false);", () => listenFirst('.rdReplay'))
    .replace("if(auto)rdPlayParts();", '')
    .replace("if(auto)rdPlayParts(index===r.cuts[0]?0:2)", '')
    .replace("const controls=$$('.rdSample');", () =>
      "const controls=$$(current.mode==='join'?'.rdJoined':'.rdSample');")
    .replace("const key=data.chosen[i];\n  return '<span class=\"rdSlot", () =>
      `const key=data.chosen[i];
  if(!letters&&r.files&&key!==undefined){
   const s=r.pieces[key];
   return btn('rdJoined',s+${speaker},'rdSlot rdGood rdJoined',langText('سماع '+s,'Hear '+s,'Écouter '+s),i)
  }
  return '<span class="rdSlot`)
    .replace('function readingAction(a,k,el){\n if(rdIsParts()', () =>
      `function readingAction(a,k,el){
 if(a==='rdJoined'){
  if(current.mode==='join'&&data.r.files&&data.chosen[+k]===+k)rdPlayParts(+k);
  return true
 }
 if(rdIsParts()`);
}

function pairs(source) {
  return source
    .replace("if(auto)baaPlay('auto');", '')
    .replace(/(?:if\(!auto&&current\.phase===2[^\n]+?\{hush\(\)\}else )?baaPlay\(true\);return true/, 'hush();return true')
    .replace("if(!$('.baaAgain.talking'))baaPlay(false);", () => listenFirst('.baaAgain'))
    .replace("baaReady();play([[r.word,$('.baaPlayWord')]]);", 'baaReady();')
    .replace('let seq=[[k,el]];', () => `for(const tile of $$('.baaPick.soundTile')){
   tile.setAttribute('aria-label','سماع '+words[tile.dataset.key]);
   tile.insertAdjacentHTML('beforeend',${speaker})
  }`)
    .replace("seq.push([r.word,$('.answerWord')])", '')
    .replace("  play(seq);return true\n }\n return false", "  return true\n }\n return false");
}

function syllables(source) {
  // T10 and T11 retain their explicit "in order" and example sequences.
  if (source.includes("if(a==='syReplay')")) return source;
  return source
    .replace('drawOrder();if(auto)playStep()', 'drawOrder();')
    .replace('drawJoin();if(auto)example()', 'drawJoin();')
    .replace("if(!$('.syListen.talking'))playStep();", () => listenFirst('.syListen'))
    .replace("wrong(el,t('retry'));if(auto)playStep();", "wrong(el,t('retry'));")
    .replace(/  const generation=token;\s*\/\/ Leave time[^\n]*\n  if\(auto\)wait\(420\)[^\n]*/, '')
    .replace("return btn('syPick',body,", () => `if(set)return btn('syReplay',body+${speaker},'syTile sySet','سماع '+words[k]+'، '+number,k);
   return btn('syPick',body,`)
    .replace("if(a==='syPlay'){playStep();return true}", `if(a==='syPlay'){playStep();return true}
   if(a==='syReplay'){if(dictation.slice(0,data.count).includes(k))play([[k,el]]);return true}`);
}

function lesson(source) {
  return source
    .replace('pos=-1,auto=true,current', 'pos=-1,auto=false,current')
    .replace(/tiny\('auto',auto\?[^\n]+?\)\+(?=tiny\('full')/, '')
    .replace(/if\(a==='auto'\)\{auto=!auto;[^\n]+/, '')
    .replace(/(?:if\(!auto&&current\.phase===2[^\n]+?\{hush\(\)\}else )?if\(current\.cue\)play\(\[\.\.\.instructionList\(true\),\.\.\.samples\(\)\]\)/, 'hush()')
    .replace(";play([[current.a,$('.letterBox')]])", '')
    .replace("el.getAttribute('aria-pressed')==='false');play([[k,el]]);", "el.getAttribute('aria-pressed')==='false');hush();")
    // T5: replay is a sibling of the selection, never a second answer. Add it
    // after the first check so no help is given on the independent attempt.
    .replace("if(a==='check'&&kind==='multi'){\n  const good=", () =>
      `if(a==='check'&&kind==='multi'){
  hush();
  for(const tile of $$('[data-a=toggleB]')){
   if(tile.parentElement.classList.contains('baaChoice'))continue;
   const row=document.createElement('div');row.className='baaChoice';
   const k=tile.dataset.key;
   tile.replaceWith(row);row.append(tile);
   row.insertAdjacentHTML('beforeend',btn('hear',icon('sound',20),'speaker sm','سماع '+words[k],k))
  }
  const good=`);
}

function discover(source) {
  // T1: entering a card is silent. Keep the word → syllable → word
  // sequence intact when the learner starts it, including its pauses.
  if (source.includes("$('advance').disabled=busy||running;")) return source;
  return source
    .replace('في كلّ بطاقة يسمع الطفل الكلمة،', 'في كلّ بطاقة يضغط الطفل على «أَسْتَمِعُ» ليسمع الكلمة،')
    .replace('if(ready){phase=2;reveal();controls()}\n else run();', 'if(ready){phase=2;reveal()}\n controls();')
    .replace("$('toggle').hidden=!started||busy;", "$('toggle').hidden=!started||busy||(!running&&!ready);")
    .replace("$('advance').disabled=busy||(started&&(!ready||running));", "$('advance').disabled=busy||running;")
    .replace("if(!started)button($('advance'),'play','أَبْدَأُ');",
      "if(!started)button($('advance'),'play','أَبْدَأُ');else if(!ready&&!running)button($('advance'),'play','أَسْتَمِعُ');")
    .replace("if(!started){begin()}\n else if(ready&&!isRunning())", "if(!started){begin()}\n else if(!ready&&!isRunning()){halt();phase=0;run()}\n else if(ready&&!isRunning())")
    .replace("if(rec.busy()||!isAuto())return;\n if(phase<0&&started)begin();else playExtra(lang,$('cue'));", '');
}

function matching(source) {
  return source
    .replace('عند الحاجة يضغط على الكلمة لسماعها. بعد الخطأ الأوّل يحاول مجدّدًا. بعد الثاني يسمع الكلمة ويرى المقطع ملوّنًا. إذا أوقفتَ القراءة التلقائيّة يضغط الطفل على الكلمة لسماعها.',
      'بعد المحاولة الأولى يمكنه الضغط على الكلمة لسماعها. بعد الخطأ الثاني يرى المقطع ملوّنًا.')
    .replace('ويستطيع الطفل لمسها لسماعها.', 'ويستطيع الطفل لمسها لسماعها بعد المحاولة الأولى.')
    .replaceAll("if(isAuto())play(t.key);", '')
    .replace("tell(isAuto()?'hint':'tap');", "tell('tap');")
    .replace("word.disabled=!!playing||pending||blocked;", `const attempted=run.curr.errors>0||run.curr.state!=='open';
 word.disabled=locked||!attempted;
 const soundIcon=word.querySelector('.speaker');if(soundIcon)soundIcon.hidden=!attempted;
 word.setAttribute('aria-label',(attempted?'سماع الكلمة ':'')+lookup[run.curr.key].text);`)
    .replace("if(playing||pending||blocked||run.curr.state!=='open')return;", "if(playing||pending||blocked||!run.curr.errors||run.curr.state!=='open')return;");
}

const edits = [
  ['function rdRoundItem(', reading],
  ['function baaAction(', pairs],
  ['const syllablePractice=', syllables],
  ['function action(a,k,el){', lesson],
  ['function mountDiscover(', discover],
  ['function mountWordPictures(', matching],
];

export function withM174Baa(name, source) {
  if (!/^1\/greetings\/(?:index\.html|(?:lesson|baa|reading|syllables|discover|word-pictures(?:-80)?)\.js)$/.test(name)) return source;
  for (const [marker, apply] of edits) {
    if (source.includes(marker)) source = apply(source);
  }
  if (name.endsWith('/index.html') && !source.includes('<style data-m174-baa>')) {
    source = source.replace('</head>', () => styles + '</head>');
  }
  return source;
}
