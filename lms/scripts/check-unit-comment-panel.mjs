// DOM-only tests. No external services, browser storage or student records.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { setImmediate as turn } from 'node:timers/promises';
import { JSDOM } from 'jsdom';
import { mountUnitComments } from '../lib/unit-comment-panel.mjs';

const a = { unit: 1, lesson: 2, kind: 'exercise', part: 1, exercise: 9, step: 0 };
const b = { ...a, exercise: 8 };
const home = { ...a, kind: 'lesson', part: 0, exercise: 0 };
const record = (target, id, body = 'اقتراح ' + id) => ({
  ...target, id, body, author: 'معلّمة', createdAt: '2026-12-20T09:15:00Z',
});
const response = (json, status = 200) => ({ ok: status < 400, status, json: async () => json });
const teacher = 'a1'.repeat(32);
const peer = 'b2'.repeat(32);
const index = (comments = [], nextCursor = null, admin = false, viewer = teacher) =>
  response({ comments, nextCursor, admin, viewer });

function setup(t, start = a, preview = false) {
  const dom = new JSDOM(`<!doctype html><html lang="ar" dir="rtl"><body>
    <header id="top"><a class="logo">أكاديمية عارم</a><div class="tools"><button>عربي</button></div></header>
    <main id="desk"><h1>درس</h1><button id="next">التالي</button><textarea id="learner">نص خاص</textarea></main>
  </body></html>`, { url: 'https://example.invalid/learn/units/1/introductions/index.html#p1-t9',
    runScripts: 'dangerously', pretendToBeVisual: true });
  const { window } = dom;
  const { document } = window;
  const requests = [];
  window.fetch = (url, options) => new Promise((resolve, reject) => {
    // Deliberately do not cancel the mock on abort. A late result must still be ignored.
    requests.push({ url, ...options, payload: options.body && JSON.parse(options.body), resolve, reject });
  });
  window.place = start;
  const script = document.createElement('script');
  script.textContent = `window.control=(${mountUnitComments.toString()})({current:()=>window.place,preview:${JSON.stringify(preview)}})`;
  document.body.append(script);
  const host = document.querySelector('[data-unit-comments]');
  const root = host.shadowRoot;
  const $ = id => root.getElementById(id);
  const type = value => {
    $('body').value = value;
    $('body').dispatchEvent(new window.Event('input', { bubbles: true, composed: true }));
  };
  const go = value => {
    window.place = value;
    window.dispatchEvent(new window.HashChangeEvent('hashchange'));
  };
  const hidden = value => {
    Object.defineProperty(document, 'hidden', { value, configurable: true });
    document.dispatchEvent(new window.Event('visibilitychange'));
  };
  t.after(() => { window.control.destroy(); dom.window.close(); });
  return { window, document, root, host, $, type, go, hidden, requests, last: () => requests.at(-1) };
}

test('The panel is dormant until opened. User text is only sent to the staff endpoint.', async t => {
  const { $, host, root, document, window, requests, last, type } = setup(t,
    { ...a, label: 'التدريب ٩', title: 'أَجِبْ بِاسْمِكَ' });
  assert.equal(requests.length, 0);
  assert.equal(host.dir, 'rtl');
  assert.ok($('panel').hidden);
  assert.equal($('archive').getAttribute('href'), '/learn/unit-comments');
  assert.match($('hint').textContent, /أسماء الطلاب/);
  assert.equal(document.querySelectorAll('textarea').length, 1);
  $('toggle').click();
  assert.equal($('panel').hidden, false);
  assert.equal($('toggle').getAttribute('aria-expanded'), 'true');
  assert.equal(root.activeElement, $('close'));
  assert.equal($('label').textContent, 'التدريب 9');
  assert.equal($('title').textContent, 'أَجِبْ بِاسْمِكَ');
  assert.equal(last().url, '/api/unit-comments?unit=1&lesson=2&kind=exercise&part=1&exercise=9&step=0');
  assert.equal(last().cache, 'no-store');
  assert.equal(last().credentials, 'same-origin');
  assert.equal(last().referrerPolicy, 'no-referrer');
  last().resolve(index());
  await turn();
  assert.match($('listStatus').textContent, /لا توجد/);
  type('  ');
  assert.ok($('submit').disabled);
  type('  جرّبت التمرين\nأقترح إيضاح التعليمة.  ');
  $('submit').click();
  const post = last();
  assert.equal(post.method, 'POST');
  assert.equal(post.url, '/api/unit-comments');
  assert.deepEqual(Object.keys(post.payload).sort(), ['body', 'requestId', 'target']);
  assert.deepEqual(post.payload.target, a);
  assert.equal(post.payload.body, 'جرّبت التمرين\nأقترح إيضاح التعليمة.');
  assert.match(post.payload.requestId, /^[a-f0-9]{8}-[a-f0-9]{4}-4[a-f0-9]{3}-[89ab][a-f0-9]{3}-[a-f0-9]{12}$/);
  assert.equal(post.headers['Content-Type'], 'application/json');
  assert.equal(post.headers['X-Unit-Viewer'], teacher);
  assert.equal(post.referrerPolicy, 'strict-origin');
  assert.ok(!post.body.includes('نص خاص'));
  assert.ok(!post.body.includes('أَجِبْ'));
  $('submit').click();
  assert.equal(requests.length, 2);
  assert.equal($('list').children.length, 0);
  assert.equal($('status').textContent, '');
  assert.ok($('body').readOnly);
  post.resolve(response({ comment: record(a, 'abc', post.payload.body) }));
  await turn();
  assert.equal($('body').value, '');
  assert.match($('status').textContent, /تمّ حفظ/);
  assert.equal($('list').children.length, 1);
  assert.equal($('list').querySelector('p').textContent, post.payload.body);
  assert.equal($('list').querySelector('bdi').textContent, 'معلّمة');
  assert.match($('list').querySelector('time').textContent, /2026/);
  assert.doesNotMatch($('list').querySelector('time').textContent, /[٠-٩۰-۹]/);
  assert.equal($('list').querySelector('time').dateTime, '2026-12-20T09:15:00Z');
  $('close').click();
  assert.ok($('panel').hidden);
  assert.equal(root.activeElement, $('toggle'));
  assert.equal(window.localStorage.length + window.sessionStorage.length, 0);
});

test('Opening, editing and closing do not run lesson keyboard, click or input handlers', async t => {
  const { $, window, root, document, type, last } = setup(t);
  const gestures = [];
  for (const event of ['keydown', 'keyup', 'click', 'input']) window.addEventListener(event, e => gestures.push(e.type));
  $('toggle').click();
  last().resolve(index());
  await turn();
  $('body').focus();
  type('تعديل');
  const key = (el, value) => el.dispatchEvent(new window.KeyboardEvent('keydown', { key: value, bubbles: true, composed: true, cancelable: true }));
  assert.ok(key($('body'), 'ArrowLeft'));
  assert.ok(key($('body'), 'ArrowRight'));
  assert.ok(key($('body'), ' '));
  assert.equal(key($('body'), 'Escape'), false);
  assert.ok($('panel').hidden);
  assert.equal(root.activeElement, $('toggle'));
  assert.deepEqual(gestures, []);
  key(document.querySelector('#learner'), 'ArrowLeft');
  document.querySelector('#next').click();
  assert.deepEqual(gestures, ['keydown', 'click']);
  $('toggle').click();
  last().resolve(index());
  await turn();
  assert.equal($('body').value, 'تعديل');
});

test('Same exercise filter, trusted metadata, safe literal text, cursor, deduplication and refresh', async t => {
  const unsafe = '<img src=x onerror=alert(1)>';
  const { $, root, type, requests, last } = setup(t, { ...a, title: unsafe });
  $('toggle').click();
  last().resolve(index([
    { ...record(a, 1, unsafe), author: '<script>alert(1)</script>' }, record(a, 1),
    record(b, 2), record({ ...a, lesson: 1 }, 3), record({ ...a, part: 3 }, 4),
    record({ ...a, kind: 'practice' }, 5), record({ ...a, step: 2 }, 6),
  ], 'opaque+more&special?', true));
  await turn();
  assert.equal($('list').children.length, 1);
  assert.equal($('title').textContent, unsafe);
  assert.equal($('list').querySelector('p').textContent, unsafe);
  assert.equal(root.querySelectorAll('img,script').length, 0);
  assert.equal($('more').hidden, false);
  assert.match($('headingList').textContent, /المعلّمين/);
  $('more').click();
  assert.match(last().url, /cursor=opaque%2Bmore%26special%3F/);
  last().resolve(index([record(a, 1), record(a, 7)]));
  await turn();
  assert.equal($('list').children.length, 2);
  assert.ok($('more').hidden);
  $('refresh').click();
  assert.doesNotMatch(last().url, /cursor/);
  last().resolve(index([record(a, 8)]));
  await turn();
  assert.equal($('list').children.length, 1);
  assert.match($('list').textContent, /8/);
  type('<b>اسم</b>');
  $('submit').click();
  assert.equal(requests.length, 3);
  assert.match($('status').textContent, /نصًّا/);
  assert.equal($('body').value, '<b>اسم</b>');
});

test('Draft isolation, lesson exit, stale GET, and target changes before submit', async t => {
  const { $, window, requests, type, last, go } = setup(t);
  $('toggle').click();
  last().resolve(index());
  await turn();
  type('مسوّدة أ');
  $('refresh').click();
  const old = last();
  go(b);
  assert.ok(old.signal.aborted);
  assert.equal($('body').value, '');
  last().resolve(index([record(b, 2)]));
  await turn();
  type('مسوّدة ب');
  old.resolve(index([record(a, 1)]));
  await turn();
  assert.equal($('list').querySelector('p').textContent, 'اقتراح 2');
  window.place = a;
  $('submit').click();
  assert.equal(requests.filter(r => r.method === 'POST').length, 0);
  assert.equal($('body').value, '');
  last().resolve(index());
  await turn();
  assert.equal($('body').value, 'مسوّدة أ');
  go(b);
  last().resolve(index());
  await turn();
  assert.equal($('body').value, 'مسوّدة ب');
  go({ ...a, lesson: 3 });
  last().resolve(index());
  await turn();
  assert.equal($('body').value, '');
  go(a);
  last().resolve(index());
  await turn();
  assert.equal($('body').value, '');
  type('عابر');
  go(null);
  assert.ok($('panel').hidden && $('toggle').hidden);
  assert.equal($('body').value, '');
  go(a);
  assert.ok(!$('toggle').hidden && $('panel').hidden);
  assert.equal($('body').value, '');
});

test('A late POST only updates its own exercise. A delayed GET cannot erase a new confirmed row.', async t => {
  const { $, type, go, last } = setup(t);
  $('toggle').click();
  last().resolve(index());
  await turn();
  type('التدريب الأول');
  $('submit').click();
  const old = last();
  go(b);
  last().resolve(index());
  await turn();
  $('refresh').click();
  const listB = last();
  assert.ok(!$('body').readOnly);
  type('التدريب الثاني');
  old.resolve(response({ comment: record(a, 1, old.payload.body) }));
  await turn();
  assert.equal($('body').value, 'التدريب الثاني');
  assert.equal($('list').children.length, 0);
  assert.equal($('status').textContent, '');
  $('submit').click();
  last().resolve(response({ comment: record(b, 2, 'التدريب الثاني') }));
  await turn();
  listB.resolve(index([record(b, 3)]));
  await turn();
  assert.equal($('list').children.length, 2);
  assert.equal($('list').querySelector('p').textContent, 'التدريب الثاني');
  go(a);
  last().resolve(index([record(a, 1, 'التدريب الأول')]));
  await turn();
  assert.equal($('body').value, '');
  assert.equal($('list').children.length, 1);
  assert.equal($('list').querySelector('p').textContent, 'التدريب الأول');
});

test('No false success on outage, 503, wrong exercise, malformed reply or rejected request', async t => {
  const { $, type, last } = setup(t);
  $('toggle').click();
  last().reject(new Error('offline'));
  await turn();
  assert.match($('listStatus').textContent, /تعذّر تحميل/);
  $('refresh').click();
  last().resolve(index([record(a, 1)]));
  await turn();
  type('مسوّدة');
  let id;
  for (const result of [null, response({error:'secret'}, 503), response({ comment: record(b, 9, 'مسوّدة') }),
    response({}), response({error:'secret'}, 400)]) {
    $('submit').click();
    id ||= last().payload.requestId;
    assert.equal(last().payload.requestId, id);
    if (result) last().resolve(result);
    else last().reject(new Error('offline'));
    await turn();
    assert.equal($('body').value, 'مسوّدة');
    assert.ok($('status').classList.contains('error'));
    assert.doesNotMatch($('status').textContent, /تمّ حفظ|secret/);
    assert.equal($('submit').disabled, false);
  }
  type('نصّ آخر');
  $('submit').click();
  assert.notEqual(last().payload.requestId, id);
  last().resolve(response({ comment: record(a, 9, 'نصّ آخر') }));
  await turn();
  assert.equal($('body').value, '');
  assert.match($('status').textContent, /تمّ حفظ/);
});

test('Lesson, part, paper, practice cover and step all have distinct scopes. Browser-only preview is explicit.', async t => {
  const { $, go, requests, type, last } = setup(t, null, true);
  assert.ok($('toggle').hidden);
  assert.equal(requests.length, 0);
  go(home);
  $('toggle').click();
  assert.match($('preview').textContent, /المتصفّح فقط/);
  for (const place of [home, { ...home, kind: 'part', part: 2 }, { ...home, kind: 'practice' },
    { ...home, kind: 'practice', step: 1 }, { ...home, kind: 'paper', unit: 2, lesson: 5, step: 1 }, { ...home, kind: 'paper', unit: 2, lesson: 5, step: 2 }]) {
    go(place);
    assert.equal($('body').value, '');
    assert.match(last().url, new RegExp('kind=' + place.kind + '&part=' + place.part + '&exercise=0&step=' + place.step));
    last().resolve(index());
    await turn();
    type('مسوّدة');
  }
  $('submit').click();
  last().resolve(response({ comment: record(last().payload.target, 1, 'مسوّدة') }));
  await turn();
  assert.match($('status').textContent, /المتصفّح فقط/);
});

test('Custom preview labels are literal text, and dynamically replaced lesson markup reuses the panel', async t => {
  const { $, window, document, type, last, root } = setup(t, a, '<img> تجربة خاصة');
  $('toggle').click();
  last().resolve(index());
  await turn();
  assert.equal($('preview').textContent, '<img> تجربة خاصة');
  assert.equal(root.querySelector('img'), null);
  type('أ');
  window.place = b;
  document.querySelector('#desk').replaceChildren(document.createElement('h1'));
  await new Promise(r => window.requestAnimationFrame(r));
  await new Promise(r => window.requestAnimationFrame(r));
  assert.equal($('body').value, '');
  assert.match(last().url, /exercise=8/);
  last().resolve(index());
  await turn();
  window.control.destroy();
  assert.equal(document.querySelector('[data-unit-comments]'), null);
});

test('Launcher uses an available header gap, or an unoccupied edge below a crowded toolbar', t => {
  const { $, window, document } = setup(t);
  const box = (left, top, right, bottom) => () => ({ left, top, right, bottom, width: right-left, height: bottom-top });
  Object.defineProperty(window, 'innerWidth', { value: 1024, writable: true });
  document.querySelector('#top').getBoundingClientRect = box(0, 0, 1024, 68);
  document.querySelector('.tools').getBoundingClientRect = box(15, 9, 337, 55);
  document.querySelector('.logo').getBoundingClientRect = box(718, 8, 1010, 56);
  window.dispatchEvent(new window.Event('resize'));
  const read = prop => parseInt($('toggle').style.getPropertyValue('--dock-' + prop), 10);
  assert.ok(read('x') > 337 && read('x') + 108 < 718);
  assert.ok(read('y') + 42 < 68);
  window.innerWidth = 360;
  document.querySelector('#top').getBoundingClientRect = box(0, 0, 360, 54);
  document.querySelector('.tools').getBoundingClientRect = box(10, 8, 206, 46);
  document.querySelector('.logo').getBoundingClientRect = box(217, 8, 350, 46);
  document.querySelector('h1').getBoundingClientRect = box(5, 56, 355, 112);
  document.querySelector('#next').getBoundingClientRect = box(0, 736, 90, 790);
  window.dispatchEvent(new window.Event('resize'));
  assert.ok($('toggle').classList.contains('small'));
  assert.ok(read('y') > 112 && read('y') + 38 < 736);
});

test('The same request id survives a timeout, even after changing exercise and returning', async t => {
  const { $, type, go, window, last } = setup(t);
  $('toggle').click();
  last().resolve(index());
  await turn();
  type('ملاحظة قبل انقطاع الاتصال');
  const originalTimeout = window.setTimeout;
  let expire;
  window.setTimeout = (fn, ms, ...args) => {
    if (ms === 15000) { expire = fn; return 0; }
    return originalTimeout(fn, ms, ...args);
  };
  $('submit').click();
  window.setTimeout = originalTimeout;
  const post = last();
  expire();
  assert.ok(post.signal.aborted);
  post.reject(new Error('timeout'));
  await turn();
  assert.match($('status').textContent, /تعذّر تأكيد الحفظ/);
  go(b);
  last().resolve(index());
  await turn();
  assert.equal($('body').value, '');
  go(a);
  last().resolve(index());
  await turn();
  assert.equal($('body').value, post.payload.body);
  $('submit').click();
  assert.deepEqual(last().payload, post.payload);
  last().resolve(response({ comment: record(a, 8, post.payload.body) }));
  await turn();
  assert.equal($('body').value, '');
  assert.equal($('list').children.length, 1);
});

test('Restoring a lesson from browser history cannot restore its comments or unsent drafts', async t => {
  const { $, type, window, last } = setup(t);
  $('toggle').click();
  last().resolve(index([record(a, 1)]));
  await turn();
  type('مسوّدة قديمة');
  window.dispatchEvent(new window.PageTransitionEvent('pagehide', { persisted: true }));
  assert.equal($('body').value, '');
  assert.equal($('list').children.length, 0);
  assert.ok($('panel').hidden);
  window.dispatchEvent(new window.PageTransitionEvent('pageshow', { persisted: true }));
  $('toggle').click();
  last().resolve(index());
  await turn();
  assert.equal($('body').value, '');
  assert.equal($('list').children.length, 0);
});

test('Opening requires a verified viewer and the panel remains closable on failures', async t => {
  const { $, type, last, requests } = setup(t);
  $('toggle').click();
  assert.ok($('body').disabled && $('submit').disabled);
  type('لا تُرسل قبل التحقّق');
  $('submit').click();
  assert.equal($('body').value, '');
  assert.equal(requests.length, 1);
  const old = last();
  $('close').click();
  assert.ok(old.signal.aborted);
  assert.ok($('panel').hidden);
  $('toggle').click();
  old.resolve(index([record(a, 9)]));
  await turn();
  assert.equal($('list').children.length, 0);
  assert.ok($('body').disabled);
  last().resolve(response({ comments: [record(a, 1)] }));
  await turn();
  for (const viewer of [null, '', 'xyz', 'b'.repeat(65)]) {
    $('refresh').click();
    last().resolve(index([record(a, 3)], null, false, viewer));
    await turn();
    assert.equal($('list').children.length, 0);
    assert.ok($('body').disabled && $('submit').disabled);
  }
  $('close').click();
  assert.ok($('panel').hidden);
});

test('A hidden tab clears text immediately, then restores a draft only after same-viewer validation', async t => {
  const { $, type, last, hidden, requests, root, window } = setup(t);
  $('toggle').click();
  last().resolve(index([record(a, 1, 'نص خاص')]));
  await turn();
  type('مسوّدة خاصّة');
  $('refresh').click();
  const stale = last();
  hidden(true);
  window.dispatchEvent(new window.Event('blur'));
  assert.ok(stale.signal.aborted);
  assert.equal($('body').value, '');
  assert.equal($('status').textContent, '');
  assert.equal($('list').children.length, 0);
  assert.ok($('body').disabled && $('submit').disabled);
  assert.ok(!$('toggle').classList.contains('draft'));
  assert.doesNotMatch(root.textContent, /نص خاص|مسوّدة خاصّة|معلّمة/);
  hidden(false);
  window.dispatchEvent(new window.Event('focus'));
  assert.equal(requests.length, 3);
  assert.equal($('body').value, '');
  assert.equal($('list').children.length, 0);
  stale.resolve(index([record(a, 2, 'تعليق متأخّر')]));
  await turn();
  assert.equal($('list').children.length, 0);
  assert.equal($('body').value, '');
  last().reject(new Error('offline'));
  await turn();
  assert.equal($('body').value, '');
  assert.equal($('list').children.length, 0);
  assert.ok($('submit').disabled);
  $('refresh').click();
  last().resolve(index([record(a, 3)]));
  await turn();
  assert.equal($('body').value, 'مسوّدة خاصّة');
  assert.equal($('list').querySelector('p').textContent, 'اقتراح 3');
  $('close').click();
  assert.equal($('body').value, '');
  $('toggle').click();
  assert.equal($('body').value, '');
  last().resolve(index());
  await turn();
  assert.equal($('body').value, 'مسوّدة خاصّة');
});

test('Switching account or role clears every exercise draft and old rows, including during pagination', async t => {
  const { $, type, last, go, hidden, requests } = setup(t);
  $('toggle').click();
  last().resolve(index());
  await turn();
  type('مسوّدة سابقة 1');
  go(b);
  last().resolve(index([record(b, 1)]));
  await turn();
  type('مسوّدة سابقة 2');
  hidden(true);
  hidden(false);
  last().resolve(index([record(b, 2, 'رسالة الحساب الثاني')], 'cursor', false, peer));
  await turn();
  assert.equal($('body').value, '');
  assert.equal($('list').children.length, 1);
  assert.equal($('list').querySelector('p').textContent, 'رسالة الحساب الثاني');
  type('حساب آخر');
  $('more').click();
  last().resolve(index([record(b, 3)], null, false, teacher));
  await turn();
  assert.equal($('list').children.length, 0);
  assert.equal($('body').value, '');
  assert.doesNotMatch(last().url, /cursor=/);
  last().resolve(index());
  await turn();
  go(a);
  last().resolve(index());
  await turn();
  assert.equal($('body').value, '');
  $('submit').click();
  assert.equal(requests.filter(r=>r.method === 'POST').length, 0);
  type('صلاحية المعلّم');
  $('close').click();
  $('toggle').click();
  assert.equal($('body').value, '');
  last().resolve(index([], null, true, peer));
  await turn();
  assert.equal($('body').value, '');
  type('مسوّدة المشرف');
  $('submit').click();
  assert.equal(last().headers['X-Unit-Viewer'], peer);
  assert.equal(last().payload.body, 'مسوّدة المشرف');
  last().resolve(response({comment:record(a, 4, 'مسوّدة المشرف')}));
  await turn();
});

test('Authorization loss on GET or POST clears all drafts and blocks sending through a stale session', async t => {
  const { $, type, last, hidden, requests } = setup(t);
  $('toggle').click();
  last().resolve(index([record(a, 1)]));
  await turn();
  type('لم تُرسل');
  hidden(true);
  hidden(false);
  last().resolve(response({error:'forbidden'}, 403));
  await turn();
  assert.equal($('body').value, '');
  assert.equal($('list').children.length, 0);
  assert.ok($('submit').disabled);
  $('submit').click();
  assert.equal(requests.filter(r=>r.method==='POST').length, 0);
  hidden(true);
  hidden(false);
  last().resolve(index([record(a, 2)], null, false, peer));
  await turn();
  assert.equal($('body').value, '');
  type('إجراء في حساب آخر');
  $('submit').click();
  assert.equal(last().headers['X-Unit-Viewer'], peer);
  last().resolve(response({error:'forbidden'}, 403));
  await turn();
  assert.equal($('body').value, '');
  assert.equal($('list').children.length, 0);
  assert.ok($('body').disabled && $('submit').disabled);
  $('refresh').click();
  last().resolve(index([], null, false, peer));
  await turn();
  assert.equal($('body').value, '');
});

test('Hiding invalidates pending writes, including writes for previous exercises. A late response cannot repopulate them.', async t => {
  const { $, type, go, last, hidden } = setup(t);
  $('toggle').click();
  last().resolve(index());
  await turn();
  type('طلب أ');
  $('submit').click();
  const first = last();
  go(b);
  last().resolve(index());
  await turn();
  type('طلب ب');
  $('submit').click();
  const second = last();
  hidden(true);
  assert.ok(first.signal.aborted && second.signal.aborted);
  assert.equal($('body').value, '');
  hidden(false);
  last().resolve(index());
  await turn();
  assert.equal($('body').value, 'طلب ب');
  $('submit').click();
  const retry = last();
  assert.deepEqual(retry.payload, second.payload);
  first.resolve(response({comment:record(a, 1, 'طلب أ')}));
  second.resolve(response({comment:record(b, 2, 'طلب ب')}));
  await turn();
  assert.equal($('list').children.length, 0);
  assert.equal($('body').value, 'طلب ب');
  assert.ok($('body').readOnly && $('submit').disabled);
  retry.resolve(response({comment:record(b, 2, 'طلب ب')}));
  await turn();
  assert.equal($('list').children.length, 1);
  assert.equal($('body').value, '');
  go(a);
  last().resolve(index());
  await turn();
  assert.equal($('body').value, 'طلب أ');
});
