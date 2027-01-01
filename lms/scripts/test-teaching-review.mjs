// Run with node --test scripts/test-teaching-review.mjs. No storage credentials.
import test from 'node:test';
import assert from 'node:assert/strict';
import { Script } from 'node:vm';
import { readFileSync } from 'node:fs';
import { reviewUnit } from '../lib/teaching-review.mjs';
import { player } from '../lib/m174-player.mjs';
import { recordings } from '../lib/alif-assets.mjs';

const {assets}=JSON.parse(readFileSync(new URL('../content/level-one.json',import.meta.url),'utf8'));
const apply=(name,value,role='teacher')=>reviewUnit(name,Buffer.from(value),new URLSearchParams(),role);
test('Both authorized editions have a single local editor in each expected template',()=>{
  let count=0;
  for(let i=5;i<=28;i++)for(const page of ['index','try'])for(const role of ['learner','teacher']){
    const key=(2+Math.floor((i-5)/3))+'/lesson'+i+'/'+page+'.html';
    assert(assets[key]?.[role==='teacher'?0:1],key);
    const bytes=apply(key,'<body><main></main></body>',role);
    assert.deepEqual(apply(key,bytes,role),bytes);
    const scripts=[...String(bytes).matchAll(/<script data-response-review>([\s\S]+?)<\/script>/g)];
    assert.equal(scripts.length,1);
    const js=scripts[0][1];
    new Script(js);
    assert.match(js,/class TurnRecorder/);
    assert.doesNotMatch(js,/XMLHttpRequest|fetch\(|localStorage|sessionStorage|sendBeacon|indexedDB|gradeReading/);
    count++;
  }
  assert.equal(count,96);
});
test('Leave unselected resources and roles alone',()=>{
  for(const [name,role] of [['4/lesson13/app.js','learner'],['2/lesson5/index.html','guest'],['2/lesson9/index.html','admin'],['5/lesson14/key14.pdf','teacher']]){
    const bytes=Buffer.from('<body>test</body>');
    assert.equal(reviewUnit(name,bytes,null,role),bytes);
  }
});
test('The first attempt survives correction and only a completed clip counts as support',()=>{
  const js=String(apply('1/greetings/reading.js',`
  const current={mode:'parts'},data={r:{files:['sa','baa','hun']},solved:false};
  const baaScores=new Map(),rdIsParts=()=>true;
  function rdPlayParts(which){
    const controls=[];
    const sequence=data.r.files.map((f,i)=>['parts/'+f,controls[i]]);
    return sequence
  }
  function rdMark(ok){const id='test';if(!baaScores.has(id))baaScores.set(id,ok)}
  function readingGrade(mode){return ''}
  `));
  for(const [action,expected] of [['',1],['rdPlayParts(0)',1],['rdPlayParts(0)[0][2]()',2],['rdMark(false)',0],['const old=rdPlayParts(0);data.r={};old[0][2]()',1]]){
    const result=new Script(js+'\n'+action+";rdMark(true);rdSupportLog.get('test')").runInNewContext();
    assert.equal(result,expected);
  }
});
test('Three numbered sounds, no answers in the visible labels and no empty audio source',()=>{
  const window={};
  const stub={addEventListener(){}};
  const js=player.split('<script data-m174-player>')[1].split('</script>')[0];
  new Script(js).runInNewContext({URL,location:new URL('https://example.invalid/learn/units/1/introductions/index.html'),window,document:stub,addEventListener(){},MutationObserver:class{observe(){}}});
  const html=window.Arem174.parts(['mu','ma','mi'],'المقطع');
  assert.equal((html.match(/<button /g)||[]).length,3);
  assert.match(html,/aria-label="المقطع 3"/);
  assert.equal(window.Arem174.parts(['mu','not-a-clip','mi'],'المقطع'),'');
  for(let i=1;i<=6;i++)assert(recordings['clear/p'+i+'.wav']);
});
test('Apply changes to bundled scripts as well as separate files',()=>{
  for (const n of [5,6,7]){
    const name='2/lesson'+n+'/index.html';
    const original='<body><main></main><script>function sequence5(){}</script></body>';
    const result=apply(name,original);
    assert.equal((String(result).match(/function splitSeries5\(/g)||[]).length,1);
    assert.deepEqual(apply(name,result),result);
    const external=String(apply(name,'<body><script defer src="dialogue'+n+'.js"></script></body>'));
    assert.doesNotMatch(external,/function splitSeries5/);
    assert(external.includes('dialogue'+n+'.js?classroom=57-2'));
  }
  const p='<body>أَهْنِئُ<script>const prompt="أَهْنِئُ"</script></body>';
  assert(String(apply('9/lesson28/index.html',p)).includes('أَهْنِئُ<script>const prompt="أُهَنِّئُ"'));
  assert(!String(apply('9/lesson27/index.html',p)).includes('أُهَنِّئُ'));
});
test('The learner never receives the embedded teacher guide adjustment',()=>{
  const html=`<body><script>function guide(){const reading=a&&dualMark();
    gradeRow(readingKey(),'gradeReading',round.readAloud,title);
    return value==='0'&&!round.readAloud
  }</script></body>`;
  for(const role of ['teacher','learner','admin']){
    const result=String(apply('4/lesson13/index.html',html,role));
    assert.equal(result.includes('function lateLetters13()'),role!=='learner');
    assert(result.includes('data-response-review'));
    assert.equal(result,String(apply('4/lesson13/index.html',result,role)));
  }
});
