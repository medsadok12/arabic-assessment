import { strict as assert } from 'node:assert';
import { readFileSync } from 'node:fs';
import { resolveUnitResource, unitResponse } from '../lib/unit-resource.js';
import { attachUnitComments } from '../lib/unit-comment-delivery.mjs';
const {assets}=JSON.parse(readFileSync(new URL('../content/level-one.json',import.meta.url)));
const fixed=Buffer.from('<!doctype html><html dir="rtl"><body><main>درس</main></body></html>','utf8');
const social=new URLSearchParams('lesson=4&student=SECRET_TEST_PERSON&attempt=SECRET_TEST_ATTEMPT&answer=SECRET_TEST_ANSWER');
const totals={manifest:0,html:0,decorated:0,untouchedStaff:0,untouchedLearner:0,missing:0,range:0};
for(const name of Object.keys(assets)){
 totals.manifest++;
 const teacher=resolveUnitResource(assets,name.split('/'),'teacher');
 if(!teacher?.name){totals.missing++;continue;}
 const regular=attachUnitComments(name,fixed,social,'teacher');
 const protectedFile=attachUnitComments(name,fixed,social,'learner');
 assert.equal(protectedFile,fixed);
 totals.untouchedLearner++;
 if(name.endsWith('.html'))totals.html++;
 if(regular===fixed){
  totals.untouchedStaff++;
  continue;
 }
 assert.ok(name.endsWith('.html'));
 const text=regular.toString('utf8');
 assert.equal(text.includes('SECRET_TEST_'),false);
 assert.equal(text.match(/<script data-unit-feedback>/g)?.length,1);
 const restored=text.replace(/<script data-unit-feedback>[\s\S]*?<\/script>/,'');
 assert.equal(restored,fixed.toString('utf8'));
 const make=(method,range)=>unitResponse(new Request('https://example.invalid/'+name,{method,headers:range?{range}:{}}),teacher,regular);
 const head=make('HEAD');
 assert.equal(head.status,200);
 assert.equal(head.headers.get('Content-Length'),String(regular.length));
 assert.equal((await head.arrayBuffer()).byteLength,0);
 const rsp=make('GET','bytes=12-53');
 assert.equal(rsp.status,206);
 assert.equal(rsp.headers.get('content-range'),'bytes 12-53/'+regular.length);
 assert.deepEqual(Buffer.from(await rsp.arrayBuffer()),regular.subarray(12,54));
 assert.match(rsp.headers.get('cache-control'),/private, no-store/);
 assert.equal(rsp.headers.get('vary'),'Cookie');
 const bad=make('GET','bytes='+(regular.length+1)+'-');
 assert.equal(bad.status,416);
 totals.range++;
 totals.decorated++;
}
assert.equal(totals.decorated,55);
assert.equal(totals.html,66);
console.log(totals);

import { commentLessons } from '../lib/unit-comment-catalog.mjs';
import { commentUrl, resolveCommentPosition, commentPageFor } from '../lib/unit-comment-position.mjs';
import { validateTarget } from '../lib/unit-comment-target.mjs';
const keys = new Set();
for (const entry of commentLessons) {
  const {unit,lesson,parts,steps} = entry;
  const check = (kind,part=0,exercise=0,step=0) => {
    const target = {unit,lesson,kind,part,exercise,step};
    const url = commentUrl(entry,target);
    assert.ok(!keys.has(url), url);
    keys.add(url);
    const dest = new URL(url,'https://example.invalid');
    const page = commentPageFor(dest.pathname.slice('/learn/units/'.length),dest.searchParams,commentLessons);
    assert.equal(page.entry, entry);
    const observed = Number(dest.searchParams.get('step')) || 1;
    const pos = resolveCommentPosition(entry,page.kind,dest.hash,observed);
    const {label,title,...actual} = pos;
    assert.deepEqual(validateTarget(actual),target);
  };
  check('lesson');
  for (const [ix,items] of parts.entries()) {
    for (const n of items.keys()) check('exercise',ix+1,n+1);
    if (unit === 1) assert.equal(resolveCommentPosition(entry,'lesson','#p'+(ix+1)).exercise,1);
  }
  for (let s = lesson <= 13 ? 0 : 1; s <= steps; s++) check('practice',0,0,s);
  if (unit === 2) {
    for (let s=1; s<=4; s++) check('paper',0,0,s);
    const t = resolveCommentPosition(entry,'lesson','#'+lesson+'/p4/paper');
    assert.ok(commentUrl(entry,t).endsWith('/p4/paper'));
  }
}
assert.equal(keys.size,1541);
