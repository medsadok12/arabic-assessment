// M175 instruction playback for Lam and its practice page. The CSS and script
// rendered here match the approved comparison. No preview shell is included.
// Arabic is the canonical key, including on EN/FR turns with identical translations.
const recordings = {
  i01: ["مَاذَا تَقُولُ؟", "What do you say when you meet?", "Que dis-tu en arrivant ?"],
  l02: ["مَاذَا تَسْأَلُ بَعْدَ التَّحِيَّةِ؟", "What do you ask after saying hello?", "Que demandes-tu après avoir salué ?"],
  i04: ["اِسْتَمِعْ إِلَى مُعَلِّمِكَ يَقْرَأُ الْحِوَارَ.", "Listen as your teacher reads the dialogue.", "Écoute le dialogue lu par ton professeur."],
  l04: ["اِسْتَمِعْ إِلَى مُعَلِّمِكَ وَأَشِرْ إِلَى الْمُتَكَلِّمِ.", "Listen to your teacher and point to the speaker.", "Écoute ton professeur et montre qui parle."],
  i66: ["حَاوِلْ مَرَّةً أُخْرَى.", "Try again.", "Essaie encore."],
  l06: ["اِخْتَرِ الرَّمْزَ الْمُنَاسِبَ.", "Choose the matching symbol.", "Choisis le bon symbole."],
  l07: ["اِسْتَمِعْ إِلَى مُعَلِّمِكَ وَرَدِّدْ.", "Listen to your teacher and repeat.", "Écoute ton professeur et répète."],
  l08: ["اِخْتَرِ الْجَوَابَ الْمُنَاسِبَ.", "Choose the matching reply.", "Choisis la bonne réponse."],
  l09: ["كَيْفَ أُجِيبُ عَنْ حَالِي؟", "How do I say how I am?", "Comment dire comment je vais ?"],
  l10: ["بِمَ أَشْكُرُ زَمِيلِي؟", "How do I thank my classmate?", "Comment remercier mon camarade ?"],
  l11: ["اِسْتَمِعْ إِلَى الْجَوَابِ، ثُمَّ اخْتَرِ السُّؤَالَ.", "Listen to the reply and choose the question.", "Écoute la réponse et choisis la question."],
  i63: ["اِسْتَمِعْ مَرَّةً أُخْرَى.", "Listen again.", "Écoute encore."],
  l13: ["اِطْرَحِ السُّؤَالَ بِنَفْسِكَ.", "Ask the question yourself.", "Pose la question toi-même."],
  l14: ["اِسْتَمِعْ إِلَى الْجَوَابِ، ثُمَّ اسْأَلْ مَرْيَمَ شَفَهِيًّا.", "Listen to the answer, then ask Maryam the question aloud.", "Écoute la réponse, puis pose la question à Maryam à voix haute."],
  l15: ["قَارِنْ سُؤَالَكَ بِالنَّمُوذَجِ.", "Compare your question with the example.", "Compare ta question avec le modèle."],
  l16: ["الْآنَ، اسْأَلْ مَرْيَمَ بِنَفْسِكَ.", "Now ask Maryam the question aloud.", "Maintenant, pose la question à Maryam à voix haute."],
  l17: ["اِسْتَمِعْ وَمَيِّزِ السُّؤَالَ مِنَ الْجَوَابِ.", "Listen. Is it a question or an answer?", "Écoute. Est-ce une question ou une réponse ?"],
  l18: ["اِخْتَرِ الْآنَ.", "Choose now.", "Choisis maintenant."],
  l19: ["رَدِّدْ بِنَفْسِ النَّغْمَةِ.", "Repeat with the same intonation.", "Répète avec la même intonation."],
  i15: ["اِسْتَمِعْ وَرَدِّدِ السُّؤَالَ.", "Listen and repeat the question.", "Écoute et répète la question."],
  i16: ["أَشِرْ إِلَى مَنْ أُخَاطِبُ.", "Point to the person I am speaking to.", "Montre à qui je parle."],
  i17: ["اِخْتَرِ السُّؤَالَ الْمُنَاسِبَ.", "Choose the right question.", "Choisis la bonne question."],
  l23: ["رَتِّبْ جُمَلَ الْحِوَارِ.", "Put the dialogue in order.", "Remets les répliques dans l’ordre."],
  l24: ["أَكْمِلِ الْحِوَارَ شَفَهِيًّا.", "Say the missing reply.", "Dis la réplique qui manque."],
  l25: ["اِسْأَلْ عَنِ الْحَالِ.", "Ask how your partner is.", "Demande à ton camarade comment ça va."],
  l26: ["أَجِيبِي وَرُدِّي السُّؤَالَ.", "Answer and ask in return.", "Réponds et retourne la question."],
  l27: ["أَجِبْ.", "Answer.", "Réponds."],
  l28: ["اِسْأَلِي عَنِ الْحَالِ.", "Ask how your partner is.", "Demande à ton camarade comment ça va."],
  l29: ["أَجِبْ وَرُدَّ السُّؤَالَ.", "Answer and ask in return.", "Réponds et retourne la question."],
  l30: ["أَجِيبِي.", "Answer.", "Réponds."],
  i07: ["اِسْتَمِعْ وَرَدِّدْ.", "Listen and repeat.", "Écoute et répète."],
  i67: ["أَسْتَمِعُ إِلَى الْكَلِمَاتِ وَأُرَدِّدُ", "Listen and repeat the words", "J’écoute et je répète les mots"],
  l33: ["اِخْتَرِ الصُّورَةَ الْمُنَاسِبَةَ.", "Choose the matching picture.", "Choisis la bonne image."],
  l34: ["لَوِّنْ كُلَّ لَامٍ.", "Colour every lām.", "Colorie chaque lām."],
  i26: ["اِخْتَرِ الْمَقْطَعَ الَّذِي يَنْطِقُهُ مُعَلِّمُكَ.", "Choose the syllable your teacher says.", "Choisis la syllabe que dit ton professeur."],
  l36: ["اِسْتَمِعْ إِلَى مُعَلِّمِكَ وَرَتِّبِ الْمَقَاطِعَ كَمَا سَمِعْتَهَا.", "Listen to your teacher and tap the syllables in order.", "Écoute ton professeur et touche les syllabes dans l’ordre entendu."],
  l37: ["اِقْرَأِ الْمَقَاطِعَ بِالتَّرْتِيبِ.", "Read the syllables in order.", "Lis les syllabes dans l’ordre."],
  i29: ["اِجْمَعِ الْحَرْفَيْنِ وَاقْرَأْهُمَا كَمَا فِي الْمِثَالِ.", "Join the two letters and read as in the example.", "Assemble les deux lettres et lis comme dans l’exemple."],
  i30: ["اِقْرَأِ الْمَقْطَعَ.", "Read the syllable aloud.", "Lis la syllabe à voix haute."],
  i69: ["اِجْمَعِ الْحَرْفَيْنِ وَاخْتَرِ الْمَقْطَعَ.", "Join the two letters and choose the syllable.", "Assemble les deux lettres et choisis la syllabe."],
  i70: ["اُنْظُرْ إِلَى الْمِثَالِ.", "Look at the example.", "Observe l’exemple."],
  l42: ["اِلْمَسِ اللَّامَ.", "Tap the lām.", "Touche le lām."],
  l43: ["اِسْتَمِعْ إِلَى مُعَلِّمِكَ وَحَدِّدْ مَوْضِعَ اللَّامِ.", "Listen to your teacher and locate the lām.", "Écoute ton professeur et repère le lām."],
  i31: ["اِلْمَسِ الْمِيمَ.", "Tap the mīm.", "Touche le mīm."],
  l45: ["أَقْرَأُ مَعَ مُعَلِّمِي.", "I read with my teacher.", "Je lis avec mon professeur."],
  l46: ["اِسْتَمِعْ إِلَى مُعَلِّمِكَ، ثُمَّ حَدِّدْ مَوْضِعَيِ اللَّامِ.", "Listen to your teacher. Find both lāms in the name.", "Écoute ton professeur et repère les deux lām du prénom."],
  l48: ["اِقْرَأِ الْكَلِمَةَ بِالتَّنْوِينِ.", "Read the word with its final tanwīn.", "Lis le mot en prononçant le tanwīn final."],
  l49: ["رَتِّبِ الْحُرُوفَ.", "Put the letters in order.", "Remets les lettres dans l’ordre."],
  l51: ["كَمْ مَرَّةً صَفَّقْتَ؟", "How many times did you clap?", "Combien de fois as-tu frappé dans tes mains ?"],
  l52: ["صَفِّقْ مَرَّةً أُخْرَى وَعُدَّ.", "Clap again and count.", "Frappe encore et compte."],
  l53: ["صِلِ الْمَقَاطِعَ وَانْطِقِ الْكَلِمَةَ كَامِلَةً.", "Blend the syllables and say the whole word.", "Réunis les syllabes et dis le mot en entier."],
  l54: ["اِقْرَأْ بِاللَّامِ بَدَلَ الْمِيمِ.", "Read with ل instead of م.", "Lis avec ل à la place de م."],
  i40: ["اِقْرَأْ.", "Read aloud.", "Lis à voix haute."],
  i41: ["اُكْتُبْ فِي وَرَقَةِ الْعَمَلِ.", "Write on the worksheet.", "Écris sur la fiche."],
  l57: ["أَتَتَبَّعُ الْخَطَّ مِنَ النُّقْطَةِ الْحَمْرَاءِ.", "Trace from the red dot.", "Repasse sur le tracé à partir du point rouge."],
  i60: ["أَكْتُبُ مِنْ ذَاكِرَتِي.", "Write from memory.", "Écris de mémoire."],
  l59: ["أَتَتَبَّعُ الْجِسْمَ مِنَ النُّقْطَةِ الْحَمْرَاءِ. ثُمَّ أَضَعُ الْفَتْحَةَ فَوْقَ اللَّامِ.", "Trace the letters from the red dot. Then add the fatḥa above lām.", "Trace les lettres à partir du point rouge. Puis ajoute la fatḥa au-dessus du lām."],
  l60: ["أَتَتَبَّعُ الْجِسْمَ مِنَ النُّقْطَةِ الْحَمْرَاءِ. ثُمَّ أَضَعُ الضَّمَّةَ فَوْقَ اللَّامِ.", "Trace the letters from the red dot. Then add the ḍamma above lām.", "Trace les lettres à partir du point rouge. Puis ajoute la ḍamma au-dessus du lām."],
  l61: ["أَتَتَبَّعُ الْجِسْمَ مِنَ النُّقْطَةِ الْحَمْرَاءِ. ثُمَّ أَضَعُ الْكَسْرَةَ تَحْتَ اللَّامِ وَنُقْطَتَيْنِ تَحْتَ الْيَاءِ.", "Trace the letters from the red dot. Then add the kasra below lām and two dots below yāʾ.", "Trace les lettres à partir du point rouge. Puis ajoute la kasra sous le lām et deux points sous le yāʾ."],
  i42: ["اِسْتَمِعْ إِلَى مُعَلِّمِكَ وَاكْتُبْ.", "Listen to your teacher and write.", "Écoute ton professeur et écris."],
  i62: ["اُكْتُبْ أَوَّلًا.", "Write first.", "Écris d’abord."],
  l64: ["قَارِنْ خَطَّكَ بِالنَّمُوذَجِ، وَصَحِّحْ إِنْ لَزِمَ.", "Compare your writing with the model. Correct it if needed.", "Compare ton écriture au modèle. Corrige si nécessaire."],
  l65: ["اِنْسَخِ الِاسْمَ عَلَى الْبِطَاقَةِ.", "Copy the name onto the card.", "Recopie le prénom sur la carte."],
  l66: ["اِقْلِبِ الْبِطَاقَةَ.", "Turn the card face down.", "Retourne la carte."],
  l67: ["هَلْ سَمِعْتَ الْجَوَابَ؟", "Did you hear the reply?", "As-tu écouté la réponse ?"],
  l68: ["مَرِّرِ الْبِطَاقَةَ.", "Pass the card to the person who answered.", "Passe la carte à la personne qui a répondu."],
  l69: ["هَلْ سَمِعْتِ الْجَوَابَ؟", "Did you hear the reply?", "As-tu écouté la réponse ?"],
  l70: ["مَرِّرِي الْبِطَاقَةَ.", "Pass the card to the person who answered.", "Passe la carte à la personne qui a répondu."],
  i54: ["اِخْتَرْ كَيْفَ أَنْجَزْتَ الْمَهَمَّةَ.", "Choose how you did it.", "Choisis comment tu as réussi."],
  l72: ["سَأَلْتُ زَمِيلِي. مَاذَا أَفْعَلُ الآنَ؟", "I asked my friend a question. What do I do now?", "J’ai posé une question à mon camarade. Que faire maintenant ?"],
  l73: ["اِقْرَأْ مَعَ مُعَلِّمِكَ.", "Read with your teacher.", "Lis avec ton professeur."],
  l74: ["أُكْمِلُ مَا تَرَكْتُ."],
  l75: ["اِسْتَمِعْ. أَهَذَا سُؤَالٌ أَمْ جَوَابٌ؟"],
  l76: ["أَجِبْ عَنِ السُّؤَالِ."],
  l77: ["اِسْأَلْ زَمِيلًا آخَرَ عَنْ حَالِهِ."],
  l78: ["اِسْتَمِعْ. أَشِرْ إِلَى الْمَقْطَعِ الَّذِي تَسْمَعُهُ."],
  l79: ["أَشِرْ إِلَى اللَّامَيْنِ فِي الِاسْمِ."],
  l80: ["اُكْتُبْ مَا تَسْمَعُ عَلَى الْوَرَقِ."],
};

const css = String.raw`<style data-m175-lam>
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

#prompt:has(>.m175-cue) .lamInstruction172{display:contents}
#prompt:has(>.m175-cue) .lamInstruction172>span{flex:0 1 auto;min-width:0}
button.m175-cue{color:#fff!important;line-height:1;font-size:1rem}
button.m175-cue svg{margin:0}
.m175-holder{position:relative;display:flex;align-items:center;gap:5px}
.m175-holder button.m175-cue{--m175-d:36px}
.m175-holder .showWords6{margin:0}
#feedback:has(>.m175-cue){overflow:visible;height:auto;line-height:1.36;display:flex;align-items:center;justify-content:center;gap:6px}
#feedback button.m175-cue{margin:0}
#feedback button.m175-cue svg{color:#fff}
@media(max-width:640px){
 #prompt:has(>.m175-cue):has([data-m174]){display:grid;grid-template-columns:auto minmax(0,1fr);gap:6px}
 #prompt:has(>.m175-cue) .lamInstruction172>[data-m174]{grid-column:1/-1;grid-row:2;justify-self:center}
 .m175-holder button.m175-cue{--m175-d:32px}
 .m175-holder{max-width:100%;margin-inline:auto}
}
#prompt:has(>.m175-cue) .lamInstruction172:has([data-m174]+[data-m174]) [data-m174] {grid-column:auto;grid-row:auto}
@media(max-width:640px){
 #prompt:has(>.m175-cue):has([data-m174]+[data-m174]){grid-template-columns:auto minmax(0,1fr) minmax(0,1fr)}
 #prompt:has(>.m175-cue) .lamInstruction172:has([data-m174]+[data-m174])>span{grid-column:2/-1}
 #prompt:has(>.m175-cue) .lamInstruction172:has([data-m174]+[data-m174]) [data-m174]:first-of-type{grid-column:1/3;justify-self:end}
 #prompt:has(>.m175-cue) .lamInstruction172:has([data-m174]+[data-m174]) [data-m174]:last-of-type{grid-column:3;justify-self:start}
}
#prompt:has(>.m175-cue) .lamInstruction172 [data-m174] {align-self:center}
#prompt button.m175-cue:hover,#feedback button.m175-cue:hover{background:#402899}
#prompt button.m175-cue[aria-pressed=true],#feedback button.m175-cue[aria-pressed=true]{background:#372278}
.studio80.lamBoard .penUpper>span:has(>.m175-cue){flex-wrap:nowrap;overflow-wrap:anywhere}
@media(max-width:640px){.studio80.lamBoard .penUpper>span:has(>.m175-cue){font-size:18px}}
</style>`;
const js = String.raw`<script data-m175-player>
(()=>{
 'use strict';
 const requested=new URLSearchParams(location.search).get('lesson');
 if(requested && requested!=='3')return;
 if(location.pathname.endsWith('/try.html')&&requested!=='3')return;
 const recordings=${JSON.stringify(recordings)};
 const tidy=s=>s.normalize('NFC').replace(/\s+/gu,' ').trim();
 const lookup=new Map();
 const needsRole=new Set(["Ask how your partner is.","Demande à ton camarade comment ça va.","Answer and ask in return.","Réponds et retourne la question.","Answer.","Réponds.","Did you hear the reply?","As-tu écouté la réponse ?","Pass the card to the person who answered.","Passe la carte à la personne qui a répondu."].map(tidy));
 for(const [key,variants] of Object.entries(recordings))for(const text of variants){
  const label=tidy(text);if(!needsRole.has(label))lookup.set(label,key);
 }
 const hosts='#prompt,#feedback,.fpNote,.lamBoard .penUpper > span,.wordsPanel6 #studioTitle,.m175-holder';
 const voiceLang=()=>{
  const code=document.querySelector('#prompt')?.lang||document.querySelector('.languages [aria-pressed=true]')?.lang;
  return code==='fr'||code==='en'?code:'ar'
 };
 function keyFor(host){
  if(!host||host.querySelector('[data-clip]'))return '';
  let text=tidy(host.textContent);
  if(host.matches('#prompt') && typeof act!=='undefined' && ['pair','circle','badge','reverse','mission'].includes(act?.kind)){
   const rows=roleModel(),row=rows[mem.rpStep||0]||rows[0];
   if(!row?.prompt?.some(t=>tidy(t)===text))return '';
   text=tidy(row.prompt[0]);
  }
  return lookup.get(text)||'';
 }
 const labels={
  ar:['سَمَاعُ التَّعْلِيمَةِ','إِيقَافُ التَّعْلِيمَةِ','تَعَذَّرَ سَمَاعُ التَّعْلِيمَةِ. حَاوِلْ مَرَّةً أُخْرَى.'],
  en:['Listen to the instruction in Arabic','Stop the instruction','Unable to play the instruction. Try again.'],
  fr:['Écouter la consigne en arabe','Arrêter la consigne','Impossible de lire la consigne. Réessaie.']
 };
 const speaker='<svg width="25" height="25" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linejoin="round" stroke-linecap="round" aria-hidden="true" focusable="false"><path d="M3 9h4l5-4v14l-5-4H3zM16 8a6 6 0 0 1 0 8M19 5a10 10 0 0 1 0 14"/></svg>';
 const square='<svg width="23" height="23" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true" focusable="false"><rect x="4.5" y="4.5" width="15" height="15" rx="3"/></svg>';
 let active=null;
 function paint(button,on){
  const action=labels[button.lang][on?1:0];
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
  if(document.querySelector('#clip')&&typeof stopAudio==='function')stopAudio();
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

 function refresh(){
  const language=voiceLang();
  if(active&&(!active.button.isConnected||active.button.lang!==language||
    document.querySelector('button[data-m174][aria-pressed=true], [data-clip].speaks80')))stop();
  for(const opener of document.querySelectorAll('.topic .showWords6[data-openwords="3"]')){
   if(!opener.closest('.m175-holder')&&lookup.has(tidy(opener.textContent))){
    const holder=document.createElement('span');
    holder.className='m175-holder';opener.before(holder);holder.append(opener);
   }
  }
  for(const host of document.querySelectorAll(hosts)){
   const old=host.querySelector(':scope > button[data-m175]');
   const key=keyFor(host);
   if(old&&old.dataset.m175===key&&old.lang===language)continue;
   if(old){if(active?.button===old)stop();old.remove()}
   if(!key)continue;
   const button=document.createElement('button');
   button.type='button';button.className='m175-cue';button.dataset.m175=key;
   button.lang=language;if(language!=='ar')button.dataset.arabic='ع';
   paint(button,false);host.prepend(button)
  }
  const model=document.querySelector('#prompt [data-m174]:not(.orderParts *)');
  if(model && typeof act!=='undefined' && act?.kind==='check'){
   const models=document.querySelectorAll('#prompt [data-m174]');
   models.forEach((btn,i)=>{
    const label=i===0?'لَ':'لَا';
    if(btn.dataset.cueItem!==label){btn.dataset.cueItem=label;btn.setAttribute('aria-label',label);btn.title=label}
   });
  }else if(model && typeof act!=='undefined'){
   const label=(act?.kind==='length'?['الْمَقْطَعُ','Syllable','Syllabe']:
    act?.kind==='orderL'?['الْمَقَاطِعُ','Sequence','Syllabes']:
    act?.kind==='penCompare'?['الْإِمْلَاءُ','Dictation','Dictée']:['الْكَلِمَةُ','Word','Mot'])[['ar','en','fr'].indexOf(language)];
   if(model.dataset.cueItem!==label){model.dataset.cueItem=label;model.setAttribute('aria-label',label);model.title=label}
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

export function withLamInstructions(name, source, params) {
  const lesson = params.get('lesson');
  if (!(name === '1/lesson.html' && (!lesson || lesson === '3')) &&
      !(name === '1/try.html' && lesson === '3')) return source;
  if (source.includes('data-m175-lam')) return source;
  if (!source.includes('</head>') || !source.includes('</body>'))
    throw Error('M177 unexpected page ' + name);
  return source.replace('</head>', () => css + '\n</head>')
    .replace('</body>', () => js + '\n</body>');
}
