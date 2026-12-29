// The private course exports try.html with inline data, styles and script.
// Apply the same changes to the standalone sources after the Baa and Mim edits.
// The learner may have no teacher guidance. Do not add it to that edition.
const newItem = `{
        prompt: 'أَشِرْ إِلَى اللَّامَيْنِ فِي الِاسْمِ.', word: 'لَيْلَى', layla: true,
        guide: 'قل «لَيْلَى»، ثمّ دَعِ الطفل يشير إلى اللامين داخل الاسم بأيّ ترتيب.'
      }`;

const controller = `// Each lam owns a different bit in phase, which restart already clears.
const laylaLetters = [
  { label: 'الحرف الأوّل، لام', bit: 1 },
  { label: 'الحرف الثاني، ياء', bit: 0 },
  { label: 'الحرف الثالث، لام', bit: 2 },
  { label: 'الحرف الرابع، ألف مقصورة', bit: 0 }
];

function laylaWord(step, attempt) {
  const buttons = laylaLetters.map(({ label, bit }, i) => {
    const found = Boolean(attempt.phase & bit);
    return '<button type="button" data-action="layla" data-value="' + i + '" aria-label="' + label +
      '" aria-pressed="' + found + '"' + (found || attempt.done ? ' disabled' : '') + '></button>';
  }).join('');
  return '<div class="layla-word" role="group" lang="ar" dir="rtl" aria-label="' + step.word +
    '"><span aria-hidden="true">' + step.word + '</span>' + buttons + '</div>';
}

function fitLaylaWord() {
  const word = activity.querySelector('.layla-word');
  const text = word.querySelector('span').firstChild;
  // Keep the four letters in a single shaping run. Include the fatha, sukun
  // and fatha in their base letters' RTL advances.
  function fit() {
    if (!word.isConnected || !document.createRange) return;
    const box = word.getBoundingClientRect();
    const range = document.createRange();
    if (!box.width || !range.getBoundingClientRect) return;
    range.setStart(text, 0);
    const stops = [2, 4, 6].map(end => {
      range.setEnd(text, end);
      return 100 * (box.right - range.getBoundingClientRect().left) / box.width;
    });
    if (0 < stops[0] && stops[0] < stops[1] && stops[1] < stops[2] && stops[2] < 100)
      stops.forEach((stop, i) => word.style.setProperty('--l' + (i + 1), stop + '%'));
  }
  fit();
  document.fonts?.ready.then(fit);
}
`;

const mounted = `    if (step.layla) {
      fitLaylaWord();
      if (attempt.done) showMessage('أَحْسَنْتَ! وَجَدْتَ اللَّامَيْنِ.', true);
      else if (attempt.phase) showMessage('بَقِيَتْ لَامٌ وَاحِدَةٌ.', true);
    }`;

const action = `case 'layla': {
      if (!step.layla || attempt.done) return;
      const bit = laylaLetters[value]?.bit;
      if (!bit) {
        showMessage('حَاوِلْ مَرَّةً أُخْرَى.');
        return;
      }
      if (attempt.phase & bit) return;
      attempt.phase |= bit;
      attempt.done = attempt.phase === 3;
      break;
    }`;

const styles = `
#activity .layla-word {
  --l1:14.2%; --l2:38.1%; --l3:54.4%;
  position:relative; width:max-content; margin:.04em auto .1em;
  font:400 clamp(118px,44vw,160px)/1.42 Naskh,serif; color:var(--ink);
  white-space:nowrap; user-select:none; -webkit-user-select:none;
}
#activity .layla-word button {
  position:absolute; top:0; bottom:0; display:block; padding:0; margin:0;
  border:0; min-height:0; min-width:0; border-radius:.45rem;
  background:transparent; opacity:1; touch-action:manipulation;
}
#activity .layla-word [data-value="0"] {right:-18px;left:calc(100% - var(--l1))}
#activity .layla-word [data-value="1"] {right:var(--l1);left:calc(100% - var(--l2))}
#activity .layla-word [data-value="2"] {right:var(--l2);left:calc(100% - var(--l3))}
#activity .layla-word [data-value="3"] {right:var(--l3);left:-10px}
#activity .layla-word button:focus-visible {outline:3px solid #996000;outline-offset:0}
#activity .layla-word [aria-pressed=true] {background:#07885c20;box-shadow:inset 0 -5px #087855}
`;

function replaceOnce(source, from, to) {
  if (source.split(from).length !== 2) throw new Error('Unexpected Layla practice source: ' + from);
  return source.replace(from, () => to);
}


const originalItem = /choice\(\s*'[^'\n]*',\s*\['ل',\s*'ي',\s*'ى'\],\s*0,\s*\{\s*word:\s*'لَيْلَى'[^{}]*\}\s*\)/;
function laylaData(text) {
  return text.replace(originalItem, item => /\bguide:\s*'\s*[^'\s]/.test(item) ? newItem :
    newItem.replace(/,\s*guide: '[^']*'/, ''));
}

function applyController(js) {
  if (js.includes('function laylaWord(')) return js;
  const render = 'function mainContent(step, attempt) {';
  const mount = 'activity.innerHTML = heading(prompt) + audioButton + mainContent(step, attempt) + guide;';
  js = replaceOnce(js, render, controller + '\n' + render + '\n  if (step.layla) return laylaWord(step, attempt);');
  js = replaceOnce(js, mount, mount + '\n' + mounted);
  js = replaceOnce(js, "case 'pick':", action + "\n    case 'pick':");
  return applyProgress(js);
}

function applyProgress(js) {
  function replaceOnce(before, after) {
    if (!js.includes(before) || js.indexOf(before) !== js.lastIndexOf(before)) {
      throw new Error('Unexpected try.js revision at ' + before);
    }
    js = js.replace(before, () => after);
  }

  replaceOnce('progress.max = course.steps.length;', `progress.max = course.steps.length;
const countCompleted = [1, 2, 3].includes(lesson);
const canSkip = countCompleted || lesson === 4;
if (countCompleted) {
  document.body.classList.add('practice-progress');
  const row = document.createElement('div');
  row.className = 'lam-progress';
  row.innerHTML = '<span><span id="lam-count-label"></span> </span><span id="lam-done-count"></span>';
  row.firstElementChild.append(stepCount);
  progress.before(row);
}`);

  replaceOnce('next.disabled = lesson !== 4 && !attempts[index].done;',
              'next.disabled = !canSkip && !attempts[index].done;');
  replaceOnce('const endLabel = lesson === 4 &&', 'const endLabel = canSkip &&');
  replaceOnce('const unfinished = lesson === 4 &&', 'const unfinished = canSkip &&');
  replaceOnce("if (action === 'resume' && lesson === 4)", "if (action === 'resume' && canSkip)");

  replaceOnce('  progress.value = Math.min(index + 1, course.steps.length);', `  if (countCompleted) {
    const reviewing = index === attempts.length;
    progress.value = attempts.filter(a => a.done).length;
    document.getElementById('lam-count-label').textContent = reviewing ? 'أَتْمَمْتُ' : 'الْخُطْوَةُ';
    document.getElementById('lam-done-count').textContent = reviewing ? '' :
      'أَتْمَمْتُ ' + progress.value + ' مِنْ ' + attempts.length;
  } else {
    progress.value = Math.min(index + 1, course.steps.length);
  }`);

  replaceOnce('    if (unfinished) progress.value = attempts.filter(a => a.done).length;', `    if (lesson === 4 && unfinished) progress.value = attempts.filter(a => a.done).length;
    const pending = countCompleted && unfinished ?
      '<p class="cue lam-pending">الْخُطُوَاتُ الْمُتَبَقِّيَةُ<br>' +
        attempts.flatMap((a, i) => a.done ? [] : ['<bdi>' + (i + 1) + '</bdi>']).join('، ') + '</p>' : '';`);
  replaceOnce(") + '<div class=\"choices\">' +\n      (unfinished ?", ") + pending + '<div class=\"choices\">' +\n      (unfinished ?");
  replaceOnce("(nextLesson ? '<a class=\"primary\"", "(nextLesson && !unfinished ? '<a class=\"primary\"");

  return js;
}

const counts = `
.lam-progress{display:flex;justify-content:space-between;flex-wrap:wrap;gap:.2rem .75rem;font-size:.95rem;color:var(--muted)}
#lam-done-count,.lam-pending bdi{color:var(--violet);font-weight:700}
.practice-progress summary{min-height:44px;line-height:44px}
/* Only the measured letter buttons are interactive, never the font’s ink box. */
.practice-progress #activity [role=group] > span{pointer-events:none}

/* Reserve room for feedback and navigation without shrinking the Arabic type. */
@media (max-height:960px) {
  .practice-progress main{margin:clamp(.35rem,1.7vh,1rem) auto;padding-block:clamp(.35rem,2vh,1.25rem)}
  .practice-progress progress{margin:.3rem 0 .75rem}
  .practice-progress h2,.practice-progress .listen{margin-bottom:.5rem}
  .practice-progress details{margin:.35rem auto;padding-block:0}
  .practice-progress details p{margin:0}
  .practice-progress .actions{padding-top:.6rem}
}
@media (max-height:740px) {
  .practice-progress .site-header{min-height:48px;padding-block:.15rem}
  .practice-progress main{margin:.25rem auto;padding:.3rem .65rem}
  .practice-progress h1{margin:0;line-height:1.5}
  .practice-progress progress{margin:.1rem 0 .35rem}
  .practice-progress #activity :is(h2,.listen,.choices,.cue,.word){margin:0 auto .3rem}
  .practice-progress #activity :is(.duck-word,.mim-word,.layla-word){margin:0 auto;line-height:1.24}
  .practice-progress details,.practice-progress #feedback{margin-block:0}
  .practice-progress .actions{padding-top:.3rem}
  .practice-progress details p{line-height:1.5}
  .practice-progress #feedback{min-height:1.8rem}
  .practice-progress .site-header nav{row-gap:0}
}

/* In short landscape viewports, place the exercise beside the lesson controls. */
@media (min-width:480px) and (max-height:580px) {
  .practice-progress main{
    display:grid;grid-template-columns:clamp(210px,30vw,300px) minmax(0,1fr);
    grid-template-rows:auto auto auto auto 1fr auto;column-gap:.5rem;
    width:min(100% - 1rem,960px);min-height:calc(100dvh - 57px);
  }
  .practice-progress #activity{
    grid-area:1/2/-1/3;align-self:center;
    border-inline-start:1px solid var(--border);padding-inline-start:.5rem;
  }
  .practice-progress #activity:has(.layla-word,.duck-word){
    display:grid;grid-template-columns:1fr auto;column-gap:.5rem;
    align-items:center;padding-inline-end:1.4rem;
  }
  .practice-progress #activity :is(.layla-word,.duck-word){
    grid-area:1/2/3/3;line-height:1.42;
  }
  .practice-progress .lam-progress{margin-top:.4rem}
  .practice-progress #feedback{align-self:center}
}

/* Narrow landscape phones have room for two columns. Keep the prompt over
   the image or word, with the listening button or guide beside it. */
@media (min-width:480px) and (max-width:700px) and (max-height:580px) {
  .practice-progress main{
    grid-template-columns:clamp(190px,36vw,220px) minmax(0,1fr);
    grid-template-rows:auto auto auto auto 1fr auto auto;column-gap:.25rem;
    width:calc(100% - .5rem);padding-inline:.25rem;
  }
  .practice-progress .actions{gap:.25rem}
  .practice-progress .lam-progress{margin-top:0}
  .practice-progress #activity:has(.layla-word,.duck-word,.portrait){display:contents}
  .practice-progress #activity:has(.layla-word,.duck-word,.portrait) h2{
    grid-area:1/2/3/3;align-self:start;
  }
  .practice-progress #activity :is(.layla-word,.duck-word){
    grid-area:3/2/-1/3;align-self:center;line-height:1.24;margin-top:-.9rem;
  }
  /* Exclude the font's empty line box from page height. Keep the full ink
     and accents, with 10px overhang. Hit buttons stay outside this span. */
  .practice-progress #activity :is(.duck-word,.layla-word) > span{
    display:block;overflow:clip;overflow-clip-margin:10px;
  }
  .practice-progress #activity .choices:has(.portrait){grid-area:3/2/-1/3;align-self:center;width:100%;margin:0}
  .practice-progress #activity:has(.layla-word,.duck-word,.portrait) :is(details,.listen){
    grid-area:5/1;align-self:center;margin-block:0;
  }
  .practice-progress details{padding-inline:0}
}
@media (min-width:480px) and (max-width:700px) and (max-height:340px) {
  .practice-progress .site-header{min-height:40px;padding-block:0}
  .practice-progress main{margin:0 auto;padding-block:.25rem;min-height:calc(100dvh - 41px)}
  .practice-progress progress{margin-block:0}
  .practice-progress .actions{padding-top:.1rem}
}
`;

function applyStyles(css) {
  if (css.includes('#activity .layla-word')) return css;
  const anchor = '#activity{text-align:center}';
  return replaceOnce(css, anchor, anchor + styles) + counts;
}

export function withLamPractice(name, text) {
  if (name === '1/try-data.js') return laylaData(text);
  if (name === '1/try.js') return applyController(text);
  if (name === '1/try.css') return applyStyles(text);
  if (name !== '1/try.html') return text;
  return text.replace(/(<(script|style)\b[^>]*>)([\s\S]*?)(<\/\2>)/gi, (tag, open, kind, body, close) => {
    if (/\ssrc\s*=/i.test(open)) return tag;
    if (kind.toLowerCase() === 'style') {
      if (body.includes('#activity{text-align:center}')) body = applyStyles(body);
    } else {
      if (body.includes('لَيْلَى')) body = laylaData(body);
      if (body.includes('function mainContent(step, attempt) {')) body = applyController(body);
    }
    return open + body + close;
  });
}
