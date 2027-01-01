import { alifTextId } from './alif-assets.mjs';
import { createHash } from 'node:crypto';
import { lam172Delivery } from './lam-m172/delivery.mjs';
import { classroom, activityRows, activityEdits } from './alif-activities.mjs';
import { responseStyle, responseScript } from './alif-response.mjs';
import { practiceStyle, languageSelector, practiceScript } from './alif-practice.mjs';
import { studioScript, studioStyle } from './alif-studio.mjs';

const lesson = '1/lesson.html';
const practice = '1/try.html';

export function usesAlif(name, query) {
  return (name === lesson || name === practice) && query.get('lesson') === '4';
}

function once(html, anchor, next) {
  const hit = typeof anchor === 'string' ? anchor : html.match(anchor)?.[0];
  const at = hit ? html.indexOf(hit) : -1;
  if (at < 0 || html.lastIndexOf(hit) !== at) throw Error('Unexpected Alif source near ' + String(anchor).slice(0, 45));
  return html.slice(0, at) + next + html.slice(at + hit.length);
}

// The four reused PCM sources keep their original lossless files.
const media = `function alifClip(id) {
  if (/^p[1-6]$/.test(id)) return 'alif/audio/clear/' + id + '.wav';
  return 'alif/audio/' + id + (['noun1','noun2','r13'].includes(id) ? '.wav' : '.mp3');
}`;

function withPractice(html, staff, {practiceRows}) {
  // Only replace the embedded practice data and controller. Keep any access
  // controls, original navigation and framing outside these blocks.
  html = once(html, /const clipPath\s*=[\s\S]*?const practice\s*=\s*\{[\s\S]*?\n[ \t]*\};/, practiceRows);
  html = once(html, /const lessonOrder\s*=[\s\S]*?draw\(false\);/, practiceScript(staff));
  html = once(html, '</nav>', languageSelector + '</nav>');
  html = once(html, '<section id="activity"', '<div id="numbered"></div><section id="activity"');
  return html;
}

const shellEdits = [
  ['function homePage(){','function homePage(){\n window.responseTurn.clear();'],
  ['function render(){','function render(){\n window.responseTurn.interrupt();'],
  ['prompt.innerHTML=promptText();','prompt.innerHTML=spokenPrompt();'],
  ['if(done&&mem.feedback)feedback(mem.feedback,true);','if(done&&mem.feedback)feedback(mem.feedback,true);\n decorateStage();window.responseTurn.refresh();'],
  ["function right(text='أَحْسَنْتَ!'){","function right(text='أَحْسَنْتَ!'){\n delete mem.wrongId;"],
  ["function wrong(el,t='حَاوِلْ مَرَّةً أُخْرَى.'){\n if(done)return;",`function wrong(el,t='حَاوِلْ مَرَّةً أُخْرَى.'){
 if(done)return;
 mem.attempted=true;
 mem.wrongId=act.kind==='liftA'?'t45':act.kind==='guestListen'?'t11':
  ['mission','reverse'].includes(act.kind)?(personal[act.kind==='mission'?1:0].sex?'t11':'fix1'):'t3';
 if(['peoplePick','guestListen','joinA','gap','picturePick'].includes(act.kind))render();
 t=retryPrompt(mem.wrongId);`],
  ['function go(to,round=0,reset=false){','function go(to,round=0,reset=false){\n window.responseTurn.clear();'],
  ["function modal(title,body,extra=''){","function modal(title,body,extra=''){\n window.responseTurn.interrupt();window.stopLessonClip?.();"],
  ["function closeSheet(){if(sheet.open)sheet.close();sheet.innerHTML=''}","function closeSheet(){if(sheet.open){window.stopLessonClip?.();sheet.close()}sheet.innerHTML=''}"],
  ["case 'again':if(!A","case 'again':if(act.kind==='readOwn'){flipRead=!flipRead;act.cues=flipRead?['بِلَال','بَاب','مَامَا','بَاب']:['مَامَا','بِلَال','بَاب','بَاب']}if(!A"],
  ["if(act.kind==='badge'){resetRoles()", "if(act.kind==='mission'){roleSecret=null}if(act.kind==='badge'){resetRoles()"],
  [`'<p class="quiet">أُرَاجِعُ مَعَ مُعَلِّمِي</p>'`,`'<p class="quiet">'+spokenLine('t76',tr(trackText.t76,'I review with my teacher','Je révise avec mon professeur'))+'</p>'`],
  ["m===1?'<p>'+checkItems[i]","m===1?'<p>'+spokenLine('e'+(i+1),checkItems[i])"],
];

function withLesson(html, staff, pack) {
  const {alifExercises} = pack;
  // Select role exclusively from the authenticated route. The learner's
  // own shell must contain neither the guide nor the observation journal.
  const hasJournal = /class=["']nowGuide["']/.test(html) && /function\s+saveNote\s*\(/.test(html);
  if (hasJournal !== staff) throw Error('Alif classroom edition mismatch');
  html = once(html, /const steps=\[\],groups=[\s\S]*?add\(3,'','[^'\n]+','lex',17,[^\n]+?\);(?=[ \t]*(?:\r?\n|<\/script>|$|;))/, activityRows(staff, pack));
  html = once(html, /const alifRoutes=[\s\S]*?function alifAnswer\([\s\S]*?\n\s*render\(\);?\s*\n\}/, 'const alifRoutes=' + alifExercises);
  html = once(html, /const rows\s*=\s*window\.AremParts\s*,\s*base\s*=[\s\S]*?write\(Number\(b\.dataset\.pen\)\)[\s\S]*?\}\)\(\);/, classroom(staff));
  // Published editions may declare the role separately or alongside lang.
  // Match only the declaration, never the later “switch to learner” action.
  const roleDeclaration = /(?:\b(?:let|const|var)\s+|,\s*)teacher\s*=\s*[^,;\n]+(?=\s*[,;])/;
  const initial = html.match(roleDeclaration)?.[0];
  if (!initial) throw Error('Missing Alif role declaration');
  html = once(html, roleDeclaration, initial.replace(/teacher\s*=[\s\S]*/, 'teacher=' + staff));
  for (const [anchor, next] of [...shellEdits,...activityEdits]) html = once(html, anchor, next);
  html = html.replace("case 'lock':{","case 'lock':{\n   window.responseTurn.clear();");
  if (staff) {
    html = html.replace(/function login\(\)\{[\s\S]*?(?=function list\()/,'')
      .replace("if(!teacher){login();return}","if(!teacher)return;")
      .replace(/ if\(e\.target\.id==='unlock'\)\{[\s\S]*?else if\(e\.target\.id==='pairForm'\)\{/," if(teacher&&e.target.id==='pairForm'){")
      .replace("if(e.target.id==='pairForm'){","if(teacher&&e.target.id==='pairForm'){")
      .replace('if(affected.includes(act?.kind)){r=0;', 'if(affected.includes(act?.kind)){window.responseTurn.clear();r=0;')
      .replace('function report(){','function report(){\n if(!teacher)return;')
      .replace('function roster(){','function roster(){\n if(!teacher)return;');
  } else {
    html = html.replace(/\+btn\('guide',teacher\?'دفتر المعلّم':'دليل المعلّم','textBtn'\)/g, '')
      .replace(/function cueTitle\(\)\{[\s\S]*?(?=function promptText\(\))/,'');
  }
  return html;
}

export async function alifDelivery(resource, read, audience) {
  const {name,id} = resource;
  if (![lesson,practice].includes(name) || !['admin','teacher','learner'].includes(audience)) throw Error('Invalid Alif edition');
  const staff = audience !== 'learner', annex = name === practice;
  // The pack is server-side only. The selected templates are covered by
  // the pinned digest, and only staff editions receive the guide.
  const stored = await read(alifTextId);
  if (createHash('sha256').update(stored).digest('hex') !== alifTextId) throw Error('Invalid Alif text digest');
  const pack = JSON.parse(stored.toString('utf8'));
  let html;
  if (annex) {
    const bytes = await read(id);
    if (createHash('sha256').update(bytes).digest('hex') !== id) throw Error('Invalid Alif practice digest');
    html = withPractice(bytes.toString('utf8'), staff, pack);
  } else {
    // This reader verifies the selected digest before applying shared M172 edits.
    html = withLesson((await lam172Delivery(resource, read)).toString('utf8'), staff, pack);
  }
  const css = responseStyle + '\n' + (annex ? practiceStyle : studioStyle);
  const js = media + '\n' + responseScript(annex) + '\n' + (annex ? '' : studioScript(staff, pack.cues));
  html = once(html, '</head>', '<style data-alif>' + css + '</style>\n</head>');
  html = once(html, /<body\b[^>]*>/, html.match(/<body\b[^>]*>/)[0] + '\n<script data-alif>' + js + '</script>');
  return Buffer.from(html, 'utf8');
}
