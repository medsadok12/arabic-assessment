import { runInNewContext } from 'node:vm';
import { expect, it } from 'vitest';
import { speakingScores } from './greetings-speaking-scores.mjs';

// Only the two release markers are needed to exercise the injected code.
const state = 'const meRecords=new Map(),meNotes=new Map();';
const skills = [['address', 6, 'اختيار صيغة الخطاب'], ['build0', 4, 'اختيار وقت التحيّة'],
  ['build1', 4, 'التمييز بين التحيّة والردّ'], ['fixReply', 2, 'اختيار الردّ بحسب الوقت']];
const grades = skills.map(([key, size, label]) => `grade('${key}',${size},'${label}'),`).join('');
const staff = state + `function meetGuide(){const measures=[${grades}];}`;
const menu = '1/greetings/meet.js';

function session() {
  const code = speakingScores(menu, staff);
  const { pass, report } = runInNewContext(code + '\n({pass:speakingPass,report:speakingReport})');
  function row(key) {
    const html = report().split(`data-skill="${key}">`)[1].split('</tr>')[0];
    return Array.from(html.matchAll(/<td[^>]*>(.*?)<\/td>/g),
      ([, cell]) => cell.replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ').trim());
  }
  return { pass, row };
}

it('keeps a partial first attempt after correction and replaces only the latest retry', () => {
  const { pass, row } = session();
  const first = pass('fixReply');
  expect(row('fixReply')).toEqual(['لم يبدأ', 'لم يبدأ']);
  first.record('fixReply/0', false);
  first.record('fixReply/0', true);
  const partial = '0 من 1 غير مكتملة · أجاب عن 1 من 2';
  expect(row('fixReply')).toEqual([partial, 'لا إعادة بعد']);
  const retry = pass('fixReply');
  retry.record('fixReply/0', true);
  retry.record('fixReply/1', true);
  const next = pass('fixReply');
  expect(row('fixReply')).toEqual([partial, '2 من 2']);
  next.record('fixReply/1', false);
  expect(row('fixReply')).toEqual([partial, partial + ' الإعادة رقم 2']);
});

it('separates time and reply choices in one pass without disturbing another exercise', () => {
  const { pass, row } = session();
  pass('address').record('address/0/0', true);
  const before = row('address');
  for (const retry of [false, true]) {
    const attempt = pass('build0', 'build1');
    for (let i = 0; i < 4; i++) {
      attempt.record('build0/' + i, retry || i > 0);
      attempt.record('build1/' + i, !retry || i > 1);
    }
  }
  expect(row('build0')).toEqual(['3 من 4', '4 من 4']);
  expect(row('build1')).toEqual(['4 من 4', '2 من 4']);
  expect(row('address')).toEqual(before);
});

it('keeps the teacher report out of learner files and embedded scripts', () => {
  for (const file of [menu, '1/greetings/index.html']) {
    const code = speakingScores(file, state + "function meetGuide(){return ''}");
    expect(runInNewContext(code + '\ntypeof speakingPass')).toBe('function');
    expect(code).not.toContain('speakingReport');
    expect(code).not.toContain('data-speaking-results');
    expect(speakingScores(file, code)).toBe(code);
  }
});
