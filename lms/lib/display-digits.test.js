import { it, expect } from 'vitest';
import { JSDOM } from 'jsdom';
import { problems } from '../scripts/check-display-digits.mjs';
import { displayDigitScript } from './display-digits.mjs';

it('rejects numeral leaks in source, escapes, counters and browser defaults', () => {
  for (const bad of [
    '\u0660','\u06f9',String.raw`\u0663`,String.raw`\u{6f2}`, '&#x0660;', '&#1785;',
    'list-style-type: arabic-indic;', "value.toLocaleString()", "new Intl.NumberFormat('ar')",
    "date.toLocaleDateString('ar-QA')","new Intl.DateTimeFormat('fa-IR')",
    "value.toLocaleTimeString(lang === 'ar' ? 'ar' : 'en-GB')"
  ]) expect(problems(bad),bad).not.toEqual([]);
  for (const good of [
    'الأدوار 1 و2 و3 و4', "date.toLocaleDateString('ar-QA-u-nu-latn')",
    "value.toLocaleString('ar',{numberingSystem:'latn'})", "new Intl.DateTimeFormat('en-GB')",
    String.raw`/[\u0660-\u0669\u06f0-\u06f9]/`
  ]) expect(problems(good),good).toEqual([]);
});

it('converts changing display text without touching roles, input, option values or URLs', async () => {
  const raw='\u0660\u06f2\u0665';
  const dom = new JSDOM('<html dir="rtl"><title>'+raw+'</title><body><a href="'+raw+'">'+raw+'</a>'+
    '<textarea>'+raw+'</textarea><button data-id="'+raw+'"></button>'+
    '<select><option>'+raw+'</option></select><div contenteditable="true">'+raw+'</div></body></html>', {runScripts:'outside-only'});
  const w=dom.window, d=w.document, $=s=>d.querySelector(s);
  try {
    w.eval(displayDigitScript);
    expect(d.title).toBe('025');
    expect($('a').getAttribute('href')).toBe(raw);
    expect($('a').textContent).toBe('025');
    expect($('option').textContent).toBe('025');
    expect($('select').value).toBe(raw);
    expect($('textarea').value).toBe(raw);
    expect($('div').textContent).toBe(raw);
    const button=$('button');
    button.setAttribute('aria-label',raw);
    button.textContent='الدور '+raw;
    await new Promise(r=>setImmediate(r));
    expect(button.textContent).toBe('الدور 025');
    expect(button.getAttribute('aria-label')).toBe('025');
    expect(button.dataset.id).toBe(raw);
    expect(d.documentElement.dir).toBe('rtl');
  } finally { w.close(); }
});
