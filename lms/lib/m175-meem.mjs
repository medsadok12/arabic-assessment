// Preview of lesson 2 on top of m174. The number identifies an Arabic recording.
// A single reading may match several translated prompts. Preserve every vowel.
const recordings = {
  i01: ["مَاذَا تَقُولُ؟", "What do you say?", "Que dis-tu ?"],
  i02: ["كَيْفَ تَسْأَلُ عَنِ اسْمِهَا؟", "How do you ask her name?", "Comment lui demandes-tu son prénom ?"],
  i03: ["مَاذَا تَسْأَلُ؟", "What do you ask the new boy?", "Que demandes-tu au nouveau camarade ?"],
  i04: ["اِسْتَمِعْ إِلَى مُعَلِّمِكَ يَقْرَأُ الْحِوَارَ.", "Listen to your teacher read the dialogue.", "Écoute le dialogue lu par ton professeur."],
  i05: ["اِسْتَمِعْ إِلَى مُعَلِّمِكَ وَاخْتَرْ مَنْ يَتَكَلَّمُ.", "Listen to your teacher and choose who is speaking.", "Écoute ton professeur et choisis qui parle."],
  i06: ["اِخْتَرْ رَمْزَ الدُّمْيَةِ.", "Choose the puppet’s symbol.", "Choisis le symbole de la marionnette."],
  i07: ["اِسْتَمِعْ وَرَدِّدْ.", "Listen to your teacher and repeat.", "Écoute et répète.", "Listen and repeat."],
  i08: ["اِسْتَمِعْ إِلَى مُعَلِّمِكَ وَاخْتَرِ الصُّورَةَ.", "Listen to your teacher and choose the picture.", "Écoute ton professeur et choisis la bonne image."],
  i09: ["اِسْتَمِعْ إِلَى مُعَلِّمِكَ وَاخْتَرِ الِاسْمَ.", "Listen to your teacher and choose the name.", "Écoute ton professeur et choisis le prénom."],
  i10: ["سَلِّمِ الْبِطَاقَةَ لِصَاحِبِهَا.", "Give the card to its owner.", "Donne la carte à la bonne personne.", "Remets la carte à la bonne personne."],
  i13: ["أَجِبْ بِاسْمِكَ.", "Answer with your name.", "Réponds en disant ton prénom."],
  i14: ["اِخْتَرِ الْجَوَابَ.", "Choose the answer.", "Choisis la réponse."],
  i15: ["اِسْتَمِعْ وَرَدِّدِ السُّؤَالَ.", "Listen and repeat the question.", "Écoute et répète la question."],
  i16: ["أَشِرْ إِلَى مَنْ أُخَاطِبُ.", "Point to the person I am speaking to.", "Montre à qui je parle."],
  i17: ["اِخْتَرِ السُّؤَالَ الْمُنَاسِبَ.", "Choose the right question.", "Choisis la bonne question."],
  i18: ["عَنِ اسْمِ مَنْ تَتَكَلَّمُ مَرْيَمُ؟", "Whose name is Maryam talking about?", "De quel prénom parle Maryam ?"],
  i19: ["رَتِّبْ بِطَاقَاتِ الْحِوَارِ.", "Put the dialogue cards in order.", "Remets les répliques dans l’ordre."],
  i20: ["أَكْمِلِ الْحِوَارَ.", "Complete the dialogue aloud.", "Complète le dialogue à voix haute."],
  i21: ["تَحَاوَرْ مَعَ زَمِيلِكَ.", "Talk to your partner.", "Dialogue avec ton camarade."],
  i22: ["خُذْ دَوْرَ زَمِيلِكَ.", "Swap roles.", "Échangez les rôles."],
  i23: ["اِلْمَسْ كُلَّ صُورَةٍ وَرَدِّدِ الْكَلِمَةَ.", "Tap each picture and repeat the word.", "Touche chaque image et répète le mot."],
  i24: ["لَوِّنِ الْمِيمَ فِي أَوَّلِ الِاسْمِ وَآخِرِهِ.", "Find م at the start and end of the name.", "Colorie م au début et à la fin du prénom."],
  i25: ["لَوِّنْ كُلَّ مِيمٍ.", "Colour every م.", "Colorie chaque م."],
  i26: ["اِخْتَرِ الْمَقْطَعَ الَّذِي يَنْطِقُهُ مُعَلِّمُكَ.", "Choose the syllable your teacher says.", "Choisis la syllabe que prononce ton professeur."],
  i27: ["اِسْتَمِعْ إِلَى مُعَلِّمِكَ، ثُمَّ رَتِّبِ الْمَقَاطِعَ كَمَا سَمِعْتَهَا.", "Listen to your teacher. Tap the syllables in the order you hear them.", "Écoute ton professeur. Touche les syllabes dans l’ordre entendu."],
  i28: ["أَقْرَأُ.", "I read aloud.", "Je lis à voix haute."],
  i29: ["اِجْمَعِ الْحَرْفَيْنِ وَاقْرَأْهُمَا كَمَا فِي الْمِثَالِ.", "Join the two letters and read them as in the example.", "Assemble les deux lettres et lis comme dans l’exemple."],
  i30: ["اِقْرَأِ الْمَقْطَعَ.", "Read the syllable aloud.", "Lis la syllabe à voix haute."],
  i31: ["اِلْمَسِ الْمِيمَ.", "Tap the letter م.", "Touche la lettre م."],
  i32: ["اِسْتَمِعْ إِلَى مُعَلِّمِكَ وَحَدِّدْ مَوْضِعَ الْمِيمِ.", "Listen to your teacher. Find م in the word.", "Écoute ton professeur et indique où tu entends م dans le mot."],
  i33: ["كَوِّنِ الْكَلِمَةَ.", "Build the word using the syllables.", "Forme le mot avec les syllabes."],
  i34: ["فَكِّكِ الْكَلِمَةَ إِلَى حُرُوفٍ.", "Pick the letters in order.", "Choisis les lettres dans l’ordre."],
  i35: ["صَفِّقْ مَرَّةً لِكُلِّ مَقْطَعٍ.", "Clap once for each syllable.", "Frappe une fois dans tes mains par syllabe."],
  i36: ["اِخْتَرِ الْمَقْطَعَ الْأَوَّلَ.", "Choose the first syllable.", "Choisis la première syllabe."],
  i37: ["اِخْتَرِ الْمَقْطَعَ الثَّانِيَ.", "Choose the second syllable.", "Choisis la deuxième syllabe."],
  i39: ["اِقْرَأْ بِالْمِيمِ بَدَلَ الْبَاءِ.", "Read with م instead of ب.", "Lis avec م à la place de ب."],
  i40: ["اِقْرَأْ.", "Read aloud.", "Lis à voix haute."],
  i41: ["اُكْتُبْ فِي وَرَقَةِ الْعَمَلِ.", "Write on the worksheet.", "Écris sur la fiche."],
  i42: ["اِسْتَمِعْ إِلَى مُعَلِّمِكَ وَاكْتُبْ.", "Listen to your teacher and write.", "Écoute ton professeur et écris."],
  i43: ["أَخْفِ الشَّاشَةَ عَنْ زَمِيلِكَ.", "Keep the screen hidden from your partner.", "Cache l’écran à ton camarade."],
  i44: ["اِخْتَرِ اسْمًا سِرِّيًّا.", "Choose a secret name.", "Choisis un prénom secret."],
  i45: ["اِنْسَخِ الِاسْمَ فِي بِطَاقَتِكَ.", "Copy the name onto your card.", "Recopie le prénom sur ta carte."],
  i47: ["قُلِ اسْمَ زَمِيلِكَ.", "Say your partner’s name.", "Dis le prénom de ton camarade."],
  i48: ["قَارِنِ الْبِطَاقَتَيْنِ.", "Compare the two cards.", "Compare les deux cartes."],
  i49: ["عَرِّفْ بِنَفْسِكَ، ثُمَّ اسْأَلْ عَنِ الِاسْمِ.", "Introduce yourself, then ask for a name.", "Présente-toi, puis demande le prénom."],
  i50: ["اِسْتَمِعْ إِلَى الْجَوَابِ.", "Listen to the answer.", "Écoute la réponse."],
  i51: ["اِلْتَفِتْ إِلَى زَمِيلَتِكَ وَاسْأَلْهَا.", "Turn to the other classmate and ask.", "Tourne-toi vers l’autre élève et pose la question."],
  i53: ["اِلْتَفِتْ إِلَى زَمِيلِكَ وَاسْأَلْهُ.", "Turn to the other classmate and ask.", "Tourne-toi vers l’autre élève et pose la question."],
  i54: ["اِخْتَرْ كَيْفَ أَنْجَزْتَ الْمَهَمَّةَ.", "Choose how you did it.", "Indique comment tu as réussi."],
  i55: ["لَاحِظِ الْحِوَارَ.", "Follow the conversation.", "Observe le dialogue."],
  i59: ["أَبْدَأُ مِنَ النُّقْطَةِ الْحَمْرَاءِ.", "Start at the red dot.", "Commence au point rouge."],
  i60: ["أَكْتُبُ مِنْ ذَاكِرَتِي.", "Write from memory.", "Écris de mémoire."],
  i61: ["قَارِنْ خَطَّكَ بِالنَّمُوذَجِ.", "Compare your writing with the model.", "Compare ton écriture au modèle."],
  i62: ["اُكْتُبْ أَوَّلًا.", "Write first.", "Écris d’abord."],
  i63: ["اِسْتَمِعْ مَرَّةً أُخْرَى.", "Listen again.", "Écoute encore."],
  i64: ["لِمَنْ هَذِهِ الْبِطَاقَةُ؟", "Who owns this card?", "À qui est cette carte ?"],
  i65: ["أَعِدْ سُؤَالَكَ.", "Ask again.", "Pose encore la question."],
  i66: ["حَاوِلْ مَرَّةً أُخْرَى."],
  i67: ["أَسْتَمِعُ إِلَى الْكَلِمَاتِ وَأُرَدِّدُ"],
  i68: ["يَبْدَأُ مَنْ أَجَابَ أَوَّلًا.", "The partner who answered first starts now.", "L’élève qui a répondu en premier commence."],
  i69: ["اِجْمَعِ الْحَرْفَيْنِ وَاخْتَرِ الْمَقْطَعَ.", "Join the letters and choose the syllable.", "Assemble les lettres et choisis la syllabe."],
  i70: ["اُنْظُرْ إِلَى الْمِثَالِ.", "Look at the example.", "Observe l’exemple."],
  i71: ["اِخْتَرِ الْمَقْطَعَ الثَّالِثَ.", "Choose the third syllable.", "Choisis la troisième syllabe."],
  i72: ["اِنْطِقِ الْمَقَاطِعَ الثَّلَاثَةَ، ثُمَّ قُلِ الْكَلِمَةَ.", "Say the three syllables, then say the word.", "Prononce les trois syllabes, puis le mot."],
  i73: ["اِنْطِقِ الْمَقْطَعَيْنِ، ثُمَّ قُلِ الْكَلِمَةَ.", "Say both syllables, then say the word.", "Prononce les deux syllabes, puis le mot."],
  i74: ["أَحْتَفِظُ بِدُمْيَتِي وَاسْمِهَا.", "Keep your puppet and its name.", "Garde ta marionnette et son prénom."],
};

const controller = String.raw`<script data-m175-player>
(()=>{
 'use strict';
 const recordings=${JSON.stringify(recordings)};
 const tidy=s=>s.normalize('NFC').replace(/\s+/gu,' ').trim();
 const byText=new Map();
 for(const [key,variants] of Object.entries(recordings)){
  for(const text of variants){
   const label=tidy(text);
   if(!byText.has(label))byText.set(label,[]);
   byText.get(label).push(key);
  }
 }
 // These hosts are separate from dialogue, help answers and pronunciation models.
 const reminder='#work.partner > .mStack > div[lang][dir]';
 const hosts='#prompt, #feedback.retry, .fpNote, .writing80 .penUpper > span, .wordsPanel6 #studioTitle, '+reminder;
 const voiceLang=()=>{
  const code=document.querySelector('#prompt')?.lang||document.querySelector('.languages [aria-pressed="true"]')?.getAttribute('lang');
  return code==='fr'||code==='en'?code:'ar';
 };
 function keyFor(host){
  const list=byText.get(tidy(host.textContent));
  if(!list)return '';
  if(list.length===1)return list[0];
  // Both English and French say "the other classmate" in T6. Arabic differs.
  if(list.includes('i51')&&list.includes('i53')){
   const round=typeof r==='number'?r+1:Number(document.querySelector('#round .num')?.textContent.split('/')[0]);
   return round===1?'i51':round===2?'i53':'';
  }
  return '';
 }
 const labels={
  ar:['سَمَاعُ التَّعْلِيمَةِ','إِيقَافُ التَّعْلِيمَةِ','تَعَذَّرَ سَمَاعُ التَّعْلِيمَةِ. حَاوِلْ مَرَّةً أُخْرَى.'],
  en:['Listen to the instruction in Arabic','Stop the instruction','Unable to play the instruction. Try again.'],
  fr:['Écouter la consigne en arabe','Arrêter la consigne','Impossible de lire la consigne. Réessaie.']
 };
 const speaker='<svg width="25" height="25" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linejoin="round" stroke-linecap="round" aria-hidden="true" focusable="false"><path d="M3 9h4l5-4v14l-5-4H3zM16 8a6 6 0 0 1 0 8M19 5a10 10 0 0 1 0 14"/></svg>';
 const square='<svg width="23" height="23" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true" focusable="false"><rect x="4.5" y="4.5" width="15" height="15" rx="3"/></svg>';
 let active=null;
 const reminderLabels={
  ar:['سَمَاعُ تَذْكِيرِ الدُّمْيَةِ','إِيقَافُ تَذْكِيرِ الدُّمْيَةِ'],
  en:['Listen to the puppet reminder in Arabic','Stop the puppet reminder'],
  fr:['Écouter le rappel de la marionnette en arabe','Arrêter le rappel de la marionnette']
 };
 function paint(button,on){
  const action=(button.dataset.m175==='i74'?reminderLabels:labels)[button.lang][on?1:0];
  button.setAttribute('aria-pressed',String(on));
  button.setAttribute('aria-label',action);
  button.title=action+' · '+recordings[button.dataset.m175][0];
  button.innerHTML=on?square:speaker;
 }
 function stop(){
  if(!active)return;
  const {button,audio}=active;
  active=null;
  audio.onended=audio.onerror=null;
  audio.pause();
  paint(button,false);
 }
 function play(button){
  const same=active?.button===button;
  stop();
  if(same||!button.isConnected||button.disabled)return;
  const key=button.dataset.m175;
  if(!Object.hasOwn(recordings,key)||keyFor(button.parentElement)!==key)return;
  window.Arem174?.stop();
  window.stopLessonClip?.();
  document.querySelectorAll('audio, video').forEach(el=>{if(!el.paused)el.pause()});
  const audio=new Audio(new URL('instructions/'+key+'.mp3',document.baseURI).href);
  const request=active={button,audio};
  function failed(){
   if(active!==request)return;
   stop();
   const node=document.createElement('div');
   node.className='m175-error';
   node.setAttribute('role','alert');
   node.textContent=labels[button.lang][2];
   (button.closest('dialog[open]')||document.body).append(node);
   setTimeout(()=>node.remove(),3600);
  }
  audio.onended=()=>{if(active===request)stop()};
  audio.onerror=failed;
  paint(button,true);
  try{audio.play()?.catch(failed)}catch{failed()}
 }
 // Label the existing m174 question control in place. Its source, timing and
 // event handler stay unchanged. No answer text is used in a label.
 function nameQuestion(host,language){
  const control=host.querySelector('button[data-m174]:not(.orderParts *)');
  if(!control)return;
  const kind=typeof act!=='undefined'?act?.kind:'';
  const name=kind==='length'?['الْمَقْطَعُ','Syllable','Syllabe']:
   kind==='orderM'?['الْمَقَاطِعُ','Sequence','Syllabes']:
   kind==='penCompare'?['الْإِمْلَاءُ','Dictation','Dictée']:['الْكَلِمَةُ','Word','Mot'];
  const label=name[language==='fr'?2:language==='en'?1:0];
  if(control.dataset.cueItem===label)return;
  control.dataset.cueItem=label;
  control.setAttribute('aria-label',label);
  control.title=label;
 }
 function refresh(){
  const language=voiceLang();
  if(active&&(!active.button.isConnected||active.button.lang!==language||
    document.querySelector('button[data-m174][aria-pressed="true"], [data-clip].speaks80')))stop();
  for(const host of document.querySelectorAll(hosts)){
   if(host.matches('#prompt'))nameQuestion(host,language);
   const old=host.querySelector('button[data-m175]');
   const key=keyFor(host);
   // In the partner handover keep i68 in the heading and i74 on the card.
   if((key==='i74')!==host.matches(reminder)){
    if(old){if(active?.button===old)stop();old.remove()}
    continue;
   }
   if(old&&old.dataset.m175===key&&old.lang===language)continue;
   if(old){if(active?.button===old)stop();old.remove()}
   if(!key)continue;
   const button=document.createElement('button');
   button.type='button';
   button.className='m175-cue';
   button.dataset.m175=key;
   button.lang=language;
   if(language!=='ar')button.dataset.arabic='ع';
   paint(button,false);
   host.prepend(button);
  }
 }
 // Capture above the document-level m174 player, whose own controls consume
 // the click. An instruction must never reach an exercise's action handler.
 window.addEventListener('click',event=>{
  const el=event.target;
  const cue=el.closest?.('button[data-m175]');
  if(cue){event.preventDefault();event.stopImmediatePropagation();play(cue);return}
  if(active&&el.closest?.('button, a, input, select, summary, [data-unit], [data-clip], [role="button"]'))stop();
 },true);
 document.addEventListener('close',stop,true);
 document.addEventListener('lessonclip',event=>{if(event.detail==='start')stop()},true);
 document.addEventListener('play',stop,true);
 document.addEventListener('visibilitychange',()=>{if(document.hidden)stop()});
 window.addEventListener('pagehide',stop);
 window.addEventListener('hashchange',stop);
 const observer=new MutationObserver(refresh);
 observer.observe(document.body,{childList:true,subtree:true,characterData:true,attributes:true,attributeFilter:['lang','open','aria-pressed']});
 window.Arem175=Object.freeze({stop});
 refresh();
})();
</script>`;

const style = `<style data-m175-meem>
#work.partner .mStack>div:has(>[data-m175="i74"]),
#prompt:has(>.m175-cue),.studio80 .penUpper>span:has(>.m175-cue),
.wordsPanel6 #studioTitle:has(>.m175-cue),.fpNote:has(>.m175-cue){
 display:flex;align-items:center;justify-content:center;gap:clamp(8px,1.1vw,16px);
 max-width:100%;min-width:0;text-wrap:balance
}
#prompt:has(>.m175-cue){line-height:1.4;overflow-wrap:anywhere}
#work.partner .mStack>div:has(>[data-m175="i74"]){line-height:1.4;overflow-wrap:anywhere;max-width:min(100%,90vw)}
#work.partner button[data-m175="i74"]{--m175-d:clamp(36px,4.9dvh,44px)}
button.m175-cue,.studio80 button.m175-cue{
 --m175-d:clamp(44px,6dvh,55px);position:relative;display:inline-flex;
 flex:0 0 var(--m175-d);align-items:center;justify-content:center;
 width:var(--m175-d);height:var(--m175-d);min-width:var(--m175-d);min-height:var(--m175-d);
 box-sizing:border-box;margin:0;padding:0;vertical-align:middle;cursor:pointer;
 border-radius:50%;border:1px solid #46309c;color:#fff;background:#573ac0;
 box-shadow:0 3px 0 #35217e;touch-action:manipulation
}
.studio80 button.m175-cue,.fpNote button.m175-cue,#feedback button.m175-cue{--m175-d:38px}
#feedback .m175-cue{margin-inline-end:7px}
button.m175-cue>svg,.studio80 button.m175-cue>svg{width:56%;height:56%;pointer-events:none}
button.m175-cue[data-arabic]::after{
 content:attr(data-arabic);position:absolute;right:-4px;bottom:-3px;
 border:1px solid #fff;border-radius:50%;background:#ede8ff;color:#382089;
 width:19px;height:19px;font:800 14px/17px Cairo,Arial,sans-serif;pointer-events:none
}
button.m175-cue:is(:hover,:focus-visible){background:#402899}
button.m175-cue:focus-visible{outline:3px solid #e08e11;outline-offset:4px}
button.m175-cue[aria-pressed=true]{background:#372278;box-shadow:0 0 0 4px #dcd4ff}
#prompt button.m174-play[data-cue-item]{
 display:inline-flex;align-items:center;justify-content:center;gap:5px;
 width:auto;min-width:0;min-height:39px;height:auto;background:#ecfbf5;border:1px solid #8ecfbc;
 color:#0c6551;border-radius:14px;padding:4px 10px;margin:0;white-space:nowrap
}
#prompt button.m174-play[data-cue-item]::after{content:attr(data-cue-item);font:700 clamp(17px,2.6dvh,23px)/1.4 var(--n,Naskh,Arial)}
#prompt[dir=ltr] button.m174-play[data-cue-item]::after{font:700 clamp(14px,1.8dvh,18px)/1.4 var(--ui,Arial)}
#prompt button.m174-play[data-cue-item][aria-pressed=true]{background:#0e6b55;color:white}
.m175-error{position:fixed;z-index:9999;inset-inline:7%;bottom:9vh;width:fit-content;
 margin:auto;border-radius:12px;background:#702031;color:#fff;padding:10px 18px;font:700 19px/1.5 var(--n,Arial)}
@media(max-width:640px){
 #prompt:has(>.m175-cue){font-size:clamp(21px,6.4vw,29px)}
 #prompt[dir=ltr]:has(>.m175-cue){font-size:clamp(17px,4.4vw,23px)}
 #prompt:has(>.m175-cue):has(>[data-m174]){display:grid;grid-template-columns:auto minmax(0,1fr)}
 #prompt:has(>.m175-cue)>[data-m174]{grid-column:1/-1;grid-row:2;justify-self:center}
 .studio80 .penUpper>span:has(>.m175-cue){font-size:18px}
 .wordsPanel6 #studioTitle:has(>.m175-cue){font-size:clamp(17px,4.8vw,24px)}
}
@media(max-height:540px) and (orientation:landscape){
 #work.partner button[data-m175="i74"]{--m175-d:34px}
 button.m175-cue,.studio80 button.m175-cue,#feedback button.m175-cue,.fpNote button.m175-cue{--m175-d:35px}
 #prompt:has(>.m175-cue){font-size:clamp(19px,3vw,25px);display:flex}
 #prompt button.m174-play[data-cue-item]{min-height:34px;padding-block:2px}
}
</style>`;

// Install after m174 in both the inline and external-script versions.
export function withM175Meem(name,source){
  if(name!=='1/introductions/index.html'||source.includes('data-m175-player'))return source;
  if(!source.includes('</body>')||!source.includes('</head>'))throw Error('Unexpected introductions page');
  return source.replace('</head>',()=>style+'\n</head>').replace('</body>',()=>controller+'\n</body>');
}
