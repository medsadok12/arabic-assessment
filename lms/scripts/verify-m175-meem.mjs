// Run with node scripts/verify-m175-meem.mjs. No media, browser or storage needed.
import assert from 'node:assert/strict';
import { runInNewContext } from 'node:vm';
import { m175Clips, withM175Assets } from '../lib/m175-assets.mjs';
import { withM175Meem } from '../lib/m175-meem.mjs';

const path = '1/introductions/index.html';
const blank = '<html><head></head><body></body></html>';
const page = withM175Meem(path, blank);
assert.equal(withM175Meem(path, page), page);
assert.equal(withM175Meem('1/greetings/index.html', blank), blank);
const script = page.match(/<script data-m175-player>([\s\S]*?)<\/script>/)[1];
const cues = JSON.parse(script.match(/const recordings=(\{[^\n]+\});/)[1]);
const keys = Array.from({length: 74}, (_, i) => i + 1)
  .filter(i => ![11, 12, 38, 46, 52, 56, 57, 58].includes(i))
  .map(i => 'i' + String(i).padStart(2, '0'));
assert.equal(keys.length, 66);
assert.deepEqual(Object.keys(cues).sort(), keys);
assert.deepEqual(Object.keys(m175Clips).sort(), keys);
assert.equal(new Set(Object.values(m175Clips)).size, 66);
const files = withM175Assets({});
const asset = key => '1/introductions/instructions/' + key + '.mp3';
assert.deepEqual(Object.keys(files).sort(), keys.map(asset));
for (const key of keys) {
  const id = m175Clips[key];
  assert.match(id, /^[a-f0-9]{64}$/);
  assert.deepEqual(files[asset(key)], [id, id]);
}

// Run the actual embedded controller. Simulate the two independent text hosts
// and the browser's mutation callback, keeping the exercise controls separate.
function host(selector, textContent = '') {
  return {
    selector, textContent, lang: 'ar',
    matches: query => query === selector,
    querySelector(query) { return query === 'button[data-m175]' ? this.button : null; },
    prepend(button) {
      assert.ok(!this.button, 'duplicate cue in ' + selector);
      this.button = button;
      button.parentElement = this;
      button.isConnected = true;
    },
  };
}
const prompt = host('#prompt', 'مَاذَا تَسْأَلُ؟');
const card = host('#work.partner > .mStack > div[lang][dir]');
let click, refresh;
const plays = [];
const document = {
  baseURI: 'https://example.test/' + path,
  addEventListener() {},
  querySelector: q => q === '#prompt' ? prompt : null,
  querySelectorAll: q => [prompt, card].filter(el => q.split(', ').includes(el.selector)),
  createElement: () => ({
    dataset: {},
    closest(query) { return query === 'button[data-m175]' ? this : null; },
    setAttribute(k, v) { this[k] = v; },
    remove() { delete this.parentElement.button; this.isConnected = false; },
  }),
};
const context = {
  URL, document,
  addEventListener(event, handler) { if (event === 'click') click = handler; },
  MutationObserver: class { constructor(fn) { refresh = fn; } observe() {} },
  Audio: class {
    constructor(url) { this.url = url; }
    play() { plays.push(this); }
    pause() { this.paused = true; }
  },
};
context.window = context;
runInNewContext(script, context, {timeout: 1000});
assert.equal(plays.length, 0);

function render(text, reminder = '', lang = 'ar') {
  const count = plays.length;
  prompt.textContent = text;
  prompt.lang = lang;
  card.textContent = reminder;
  refresh();
  refresh();
  assert.equal(plays.length, count, 'render must stay silent');
}
function press(region, key) {
  const target = region.button;
  assert.equal(target?.dataset.m175, key);
  assert.equal(target.dataset.arabic, prompt.lang === 'ar' ? undefined : 'ع');
  let consumed = false;
  const count = plays.length;
  click({target, preventDefault() {}, stopImmediatePropagation() { consumed = true; }});
  assert.ok(consumed, 'instruction click must not reach the exercise');
  assert.equal(plays.length, count + 1);
  const audio = plays.at(-1);
  assert.equal(audio.url, 'https://example.test/' + asset(key));
  return audio;
}

// Part 1, T2 and T3. Changing the instruction interrupts the previous clip.
const first = press(prompt, 'i03');
render('اِسْتَمِعْ إِلَى مُعَلِّمِكَ يَقْرَأُ الْحِوَارَ.');
assert.ok(first.paused);
const second = press(prompt, 'i04');
click({target: prompt.button, preventDefault() {}, stopImmediatePropagation() {}});
assert.ok(second.paused);
assert.equal(plays.length, 2);

// Part 2, T8. The reminder never replaces the heading or follows it into chat.
for (const [lang, title, reminder] of [
  ['ar', 'يَبْدَأُ مَنْ أَجَابَ أَوَّلًا.', 'أَحْتَفِظُ بِدُمْيَتِي وَاسْمِهَا.'],
  ['en', 'The partner who answered first starts now.', 'Keep your puppet and its name.'],
  ['fr', 'L’élève qui a répondu en premier commence.', 'Garde ta marionnette et son prénom.'],
]) {
  render(title, reminder, lang);
  const heading = press(prompt, 'i68');
  const reminderAudio = press(card, 'i74');
  assert.ok(heading.paused);
  render('تَحَاوَرْ مَعَ زَمِيلِكَ.');
  assert.ok(reminderAudio.paused);
  assert.equal(card.button, undefined);
  assert.equal(prompt.button.dataset.m175, 'i21');
}
render('تَمَّتِ الْمَهَمَّةُ.');
assert.equal(prompt.button, undefined);
console.log('M175: 66 instructions and media paths, T2/T3, role changes and playback passed.');
