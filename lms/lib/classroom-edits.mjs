// Exact, edition-scoped changes to authorized lesson sources.
const edits = {
  "1/introductions/lesson.js": [
    ["أَتَابِعُ", "أُتَابِعُ"],
  ],
  "1/lesson.html": [
    ["<img src=\"art/alif-sheet.png\" alt=\"ورقة كتابة الألف المنقّطة\">", "<object data=\"docs/writing4.pdf#page=1&amp;view=FitH\" type=\"application/pdf\" style=\"width:100%;height:min(39vh,400px);pointer-events:none\" aria-label=\"ورقة كتابة الألف المنقّطة\"><span>وَرَقَةُ كِتَابَةِ الْأَلِفِ</span></object>"],
    ["أَتَابِعُ", "أُتَابِعُ"],
  ],
  "2/lesson5/classroom5.js": [
    ["اِطْلُبْ", "اُطْلُبْ"],
  ],
  "2/lesson5/curriculum.js": [
    ["اُبْحُثْ", "اِبْحَثْ"],
  ],
  "2/lesson5/five.js": [
    ["اِطْلُبْ", "اُطْلُبْ"],
    ["اُبْحُثْ", "اِبْحَثْ"],
  ],
  "2/lesson6/classroom6.js": [
    ["اِطْلُبْ", "اُطْلُبْ"],
    ["اُبْحُثْ", "اِبْحَثْ"],
  ],
  "2/lesson6/curriculum.js": [
    ["اُبْحُثْ", "اِبْحَثْ"],
  ],
  "2/lesson6/try6.js": [
    ["اِطْلُبْ", "اُطْلُبْ"],
  ],
  "2/lesson7/classroom7.js": [
    ["اُبْحُثْ", "اِبْحَثْ"],
    ["عَلامَةِ", "عَلَامَةِ"],
  ],
  "2/lesson7/curriculum.js": [
    ["اُبْحُثْ", "اِبْحَثْ"],
  ],
  "3/lesson10/seen-pen.js": [
    ["أَتَابِعُ", "أُتَابِعُ"],
  ],
  "3/lesson8/app.js": [
    ["case 'observe':record().note=record().note===v?'':v;guide();break;", "case 'observe':if(v==='استقلّ'&&record().help)return toast('عُرِضَ النَّمُوذَجُ. أَعِدِ الْمُحَاوَلَةَ فِي جَوْلَةٍ جَدِيدَةٍ.');record().note=record().note===v?'':v;guide();break;"],
    ["case 'reveal':round.reveal=!round.reveal;render();break;", "case 'reveal':if(!round.reveal&&['warm','pair','two','live','secret','mission','explore'].includes(a.kind)){record().help=true;if(record().note==='استقلّ')record().note='بمساعدة'}round.reveal=!round.reveal;render();break;"],
  ],
  "4/lesson12/plan.js": [
    ["أَقَارِنُ", "أُقَارِنُ"],
  ],
  "4/lesson13/app.js": [
    ["' الدَّفْتَر','notebook'", "' دَفْتَرٌ','notebook'"],
    ["' الْكِتَاب','book-lc'", "' كِتَابٌ','book-lc'"],
  ],
  "4/lesson13/plan.js": [
    ["اُنْسُخِ", "اِنْسَخِ"],
  ],
  "4/lesson13/read13.js": [
    ["اِقْرَأْ «رِيشَة» وَحَدِّدْ نَوْعَ الْيَاءِ.|Read رِيشَة and identify the sound of yāʾ.|Lis رِيشَة et identifie le son du yāʾ.", "اِسْتَمِعْ إِلَى مُعَلِّمِكَ يَقْرَأُ «رِيشَة»، ثُمَّ حَدِّدْ نَوْعَ الْيَاءِ.|Listen to your teacher say رِيشَة. Identify the sound of yāʾ.|Écoute ton professeur dire رِيشَة, puis identifie le son du yāʾ."],
    ["قُلْ «بَيْض». أَيُّ مَجْمُوعَةٍ تُنَاسِبُهَا؟|Say بَيْض. Which group fits?|Dis بَيْض. Quel groupe convient ?", "رَدِّدْ «بَيْض» بَعْدَ مُعَلِّمِكَ. أَيُّ مَجْمُوعَةٍ تُنَاسِبُهَا؟|Repeat بَيْض after your teacher. Which group fits?|Répète بَيْض après ton professeur. Quel groupe convient ?"],
    ["case 15:return 'اطلب القراءة قبل التصنيف. «'", "case 15:return (n===4||n===5?'انطق الكلمة للطفل ثمّ قيّم تصنيفه لصوت الياء فقط. «':'اطلب القراءة قبل التصنيف. «')"],
    ["case 9:return 'اطلب من الطفل قراءة «'", "case 9:if(n===0)return 'انطق «بَيْض» ثم اطلب تحديد حركة الباء قبل الياء الساكنة. لا تحتسب قراءة الضاد.';return 'اطلب من الطفل قراءة «'"],
    ["case 4:return 'اطلب قراءة «'", "case 4:if(n===2)return 'اقرأ «قَلَمِي» للطفل ثم اطلب منه تحديد شكل الياء واتّصالها بالميم.';return 'اطلب قراءة «'"],
    ["بَدَايَةَ", "بِدَايَةَ"],
    ["بَطَاقَةً", "بِطَاقَةً"],
  ],
  "4/lesson13/try13.js": [
    ["para(line,'question')+(s.phase?choose(items,right,s,true):action(T('قَرَأْتُ وَأَكْشِفُ الصُّوَرَ','I read it. Show pictures','J’ai lu. Voir les images'),()=>update({spoken:true,phase:1}))));", "para(line,'question')+(s.phase?choose(items,right,s,true):action(j?T('سَمِعْتُ وَرَدَّدْتُ','I listened and repeated','J’ai écouté et répété'):T('قَرَأْتُ وَأَكْشِفُ الصُّوَرَ','I read it. Show pictures','J’ai lu. Voir les images'),()=>update({spoken:true,phase:1}))));"],
    ["'اِقْرَأْ وَتَذَكَّرْ مَنْ يُعْطِي وَمَنْ يَأْخُذُ.','Read and remember who gives and who receives.','Lis et retiens qui donne et qui reçoit.'", "'اِسْتَمِعْ إِلَى مُعَلِّمِكَ، ثُمَّ رَدِّدِ الْجُمْلَةَ. مَنْ يُعْطِي وَمَنْ يَأْخُذُ؟','Listen to your teacher and repeat the sentence. Who gives and who receives?','Écoute ton professeur et répète la phrase. Qui donne et qui reçoit ?'"],
    ["'اِقْرَأِ الْكَلِمَةَ وَانْتَبِهْ لِحَرَكَةِ الْبَاءِ.','Read the word and notice the vowel on ب.','Lis le mot et observe la voyelle sur ب.'", "'رَدِّدْ «بَيْض» بَعْدَ مُعَلِّمِكَ، وَلَاحِظْ حَرَكَةَ الْبَاءِ.','Repeat بَيْض after your teacher. Notice the vowel on ب.','Répète بَيْض après ton professeur. Observe la voyelle sur ب.'"],
    ["if(!s.phase)return panel(T(...first),para(word,'word')+action(T('قَرَأْتُ','I read it','J’ai lu'),()=>update({spoken:true,phase:1})));", "if(!s.phase)return panel(T(...first),para(word,'word')+action(j!==1?T('سَمِعْتُ وَرَدَّدْتُ','I listened and repeated','J’ai écouté et répété'):T('قَرَأْتُ','I read it','J’ai lu'),()=>update({spoken:true,phase:1})));"],
    ["'اِقْرَأْ وَأَصْغِ إِلَى صَوْتِ الرَّاءِ مَعَ الْيَاءِ.','Read and listen to ر followed by ي.','Lis et écoute le ر suivi du ي.'", "'رَدِّدْ «رِيشَة» بَعْدَ مُعَلِّمِكَ، وَأَصْغِ إِلَى «رِي».','Repeat رِيشَة after your teacher. Listen for رِي.','Répète رِيشَة après ton professeur. Écoute رِي.'"],
    ["اِنْظُرْ", "اُنْظُرْ"],
  ],
  "5/lesson14/oral.js": [
    ["كَيْفَ تَجِيبُ مَرْيَمُ؟", "كَيْفَ تُجِيبُ مَرْيَمُ؟"],
    ["الْبَطَاقَةَ", "الْبِطَاقَةَ"],
    ["اِحْجُبِ", "اُحْجُبِ"],
    ["اِطْلُبِ", "اُطْلُبِ"],
  ],
  "5/lesson14/reading.js": [
    ["اِطلب", "اُطْلُبْ"],
  ],
  "5/lesson15/trial.js": [
    ["أَشِيرُ", "أُشِيرُ"],
  ],
  "5/lesson16/writing.js": [
    ["أَشِيرُ", "أُشِيرُ"],
  ],
  "6/lesson17/oral.js": [
    ["عَلامَاتِي", "عَلَامَاتِي"],
  ],
  "6/lesson18/oral.js": [
    ["الْبَطَاقَةَ", "الْبِطَاقَةَ"],
    ["بَدَايَةَ", "بِدَايَةَ"],
    ["بَطَاقَةَ", "بِطَاقَةَ"],
    ["بَطَاقَةٍ", "بِطَاقَةٍ"],
    ["بَطَاقَةً", "بِطَاقَةً"],
  ],
  "6/lesson18/reading.js": [
    ["مَقْطَعَيْ اسْمِ", "مَقْطَعَيِ اسْمِ"],
    ["بَدَايَةِ", "بِدَايَةِ"],
    ["بَدَايَةَ", "بِدَايَةَ"],
  ],
  "6/lesson18/trial.js": [
    ["بَطَاقَةَ", "بِطَاقَةَ"],
  ],
  "6/lesson19/oral.js": [
    ["أَرَاجِعُ", "أُرَاجِعُ"],
  ],
  "6/lesson19/reading.js": [
    ["بَدَايَةِ", "بِدَايَةِ"],
  ],
  "6/lesson19/trial.js": [
    ["بَطَاقَةَ", "بِطَاقَةَ"],
  ],
  "7/lesson20/oral.js": [
    ["بَطَاقَاتٍ", "بِطَاقَاتٍ"],
    ["أَرُدِّدُ", "أُرَدِّدُ"],
    ["بَطَاقَةَ", "بِطَاقَةَ"],
  ],
  "7/lesson20/reading.js": [
    ["بَدَايَةِ", "بِدَايَةِ"],
  ],
  "7/lesson20/trial.js": [
    ["الْبَطَاقَةَ", "الْبِطَاقَةَ"],
    ["بَطَاقَةً", "بِطَاقَةً"],
    ["بَطَاقَةَ", "بِطَاقَةَ"],
  ],
  "7/lesson21/oral.js": [
    ["أَقَارِنُ", "أُقَارِنُ"],
  ],
  "7/lesson21/trial.js": [
    ["بَطَاقَتِي", "بِطَاقَتِي"],
    ["بَطَاقَةً", "بِطَاقَةً"],
    ["بَطَاقَةَ", "بِطَاقَةَ"],
  ],
  "7/lesson22/oral.js": [
    ["أَقَارِنُ", "أُقَارِنُ"],
  ],
  "8/lesson23/oral.js": [
    ["وَأُرَاجِعُ الصُّورَ.", "وَأُرَاجِعُ الصُّوَرَ."],
  ],
  "8/lesson23/reading.js": [
    ["بَدَايَةِ", "بِدَايَةِ"],
    ["بَدَايَةَ", "بِدَايَةَ"],
  ],
  "8/lesson24/oral.js": [
    ["أَجِيبُ", "أُجِيبُ"],
  ],
  "8/lesson24/reading.js": [
    ["بَدَايَةَ", "بِدَايَةَ"],
    ["أَصْغِي", "أُصْغِي"],
  ],
  "8/lesson24/trial.js": [
    ["أَفْكِّرُ", "أُفَكِّرُ"],
  ],
  "8/lesson25/oral.js": [
    ["أَجِيبُ", "أُجِيبُ"],
  ],
  "8/lesson25/reading.js": [
    ["بَدَايَةَ", "بِدَايَةَ"],
  ],
  "9/lesson26/oral.js": [
    ["عَنْ اسْمِ", "عَنِ اسْمِ"],
    ["بَطَاقَتِي", "بِطَاقَتِي"],
  ],
  "9/lesson27/oral.js": [
    ["أَرَاقِبُ", "أُرَاقِبُ"],
  ],
  "9/lesson28/oral.js": [
    ["بَطَاقَتِي", "بِطَاقَتِي"],
    ["أَهْنِئُ", "أُهَنِّئُ"],
  ],
};
// Some private editions bundle their lesson scripts inside the HTML.
// Restrict replacements to scripts from this lesson and the selected edition.
const bundled = new Map();
for (const [file, pairs] of Object.entries(edits)) {
  if (!file.endsWith('.js')) continue;
  const dir = file.slice(0, file.lastIndexOf('/') + 1);
  const main = dir + 'index.html';
  const annex = dir + 'try.html';
  const targets = /\/(?:try\d+|trial)\.js$/.test(file) ? [annex] : [main];
  for (const name of targets) {
    if (!bundled.has(name)) bundled.set(name, new Map());
    for (const [prev, next] of pairs) bundled.get(name).set(prev, next);
  }
}
function applyPairs(text, pairs) {
  for (const [prev, next] of pairs) text=text.replaceAll(prev,()=>next);
  return text;
}
export function classroomEdits(name,bytes){
 if(!Object.hasOwn(edits,name) && !bundled.has(name))return bytes;
 const source=bytes.toString('utf8');
 const updated=bundled.has(name)
   ? source.replace(/(<script\b[^>]*>)([\s\S]*?)(<\/script\s*>)/gi,
     (tag,open,body,close)=>/\bsrc\s*=/i.test(open)?tag:open+applyPairs(body,bundled.get(name))+close)
   : applyPairs(source,edits[name]);
 return source===updated?bytes:Buffer.from(updated);
}
