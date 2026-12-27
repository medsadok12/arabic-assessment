import assert from 'node:assert/strict';
import { runInNewContext } from 'node:vm';
import { it } from 'vitest';
import { withEveningTurns } from './greetings-evening-turns.mjs';

// Reduced mount functions retain the release's exact attachment points. The
// test must be able to queue a clip without dispatching a playing event.
const conversation = `function mountGreeting(evening){
 const initial='art/evening-greeting.webp';
 let heardGreeting=false;
 let stage=0,ready=false,playing='',sequence=0;
 function render(){
  if(!evening){
  const reply=playing==='reply';picture.src=schoolGreetingFrame(reply)}
 }
 function hush(){sequence++;clearTimeout(gap);sound.onended=null;playing=''}
 function play(id){
  hush();const ticket=sequence;playing=id;render();
  sound.onerror=fail;
  sound.onended=null;
 }
 function enter(n){hush();if(n!==3)discard();stage=n;ready=false;render()}
 render();return {play,enter}
}`;
const choices = `function mountReply(){
 const scenes=['hello','name','how','bye','am','pm'];
 let pos=5,playing='',version=0;
 const scene=picture,t={scene:scenes},sceneFrames={4:['school','school-reply']},response=false;
 function draw(){
  title(scene,t.scene[pos]);
  const frame=sceneFrames[pos]?.[Number(response)];
  scene.src=frame
 }
 function leave(){++version;clearTimeout(gap);sound.onended=null;playing=''}
 function step(i,queue){
  const ticket=version;
  const [kind,file,finish]=queue[i];playing=kind;draw();
 }
 function open(i){leave();pos=i;draw()}
 draw();return {play(kind){leave();step(0,[[kind]])},open}
}`;
const correction = `function mountFix(){
 let index=1;
 const row=()=>rounds[index],seen=new Set();
 const a={done:false},l={scene:['school','door']};
 function render(){
  $('art').src=index?'art/evening-greeting.webp':schoolGreetingFrame(a.done);$('art').alt=l.scene[index];
 }
 function play(sound){
  player.onplaying=()=>{
   if(!index&&sound.track)$('art').src=schoolGreetingFrame(sound.girl);
  }
 }
 function go(k){clearHint();index=k;render();}
 render();return {play,go,render,a}
}`;
const bilal='evening-bilal', maryam='evening-maryam-right';
const noop=()=>{};
function mount(filename,source,call) {
  const picture={getAttribute(key){return this[key]}}, sound={paused:false};
  const context={sound,player:sound,picture,lang:'ar',gap:0,clearTimeout:noop,clearHint:noop,
    discard:noop,fail:noop,$:key=>key==='art'?picture:{querySelector:()=>picture},
    title:(el,text)=>el.alt=text,dialogueFramePath:value=>value,schoolGreetingFrame:r=>r?'school-reply':'school'};
  const code=withEveningTurns('1/greetings/'+filename,source);
  return {api:runInNewContext(code+'\n'+call,context),sound,picture,context};
}

it('waits for playback, survives gaps and rejects cancelled dialogue clips',()=>{
  const {api,sound,picture}=mount('morning.js',conversation,'mountGreeting(true)');
  assert.equal(picture.src,bilal);
  api.play('reply');
  assert.equal(picture.src,bilal);
  const stale=sound.onplaying;
  stale();
  assert.equal(picture.src,maryam);
  api.play('say');sound.onplaying();
  assert.equal(picture.src,maryam);
  api.play('hello');sound.onplaying();
  assert.equal(picture.src,bilal);
  api.play('reply');stale();
  assert.equal(picture.src,bilal);
  sound.onplaying();api.enter(2);
  assert.equal(picture.src,bilal);
  api.play('reply');sound.onplaying();api.enter(0);
  assert.equal(picture.src,bilal);
  const morning=mount('morning.js',conversation,'mountGreeting(false)');
  morning.api.play('reply');
  assert.equal(morning.picture.src,'school-reply');
});

it('gives all reply previews and the recorded model the same gesture in scene six only',()=>{
  const {api,sound,picture}=mount('reply11.js',choices,'mountReply()');
  for(const kind of ['option1','option5','option6','sample']){
    api.play(kind);
    assert.equal(picture.src,bilal);
    sound.onplaying();assert.equal(picture.src,maryam);
    api.play('question');assert.equal(picture.src,maryam);
    sound.onplaying();assert.equal(picture.src,bilal);
  }
  api.play('sample');const stale=sound.onplaying;
  api.open(4);stale();assert.equal(picture.src,'school');
  api.open(5);assert.equal(picture.src,bilal);
});

it('does not infer the speaker from a completed answer, language or cancelled sound',()=>{
  const {api,sound,picture,context}=mount('fix.js',correction,'mountFix()');
  api.a.done=true;api.render();
  assert.equal(picture.src,bilal);
  api.play({girl:1,track:[]});sound.paused=true;sound.onplaying();
  assert.equal(picture.src,bilal);
  sound.paused=false;sound.onplaying();
  assert.equal(picture.src,maryam);
  context.lang='fr';api.render();
  assert.match(picture.alt,/Maryam lève/);
  api.play({});sound.onplaying();assert.equal(picture.src,maryam);
  api.play({girl:0,track:[]});sound.onplaying();assert.equal(picture.src,bilal);
  api.go(0);api.play({girl:1,track:[]});sound.onplaying();assert.equal(picture.src,'school-reply');
  api.go(1);assert.equal(picture.src,bilal);
});

it('produces the same embedded and separate scripts and leaves unknown resources intact',()=>{
  const parts=[['morning.js',conversation],['reply11.js',choices],['fix.js',correction]];
  const bundle=transform=>parts.map(([filename,source])=>'<script>'+transform('1/greetings/'+filename,source)+'</script>').join('');
  const page='1/greetings/index.html', source=bundle((_,s)=>s);
  const result=withEveningTurns(page,source);
  assert.equal(result,bundle(withEveningTurns));
  assert.equal(withEveningTurns(page,result),result);
  const joined=html=>html.replaceAll('</script><script>', '\n');
  assert.equal(withEveningTurns(page,joined(source)),joined(result));
  assert.equal(withEveningTurns('2/greetings/index.html',source),source);
  assert.equal(withEveningTurns('1/greetings/build.js',source),source);
  const future=conversation.replace('let heardGreeting=false;','');
  assert.equal(withEveningTurns('1/greetings/morning.js',future),future);
});
