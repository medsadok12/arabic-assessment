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
const canSkip = lesson === 3 || lesson === 4;
if (lesson === 3) {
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

  replaceOnce('  progress.value = Math.min(index + 1, course.steps.length);', `  if (lesson === 3) {
    const reviewing = index === attempts.length;
    progress.value = attempts.filter(a => a.done).length;
    document.getElementById('lam-count-label').textContent = reviewing ? 'أَتْمَمْتُ' : 'الْخُطْوَةُ';
    document.getElementById('lam-done-count').textContent = reviewing ? '' :
      'أَتْمَمْتُ ' + progress.value + ' مِنْ ' + attempts.length;
  } else {
    progress.value = Math.min(index + 1, course.steps.length);
  }`);

  replaceOnce('    if (unfinished) progress.value = attempts.filter(a => a.done).length;', `    if (lesson === 4 && unfinished) progress.value = attempts.filter(a => a.done).length;
    const pending = lesson === 3 && unfinished ?
      '<p class="cue lam-pending">الْخُطُوَاتُ الْمُتَبَقِّيَةُ<br>' +
        attempts.flatMap((a, i) => a.done ? [] : ['<bdi>' + (i + 1) + '</bdi>']).join('، ') + '</p>' : '';`);
  replaceOnce(") + '<div class=\"choices\">' +\n      (unfinished ?", ") + pending + '<div class=\"choices\">' +\n      (unfinished ?");
  replaceOnce("(nextLesson ? '<a class=\"primary\"", "(nextLesson && !unfinished ? '<a class=\"primary\"");

  return js;
}

const counts = `
.lam-progress{display:flex;justify-content:space-between;flex-wrap:wrap;gap:.2rem .75rem;font-size:.95rem;color:var(--muted)}
#lam-done-count,.lam-pending bdi{color:var(--violet);font-weight:700}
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
