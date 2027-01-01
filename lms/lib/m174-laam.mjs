// Applied only to the Lam delivery, after m172 and the classroom corrections.
// Reuse the same transformations for each role's inline and external assets.
const scripts = new Map([
  ['1/lam.js', ['function lamPrompt(){', lesson]],
  ['1/activities.js', ['const lamReadingCards=', activities]],
  ['1/classroom.js', ['function traceInstruction(){', board]],
]);

function edit(source, before, after) {
  if (source.split(before).length !== 2) {
    throw Error('Unexpected Lam source near ' + before.slice(0, 42));
  }
  return source.replace(before, () => after);
}

export function withM174Laam(name, source) {
  if (name === '1/lesson.html') {
    return source.replace(/(<(script|style)\b[^>]*>)([\s\S]*?)(<\/\2>)/gi, (tag, open, type, body, close) => {
      if (/\ssrc\s*=/i.test(open)) return tag;
      if (type.toLowerCase() === 'style') {
        if (body.includes('.lamStage .lamHear172')) body = style(body);
      } else {
        for (const [marker, apply] of scripts.values()) if (body.includes(marker)) body = apply(body);
      }
      return open + body + close;
    });
  }
  if (name === '1/lam.css') return style(source);
  const patch = scripts.get(name);
  return patch ? patch[1](source) : source;
}

// The uninflected discovery names are deliberately separate from the
// contextual parts/bilal and parts/halun in m172 (assembly and clapping).
const models = `
const lamKeys174={
 'لَ':'la','لُ':'lu','لِ':'li','لَا':'laa','لُو':'loo','لِي':'lee',
 'مَا':'maa','مِ':'mi','مُو':'moo','بَا':'baa',
 'لَام':'laam','حَال':'haal','بِلَال':'bilal','مَامَا':'mama',
 'لَبَن':'laban','لِسَان':'lisan','لُعْبَة':'luba','حَلِيب':'haleeb',
 'بَالُون':'baloon','قَلَم':'qalam','فِيل':'feel','لَيْلَى':'layla'
};
function lamModel174(text,label){
 if(!window.Arem174)return '';
 return window.Arem174.button(lamKeys174[text],label||tr('سَمَاعُ ','Listen to ','Écouter ')+text)
}
function lamPaper174(dictation){
 const models=tr('نَمَاذِجُ الْكِتَابَةِ','Writing models','Modèles d’écriture');
 const listen=tr('الْإِمْلَاءُ','Dictation','Dictée');
 const rows=dictation?[['لَ','لِ']]:[['لَ','لُ','لِ'],['لَا','لُو','لِي'],['لَبَن','قَلَم','فِيل']];
 const cards=rows.map(row=>flex(row.map((text,i)=>{
  const label=dictation?listen+' '+(i+1):null;
  return stack('<bdi lang="ar">'+(dictation?i+1:text)+'</bdi>'+lamModel174(text,label),'lamCard174')
 }).join(''),'lamRow174')).join('');
 const toggle=btn('lamPaper',dictation?models:listen,'small',dictation?0:1);
 modal(dictation?listen:models,stack(cards+toggle,'lamPaper174'))
}
`;

function lesson(s) {
  if (s.includes('function lamModel174(')) return s;
  s = edit(s, 'function lamPrompt(){', models + 'function lamPrompt(){');
  s = edit(s, "'<span>'+a+'</span><i>+</i>", "'<span>'+a+lamModel174(a)+'</span><i>+</i>");
  // The third round's model may only be viewed through the original help flow.
  s = edit(s, "(value||'؟')+'</strong>", "(value||'؟')+(value&&(!model||r!==2)?lamModel174(value):'')+'</strong>");
  s = edit(s, 'i<used.length?row.cards[used[i]]:', "i<used.length?row.cards[used[i]]+(done?lamModel174(row.cards[used[i]]):''):");
  s = edit(s, "row.caption+'</div>'", `row.caption+(r===2?'<span class="lamCompare174">فِيل'+lamModel174('فِيل')+'</span>':'')+'</div>'`);
  return edit(s, "'textBtn lSheet')+say(", `'textBtn lSheet')+(window.Arem174?btn('lamPaper',icon('list',20)+tr('أَسْتَمِعُ وَأَكْتُبُ','Worksheet audio','Écouter pour écrire'),'small',0):'')+say(`);
}

// A listening cue contains neither a visible transcript nor a descriptive
// answer in the accessible name. Reading and self-check wait for completion.
const prompt = `
function promptText(){
 const raw=basePrompt174();
 if(!A||!window.Arem174)return raw;
 const cue=tr('أَسْتَمِعُ','Listen','Écouter');
 let sound='';
 switch(act.kind){
 case 'length':if(!done)sound=lamModel174(hearing[r],cue);break;
 case 'hearPos':sound=lamModel174(when[r],cue);break;
 case 'contrastL':sound=lamModel174(lamPlaces[r].word,cue);break;
 case 'penCompare':sound=lamModel174(act.extra.rows[r][0],cue);break;
 case 'orderL':{
  const row=lamDictation[r];
  sound=window.Arem174.parts(row.key.map(i=>lamKeys174[row.cards[i]]),tr('الْمَقْطَعُ','Syllable','Syllabe'));break
 }
 case 'paint':if(done)sound=lamModel174(paintWords[r]);break;
 case 'point':if(done)sound=lamModel174(where[r]);break;
 case 'breakWord':if(done)sound=lamModel174(vocab[1]);break;
 case 'readOwn':if(done)sound=lamModel174(lamReadingCards()[r]);break;
 case 'check':if(done&&r>=3)sound=lamModel174('لَ')+(r===3?lamModel174('لَا'):'');break;
 }
 return sound?'<span class="lamInstruction172"><span>'+raw+'</span>'+sound+'</span>':raw
}
function basePrompt174(){`;

function activities(s) {
  if (s.includes('function basePrompt174(')) return s;
  s = edit(s, 'function promptText(){', prompt);
  s = edit(s, "].map(x=>'<div>'+x+'</div>').join(forwardArrow)", "].map((x,i)=>'<div><span>'+x+'</span>'+lamModel174(['حَال','لَام','بِلَال'][i])+'</div>').join(forwardArrow)");
  s = edit(s, "line(coloredWord(i),'bigLabel')+line(tint(syll[i]),'chunk')",
    "line(coloredWord(i)+lamModel174(vocab[i]),'bigLabel')+line(tint(syll[i])+lamModel174(syll[i]),'chunk')");
  s = edit(s, "line(vocab[r],'wordCue')", "line(vocab[r]+(A&&(mem.lamAttempt||done)?lamModel174(vocab[r]):''),'wordCue')");
  s = edit(s, 'if(i!==correct())return wrong(el);mem.picked=i;right();break;', `if(i!==correct()){
   if(A&&act.kind==='picturePick'&&!mem.lamAttempt){
    mem.lamAttempt=true;
    document.querySelector('#work .wordCue')?.insertAdjacentHTML('beforeend',lamModel174(vocab[r]))
   }
   return wrong(el)
  }
  mem.picked=i;right();break;`);
  s = edit(s, "pairs[r].map((t,i)=>choice(i,t))", "pairs[r].map((t,i)=>A&&done&&window.Arem174?stack(choice(i,t)+lamModel174(t),'lamCard174'):choice(i,t))");
  s = edit(s, `'<div class="fpStem" dir="rtl">'+row[0]+'</div>'`,
    `'<div class="fpStem" dir="rtl">'+row[0]+(A&&act.kind==='flexL'&&done&&window.Arem174?lamModel174(row[0])+forwardArrow+row[1][row[2]]+lamModel174(row[1][row[2]]):'')+'</div>'`);
  return edit(s, 'function handle(a,i,el){', `function handle(a,i,el){
 if(A&&act?.kind==='writing'&&a==='lamPaper')return lamPaper174(i===1);`);
}

function board(s) {
  if (!s.includes('function traceInstruction(){') || s.includes('function boardVoice174()')) return s;
  s = edit(s, 'function traceInstruction(){', `function boardVoice174(){
   if(!lamInk||!window.Arem174||typeof lamModel174!=='function')return;
   window.Arem174.stop();
   q('.studioHead [data-m174]')?.remove();
   if(!hidden)q('#studioTitle').insertAdjacentHTML('afterend',lamModel174(ex<4?'لَام':examples[ex][0]))
  }
  function traceInstruction(){`);
  for (const body of ['traceInstruction()', 'hidden?memory:traceInstruction()']) {
    const set = 'instruction.textContent=' + body + ';';
    s = edit(s, set, set + 'boardVoice174();');
  }
  return s;
}

function style(s) {
  if (s.includes('.lamPaper174')) return s;
  return s + `
.lamStage.discover:not(.alifStage) .bigExtract>div,.lamStage .lSum :is(span,strong):has([data-m174]),.lamStage .spot:has([data-m174]){display:grid;justify-items:center;place-content:center}
.lamStage .lSum:has([data-m174]){align-items:baseline}
.lamStage :is(.bigLabel,.wordCue,.chunk,.fpStem,.lamCompare174) [data-m174]{vertical-align:middle;margin-inline-start:6px}
.lamBoard .studioHead [data-m174]{margin-inline-end:auto;padding:2px;border-radius:50%;width:42px;height:42px}
.lamStage .lamCompare174{display:inline-block;white-space:nowrap;margin-inline-start:1em}
.lamStage .fpStem:has([data-m174]){display:flex;align-items:center;justify-content:center;font-size:clamp(30px,8vw,60px)}
.lamStage .fpStem .dirArrow{margin-inline:8px;font-size:.54em}
.lamPaper174,.lamCard174{display:grid;gap:6px;justify-items:center}
.lamPaper174 .lamRow174{display:flex;justify-content:space-evenly;width:100%;direction:rtl;gap:6px}
.lamPaper174 .lamCard174 bdi{font-size:clamp(24px,7vw,42px);line-height:1.6}
@media(max-height:560px) and (orientation:landscape){
 .lamStage.joinL .lSum:has([data-m174]){align-items:center}
 .lamStage.joinL .lSum :is(span,strong):has([data-m174]){display:flex;align-items:center;gap:4px}
}
`;
}
