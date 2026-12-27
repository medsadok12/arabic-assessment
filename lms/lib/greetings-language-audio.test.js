import { runInNewContext } from 'node:vm';
import { expect, it } from 'vitest';
import { greetingsDelivery } from './greetings-delivery.mjs';
import { withManualLanguage } from './greetings-language-audio.mjs';

// Exercise each language handler independently of the sound buttons.
// A manual language change must cancel the previous playlist without even
// constructing an instruction list (it records which prompts were heard).
const general = `
function action(a,k,el){
 if(a==='lang'){
  lang=k;
  if(current.cue)play([...instructionList(true),...samples()])
  return;
 }
 if(a==='cue')return play([...instructionList(true),...samples()]);
}`;
const letter = `
function baaAction(a,k,el){
 if(a==='lang'){
  lang=k;
  baaPlay(true);return true
 }
 if(a==='cue'||a==='baaAgain'){baaPlay(a==='cue');return true}
}`;
const reading = `
function readingAction(a,k,el){
 if(a==='lang'){lang=k;rdDraw();rdSpeak(true);return true}
 if(a==='cue'||a==='rdReplay'){rdSpeak(a==='cue');return true}
}`;

function run(source,current,auto,to,button='lang'){
 const calls=[];
 const env={current,auto,lang:'ar',button,to,
  hush:()=>calls.push('stop'),play:()=>calls.push('play'),
  instructionList:()=>{calls.push('prompt');return []},samples:()=>[],
  baaPlay:()=>calls.push('pair'),rdSpeak:()=>calls.push('word'),rdDraw:()=>{}
 };
 runInNewContext(source+";({multi:action,baa:baaAction,literacy:readingAction})[current.kind](button,to)",env);
 return {calls,lang:env.lang};
}
const all=[general,letter,reading].join('\n');
const variants=[
 {kind:'multi',cue:'multi'},
 ...['models','ears','inside'].map(mode=>({kind:'baa',mode})),
 ...['sight','targetB','sound','join','letters','parts'].map(mode=>({kind:'literacy',mode})),
].map(t=>({phase:2,...t}));
const fixed=withManualLanguage(all);
it('updates the displayed language and cancels playback, even without an instruction',()=>{
 for(const step of variants) for(const to of ['ar','en','fr']){
  expect(run(fixed,step,false,to)).toEqual({calls:['stop'],lang:to});
  expect(run(all,step,false,to).calls).not.toContain('stop');
  expect(run(fixed,step,true,to)).toEqual(run(all,step,true,to));
 }
});
it('preserves explicit replay and unrelated activities',()=>{
 for(const step of variants){
  for(const button of ['cue',step.kind==='baa'?'baaAgain':'rdReplay']){
   expect(run(fixed,step,false,'en',button)).toEqual(run(all,step,false,'en',button));
  }
  for(const other of [{...step,phase:3},{...step,comparison:true}]){
   expect(run(fixed,other,false,'fr')).toEqual(run(all,other,false,'fr'));
  }
 }
 expect(withManualLanguage(fixed)).toBe(fixed);
});
it('uses the same guards on private HTML and individual scripts, only in greetings',async()=>{
 const serve=async (name,src)=>(await greetingsDelivery({name},async()=>Buffer.from(src),()=>null)).toString();
 const html='<head></head><body><script>'+all+'</script></body>';
 expect(await serve('1/greetings/index.html',html)).toBe(withManualLanguage(html));
 for(const [file,src] of [['lesson',general],['baa',letter],['reading',reading]]){
  expect(await serve('1/greetings/'+file+'.js',src)).toBe(withManualLanguage(src));
  expect(await serve('1/introductions/'+file+'.js',src)).toBe(src);
 }
});
