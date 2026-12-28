// م172. Only lesson 2, part 3, activities 11–12. A change in the source
// edition must be reviewed before rewriting its embedded or external scripts.
const versions = {
  '1/introductions/content.js': ['d8f371ae4574acf8824c1adaa9344e6641ce20790f4edf1b27e9fbb086335bdf'],
  '1/introductions/activities.js': ['a53dd6bf41b750b23be837fbe29444372f9b1c0a6ceb1459c6f100814ed6ae72'],
  '1/introductions/mim.js': ['c8225d95e54f96201072af158e79a1122566dd49b816acd831afe67935f759dc'],
  '1/introductions/index.html': [
    '16f917558d7108ac7007cc872f898b9c1588476b3f7043dc541b1709af74a315',
    '89d80b0cbbfb8628efbd46bc89b52e0a1be9f871d2174c09b44d23f4fa8ddd13',
  ],
};

const guides = [
  ['انطق الكلمة كاملة عند الوقف. يصفّق الطفل ثمّ يختار العدد الذي صفقه. اعرض أثر التقطيع بعد المحاولة.',
   'انطق الكلمة كاملةً، وأَسْمِعِ الطفلَ ضمّة الميم الأخيرة في «مَرْيَمُ». يصفّق مرّةً لكلّ مقطع، ثمّ يختار العدد. بعد المحاولة، دَعْه يقرأ المقاطع ثمّ يصلها ويعيد نطق الكلمة كاملةً.'],
  ['انطق «مَرْيَمْ» ثم «مَامَا» عند الوقف. ليختَر الطفل المقطع الأول، ثم الثاني، ثم لينطقهما معًا. قدّم الدعم في «ماما» حتى درس الألف.',
   'انطق «مَرْيَمُ» بضمّ الميم الأخيرة، ثمّ «مَامَا» في الجولة الثانية. يختار الطفل المقاطع بالترتيب، وينطقها ثمّ يصلها. بعد المحاولة راجع معه «مَرْ / يَ / مُ» و«مَا / مَا». قدّم الدعم في «مَامَا» حتّى درس الألف.'],
];

// The two activities use the same words in opposite order. Only reveal the
// segmentation after a successful clap count. Never store a separate answer key.
const clap = [
  ["case 'clap':return ['مَامَا','مَرْيَم'][r];",
   "case 'clap':return splitRows[1-r].word;"],
  ["(done?(r?'مَرْ &nbsp; / &nbsp; يَمْ':'مَا &nbsp; / &nbsp; مَا'):(r?'مَرْيَم':'مَامَا'))",
   "(done?splitRows[1-r].parts.join(' &nbsp; / &nbsp; '):splitRows[1-r].word)"],
  ["case 'clap':return 2", "case 'clap':return splitRows[1-r].parts.length"],
];

const boundary = [
  ["{word:'مَرْيَمْ',parts:['مَرْ','يَمْ'],pairs:[['مَ','مَرْ'],['يَمْ','مْ']]}",
   "{word:'مَرْيَمُ',parts:['مَرْ','يَ','مُ'],pairs:[['مَ','مَرْ'],['يَ','يَا'],['مَ','مُ']]}"],
  ["case 'boundary':return splitRows[r].parts.join(' &nbsp; | &nbsp; ');",
   "case 'boundary':return splitRows[r].word;"],
  ["if(act.kind==='boundary'&&mem.part===2)return tr('اِنْطِقِ الْمَقْطَعَيْنِ.','Say both syllables.','Prononce les deux syllabes.');",
   `if(act.kind==='boundary'){
  const count=splitRows[r].parts.length;
  if(mem.part===count)return count===3
   ?tr('اِنْطِقِ الْمَقَاطِعَ الثَّلَاثَةَ، ثُمَّ قُلِ الْكَلِمَةَ.','Say the three syllables, then say the word.','Prononce les trois syllabes, puis le mot.')
   :tr('اِنْطِقِ الْمَقْطَعَيْنِ، ثُمَّ قُلِ الْكَلِمَةَ.','Say both syllables, then say the word.','Prononce les deux syllabes, puis le mot.');
  if(mem.part===2)return tr('اِخْتَرِ الْمَقْطَعَ الثَّالِثَ.','Choose the third syllable.','Choisis la troisième syllabe.');
 }`],
  ['mSpots(row.parts.slice(0,pos),2)', 'mSpots(row.parts.slice(0,pos),row.parts.length)'],
  ["(pos===2?say('نَطَقْتُ الْمَقْطَعَيْنِ')",
   "(pos===row.parts.length?say(row.parts.length===3?tr('نَطَقْتُ الْمَقَاطِعَ الثَّلَاثَةَ','I said the three syllables','J’ai prononcé les trois syllabes'):tr('نَطَقْتُ الْمَقْطَعَيْنِ','I said both syllables','J’ai prononcé les deux syllabes'))"],
  ['if(row.pairs[pos][i]!==row.parts[pos])return wrong(el);',
   'if(pos>=row.parts.length)return;\n   if(row.pairs[pos][i]!==row.parts[pos])return wrong(el);'],
];

function update(text, edits) {
  for (const [before, after] of edits) {
    if (text.includes(after)) continue;
    const offset = text.indexOf(before);
    if (offset < 0 || offset !== text.lastIndexOf(before)) throw Error('Unexpected lesson 2 syllable source');
    text = text.slice(0, offset) + after + text.slice(offset + before.length);
  }
  return text;
}

export function withMimSyllables({name,id},source) {
  if (!Object.hasOwn(versions,name) || !versions[name].includes(id)) return source;
  const inline = name.endsWith('/index.html');
  let s = source;
  if (name.endsWith('/content.js')) s = update(s, guides);
  // Student pages may omit guide strings.
  if (inline) s = update(s, guides.filter(([before]) => s.includes(before)));
  if (name.endsWith('/activities.js') || (inline && s.includes('function activity(){'))) s = update(s, clap);
  if (name.endsWith('/mim.js') || (inline && s.includes('const splitRows='))) s = update(s, boundary);
  return s;
}
