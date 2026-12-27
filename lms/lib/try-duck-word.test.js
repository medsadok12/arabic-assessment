import { runInNewContext } from 'node:vm';
import { expect, it } from 'vitest';
import { withDuckWord } from './try-duck-word.mjs';

const css = '#activity{text-align:center}';
const data = "choice(prompt, ['ط', 'ب', 'ة'], 1, { audio: 'discover/duck.wav', success: 'بَطَّة' })";
const js = `function mainContent(step, attempt) {
  return 'unchanged';
}
function draw(step, attempt) {
  activity.innerHTML = heading(prompt) + audioButton + mainContent(step, attempt) + guide;
  if (attempt.done && step.options && !step.secret) showMessage(step.success || 'أَحْسَنْتَ!', true);
}
function play() { audio.onended = () => {}; }
function pick(action) { switch (action) { case 'pick': break; } }
`;
const html = '<style>' + css + '</style><script>' + data + '</script><script>' + js + '</script>';
const patched = withDuckWord('1/try.js', js);
const step = { options: ['ط', 'ب', 'ة'], answer: 1, audio: 'discover/duck.wav', success: 'بَطَّة' };
function render({ heard = false, done = false, lesson = 1, index = 6, current = step } = {}) {
  const activity = {};
  const context = {
    activity, lesson, index, step: current, attempt: { heard, done },
    document: {}, heading: () => '', prompt: '', audioButton: '', guide: '',
    showMessage(message) { activity.message = message; },
  };
  runInNewContext(patched + '\ndraw(step, attempt);', context);
  return activity;
}

it('keeps the Arabic word joined, enabling the same three answer IDs only after playback', () => {
  const before = render().innerHTML;
  expect(before).toContain('>بَطَّة</span>');
  expect(before.match(/ disabled/g)).toHaveLength(3);
  const ready = render({ heard: true }).innerHTML;
  expect(ready).not.toContain(' disabled');
  expect(ready).not.toContain('class="right"');
  expect(ready.match(/data-value="\d"/g)).toEqual(['data-value="1"', 'data-value="0"', 'data-value="2"']);
  expect(ready.match(/aria-label="(الباء|الطاء|التاء المربوطة)"/g)).toHaveLength(3);
  const solved = render({ heard: true, done: true });
  expect(solved.innerHTML.match(/ disabled/g)).toHaveLength(3);
  expect(solved.innerHTML.match(/class="right"/g)).toHaveLength(1);
  expect(solved.innerHTML).toContain('data-value="1" aria-label="الباء" class="right"');
  expect(solved.message).toBe('أَحْسَنْتَ!');
});

it('changes only the expected step and record, without overriding other success text', () => {
  for (const other of [{ lesson: 2 }, { index: 5 }, { index: 7 }, { current: { ...step, answer: 0 } },
    { current: { ...step, audio: 'another.wav' } }, { current: { ...step, options: ['ب', 'ط', 'ة'] } }]) {
    const result = render({ ...other, heard: true, done: true });
    expect(result.innerHTML).toBe('unchanged');
    expect(result.message).toBe('بَطَّة');
  }
});

it('keeps both delivery paths identical and leaves unknown pages and later editions alone', () => {
  const styles = withDuckWord('1/try.css', css);
  expect(styles).toContain('#activity .duck-word button');
  const page = withDuckWord('1/try.html', html);
  expect(page).toBe(html.replace(css, styles).replace(js, patched));
  for (const [file, revised] of [['js', patched], ['css', styles], ['html', page]]) {
    expect(withDuckWord('1/try.' + file, revised)).toBe(revised);
  }
  for (const changed of [html.replace(css, ''), html.replace('case', 'other'), html.replace(data, '')]) {
    expect(withDuckWord('1/try.html', changed)).toBe(changed);
  }
  expect(withDuckWord('2/try.html', html)).toBe(html);
  expect(withDuckWord('1/try-data.js', data)).toBe(data);
});
