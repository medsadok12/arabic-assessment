import { JSDOM } from 'jsdom';
import { expect, it } from 'vitest';
import { mountUnitComments } from './unit-comment-panel.mjs';
import { studioScript } from './alif-studio.mjs';
import { attachUnitDigits } from './unit-display-digits.mjs';

const tick = () => new Promise(resolve => setImmediate(resolve));

// Render the actual lesson 4 panel without depending on private text or audio.
// Exercise its own labels before installing the shared display script.
it.each([false, true])('numbers each Alif turn in all languages (staff %s)', staff => {
  const dom = new JSDOM('<main></main>', { runScripts: 'outside-only' });
  const { window } = dom;
  const main = window.document.querySelector('main');
  const subject = studioScript(staff, '');
  const played = [];
  window.Audio = class {
    play() { played.push(this.src); return Promise.resolve(); }
    pause() {}
    removeAttribute() {}
  };
  try {
    const render = window.eval(`(() => {
      const locale=['ar','en','fr'],dialog=['a','b','c','d'],speakers=['A','B','A','B'];
      const trackSequence={},trackText={dialogue:1,d1:1,d2:1,d3:1,d4:1};
      const alifClip=id=>id;
      const safe=s=>s,btn=()=>'',say=()=>'',icon=()=>'';
      let lang,done,mem;
      const tr=(...s)=>s[lang];
      ${subject}
      return (index,shown)=>{lang=index;done=shown;mem={shown};return listenPanel4()};
    })()`);
    for (const [lang, guest, sami] of [[0,'الضَّيْفُ','سَامِي'], [1,'Guest','Sami'], [2,'Invité','Sami']]) {
      for (const shown of [false, true]) {
        const begin = played.length;
        main.innerHTML = render(lang, shown);
        expect(played).toHaveLength(begin);
        expect(main.firstElementChild.dir).toBe(lang ? 'ltr' : 'rtl');
        expect(main.querySelectorAll('[data-voice]')).toHaveLength(5);
        for (let n=1; n<=4; n++) {
          const button = main.querySelector('[data-voice="d'+n+'"]');
          const label = n+' · '+(n%2 ? guest : sami);
          expect(button.title).toContain(label);
          expect(button.getAttribute('aria-label')).toBe(button.title);
          expect(button.getAttribute('aria-pressed')).toBe('false');
          if (!shown) expect(button.querySelector('span').textContent).toBe(label);
          button.click();
          expect(button.getAttribute('aria-pressed')).toBe('true');
          button.click();
          expect(button.getAttribute('aria-pressed')).toBe('false');
          expect(button.getAttribute('aria-label')).toBe(button.title);
        }
        expect(played.slice(begin)).toEqual(['d1', 'd2', 'd3', 'd4']);
      }
    }
  } finally { window.close(); }
});

it('normalizes a private unit at display time without rewriting answers or cached HTML', async () => {
  const key = '\u0661\u06f2';
  const source = '<!doctype html><html dir="rtl"><head><meta charset="utf-8"></head><body>' +
    '<button data-answer="'+key+'">السعر '+key+'</button>' +
    '<script>window.answer="'+key+'"</script></body></html>';
  const bytes = Buffer.from(source);
  const name = '6/lesson18/index.html';
  const page = attachUnitDigits(name, bytes);
  expect(attachUnitDigits(name, page)).toBe(page);
  expect(bytes.toString()).toBe(source);
  const dom = new JSDOM(page.toString(), { runScripts: 'dangerously' });
  const { window } = dom;
  try {
    const button = window.document.querySelector('button');
    await tick();
    expect(button.textContent).toBe('السعر 12');
    button.textContent = '\u06f9\u0660';
    await tick();
    expect(button.textContent).toBe('90');
    expect(button.dataset.answer).toBe(key);
    expect(window.answer).toBe(key);
  } finally { window.close(); }
});

it('preserves all non-HTML resources byte for byte', () => {
  const bytes = Buffer.from([0xff, 0, 0x10, 0x80]);
  for (const ext of ['js','pdf','mp3','mp4','webp','svg','css']) {
    expect(attachUnitDigits('1/media.'+ext, bytes)).toBe(bytes);
  }
});

it('formats published comments in their shadow root, keeping the draft and posted text intact', async () => {
  const dom = new JSDOM('<body></body>', { runScripts: 'outside-only', pretendToBeVisual: true });
  const { window } = dom;
  const target = { unit: 1, lesson: 4, part: 1, exercise: 3, kind: 'exercise', step: 0 };
  const original = 'نص \u06f2\u0661';
  let posted;
  window.fetch = async (_, options) => {
    if (options.body) posted = JSON.parse(options.body);
    const comment = { ...target, author: original, id: 1, body: original, createdAt: '2026-12-30T09:24:00Z' };
    return { ok: true, json: async () => posted ? { comment } : { viewer: 'a'.repeat(64), comments: [] } };
  };
  const mount = window.eval('(' + mountUnitComments.toString() + ')');
  const ui = mount({ current: () => ({...target, title: original}) });
  try {
    ui.open();
    await tick();
    const root = window.document.querySelector('[data-unit-comments]').shadowRoot;
    const field = root.querySelector('textarea');
    field.value = original;
    field.dispatchEvent(new window.Event('input', { bubbles: true }));
    expect(field.value).toBe(original);
    root.querySelector('#submit').click();
    await tick();
    expect(posted.body).toBe(original);
    expect(posted.target).toEqual(target);
    for (const selector of ['#title', '#list bdi', '#list p']) {
      expect(root.querySelector(selector).textContent).toBe('نص 21');
    }
    expect(root.querySelector('time').textContent).toContain('2026');
  } finally { ui.destroy(); window.close(); }
});
