// Applied after withTalkRoles to the delivered, role-specific scripts or inline
// lesson. Teacher notes remain in the same short-lived Map as other lesson
// observations. No recording, name, or assessment leaves the page.
function replaceOnce(text, before, after) {
  if (!text.includes(before)) throw Error('Unexpected greetings assessment controller: ' + before.slice(0, 48));
  return text.replace(before, () => after);
}

function talkNotes(source) {
  if (!source.includes('id="talkGradeSummary"') || source.includes("meNotes.get('oral/talk6')")) return source;
  let script = replaceOnce(source, 'function mountTalk(host,', `window.addEventListener('pagehide',()=>{
 if(typeof meNotes!=='undefined')meNotes.get('oral/talk6')?.clear();
 for(const field of document.querySelectorAll('.talkGuide select[data-grade]'))field.selectedIndex=0;
 const summary=document.getElementById('talkGradeSummary');
 if(summary)summary.textContent='لم تُسجَّل ملاحظات بعد.'
});
function mountTalk(host,`);
  script = replaceOnce(script, 'const seen=new Set(), marks=new Map(), heard=new Set(),', `const marks=(typeof meNotes!=='undefined'&&meNotes.get('oral/talk6'))||new Map();
if(typeof meNotes!=='undefined')meNotes.set('oral/talk6',marks);
const seen=new Set(), heard=new Set(),`);
  // restart() still clears marks. Leaving an exercise always releases recordings.
  script = replaceOnce(script, 'function leave(){interrupt();rec.clear();seen.clear();marks.clear();heard.clear()}',
    'function leave(event){interrupt();rec.clear();seen.clear();heard.clear();if(event?.type==="pagehide")marks.clear()}');
  return replaceOnce(script, 'تبقى التقديرات حتى بدء جولة جديدة أو مغادرة الصفحة.',
    'تبقى التقديرات عند التنقّل بين التدريبات. تُمسح عند بدء جولة جديدة في هذا التدريب، أو بدء جلسة جديدة، أو مغادرة الدرس.');
}

// Each position stands for one scene in ONE direction of the dialogue. The
// opposite direction must be practised separately. Only explicit "I spoke"
// actions extend a scene's contiguous prefix, never a jump or media playback.
const progress = `const confirmedTurns=new Map();
const sceneKey=(p=page,r=round)=>r*scenes.length+p;
const countScenes=()=>scenes.reduce((n,s,p)=>n+Number(confirmedTurns.get(sceneKey(p,0))===s.lines.length)+Number(confirmedTurns.get(sceneKey(p,1))===s.lines.length),0);
const allScenes=()=>countScenes()===2*scenes.length;
function confirmTurn(){
 const key=sceneKey();
 turn++;
 if(turn>(confirmedTurns.get(key)||0)){
  confirmedTurns.set(key,turn);
  if(allScenes())markDone()
 }
 draw()
}
function resumeDialogue(){
 stop();$('pause').close();
 for(const r of [0,1])for(let p=0;p<scenes.length;p++){
  const confirmed=confirmedTurns.get(sceneKey(p,r))||0;
  if(confirmed<scenes[p].lines.length){visit(p,r,confirmed);return}
 }
}
$('resumeDialogue').onclick=resumeDialogue;
Object.assign(copy.ar,{partial:'الْحِوَارُ غَيْرُ مُكْتَمِلٍ.',progress:'الْمَوَاقِفُ الْمُكْتَمِلَةُ',of:'مِنْ',resumeDialogue:'نُكْمِلُ الْحِوَارَ',leaveDialogue:'نَنْتَقِلُ دُونَ إِتْمَامٍ'});
Object.assign(copy.en,{partial:'Conversation incomplete.',progress:'Completed scenes',of:'of',resumeDialogue:'Resume the conversation',leaveDialogue:'Continue without finishing'});
Object.assign(copy.fr,{partial:'Dialogue incomplet.',progress:'Scènes terminées',of:'sur',resumeDialogue:'Reprendre le dialogue',leaveDialogue:'Continuer sans terminer'});`;

function partnerProgress(source) {
  if (!source.includes('function mountPartner(') || !source.includes('if(round){markDone();advance()}')) return source;
  const patch = (a,b) => { source = replaceOnce(source,a,b); };
  patch('<button class="nav" id="continue"></button>', `<div id="sceneProgress" role="status" hidden></div>
  <button class="nav" id="resumeDialogue" hidden></button>
  <button class="nav" id="continue"></button>`);
  patch('function visit(n,pass=round,pos=0){', progress+'\nfunction visit(n,pass=round,pos=0){');
  patch('if(!complete()){turn++;draw()}', 'if(!complete()){confirmTurn()}');
  patch('visit(n,page?round:0,scenes[n].lines.length)', 'visit(n,page?round:0,confirmedTurns.get(sceneKey(n,page?round:0))||0)');
  patch("el.classList.toggle('past',i<page);", "el.classList.toggle('past',confirmedTurns.get(sceneKey(i))===scenes[i].lines.length);");
  patch("const go=ready?(page<3?'next':round?'finish':'swap'):'talk';", "const go=ready?(page<3?'next':round?(allScenes()?'finish':'next'):'swap'):'talk';");
  patch("write('title',round?'finished':'swapTitle');write('continue',round?'next':'start','next');", `const partial=round&&!allScenes(), t=labels();
 write('title',partial?'partial':round?'finished':'swapTitle');
 write('continue',partial?'leaveDialogue':round?'next':'start','next');
 $('resumeDialogue').hidden=$('sceneProgress').hidden=!partial;
 if(partial){
  write('resumeDialogue','resumeDialogue','chat');
  const summary=$('sceneProgress');
  summary.lang=lang;summary.dir=lang==='ar'?'rtl':'ltr';
  summary.textContent=[t.progress,countScenes(),t.of,scenes.length*2].join(' ')
 }`);
  patch("$('emblem').innerHTML=icon(round?'star':'swap');", "$('emblem').innerHTML=icon(partial?'list':round?'star':'swap');");
  patch('if(round){markDone();advance()}', 'if(round){advance()}');
  patch('function reset(){','function reset(){confirmedTurns.clear();');
  return source;
}

const rubric = `const coreSkills=['يحيّي زميله ويردّ التحيّة','يذكر اسمه','يجيب عن حاله','يردّ السؤال «وَأَنْتَ؟» أو «وَأَنْتِ؟»','يودّع زميله ويردّ الوداع'];
const goals=coreSkills.concat(['يبادر بالسؤال عن الاسم · إثراء','يبادر بالسؤال عن الحال · إثراء']);`;

function partnerGuide(source) {
  if (!source.includes('id="rubric"') || !source.includes("const goals=['يحيّي زميله ويردّ التحيّة'")) return source;
  const patch = (a,b) => { source = replaceOnce(source,a,b); };
  patch('الهدف أن يبادر كلّ طفل بالكلام ويجيب زميله في مواقف التحية والتعارف والسؤال عن الحال والوداع، قبل الانتقال إلى قراءة الباء.',
    'لاحظ كيف يحيّي الطفل زميله ويجيبه عن اسمه وحاله ويردّ السؤال ويودّعه. شجّعه على المبادرة بالسؤال دون اشتراطها في هذا الدرس.');
  patch('<h3>الانتقال إلى موقف</h3>', '<h3>الانتقال إلى موقف</h3><p>اختر أيّ موقف. لا تظهر علامة إتمام الحوار إلا بعد تأكيد الأدوار في المواقف الأربعة قبل التبادل وبعده. إذا بقيت مواقف، يمكنك العودة لإكمالها أو المتابعة دون تسجيل إنجاز كامل.</p>');
  patch('<h3>ملاحظة الأداء الشفهيّ</h3>', '<h3>ملاحظة الأداء الشفهيّ</h3><p>قيّم الإجابة وردّ السؤال كلًّا على حدة. تسجَّل المبادرة بالسؤال عن الاسم والحال للإثراء، ولا تدخل في حصيلة المهارات الأساسيّة.</p>');
  patch("const goals=['يحيّي زميله ويردّ التحيّة','يذكر اسمه ويسأل عن اسم زميله','يسأل عن الحال ويجيب ويردّ السؤال','يودّع زميله ويردّ الوداع'];",rubric);
  patch(`  const count=values.filter(Boolean).length;
  const student=people[seats[n-1]].name;
  if(!count)return student+' · لم يُقيَّم الأداء بعد.';
  return student+' · عدد المواقف التي أنجزها باستقلال '+values.filter(v=>v===1).length+' من أصل '+count+'.'`,
    `  const student=people[seats[n-1]].name;
  const part=marks=>marks.some(Boolean)?marks.filter(v=>v===1).length+' باستقلال من '+marks.filter(Boolean).length+' جرى تقييمها':'لم تُقيَّم بعد';
  return student+' · المهارات الأساسيّة '+part(values.slice(0,coreSkills.length))+' · المبادرة (إثراء) '+part(values.slice(coreSkills.length))+'.'`);
  return source;
}


// Match only within the intended controller. Other exercises use their own
// reset(), continue buttons and progress markers in the same packed HTML.
function inController(source, signature, change) {
  const at = source.indexOf(signature);
  if (at < 0) return source;
  const stop = source.indexOf('</script>',at);
  const tail = source.slice(at,stop < 0 ? undefined : stop);
  const returned = tail.match(/return\s*\{setLang,interrupt,destroy[^{}]*\}\s*;?\s*\}/);
  const length = returned ? returned.index + returned[0].length : tail.length;
  return source.slice(0,at) + change(tail.slice(0,length)) + source.slice(at+length);
}

// Only these reviewed staff digests allow edits to the guide. Omitting id is
// supported for the local two-version harness, which passes only reviewed
// staff scripts or guide-free fixtures. Production passes resource.id.
const staffIds = {
  '1/greetings/index.html': '25ea62fdf398cb22e30e3e1212aa1336a5daf5278491792d3843fd4c695aef5e',
  '1/greetings/talk.js': '8d23d336d8b566386febc5004f8bd71de54089c909a86a2b2f2e454bda248675',
  '1/greetings/partner.js': '3b3c2ebe5109d015416332ca1cc0f538143903689b8a57fce722c35785f0b2df',
};

export function withAssessment(name,source,id) {
  const staff = id === undefined || id === staffIds[name];
  if (staff && (name==='1/greetings/index.html'||name==='1/greetings/talk.js')) {
    source = inController(source,'function mountTalk(',talkNotes);
  }
  if (name==='1/greetings/index.html'||name==='1/greetings/partner.js') {
    source = inController(source,'function mountPartner(', body=>{
      const updated = partnerProgress(body);
      return staff ? partnerGuide(updated) : updated;
    });
  }
  return source;
}
