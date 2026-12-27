import { runInNewContext } from 'node:vm';
import { expect, it } from 'vitest';
import { withWorkConfirmation } from './greetings-work-confirmation.mjs';

// Minimal release anchors, with navigation and button rendering observable.
const lesson = `
const done=new Set(), slot={}, $=()=>slot, icon=()=>'✓';
const langText=(ar,en,fr)=>({ar,en,fr})[lang];
const btn=(a,label,c,title,k,attrs)=>'<button data-a="'+a+'" data-key="'+k+'" '+attrs+'>'+label+'</button>';
let pos, current, lang='en';
function visit(i,kind,ch=3,comparison=false){
 pos=i;current={kind,ch,comparison};
 return '<footer>'+'<div class="msg" role="status" aria-live="polite"></div>'+'</footer>';
}
function worksheet(){}
function review(){}
function hush(){}
function render(){switch(current.kind){case 'worksheet':worksheet();break;case 'review':review();}}
function complete(){if(!current.comparison)done.add(pos);}
function action(a,k,el){
 if(a==='lang'){
  lang=k;
  if(current.extra||current.kind==='worksheet'||current.kind==='lights'){hush();render()}
 }
 if(a==='next'){
  if(el.disabled)return;
  if(!current.comparison)done.add(pos);
  return pos+1;
 }
}
`;
function session(source = lesson) {
  return runInNewContext(source + '\n({done,slot,visit,action,complete})');
}

it('keeps both Next and Highlights available without marking the task complete', () => {
  for (const [i, kind] of [[36, 'worksheet'], [40, 'review']]) {
    for (const source of [lesson, withWorkConfirmation(lesson)]) {
      const s = session(source);
      s.visit(i, kind);
      expect(s.action('next', '', { disabled: false })).toBe(i + 1);
      expect(s.done.has(i)).toBe(source === lesson);
      s.complete();
      expect(s.done.has(i)).toBe(source === lesson);
    }
  }
});

it('requires explicit confirmation for each activity, even after a language change or revisit', () => {
  const s = session(withWorkConfirmation(lesson));
  expect(s.visit(36, 'worksheet')).toContain('data-a="confirmWork" data-key="36"');
  s.action('lang', 'fr');
  expect(s.slot.innerHTML).toContain('J’ai fini d’écrire');
  expect(s.done.size).toBe(0);
  s.action('confirmWork', '36');
  expect(s.slot.innerHTML).toContain('Écriture terminée');
  expect(s.visit(40, 'review')).toContain('J’ai fini de réviser');
  s.action('confirmWork', '36');
  expect([...s.done]).toEqual([36]);
  s.action('confirmWork', '40');
  expect([...s.done]).toEqual([36, 40]);
  expect(s.visit(36, 'worksheet')).toContain('disabled');
  s.done.clear();
  expect(s.visit(40, 'review')).not.toContain('disabled');
  expect(s.visit(36, 'worksheet')).not.toContain('disabled');
});

it('preserves other activities, comparison mode and repeated inline delivery', () => {
  const s = session(withWorkConfirmation(lesson));
  expect(s.visit(37, 'write')).toContain('class="msg"');
  s.action('confirmWork', '37');
  expect(s.done.size).toBe(0);
  s.action('next', '', {});
  expect(s.done.has(37)).toBe(true);
  expect(s.visit(1, 'review', 0)).not.toContain('confirmWork');
  s.visit(36, 'worksheet', 3, true);
  s.action('confirmWork', '36');
  expect(s.done.has(36)).toBe(false);
  const script = withWorkConfirmation(lesson);
  const page = '<script>' + script + '</script>';
  expect(withWorkConfirmation('<script>' + lesson + '</script>')).toBe(page);
  expect(withWorkConfirmation(page)).toBe(page);
  expect(withWorkConfirmation('unrelated')).toBe('unrelated');
});
