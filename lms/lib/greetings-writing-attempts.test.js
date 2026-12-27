import { runInNewContext } from 'node:vm';
import { expect, it } from 'vitest';
import { greetingsDelivery } from './greetings-delivery.mjs';
import { boardVersion, withWritingAttempts, withWritingSession } from './greetings-writing-attempts.mjs';

// Keep only the anchors and the observable canvas actions of the checked archive.
const source = `const baaExamples=['ب','بَا','بُو','بِي'];
function write(l){
 const examples=baaExamples;
 let ex=0,hidden=false,ink=[],active=null;
 const history=examples.map(()=>[]);
 function draw(){return ink.slice()}
 function select(j){ex=j;ink=history[j];hidden=false;}
 function toggle(){
  hidden=!hidden;
  if(hidden){ink=[]}else if(ink.length)history[ex]=ink;else ink=history[ex];
 }
 function undo(){ink.pop();draw()}
 function clear(){ink.length=0;draw()}
 select(0);
 return {draw,select,toggle,undo,clear,mark:x=>ink.push(x)};
}`;
const reset = "function action(a){if(a==='clear'){pop.close();done.clear();scores.clear();}}";
function start(code) {
 const windows = {window:{},pop:{close(){}},done:new Set(),scores:new Map()};
 return runInNewContext(code + '\n' + withWritingSession(reset) + '\n({write,action})',windows);
}
it('reproduces the prior loss of ink',()=>{
 const a=start(source).write(1);
 a.mark(1);a.toggle();a.mark(2);a.toggle();
 a.select(1);a.select(0);
 expect(a.draw()).toEqual([2]);
});
it('keeps eight independent histories, including across a board close, only for this session',()=>{
 const patched=withWritingAttempts(source);
 expect(withWritingAttempts(patched)).toBe(patched);
 const s=start(patched);
 let a=s.write(1);
 for(let i=0;i<4;i++){
  a.select(i);a.mark(i);a.mark(i+10);
  a.toggle();a.mark(i+20);a.mark(i+30);a.toggle();
 }
 a=s.write(1);
 for(let i=3;i>=0;i--){
  a.select(i);expect(a.draw()).toEqual([i,i+10]);
  a.undo();a.toggle();expect(a.draw()).toEqual([i+20,i+30]);
  a.undo();a.toggle();expect(a.draw()).toEqual([i]);
  a.clear();a.toggle();expect(a.draw()).toEqual([i+20]);
  a.toggle();a.mark(i+40);a.toggle();a.clear();
  a.toggle();expect(a.draw()).toEqual([i+40]);
  a.toggle();expect(a.draw()).toEqual([]);
  a.mark(i+50);a.toggle();
 }
 s.action('clear');
 a=s.write(1);
 for(let i=0;i<4;i++){
  a.select(i);expect(a.draw()).toEqual([]);
  a.toggle();expect(a.draw()).toEqual([]);
 }
});
it('opts only greetings into the writing script while supporting inline boards',async()=>{
 const page='<html><head><script defer src="../classroom.js?v=words6a"></script></head><body><script>'+reset+'</script></body></html>';
 const deliver=async(name,text)=>(await greetingsDelivery({name},async()=>Buffer.from(text),()=>null)).toString();
 expect(await deliver('1/introductions/index.html',page)).toBe(page);
 const result=await deliver('1/greetings/index.html',page);
 expect(result).toContain('../classroom.js?v='+boardVersion);
 expect(result).toContain('window.resetBaaAttempts?.()');
 expect(await deliver('1/classroom.js',source)).toBe(withWritingAttempts(source));
 expect(await deliver('1/greetings/index.html','<head></head><script>'+source+'</script>')).toContain('const baaAttempts=');
});
