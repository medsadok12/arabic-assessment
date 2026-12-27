// The four lessons share the same playback, navigation and answer handlers.
// Preserve the original choice IDs: the correct answer is 1, not display index 0.
const render = 'function mainContent(step, attempt) {';
const mount = 'activity.innerHTML = heading(prompt) + audioButton + mainContent(step, attempt) + guide;';
const success = "showMessage(step.success || 'أَحْسَنْتَ!', true);";
const styleAnchor = '#activity{text-align:center}';
const original = "['ط', 'ب', 'ة'], 1, { audio: 'discover/duck.wav', success: 'بَطَّة' }";

const script = `function isDuckWord(step) {
  return lesson === 1 && index === 6 && step.audio === 'discover/duck.wav' &&
    step.success === 'بَطَّة' && step.answer === 1 && step.options?.join('') === 'طبة';
}

function duckWord(step, attempt) {
  const disabled = attempt.done || !attempt.heard ? ' disabled' : '';
  const letters = ['الباء', 'الطاء', 'التاء المربوطة'];
  const keys = [1, 0, 2].map((value, i) =>
    '<button type="button" data-action="pick" data-value="' + value + '" aria-label="' + letters[i] +
    '"' + (attempt.done && value === step.answer ? ' class="right"' : '') + disabled + '></button>'
  ).join('');
  return '<div class="duck-word" dir="rtl" lang="ar" role="group" aria-label="' + step.success +
    '"><span aria-hidden="true">' + step.success + '</span>' + keys + '</div>';
}

// Keep one uninterrupted Arabic run. Measure grapheme boundaries, including
// the vowel marks, so the native button hit areas follow the rendered font.
function fitDuckWord() {
  if (!document.createRange) return;
  const word = activity.querySelector('.duck-word');
  const text = word.querySelector('span').firstChild;
  const range = document.createRange();
  function fit() {
    if (!word.isConnected) return;
    const box = word.getBoundingClientRect();
    if (!box.width) return;
    range.setStart(text, 0);
    range.setEnd(text, 2);
    const first = (box.right - range.getBoundingClientRect().left) / box.width;
    range.setStart(text, 5);
    range.setEnd(text, 6);
    const last = (range.getBoundingClientRect().right - box.left) / box.width;
    if (first > 0 && last > 0 && first + last < .85) {
      word.style.setProperty('--first', (first * 100) + '%');
      word.style.setProperty('--last', (last * 100) + '%');
    }
  }
  fit();
  document.fonts?.ready.then(fit);
}
`;

// Fallback ratios are the connected advances of Naskh, not thirds.
// Extend the outer buttons by 22px into the empty margins for small fingers.
const styles = `
#activity .duck-word {
  --first:20%; --last:33%;
  position:relative; width:max-content; margin:.04em auto .1em;
  font:400 clamp(104px,26vw,132px)/1.42 Naskh,serif; color:var(--ink);
  white-space:nowrap; user-select:none; -webkit-user-select:none;
}
#activity .duck-word button {
  position:absolute; inset:0 var(--first) 0 var(--last); display:block;
  padding:0; border:0; min-height:0; min-width:0; border-radius:.6rem;
  background:transparent; opacity:1; touch-action:manipulation;
}
#activity .duck-word button:first-of-type {left:calc(100% - var(--first));right:-22px}
#activity .duck-word button:last-of-type {right:calc(100% - var(--last));left:-22px}
#activity .duck-word button:focus-visible {outline:3px solid #996000;outline-offset:0}
#activity .duck-word button.right {background:#07885c18;box-shadow:inset 0 -4px #087855}
`;

export function withDuckWord(name, source) {
  const page = name === '1/try.html';
  const js = page || name === '1/try.js';
  const css = page || name === '1/try.css';
  if ((!js && !css) || source.includes('.duck-word')) return source;
  if (page && !source.includes(original)) return source;
  if (css && !source.includes(styleAnchor)) return source;
  if (js && ![render, mount, success, 'audio.onended = () => {', "case 'pick':"].every(s => source.includes(s))) return source;

  let result = source;
  if (css) result = result.replace(styleAnchor, styleAnchor + styles);
  if (js) result = result
    .replace(render, script + '\n' + render + '\n  if (isDuckWord(step)) return duckWord(step, attempt);')
    .replace(mount, mount + '\n    if (isDuckWord(step)) fitDuckWord();')
    .replace(success, "showMessage(isDuckWord(step) ? 'أَحْسَنْتَ!' : step.success || 'أَحْسَنْتَ!', true);");
  return result;
}
