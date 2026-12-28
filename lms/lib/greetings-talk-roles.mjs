// One activity for the authenticated lesson and its separately served scripts.
// Keep the established role split. The selected asset ID comes exclusively
// from resolveUnitResource or prepareGreetings, never from URL parameters.
import { talkTitle } from './greetings-repeat-title.mjs';
const entry = '1/greetings/index.html';
const menu = '1/greetings/meet.js';
const activity = '1/greetings/talk.js';
const skin = '1/greetings/talk.css';
const partner = '1/greetings/partner.js';
const reviewed = {
  [partner]: ["3b3c2ebe5109d015416332ca1cc0f538143903689b8a57fce722c35785f0b2df", "379acb96efb669a55d36b6266d2c388af8a35edc8d696a5e1caafda1e92a644b"],
  [entry]: [
    "25ea62fdf398cb22e30e3e1212aa1336a5daf5278491792d3843fd4c695aef5e",
    "ae181e9cdb15ba6b98260f2d128201cda79d1ee486f872b128b72850b0ba5690"
],
  [menu]: [
    "3500ef79ee4e1c0c6f96d4a71debe5be8beab57b9425d2aedd968e212a23cabe",
    "0a1045da9cf008c31508f53e9f17d98a8c9902d56e80ea33d862049eece94f1a"
],
  [activity]: [
    "8d23d336d8b566386febc5004f8bd71de54089c909a86a2b2f2e454bda248675",
    "ad2bfa74daab658e046c29d275af8f4381ede1371301512b6caae91c589c15c4"
],
  [skin]: [
    "ad68c6c4717b47148273ac9cd76a26e9fa539c82caa8f0dc6fed46d5534b91b6",
    "ad68c6c4717b47148273ac9cd76a26e9fa539c82caa8f0dc6fed46d5534b91b6"
],
};

const oldLabel = "stage(1,'أَتَحَدَّثُ مَعَ الْحَاسُوبِ','echo','listenReply')";
const newLabel = "stage(1,'" + talkTitle + "','echo','listenReply')";
const link = '<link rel="stylesheet" href="talk.css?v=sami-maryam1">';

export function withTalkRoles({ name, id }, source) {
  const role = reviewed[name]?.indexOf(id) ?? -1;
  if (role < 0) return source;
  if (name === skin) return css;
  if (name === activity) return "'use strict';\n" + mountFor(role === 0);
  // The next activity's staff guide refers back to the old computer role.
  const linked = role === 0 && (name === entry || name === partner)
    ? source.replace('بعد أن أجاب الطفل عن الحاسوب، يتحاور الآن مع زميله.', 'بعد أن تحاور الطفل مع سامي ومريم، يتحاور الآن مع زميله.')
    : source;
  if (name === partner) return linked;
  const updated = linked.replace(oldLabel, newLabel);
  if (name === menu || updated.includes('class="talk-body"')) return updated;
  // Authenticated HTML may reference the JS by name or carry its entire
  // controller. Replace only mountTalk, leaving the surrounding script intact.
  const start = updated.indexOf('function mountTalk(');
  if (start === -1) return updated;
  const end = updated.indexOf('</script>', start);
  const boundary = updated.slice(start,end).match(/return\s*\{setLang,interrupt,destroy,guideSection,bindGuide\}\s*\}/);
  if (end < 0 || !boundary) throw Error('Unknown p2-t6 controller in private lesson');
  const script = mountFor(role === 0).trimEnd().replace(link, () => '<style>' + css + '</style>');
  return updated.slice(0,start) + script + updated.slice(start+boundary.index+boundary[0].length);
}

function mountFor(staff) {
  return controller.replace('/*TEACHER_GUIDE*/', () => staff ? staffGuide :
    "function guideSection(){return ''}\nfunction bindGuide(){}");
}

const staffGuide = `function guide(){
 return '<article><h3>أُجِيبُ ثُمَّ أُبَادِرُ</h3><p>في المواقف من 1 إلى 3 يؤدّي الطفل دور مريم في الردّ على التحيّة. من الموقف 4 إلى الوداع يؤدّي دور بلال، سواء أكان المتعلّم ولدًا أم بنتًا. في الموقف 4 تسأل مريم عن الاسم، وفي المواقف من 5 إلى 10 يتحدّث بلال مع سامي ومريم في كلّ زوج من المواقف. اترك الطفل يردّ السؤال من ذاكرته.</p>'+
 '<p>يسأل كلٌّ منهما بلالًا «كَيْفَ حَالُكَ؟». يردّ بلال على سامي «وَأَنْتَ؟» وعلى مريم «وَأَنْتِ؟». في المواقف الأربعة التالية يبدأ بلال بالسؤال عن الحال ثم عن الاسم. لا تلقّنه الحركة قبل أن يتكلّم.</p>'+
 '<h3>أثناء المحاولة</h3><p>يتكلّم الطفل في دوره، وله أن يسجّل صوته أو يحذف التسجيل ويعيده. بعد «أَجَبْتُ» أو «سَأَلْتُ» يظهر المثال. بعد إكمال الموقفين من النوع نفسه اضغط «أُقَارِنُ» لسماع الصيغتين بصوت واحد. تعرض «جولة جديدة» كلّ ثنائيّ بترتيب عشوائي.</p>'+
 '<p>اختر أيّ موقف من الأرقام أو الفهرس. تشمل المواقف 1 إلى 4 التحيّات والتعريف بالنفس، ويُختتم التدريب بالوداع. في الموقف الرابع اقبل اسم الطفل أو اسمًا يختاره. «اِسْمِي بِلَالٌ» مثال، ولا يُشترط ترديده.</p>'+
 '<h3>مَن يتكلّم؟</h3><p>يسمع الطفل سامي بصوت سلامة، ومريم بصوت حبيبة، وبلالًا بصوت أنس. شغّل جواب سامي عن حاله بعد «أجبتُ» في الموقف 5 أو «سألتُ» في الموقف 7، وجوابه عن اسمه بعد «سألتُ» في الموقف 9. أمهِل الطفل حتى يتكلّم قبل إظهار المثال.</p><p>عند إيقاف القراءة التلقائية، اضغط على سمّاعة السؤال لسماعه إن كان مسجّلًا. بعد تأكيد المحاولة، اضغط على سمّاعة أيّ عبارة مسجّلة لإعادتها، أو على الصورة لسماع الأدوار المسجّلة بالترتيب. اضغط على «أُحَاوِلُ مِنْ جَدِيدٍ» ليُخفي التدريب المثال ويعيد الطفل المحاولة. في «أُقَارِنُ» يقرأ قارئ واحد الصيغتين ليسمع الطفل الفرق بين الفتحة والكسرة.</p>'+
 '<h3>ألاحظ كيف يتكلّم الطفل</h3><p>سجّل الأداء قبل إظهار المثال. تأكيد المحاولة لا يمنح درجة. تبقى التقديرات حتى بدء جولة جديدة أو مغادرة الصفحة. لا يُرفع الصوت إلى أيّ حساب ويُحذف عند تغيير الموقف. أقصى مدّة للتسجيل 30 ثانية.</p><div id="rubric" style="display:grid;gap:9px">'+
 rounds.flatMap(r=>(r.kind==='reply'?['يُجِيبُ عَنْ حَالِهِ · '+names[r.partner],r.title]:[r.title]).map((title,n)=>{
  const key=r.id+n;
  return '<label style="display:flex;justify-content:space-between;align-items:center;gap:8px;flex-wrap:wrap"><span>'+title+'</span><select aria-label="'+title+'" data-grade="'+key+'">'+['لم ألاحظ بعد','بعد المثال','بمساعدة','باستقلال'].map((m,i)=>'<option value="'+i+'" '+(marks.get(key)===i?'selected':'')+'>'+m+'</option>').join('')+'</select></label>'
 })).join('')+'</div></article>'
}
function guideSection(){
 return '<section class="talkGuide panelGuide"><h3>6 · أتحدّث مع سامي ومريم</h3>'+guide()+'<p id="talkGradeSummary"></p></section>'
}
function bindGuide(dialog){
 const area=dialog.querySelector('.talkGuide');if(!area)return;
 const fields=area.querySelectorAll('select[data-grade]');
 function report(){
  const scores=Array.from(fields,el=>Number(el.value));
  const rated=scores.filter(Boolean).length,independent=scores.filter(s=>s===3).length;
  area.querySelector('#talkGradeSummary').textContent=rated?'سجّلتَ ملاحظتك على '+rated+' من '+scores.length+'. عدد المهارات التي أدّاها المتعلّم باستقلال هو '+independent+'.':'لم تُسجَّل ملاحظات بعد.'
 }
 for(const el of fields)el.onchange=()=>{marks.set(el.dataset.grade,+el.value);report()};
 report()
}
`;

const controller = `function mountTalk(host,{language='ar',isAuto=()=>false,previous=()=>{},completed:markDone=()=>{},advance=()=>{},startRound=1}){
const root=host.attachShadow({mode:'open'});
root.innerHTML=\`<link rel="stylesheet" href="talk.css?v=sami-maryam1"><div class="talk-body" lang="ar" dir="rtl"><nav><div class="wrap rail">
 <button id="index" aria-haspopup="dialog"><i data-icon="list"></i><span id="badge">أَتَحَدَّثُ مَعَ سَامِي وَمَرْيَمَ</span></button>
 <div id="steps" role="group" aria-label="المواقف"></div>
 <span id="count" dir="ltr"></span>
 <button id="reset" aria-label="إعادة التدريب بترتيب جديد"><i data-icon="shuffle"></i><span>جولة جديدة</span></button>
</div></nav>
<main>
 <section class="wrap board" aria-labelledby="instruction">
  <div class="prompt"><h1 id="instruction"></h1><button id="cue" class="sound" data-play="cue" aria-label="سماع التعليمة"><i data-icon="sound"></i></button></div>
  <div class="stage">
   <div class="picture">
    <button id="scene" aria-label="الاستماع إلى الحوار">
     <span id="photo" role="img"></span>
     <span id="tag1" class="tag"></span><span id="tag2" class="tag"></span>
    </button>
   </div>
   <div class="work">
    <div id="lines" aria-live="polite"></div>
    <div id="actions">
     <button id="record" class="secondary"></button>
     <button id="own" class="secondary" data-play="own" hidden></button>
     <button id="erase" class="secondary" hidden aria-label="حذف التسجيل"><i data-icon="trash"></i></button>
     <button id="retry" class="secondary" hidden></button>
    </div>
   </div>
  </div>
  <div id="message" role="status"></div>
 </section>
</main>
<footer><div class="wrap foot">
 <button id="prev" class="navbtn">السَّابِقُ</button>
 <div id="center"><span id="topic"></span><button id="contrast" hidden aria-haspopup="dialog"></button></div>
 <button id="next" class="navbtn primary"></button>
</div></footer>
<dialog id="panel" aria-labelledby="panelTitle">
 <div class="dialogTop"><h2 id="panelTitle"></h2><button class="tool" id="close" aria-label="إغلاق"><i data-icon="close"></i></button></div>
 <div id="inside"></div>
</dialog></div>\`;
const surface=root.querySelector('.talk-body');

// No generic readings in dialogue. Unrecorded turns are spoken live.
// Reader examples are available only in the separate comparison panel.
const TalkSix=(()=>{
 const names={bilal:'بِلَالٌ',sami:'سَامِي',maryam:'مَرْيَمُ'};
 const line=(person,text,file)=>({person,text,files:file?[file]:[]});
 const bilal=(text,name)=>line('bilal',text,'anas-l01/'+name+'.mp3');
 const maryam=(text,file)=>line('maryam',text,file);
 const oral=(person,text)=>line(person,text);
 const keyToCue={reply:'fillTalk',how:'priorHow',name:'priorName'};
 const phrases={reply:['وَأَنْتَ؟','وَأَنْتِ؟'],how:['كَيْفَ حَالُكَ؟','كَيْفَ حَالُكِ؟'],name:['مَا اسْمُكَ؟','مَا اسْمُكِ؟']};
 const sound=(kind,girl)=>'contrast/question-'+(kind==='reply'?'you':kind)+(girl?'F':'M')+'.mp3';
 const leadHow='كَيْفَ حَالُكَ؟', last='أَنَا بِخَيْرٍ، الْحَمْدُ لِلَّهِ.';
 const greeting=[
  {id:'morning',title:'تَحِيَّةُ الصَّبَاحِ',frame:['breakfast'],lead:bilal('صَبَاحُ الْخَيْرِ.','morning-fusha'),model:maryam('صَبَاحُ النُّورِ.','talk/a5.wav')},
  {id:'evening',title:'تَحِيَّةُ الْمَسَاءِ',frame:['evening-bilal','evening-maryam-right'],lead:bilal('مَسَاءُ الْخَيْرِ.','evening'),model:maryam('مَسَاءُ النُّورِ.','talk/a6.wav')},
  {id:'salam',title:'رَدُّ السَّلَامِ',frame:['greeting-bilal','greeting-maryam-right'],lead:bilal('السَّلَامُ عَلَيْكُمْ.','salam'),model:maryam('وَعَلَيْكُمُ السَّلَامُ.','repeat/t2.wav')},
  {id:'self',title:'أُعَرِّفُ بِنَفْسِي',frame:['name-bilal','name-maryam'],lead:maryam('مَا اسْمُكَ؟','reply11/q2.wav'),model:bilal('اِسْمِي بِلَالٌ.','name')}
 ];
 const bye={id:'bye',title:'الْوَدَاعُ',frame:['farewell-bilal','farewell-maryam'],lead:maryam('مَعَ السَّلَامَةِ.','talk/q4.wav'),model:bilal('إِلَى اللِّقَاءِ.','farewell')};
 const skills={reply:'أَرُدُّ السُّؤَالَ',how:'أَسْأَلُ عَنِ الْحَالِ',name:'أَسْأَلُ عَنِ الِاسْمِ'};
 function pair(kind,girl){
  const p=girl?'maryam':'sami',q=phrases[kind][+girl];
  const r={id:kind+'-'+p,kind,partner:p,title:skills[kind]+' · '+names[p],cue:keyToCue[kind],
   frame:girl?(kind==='name'?['name-bilal','name-maryam']:['how-bilal','how-maryam']):['boys']};
  if(kind==='reply'){
   r.lead=girl?maryam(leadHow,'habibah-t6/how-m.mp3'):line('sami',leadHow,'salama-t6/how-m.wav');
   const text='الْحَمْدُ لِلَّهِ، بِخَيْرٍ. '+q;
   r.model=girl?line('bilal',text,'anas-t6/fine-and-you-f.mp3'):bilal(text,'fine-and-you');
  }else if(kind==='how'){
   r.model=girl?bilal(q,'how'):line('bilal',q,'anas-t6/how-m.mp3');
  }else{
   r.model=line('bilal',q,girl?'anas-t6/name-f.mp3':'anas-t6/name-m.mp3');
  }
  if(kind==='name')r.follow=girl?maryam('اِسْمِي مَرْيَمُ.','talk/nameF.wav'):line('sami','اِسْمِي سَامِي.','salama-t6/name.mp3');
  else r.follow=girl?maryam('الْحَمْدُ لِلَّهِ، بِخَيْرٍ.','ask/howF.wav'):line(p,last,'salama-t6/fine.mp3');
  return r;
 }
 function sequence(random=false,previous=[]){
  const pairs=Object.keys(skills).map(kind=>[pair(kind,false),pair(kind,true)]);
  if(random){
   for(const a of pairs)if(Math.random()<.5)a.reverse();
   if(previous.length&&pairs.every((a,n)=>a[0].id===previous[4+n*2].id))pairs[Math.floor(Math.random()*3)].reverse();
  }
  return [...greeting,...pairs.flat(),bye];
 }
 return {names,phrases,skills,sequence,sound};
})();

class TurnRecorder {
  constructor(onChange = () => {}, onError = () => {}) {
    this.onChange = onChange;
    this.onError = onError;
    this.available = !!(navigator.mediaDevices?.getUserMedia && window.MediaRecorder);
    this.status = 'idle';
    this.seconds = 0;
    this.url = '';
    this._take = null;
  }

  async toggle() {
    if (this.status === 'pending') return this.cancel();
    if (this.status === 'recording') return this._stop(this._take);
    if (this.status === 'finishing') return;
    if (!this.available) return this.onError(new Error('Recording unavailable'));

    const take = this._take = { chunks: [] };
    this.status = 'pending';
    this.onChange();
    try {
      const stream = await navigator.mediaDevices.getUserMedia({audio: true});
      // A permission request may resolve after leaving the exercise.
      if (this._take !== take) {
        stream.getTracks().forEach(track => track.stop());
        return;
      }
      take.stream = stream;
      // Let the browser select its native container, including MP4 on Safari.
      const rec = take.rec = new MediaRecorder(stream);
      rec.ondataavailable = event => {
        if (this._take === take && event.data?.size) take.chunks.push(event.data);
      };
      rec.onerror = event => this._finish(take, false, event.error || new Error('Recording failed'));
      rec.onstop = () => this._finish(take, true);
      rec.start();
      this.status = 'recording';
      const start = performance.now();
      take.tick = setInterval(() => {
        if (this._take !== take || this.status !== 'recording') return;
        this.seconds = Math.min(30, Math.floor((performance.now() - start) / 1000));
        this.onChange();
      }, 1000);
      take.limit = setTimeout(() => this._stop(take), 30000);
      this.onChange();
    } catch (error) {
      this._finish(take, false, error);
    }
  }

  _stop(take) {
    if (this._take !== take || this.status !== 'recording') return;
    this.status = 'finishing';
    clearInterval(take.tick);
    clearTimeout(take.limit);
    // Wait for the final data event. Do not block navigation on a stalled recorder.
    take.flush = setTimeout(() => this._finish(take, false, new Error('Recording timed out')), 5000);
    try {
      if (take.rec.state !== 'inactive') take.rec.stop();
      this._release(take);
    } catch (error) {
      return this._finish(take, false, error);
    }
    if (this._take === take) this.onChange();
  }

  _release(take) {
    take.stream?.getTracks().forEach(track => track.stop());
    take.stream = null;
  }

  _finish(take, save, error) {
    if (this._take !== take) return;
    this._take = null;
    clearTimeout(take.limit);
    clearTimeout(take.flush);
    clearInterval(take.tick);
    const rec = take.rec;
    if (rec) {
      rec.ondataavailable = rec.onstop = rec.onerror = null;
      if (rec.state !== 'inactive') {
        try { rec.stop(); } catch { /* Still release every microphone track. */ }
      }
    }
    this._release(take);
    if (save) {
      try {
        if (!take.chunks.length) throw new Error('Empty recording');
        const type = take.chunks[0].type || rec.mimeType;
        const next = URL.createObjectURL(new Blob(take.chunks, {type}));
        if (this.url) URL.revokeObjectURL(this.url);
        this.url = next;
      } catch (err) { error = err; }
    }
    this.status = 'idle';
    this.seconds = 0;
    this.onChange();
    if (error) this.onError(error);
  }

  cancel() {
    if (this._take) this._finish(this._take, false);
  }

  clear() {
    const hadUrl = !!this.url;
    if (hadUrl) URL.revokeObjectURL(this.url);
    this.url = '';
    if (this._take) this.cancel();
    else if (hadUrl) this.onChange();
  }
};
const $=id=>root.getElementById(id), all=(sel,el=root)=>Array.from(el.querySelectorAll(sel));
const {names,skills,sound,sequence,phrases}=TalkSix;
const icons={
 sound:'<path d="M11 4 5.6 9H2v6h3.6L11 20zM15 8q4 4 0 8M18 4.7q7 7.3 0 14.6"/>',
 mute:'<path d="M11 4 5.6 9H2v6h3.6L11 20zM16 9l6 6m0-6-6 6"/>',
 full:'<path d="M4 9V4h5m6 0h5v5M4 15v5h5m6 0h5v-5"/>',
 exit:'<path d="M4 9h5V4m6 0v5h5M4 15h5v5m6 0v-5h5"/>',
 book:'<path d="M12 6Q7 3 2 5v14q5-2 10 1 5-3 10-1V5q-5-2-10 1v14"/>',
 shuffle:'<path d="M3 6h2q3 0 7 6t7 6h2m-4-4 4 4-4 4M3 18h2q2 0 4-3M15 8q2-2 4-2h2m-4-4 4 4-4 4"/>',
 list:'<path d="M3 6h12M3 12h12M3 18h12M20 6h.2M20 12h.2M20 18h.2" stroke-width="2.6"/>',
 mic:'<rect x="8.5" y="2" width="7" height="13" rx="3.5"/><path d="M5 11a7 7 0 0 0 14 0m-7 7v4m-4 0h8"/>',
 stop:'<rect x="4" y="4" width="16" height="16" rx="3" fill="currentColor"/>',
 play:'<path d="M6 4Q6 2 8 3l13 8q1.6 1 0 2L8 21q-2 1-2-1z" fill="currentColor" stroke="none"/>',
 trash:'<path d="M4 6h16M9 6V3h6v3M6 6l1 15h10l1-15M10 10v7m4-7v7"/>',
 close:'<path d="M5 5l14 14M19 5 5 19"/>',
 repeat:'<path d="M3 3v6h6M3 9a9 9 0 1 1 .7 8"/>',
 compare:'<path d="M3 11V7m4 7V4m4 9V5m3 11v-3m4 7V9m4 9v-7"/>',
 dots:'<path stroke-width="4" d="M4 12h.1M12 12h.1M20 12h.1"/>'
};
const icon=k=>'<svg aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">'+icons[k]+'</svg>';
all('[data-icon]').forEach(e=>e.innerHTML=icon(e.dataset.icon));
const copy={
 ar:{fillTalk:'أَكْمِلِ الْحِوَارَ.',reader:'أَسْتَمِعُ إِلَى الْقَارِئِ وَأُقَارِنُ.',listenReply:'اِسْتَمِعْ، ثُمَّ أَجِبْ.',priorHow:'كَيْفَ تَسْأَلُ عَنِ الْحَالِ؟',priorName:'كَيْفَ تَسْأَلُ عَنِ الِاسْمِ؟',
 badge:'الْمُحَادَثَةُ · التَّدْرِيبُ 6',again:'جَوْلَةٌ جَدِيدَةٌ',turn:'دَوْرِي',respond:'أُجِيبُ وَأَرُدُّ السُّؤَالَ.',answer:'أُجِيبُ.',initiate:'أَبْدَأُ بِالسُّؤَالِ.',self:'أَقُولُ اسْمِي.',example:'مِثَالٌ',
 record:'أُسَجِّلُ صَوْتِي',redo:'أُعِيدُ التَّسْجِيلَ',cancel:'إِلْغَاءٌ',stop:'إِيقَافٌ',mine:'صَوْتِي',retry:'أُحَاوِلُ مِنْ جَدِيدٍ',compare:'أُقَارِنُ',oral:'قِرَاءَةُ الْمُعَلِّمِ',prev:'السَّابِقُ',next:'التَّالِي',said:'أَجَبْتُ',asked:'سَأَلْتُ',finish:'أُنْهِي',listen:'سماع',listenCue:'سماع التعليمة',remove:'حذف التسجيل',
 noMic:'تَعَذَّرَ التَّسْجِيلُ. يُمْكِنُكَ أَنْ تَتَكَلَّمَ مُبَاشَرَةً.',problem:'تَعَذَّرَ التَّشْغِيلُ. اِلْمِسْ زِرَّ الصَّوْتِ.',autoOn:'إيقاف القراءة التلقائية',autoOff:'تشغيل القراءة التلقائية',menu:'الْمَوَاقِفُ',done:'اِنْتَهَتِ الْجَوْلَةُ',againSix:'أُعِيدُ مَعَ سَامِي وَمَرْيَمَ',all:'مِنَ الْبِدَايَةِ',restart:'سَيَتَغَيَّرُ تَرْتِيبُ سَامِي وَمَرْيَمَ.',choose:'أَخْتَارُ مَوْقِفًا',partner:'أَتَحَدَّثُ مَعَ ',guide:'دليل المعلّم',fs:'ملء الشاشة',exit:'الخروج من ملء الشاشة',close:'إغلاق'},
 en:{fillTalk:'Complete the conversation.',reader:'Listen to the reader and compare.',listenReply:'Listen, then answer.',priorHow:'How do you ask someone how they are?',priorName:'How do you ask someone their name?',badge:'Speaking · Activity 6',again:'New round',turn:'My turn',respond:'Answer, then ask back.',answer:'Answer aloud.',initiate:'Ask first.',self:'Say your name.',example:'Example',record:'Record my voice',redo:'Record again',cancel:'Cancel',stop:'Stop',mine:'My voice',retry:'Try again',compare:'Compare',oral:'Teacher reads',prev:'Back',next:'Next',said:'I answered',asked:'I asked',finish:'Finish',listen:'Listen',listenCue:'Play instruction',remove:'Delete recording',noMic:'Recording unavailable. You can still speak aloud.',problem:'Tap the speaker to retry.',autoOn:'Turn off autoplay',autoOff:'Turn on autoplay',menu:'Situations',done:'Round complete',againSix:'Try again with Sami and Maryam',all:'From the start',restart:'The order of the partners changes for each pair.',choose:'Choose a scene',partner:'I speak to ',guide:'Teacher guide',fs:'Full screen',exit:'Exit full screen',close:'Close'},
 fr:{fillTalk:'Complète le dialogue.',reader:'Écoute la même voix et compare.',listenReply:'Écoute, puis réponds.',priorHow:'Comment demandes-tu à quelqu’un comment il va ?',priorName:'Comment demandes-tu son prénom à quelqu’un ?',badge:'Conversation · Activité 6',again:'Rejouer',turn:'À moi',respond:'Réponds et retourne la question.',answer:'Réponds à voix haute.',initiate:'Pose la question.',self:'Dis ton prénom.',example:'Exemple',record:'Enregistrer ma voix',redo:'Réenregistrer',cancel:'Annuler',stop:'Arrêter',mine:'Ma voix',retry:'Réessayer',compare:'Comparer',oral:'Lecture du professeur',prev:'Retour',next:'Suite',said:'J’ai répondu',asked:'J’ai demandé',finish:'Terminer',listen:'Écouter',listenCue:'Écouter la consigne',remove:'Effacer la prise',noMic:'Micro indisponible. Tu peux parler à voix haute.',problem:'Touche le haut-parleur pour réessayer.',autoOn:'Désactiver la lecture automatique',autoOff:'Activer la lecture automatique',menu:'Situations',done:'Fin du tour',againSix:'Rejouer avec Sami et Maryam',all:'Depuis le début',restart:'Les partenaires changent de place dans les paires.',choose:'Choisir une scène',partner:'Je parle à ',guide:'Guide du professeur',fs:'Plein écran',exit:'Quitter le plein écran',close:'Fermer'}
};
let lang=language, rounds=sequence(), idx=0, shown=false, playing='', serial=0, timer, msgTimer;
const seen=new Set(), marks=new Map(), heard=new Set(), player=new Audio(),panel=$('panel');
const rec=new TurnRecorder(controls,()=>notice(ui().noMic));
const ui=()=>copy[lang], current=()=>rounds[idx], busy=()=>rec.status!=='idle';
const dir=()=>lang==='ar'?'rtl':'ltr', label=(el,text)=>{el.title=text;el.setAttribute('aria-label',text)};
const write=(el,text)=>{el.lang=lang;el.dir=dir();el.textContent=text};
function button(id,text,symbol){
 const el=$(id),html=(symbol?icon(symbol):'')+(text?'<span>'+text+'</span>':'');
 el.lang=lang;el.dir=dir();if(el.dataset.rendered!==html){el.innerHTML=html;el.dataset.rendered=html}
}
function notice(text=''){
 clearTimeout(msgTimer);write($('message'),text);if(text)msgTimer=setTimeout(()=>notice(),4800)
}
const face=p=>'<img class="face" width="62" height="62" alt="" src="../art/'+p+'.webp">';
const emph=s=>s.replace(/([تك][َِ])؟$/u,'<span class="ending">$1</span>؟');
const name=p=>lang==='ar'?(p==='maryam'?'مَرْيَمَ':p==='bilal'?'بِلَالٍ':'سَامِي'):({maryam:'Maryam',bilal:'Bilal',sami:'Sami'})[p];
function bubble(key,line){
 const t=ui(),isModel=key==='model',active=isModel&&current().kind;
 const extra=line.files.length?'':t.oral;
 const text=active?emph(line.text).replace(' وَأَنْ','<br>وَأَنْ'):line.text;
 const tag=line.files.length?'button':'div';
 const body='<'+tag+' class="bubble" '+(line.files.length?'data-play="'+key+'" aria-label="'+(t.listen+' · '+names[line.person])+' · '+line.text+'"':'')+'>'+
  (isModel?'<small class="example" lang="'+lang+'">'+t.example+'</small>':'')+
  '<span class="words">'+text+'</span>'+
  (line.files.length?'<i class="sound">'+icon('sound')+'</i>':'')+
  (extra?'<small lang="'+lang+'" class="credit">'+extra+'</small>':'')+'</'+tag+'>';
 return '<div class="row '+(isModel?'student':'')+'" data-line="'+key+'">'+face(line.person)+body+'</div>';
}
function turn(r){
 const t=ui(),msg=r.kind==='reply'?t.respond:r.kind?t.initiate:r.id==='self'?t.self:t.answer;
 return '<div class="row student"><div class="pupil">'+face(r.model.person)+'</div><div class="bubble spoken"><small class="example" lang="'+lang+'">'+t.turn+'</small><span class="words" dir="'+dir()+'" lang="'+lang+'">'+msg+'</span></div></div>';
}
function render(){
 const r=current(),t=ui();
 surface.dataset.phase=shown?'shown':'turn';
 surface.dataset.kind=r.kind||'other';
 surface.dataset.lang=lang;
 all('[data-lang]').forEach(el=>el.setAttribute('aria-pressed',el.dataset.lang===lang));
 write($('instruction'),t[r.cue||'listenReply']);
 label($('index'),t.menu+' · '+$('badge').textContent);
 label($('cue'),t.listenCue);label($('erase'),t.remove);label($('close'),t.close);
 label($('reset'),t.again);$('reset').querySelector('span').textContent=t.again;
 $('steps').innerHTML=rounds.map((s,i)=>'<button data-jump="'+i+'" '+(seen.has(s.id)?'class="past" ':'')+(i===idx?'aria-current="step" ':'')+'title="'+s.title+'" aria-label="'+(i+1)+' · '+s.title+'">'+(i+1)+'</button>').join('');
 $('count').textContent=(idx+1)+' / '+rounds.length;
 const other=r.partner|| (r.model.person==='bilal'?'maryam':'bilal');
 $('lines').innerHTML=(r.lead?bubble('lead',r.lead):'')+(shown?bubble('model',r.model)+(r.follow?bubble('follow',r.follow):''):turn(r));
 $('photo').setAttribute('aria-label',r.title+' · '+names[r.model.person]+' وَ'+names[other]);
 label($('scene'),sceneAudio()[0]==='cue'?t.listenCue:t.listen+' · '+r.title);
 $('scene').dataset.frame=r.frame[0];$('scene').dataset.variant=r.kind==='name'?'card':'bench';
 const right=['morning','evening','salam'].includes(r.id)?'bilal':r.partner||'maryam';
 const left=right==='bilal'?'maryam':'bilal';
 for(const [id,p] of [['tag1',right],['tag2',left]]){
  const el=$(id);el.dataset.person=p;el.classList.toggle('child',p===r.model.person);
  el.innerHTML='<bdi>'+names[p]+'</bdi>'+(p===r.model.person?' <span class="role" lang="'+lang+'">'+t.turn+'</span>':'');
 }
 button('retry',t.retry,'repeat');button('contrast',t.compare,'compare');
 $('contrast').hidden=!(shown&&r.kind&&rounds.filter(a=>a.kind===r.kind).every(a=>seen.has(a.id)));
 $('topic').hidden=!$('contrast').hidden;
 if(r.kind){write($('topic'),t.partner+name(r.partner))}else{$('topic').textContent=r.title;$('topic').lang='ar'}
 button('prev',t.prev);
 button('next',shown?(idx===rounds.length-1?t.finish:t.next):(r.lead?t.said:t.asked));
 controls();
}
function controls(){
 const t=ui(),r=current(),on=busy(),live=rec.status==='recording',wait=rec.status==='pending';
 $('record').hidden=shown;$('record').disabled=rec.status==='finishing';
 $('record').classList.toggle('hot',live);
 button('record',wait?t.cancel:live?t.stop+' · '+rec.seconds:rec.url?t.redo:t.record,wait?'close':live?'stop':'mic');
 $('retry').hidden=!shown;
 $('own').hidden=$('erase').hidden=!rec.url||on;
 button('own',playing==='own'?t.stop:t.mine,playing==='own'?'stop':'play');
 $('next').disabled=on;$('scene').disabled=on;
 for(const el of all('[data-play]')){
  el.disabled=on;el.classList.toggle('playing',playing===el.dataset.play);
 }
 const speaker=r[playing]?.person||(playing==='own'||shown?r.model.person:r.lead?.person||r.model.person);
 for(const el of all('.tag'))el.classList.toggle('talking',!!playing&&el.dataset.person===speaker&&playing!=='cue'&&!playing.startsWith('pair-'));
 const frame=r.frame[Number(speaker==='maryam')]||r.frame[0];
 const img=(frame==='breakfast'||frame==='boys'?'art/':'art/dialogue-turns/')+frame+'.webp';
 const url='url("'+(typeof lessonPictures==='undefined'?img:lessonPictures.src(img))+'")';
 if($('photo').style.backgroundImage!==url)$('photo').style.backgroundImage=url;
}
function stop(){
 ++serial;clearTimeout(timer);player.onended=player.onplaying=player.onerror=null;
 player.pause();player.removeAttribute('src');player.load();playing='';
}
function playlist(keys){
 const r=current();
 return keys.flatMap(key=>{
  if(key==='cue')return [{key,src:'audio/'+lang+'-'+(r.cue||'listenReply')+'.mp3'}];
  if(key==='own')return rec.url?[{key,src:rec.url}]:[];
  if(key.startsWith('pair-'))return [{key,src:'audio/'+sound(r.kind,key.endsWith('1'))}];
  if(key!=='lead'&&!shown)return [];
  return (r[key]?.files||[]).map(file=>({key,src:'audio/'+file}));
 });
}
function sceneAudio(){
 const r=current();
 const lines=(shown?['lead','model','follow']:['lead']).filter(k=>r[k]?.files.length);
 return lines.length?lines:['cue'];
}
function play(keys){
 if(busy())return;
 const queue=playlist(keys);
 const isStop=playing&&keys.length===1&&playing===keys[0];
 stop();controls();notice();
 if(isStop||!queue.length)return;
 const id=serial;
 function failed(err){
  if(id!==serial)return;
  stop();controls();
  if(err?.name!=='NotAllowedError')notice(ui().problem);
 }
 function step(){
  if(id!==serial)return;
  const line=queue.shift();
  if(!line){stop();controls();return}
  player.src=line.src;
  player.onplaying=()=>{if(id===serial){playing=line.key;controls()}};
  player.onerror=()=>failed();
  player.onended=()=>{
   if(id!==serial)return;
   if(line.key==='cue')heard.add(line.src);
   if(queue.length)timer=setTimeout(step,queue[0].key===line.key?100:330);
   else step();
  };
  player.play().catch(failed)
 }
 step()
}
function prompt(){
 if(!isAuto()||panel.open||document.hidden)return;
 const r=current(),k=playlist(['cue'])[0].src;
 play([...(heard.has(k)?[]:['cue']),...(r.lead?.files.length?['lead']:[])])
}
function go(i){
 if(!rounds[i])return;
 stop();rec.clear();idx=i;shown=false;notice();render();prompt()
}
function submit(){
 if(busy())return;
 if(shown){if(idx===rounds.length-1){if(seen.size===rounds.length)markDone();advance()}else go(idx+1);return}
 stop();notice();shown=true;seen.add(current().id);render();
 if(isAuto()&&current().model.files.length)play(['model','follow']);
}
function restart(i){
 heard.clear();seen.clear();marks.clear();rounds=sequence(true,rounds);go(i)
}
function choiceList(){
 return '<div class="menu">'+rounds.map((r,i)=>'<button data-jump="'+i+'" class="'+(i===idx?'here':'')+'"><b>'+(i+1)+'</b><span>'+r.title+'</span></button>').join('')+'</div>'
}
/*TEACHER_GUIDE*/
function openPanel(kind){
 stop();rec.cancel();controls();notice();
 const t=ui(),r=current();
 $('panel').dataset.kind=kind;
 write($('panelTitle'),({guide:t.guide,menu:t.choose,compare:t.compare,reset:t.again,end:t.done})[kind]);
 if(kind==='menu')$('inside').innerHTML=choiceList();
 if(kind==='compare')$('inside').innerHTML='<p class="reader" lang="'+lang+'" dir="'+dir()+'">'+t.reader+'</p><div class="pairs">'+['sami','maryam'].map((person,i)=>'<button data-play="pair-'+i+'" aria-label="'+t.listen+' · '+phrases[r.kind][i]+'">'+face(person)+'<small>'+names[person]+'</small><b>'+emph(phrases[r.kind][i])+'</b><i class="sound">'+icon('sound')+'</i></button>').join('')+'</div>';
 if(kind==='reset'||kind==='end')$('inside').innerHTML='<div class="restart" lang="'+lang+'" dir="'+dir()+'"><p>'+t.restart+'</p><button class="navbtn primary" data-reset="4">'+t.againSix+'</button><button class="navbtn" data-reset="0">'+t.all+'</button></div>';
 panel.showModal();$('inside').scrollTop=0
}
root.addEventListener('click',e=>{
 const b=e.target.closest('button');if(!b||b.disabled)return;
 const {jump,play:key,lang:l,reset}=b.dataset;
 if(key)return play([key]);
 if(jump!==undefined){if(panel.open)panel.close();return go(+jump)}
 if(reset!==undefined){panel.close();return restart(+reset)}
 switch(b.id){
  case 'record':stop();notice();rec.toggle();break;
  case 'erase':stop();rec.clear();controls();break;
  case 'scene':play(sceneAudio());break;
  case 'next':submit();break;
  case 'prev':if(idx>0)go(idx-1);else previous();break;
  case 'index':openPanel('menu');break;
  case 'contrast':openPanel('compare');break;
  case 'retry':go(idx);break;
  case 'reset':openPanel('reset');break;
  case 'close':panel.close();break;
 }
});
panel.addEventListener('close',()=>{if(playing.startsWith('pair-'))stop();controls()});
panel.addEventListener('click',e=>{if(e.target===panel){const box=panel.getBoundingClientRect();if(e.clientX<box.left||e.clientX>box.right||e.clientY<box.top||e.clientY>box.bottom)panel.close()}});

function setLang(next){
 if(!Object.hasOwn(copy,next)||next===lang)return;
 stop();notice();lang=next;render();
 if(isAuto()&&!shown&&!busy())play(['cue'])
}
function interrupt(){stop();rec.cancel();notice();controls()}
function leave(){interrupt();rec.clear();seen.clear();marks.clear();heard.clear()}
function visibility(){if(document.hidden)interrupt()}
function destroy(){
 window.removeEventListener('pagehide',leave);
 document.removeEventListener('visibilitychange',visibility);
 leave();if(panel.open)panel.close()
}
function goToRound(n){
 if(!Number.isInteger(n)||n<1||n>rounds.length)return false;
 if(panel.open)panel.close();
 go(n-1);return true
}
document.addEventListener('visibilitychange',visibility);
window.addEventListener('pagehide',leave);
if(!goToRound(startRound))go(0);
return {setLang,interrupt,destroy,guideSection,bindGuide,goToRound,getRound:()=>idx+1}
}
`;

const css = `:host{--ink:#192952;--purple:#5940bf;--deep:#432996;--muted:#516088;--green:#077364;--rim:#d9dff0;--teal:#d8f5ed;--pale:#efecff;--ctrl:clamp(40px,5.7dvh,49px);--face:clamp(52px,min(6.2vw,8.8dvh),85px);--say:clamp(30px,min(3.6vw,5.35dvh),52px)}
*{box-sizing:border-box}
.talk-body,h1,h2,p,h3{margin:0}

.talk-body{display:grid;grid-template-rows:auto minmax(0,1fr) auto;height:100%;min-height:0;background:linear-gradient(#f9fbff,#eff5fe);font:700 16px/1.55 UI,Arial,sans-serif;color:var(--ink)}
button,select{font:inherit;color:inherit;cursor:pointer}
button{border:0;display:inline-flex;align-items:center;justify-content:center;gap:.5em;background:none;padding:0;outline-offset:4px;touch-action:manipulation;-webkit-tap-highlight-color:transparent;border-radius:14px;transition:background .15s,box-shadow .15s,transform .15s}
button:disabled{cursor:default;opacity:.5}
button:not(:disabled):active{transform:scale(.98)}
button:focus-visible,select:focus-visible{outline:3px solid #da8100}
button svg,i{display:block;flex:none}
button svg{width:1.32em;height:1.32em}
[hidden]{display:none!important}
.wrap{width:min(91%,1350px);margin:auto}
nav,footer{background:white}
nav{border-bottom:1px solid #dce1f0}
.top,.rail,.tools,.brand,.langs,.prompt,.foot,.dialogTop,.tag,#actions,#center{display:flex;align-items:center}
.top,.rail,.foot,.dialogTop{justify-content:space-between}
.top{height:clamp(62px,8.8dvh,84px)}
.brand{font-size:clamp(19px,1.8vw,26px);font-weight:900;gap:12px;white-space:nowrap}
.brand img{height:var(--ctrl);width:var(--ctrl)}
.brand>span{border-inline-start:1px solid var(--rim);margin-right:6px;padding-right:17px;color:#526083;font-size:16px;font-weight:750}
.tools{gap:10px}
.tool,.langs,.secondary,.navbtn,.sound{background:#fff;border:1.5px solid var(--rim);color:#453d75;box-shadow:0 3px 0 #e6e8f4}
.tool,.langs,.secondary{height:var(--ctrl);font-weight:750;white-space:nowrap}
.tool{min-width:var(--ctrl)}
#guide{padding:0 14px}
.langs{background:#f4f4fd;padding:3px;gap:1px;border-radius:14px}
.langs button{padding:0 10px;font:750 14px UI,Arial;height:100%;border-radius:11px}
.langs button[aria-pressed="true"]{color:white;background:var(--purple);box-shadow:0 2px 4px #41369d22}
.rail{min-height:clamp(58px,8dvh,73px);gap:14px}
#index,#reset,#contrast{font-size:16px;font-weight:800;color:#48369c;min-height:40px;padding:4px 10px}
#index{padding-inline-start:0}
#reset{color:var(--muted)}
#steps{display:flex;position:relative;gap:clamp(6px,1.02vw,19px);isolation:isolate}
#steps:before{content:"";position:absolute;top:calc(50% - 2px);height:4px;left:5px;right:5px;background:#e3e7f4;z-index:-1}
#steps button{font-size:15px;font-weight:850;background:#f7f9ff;border:2px solid #dfe4f2;color:#5c698c;border-radius:100%;width:clamp(31px,3.18vw,40px);aspect-ratio:1}
#steps .past{color:var(--green);background:#e1f7f1;border-color:#b3e0d5}
#steps [aria-current="step"]{color:#fff;background:var(--purple);border-color:var(--purple);box-shadow:0 0 0 4px #e8e3ff}
#count{display:none}
main{position:relative;background:url(art/hills.svg) no-repeat bottom/100% clamp(45px,9dvh,120px)}
.board{height:100%;display:grid;grid-template-rows:auto minmax(0,1fr) auto;padding-top:clamp(9px,2.5dvh,40px)}
.prompt{justify-content:center;gap:15px}
h1{font:750 clamp(35px,min(4.2vw,6.4dvh),68px)/1.45 Naskh,serif;text-align:center}
h1:not(:lang(ar)){font:800 clamp(21px,2.25vw,36px)/1.45 UI,Arial}
.sound{height:var(--ctrl);width:var(--ctrl);border-radius:50%;display:inline-flex;align-items:center;justify-content:center;color:var(--purple);font-size:17px}
.stage{display:grid;min-height:0;grid-template-columns:1.08fr 1fr;align-items:center;gap:clamp(30px,4.3vw,75px)}
.picture{padding:7px;background:white;box-shadow:0 4px 0 #dfe6f5,0 12px 26px #35337512,0 0 0 1px #dde2ed;border-radius:clamp(21px,2.5vw,38px);width:min(100%,75dvh);justify-self:center}
#scene{width:100%;display:block;position:relative;isolation:isolate;overflow:hidden;aspect-ratio:1.5;border-radius:clamp(16px,2.05vw,32px)}
#scene:disabled{opacity:1}
#photo{position:absolute;inset:0;background:center/cover no-repeat;z-index:-1}
#scene[data-frame=boys] #photo{background-size:201.4% 202%;background-position:.35% 99.55%;transform:scaleX(-1)}
#scene[data-frame=boys][data-variant=card] #photo{background-position:99.65% .45%}
.tag{position:absolute;bottom:4%;justify-content:center;gap:7px;min-width:19%;background:#fff;color:var(--ink);border-radius:30px;box-shadow:0 3px 8px #30254127;padding:2px 15px;border:2px solid white;font:750 clamp(19px,1.85vw,29px)/1.45 Naskh,serif}
#tag1{right:5%}#tag2{left:5%}
.tag.child{background:#e3f9f4;color:#076959}
.role{border-right:1px solid #8ac7bb;padding-right:7px;font:800 .76em UI,Arial}
.tag.talking{box-shadow:0 0 0 4px #ffc147,0 4px 8px #40254555}
.work{min-width:0;display:flex;flex-direction:column;gap:clamp(12px,2.7dvh,33px)}
#lines{display:flex;flex-direction:column;gap:clamp(18px,3.7dvh,48px)}
.row{display:flex;align-items:center;gap:clamp(15px,1.6vw,26px)}
.student{flex-direction:row-reverse}
.face{display:block;width:var(--face);height:var(--face);object-fit:cover;background:white;border-radius:100%;border:3px solid white;box-shadow:0 0 0 2px #c7bbf2,0 6px 10px #25105614;flex:none}
.student .face{box-shadow:0 0 0 2px #8dd3c6,0 6px 10px #25105614}
.bubble{--edge:#d3dbef;--fill:#fff;flex:1;position:relative;display:flex;align-items:center;justify-content:center;flex-direction:column;background:var(--fill);border-radius:clamp(18px,1.8vw,28px);border:2px solid var(--edge);box-shadow:0 4px 0 #e1e6f4;min-height:clamp(93px,14dvh,160px);padding:13px 11px;gap:0;min-width:0}
.bubble:before{content:"";position:absolute;right:-9px;top:50%;background:var(--fill);width:14px;height:14px;border-width:2px 2px 0 0;border-style:solid;border-color:var(--edge);transform:translateY(-50%) rotate(45deg)}
.student .bubble{--edge:#99cfc4;box-shadow:0 4px 0 #d4ede9}
.student .bubble:before{right:auto;left:-9px;transform:translateY(-50%) rotate(225deg)}
.words{font:750 var(--say)/1.48 Naskh,serif;display:block;text-align:center;white-space:nowrap}
.words:not(:lang(ar)){font:750 clamp(17px,1.65vw,26px)/1.45 UI,Arial;white-space:normal}
.bubble[data-play]{padding-inline:40px}
.bubble .sound{position:absolute;left:10px;top:50%;transform:translateY(-50%);width:clamp(27px,2.6vw,39px);height:auto;aspect-ratio:1;background:#f2efff;border:0;box-shadow:none;font-size:14px}
.student .sound{background:#e4f8f4;color:var(--green)}
.credit{font-size:14px;color:#586485;font-weight:700;line-height:1.45}
.spoken{--fill:#f3fffc;min-height:clamp(90px,15dvh,155px);color:#075f53}
.spoken .words:lang(ar){font-size:calc(var(--say)*.83)}
.example{position:absolute;top:0;transform:translateY(-56%);font-size:15px;font-weight:800;line-height:1.65;padding:1px 15px;color:#076858;background:#dcf6ed;border:1px solid #9acfc2;border-radius:25px}
.ending{color:#bd194d;background:linear-gradient(transparent 80%,#ffe0a0 80%,#ffe0a0 88%,transparent 88%)}
#actions{justify-content:center;gap:10px;flex-wrap:wrap}
.secondary{padding:0 15px;border-radius:15px;color:#443781}
#record{background:#e3f9f2;color:#066857;border-color:#8bccbe;box-shadow:0 3px 0 #acded4;font-weight:800}
#record.hot{background:#fff2f4;border-color:#fc9eae;color:#b71138;box-shadow:none}
#erase{color:#a42646;padding:0 10px}
.playing,.bubble.playing{outline:3px solid #e9a629;outline-offset:2px}
[data-phase=shown] .work{gap:clamp(12px,2.2dvh,26px)}
[data-phase=shown] #lines{gap:clamp(15px,2.8dvh,36px)}
[data-phase=shown] .bubble{min-height:clamp(76px,11.8dvh,132px);padding-block:10px}
[data-phase=shown] .words{font-size:calc(var(--say)*.85)}
[data-phase=shown][data-kind=reply] .words{font-size:calc(var(--say)*.78);line-height:1.36}
[data-phase=shown][data-kind=reply] .bubble{min-height:clamp(68px,10.2dvh,116px);padding-block:7px}
[data-phase=shown][data-kind=reply] .student .bubble{padding-top:13px}
[data-phase=shown][data-kind=reply] .face{width:calc(var(--face)*.88);height:calc(var(--face)*.88)}
#message{min-height:clamp(19px,3.7dvh,45px);text-align:center;color:#9f193e;font-size:15px}
footer{border-top:1px solid var(--rim)}
.foot{height:clamp(67px,10.7dvh,100px);padding:3px 0 6px;gap:8px}
.navbtn{min-width:clamp(130px,13vw,205px);font:750 1.13rem/1.3 UI,Arial;min-height:clamp(45px,6.8dvh,64px);padding:6px 20px;border-radius:17px}
.primary{background:linear-gradient(#7256d8,#573abb);color:white;border-color:#5c40b6;box-shadow:0 4px 0 var(--deep),inset 0 2px 0 #FFFFFF24}
#topic{color:#4c5880;font:750 clamp(20px,1.9vw,30px)/1.35 Naskh,serif;text-align:center}
#topic:not(:lang(ar)){font:700 1rem/1.35 UI,Arial}
#contrast{background:var(--pale);border:1px solid #cec3fa;padding-inline:18px}
dialog{color:var(--ink);border:0;border-radius:25px;width:min(620px,94vw);padding:0;overflow:hidden;box-shadow:0 20px 75px #13085e35}
dialog::backdrop{background:#131d4a72}
.dialogTop{background:#f6f7ff;padding:14px 22px;border-bottom:1px solid var(--rim)}
h2{font-size:21px}
#inside{max-height:calc(88dvh - 83px);overflow:auto;padding:20px}
.menu,#rubric,.restart,.pairs{display:grid;gap:11px}
.menu,.pairs{grid-template-columns:repeat(2,1fr)}
.menu button,.pairs button,.restart .navbtn:not(.primary){background:#f3f4ff;padding:10px}
.menu button{justify-content:start;font:750 21px/1.5 Naskh,serif;text-align:right}
.menu button.here{color:white;background:var(--purple)}
.menu b{font:800 15px UI,Arial;min-width:25px}
.pairs button{flex-direction:column;padding:20px 0}
.pairs small{font-size:16px}
.pairs b{font:750 clamp(24px,4.9vw,37px) Naskh,serif}
.restart{text-align:center;gap:22px}
article{font-weight:600;line-height:1.9}
h3{font-size:19px;color:var(--deep)}
article p{margin-bottom:14px}
#rubric label{display:flex;align-items:center;justify-content:space-between;gap:8px;border-bottom:1px solid #e7eaf3;padding:5px 0}
#rubric select{padding:4px;border:1px solid #d3d7f1;border-radius:9px;background:#f6f7ff}
@media(hover:hover){
 .secondary:hover,.tool:hover,.navbtn:not(.primary):hover,#reset:hover,#index:hover,#steps button:not([aria-current]):hover{background:#f3f0ff;color:#462b9f;border-color:#ac9beb}
 .bubble[data-play]:hover{--edge:#9d91e4}
 .primary:hover{filter:brightness(1.08)}
}
@media(max-width:1000px){
 .wrap{width:94%}.brand>span{display:none}
 .rail{gap:10px}#steps{gap:6px}#steps button{width:30px}
 .stage{gap:3vw;grid-template-columns:1fr 1fr}
 .secondary{padding:0 10px;font-size:15px}
 #actions{gap:7px}
 .bubble[data-play]{padding-inline:34px}
 .bubble .sound{left:6px}
 [data-phase=shown] .words{font-size:min(2.65vw,4.3dvh)}
 [data-phase=shown][data-kind=reply] .words{font-size:min(2.62vw,4.2dvh)}
}
@media(min-width:741px) and (max-height:660px){
 .top{height:54px}.rail{min-height:46px}#steps button{width:30px}
 .board{padding-top:7px}.foot{height:60px}
 #message{min-height:12px}
 #lines,[data-phase=shown] #lines{gap:15px}
 [data-phase=shown][data-kind=reply] .bubble{min-height:56px;padding-block:3px}
 [data-phase=shown][data-kind=reply] .words{font-size:min(4.2dvh,2.6vw)}
 [data-phase=shown][data-kind=reply] .student .bubble{padding-top:10px}
 .stage{gap:4vw}.prompt h1{font-size:30px}.prompt h1:not(:lang(ar)){font-size:20px}
 .picture{width:min(100%,78dvh)}
 #message:not(:empty){position:absolute;bottom:2px;right:3%;background:white;border-radius:10px}
}
@media(max-width:820px){
 #reset span{display:none}#reset{min-width:36px;padding:3px}
 .tools{gap:7px}
}
@media(max-width:740px),(max-width:930px) and (orientation:portrait){
 :host{--ctrl:40px;--face:48px;--say:clamp(28px,6vw,40px)}
 
 .wrap{width:93%}
 .top{height:58px}.tools{gap:6px}.brand{gap:6px;font-size:17px}
 #guide span{display:none}#guide{padding:0}
 .langs button{padding:0 7px}
 #index{font-size:15px}
 .rail{min-height:48px}
 #steps{display:none}#count{display:block;color:#5c6485;margin-inline-start:auto}
 #reset{min-height:34px}
 .board{padding-top:6px;grid-template-rows:auto minmax(0,1fr) auto}
 .prompt{gap:10px}.prompt .sound{height:36px;width:36px;font-size:15px}
 h1{font-size:clamp(27px,6.6vw,40px);line-height:1.4}
 h1:not(:lang(ar)){font-size:clamp(16px,3.7vw,23px);line-height:1.3}
 .stage{grid-template-columns:1fr;grid-template-rows:minmax(0,1fr) auto;gap:clamp(9px,1.7dvh,21px);justify-items:center;min-height:0;padding:9px 0}
 .picture{width:min(100%,60dvh);max-height:100%;height:100%;aspect-ratio:1.5;justify-self:center;background:none;box-shadow:none;display:grid;place-items:center;min-height:0;padding:0;container-type:size}
 #scene{border:5px solid white;box-shadow:0 0 0 1px #dce5f4,0 5px 0 #dde5f4;width:min(100%,150cqh);max-height:100%;border-radius:22px}
 .tag{font-size:clamp(16px,min(5vw,10cqh),23px);gap:4px;padding:0 9px;bottom:3%;border:1.5px solid white}
 .role{padding-right:4px}
 .work{width:min(100%,580px);gap:clamp(11px,1.9dvh,22px)}
 #lines,[data-phase=shown] #lines{gap:clamp(14px,2.3dvh,24px)}
 .bubble{min-height:clamp(66px,10.1dvh,99px);padding:6px 8px;border-radius:18px}
 .spoken .words:lang(ar){font-size:calc(.86 * var(--say))}
 .words:not(:lang(ar)){font-size:17px}
 .example{font-size:14px;padding:0 10px}
 .row{gap:13px}
 .bubble[data-play]{padding-inline:32px}
 .bubble .sound{left:5px;font-size:13px}
 .words{line-height:1.3}
 .credit{font-size:14px;line-height:1.4}
 [data-phase=shown] .work{gap:clamp(9px,1.7dvh,18px)}
 [data-phase=shown] .bubble,[data-phase=shown][data-kind=reply] .bubble{min-height:clamp(52px,7.8dvh,91px);padding-block:5px}
 [data-phase=shown] .words,[data-phase=shown][data-kind=reply] .words{font-size:clamp(20px,min(6vw,3.6dvh),32px);line-height:1.35}
 [data-phase=shown][data-kind=reply] .student .bubble,[data-phase=shown] .student .bubble{padding-top:11px}
 .secondary{padding-inline:11px;font-size:14px}
 #erase{padding-inline:8px}
 #message{min-height:8px;font-size:14px}
 .foot{height:calc(64px + env(safe-area-inset-bottom));padding-bottom:calc(7px + env(safe-area-inset-bottom))}
 .navbtn{min-width:clamp(86px,23vw,125px);font-size:16px;padding:5px 12px;min-height:42px}
 #topic{font-size:clamp(17px,4.4vw,22px)}
 #topic:not(:lang(ar)){font-size:14px}
 #contrast{padding:4px 9px;font-size:15px}
 .menu{grid-template-columns:1fr}.menu button{min-height:50px}
 #inside{padding:15px}
}
@media(max-width:490px){
 .brand{font-size:15px}.brand img{width:34px;height:34px}
 .top{height:54px}
 .top .tool,.langs{height:36px;border-radius:11px}
 .top .tool{min-width:34px}
 .tools{gap:5px}.langs button{padding:0 6px}
 #guide svg{width:19px}
 .langs button{font-size:13px}
 #actions{gap:5px}
 .secondary{padding-inline:9px}
}
@media(max-width:380px){
 .brand{font-size:0;gap:0}.langs button{padding:0 7px}
 .secondary{padding-inline:6px}
 [data-phase=shown] .words,[data-phase=shown][data-kind=reply] .words{font-size:5.8vw}
 .navbtn{min-width:75px;font-size:15px}
}
@media(orientation:portrait) and (max-height:715px){
 :host{--ctrl:35px;--face:40px}
 .rail{min-height:41px}.board{padding-top:3px}
 .top{height:48px}
 .foot{height:55px}
 .navbtn{min-height:39px}
 .stage{padding-block:5px}
 [data-phase=shown] .bubble,[data-phase=shown][data-kind=reply] .bubble{min-height:46px;padding-block:3px}
 [data-phase=shown] #lines{gap:14px}
 .credit{line-height:1.2}
 .prompt h1{font-size:25px}
 .prompt h1:not(:lang(ar)){font-size:16px}
}
@media(orientation:landscape) and (max-height:539px){
 :host{--face:35px;--ctrl:33px;--say:23px}
 
 .wrap{width:95%}.top{height:42px}.brand{font-size:16px}.brand span{display:none}
 #guide{padding:0}#guide span{display:none}
 .top .tool{height:32px;min-width:32px}
 .langs{height:34px}.langs button{padding-inline:7px}
 .rail{min-height:34px}#steps{display:none}#index,#reset{font-size:14px;min-height:30px;padding-block:0}#count{display:block}
 .board{padding-top:2px}.prompt h1{font-size:23px}.prompt h1:not(:lang(ar)){font-size:16px}
 .prompt .sound{height:29px;width:29px;font-size:14px}
 .stage{grid-template-columns:.9fr 1.1fr;grid-template-rows:1fr;gap:3vw;padding:5px 0;min-height:0}
 .picture{display:block;height:auto;max-height:100%;width:min(100%,82dvh);padding:3px;container-type:normal;overflow:hidden}
 #scene{border:0;width:100%}
 .tag{font-size:16px;padding:0 9px;bottom:4%}
 .row{gap:12px}.work,[data-phase=shown] .work{gap:7px}
 .example{font-size:12px;line-height:1.25}
 .bubble,.spoken,[data-phase=shown] .bubble,[data-phase=shown][data-kind=reply] .bubble{min-height:36px;padding-block:2px;border-radius:14px;box-shadow:none}
 .words:not(:lang(ar)){font-size:15px}
 #lines,[data-phase=shown] #lines{gap:10px}
 .credit{font-size:12px;line-height:1.1}
 [data-phase=shown] .words,[data-phase=shown][data-kind=reply] .words{font-size:min(2.8vw,5dvh);line-height:1.24}
 [data-phase=shown][data-kind=reply] .student .bubble{padding-top:7px}
 .secondary{height:29px;font-size:14px;padding:0 8px}
 #message{min-height:0}.foot{height:44px}.navbtn{min-width:100px;min-height:33px;padding:2px 12px;font-size:15px}
 #contrast{min-height:30px;padding-block:2px}
}
@media(prefers-reduced-motion:reduce){*{transition:none!important}}
/* Keep portrait artwork inside its grid column, even when the dialogue is short. */
.talk-body,.board{grid-template-columns:minmax(0,1fr)}
main,.stage,.picture,.work,.prompt,.row,#lines,.foot,.rail,.top{min-width:0}
.stage{width:100%}
@media(max-width:740px) and (min-height:540px),(max-width:930px) and (orientation:portrait){
 .stage{grid-template-columns:minmax(0,1fr)}
 .picture{aspect-ratio:auto;grid-template-columns:minmax(0,1fr);grid-template-rows:minmax(0,1fr)}
 #scene{min-height:0;min-width:0}
 .work{width:100%;max-width:580px}
}
@media(min-height:540px){
 footer{padding-bottom:47px}
 .foot{height:clamp(58px,8.6dvh,82px)}
 .picture{width:min(100%,71dvh)}
}
@media(min-width:741px) and (max-height:715px){
 footer{padding-bottom:0}
 .foot{padding-inline:140px}
}
@media(max-width:740px) and (min-height:540px),(max-width:930px) and (orientation:portrait){
 footer{padding-bottom:calc(47px + env(safe-area-inset-bottom))}
 .foot{height:58px;padding:0 0 4px}
 .picture{width:min(100%,64dvh)}
}
@media(orientation:landscape) and (max-height:539px){
 .foot{padding-inline:0 0;padding-right:165px}
}
@media(max-width:390px){
 .brand{font-size:0;gap:0}
 .top .tool{min-width:36px}
}
@media(orientation:portrait) and (max-height:715px){
 .stage{gap:8px}
 .foot{height:53px}
 [data-phase=shown] .student .bubble,[data-phase=shown][data-kind=reply] .student .bubble{padding-top:9px}
 [data-phase=shown] .credit{font-size:12px}
 .prompt{gap:5px}
}

.reader{text-align:center;color:var(--muted);margin-bottom:16px;font-size:1.08rem}
[data-phase=shown] .bubble:not([data-play]) .words{white-space:normal}

:host{display:block;min-height:0;min-width:0;overflow:auto;isolation:isolate}
.talk-body{height:100%;min-height:0;grid-template-rows:auto minmax(0,1fr) auto}
footer{padding-bottom:env(safe-area-inset-bottom)}
.foot{padding-inline:0}
#badge{font:750 clamp(18px,1.5vw,24px)/1.45 Naskh,serif}
@media(max-width:1050px){#reset span{display:none}}
@media(max-width:885px){#steps{display:none}#count{display:block}}
@media(max-width:380px){#badge{font-size:16px}.rail{gap:4px}#index{padding-inline-end:0}.navbtn{padding-inline:6px}}
@media(max-height:540px){.talk-body{min-height:284px}.foot{height:42px}.rail{min-height:32px}}
@media(orientation:portrait) and (max-height:700px){.talk-body{min-height:465px}}
`;
