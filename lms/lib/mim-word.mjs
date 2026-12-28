// The official practice controller is served both alone and inside try.html.
// Patch after withDuckWord. Reuse phase (reset by restart) for the two hits.
const instruction='اِلْمَسِ الْمِيمَيْنِ فِي الِاسْمِ.';
const js = `function isMimWord(step) {
  return lesson === 2 && index === 5 && step.word === 'مَرْيَم' &&
    step.answer === 1 && step.options?.join('') === 'يمر';
}

function mimWord(step, attempt) {
  const labels = ['الحرف الأوّل، ميم', 'الحرف الثاني، راء', 'الحرف الثالث، ياء', 'الحرف الرابع، ميم'];
  const buttons = labels.map((label, i) => {
    const found = (i === 0 && (attempt.phase & 1)) || (i === 3 && (attempt.phase & 2));
    return '<button type="button" data-action="mim" data-value="' + i + '" aria-label="' + label +
      '" aria-pressed="' + !!found + '"' + (attempt.done || found ? ' disabled' : '') + '></button>';
  }).join('');
  return '<div class="mim-word" role="group" lang="ar" dir="rtl" aria-label="' + step.word +
    '"><span aria-hidden="true">' + step.word + '</span>' + buttons + '</div>';
}

// Measure the original name in a single Arabic shaping run. Each button follows
// one grapheme, including its vowel, with extra room on both outside edges.
function fitMimWord() {
  const word = activity.querySelector('.mim-word');
  const text = word.querySelector('span').firstChild;
  function fit() {
    if (!word.isConnected || !document.createRange) return;
    const range = document.createRange();
    if (!range.getBoundingClientRect) return;
    const box = word.getBoundingClientRect();
    if (!box.width) return;
    const stops = [2,4,6].map(end => {
      range.setStart(text, 0);
      range.setEnd(text, end);
      return (box.right - range.getBoundingClientRect().left) * 100 / box.width;
    });
    if (0 < stops[0] && stops[0] < stops[1] && stops[1] < stops[2] && stops[2] < 100) {
      stops.forEach((n,i) => word.style.setProperty('--m' + (i+1), n + '%'));
    }
  }
  fit();
  document.fonts?.ready.then(fit);
  if (attempts[index].phase && !attempts[index].done) showMessage('أَحْسَنْتَ! بَقِيَتْ مِيمٌ وَاحِدَةٌ.', true);
}
`;

const hit = `case 'mim': {
      if (!isMimWord(step) || attempt.done) return;
      const bit = value === '0' ? 1 : value === '3' ? 2 : 0;
      if (!bit) {
        showMessage('حَاوِلْ مَرَّةً أُخْرَى.');
        return;
      }
      if (attempt.phase & bit) return;
      attempt.phase |= bit;
      attempt.done = attempt.phase === 3;
      break;
    }
    case 'pick':`;
const styles = `
#activity .mim-word {
  --m1:25%; --m2:49%; --m3:69%;
  position:relative; width:max-content; margin:.04em auto .1em;
  font:400 clamp(96px,25vw,132px)/1.42 Naskh,serif; color:var(--ink);
  white-space:nowrap; user-select:none; -webkit-user-select:none;
}
#activity .mim-word button {
  position:absolute; top:0; bottom:0; display:block; padding:0; margin:0;
  border:0; min-height:0; min-width:0; border-radius:.45rem;
  background:transparent; opacity:1; touch-action:manipulation;
}
#activity .mim-word [data-value="0"] {right:-15px;left:calc(100% - var(--m1))}
#activity .mim-word [data-value="1"] {right:var(--m1);left:calc(100% - var(--m2))}
#activity .mim-word [data-value="2"] {right:var(--m2);left:calc(100% - var(--m3))}
#activity .mim-word [data-value="3"] {right:var(--m3);left:-15px}
#activity .mim-word button:focus-visible {outline:3px solid #996000;outline-offset:0}
#activity .mim-word [aria-pressed=true] {background:#07885c20;box-shadow:inset 0 -5px #087855}
`;

export function withMimWord(name,source) {
  const page=name==='1/try.html';
  if (!page && name!=='1/try.css' && name!=='1/try.js') return source;
  const render='function mainContent(step, attempt) {';
  const prompt='let prompt = step.prompt;';
  const mount='activity.innerHTML = heading(prompt) + audioButton + mainContent(step, attempt) + guide;';
  const success='if (attempt.done && step.options && !step.secret) showMessage(';
  const pick="case 'pick':";
  const css='#activity{text-align:center}';
  let changed=source;
  if ((page || name==='1/try.css') && !changed.includes('#activity .mim-word')) {
    changed=changed.replace(css,css+styles);
  }
  if ((page || name==='1/try.js') && !changed.includes('function isMimWord(') && changed.includes(render)) {
    if (![render,prompt,mount,success,pick].every(s=>changed.split(s).length===2)) {
      throw Error('Unsupported lesson 2 practice controller');
    }
    changed=changed
      .replace(render,js+'\n'+render+'\n  if (isMimWord(step)) return mimWord(step, attempt);')
      .replace(prompt,prompt+"\n    if (isMimWord(step)) prompt = '"+instruction+"';")
      .replace(mount,mount+'\n    if (isMimWord(step)) fitMimWord();')
      .replace(success,success+"isMimWord(step) ? 'أَحْسَنْتَ!' : ")
      .replace(pick,hit);
  }
  return changed;
}
