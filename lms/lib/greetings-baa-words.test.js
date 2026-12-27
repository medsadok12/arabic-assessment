import { runInNewContext } from 'node:vm';
import { expect, it } from 'vitest';
import { greetingsDelivery } from './greetings-delivery.mjs';
import { withBaaWords } from './greetings-baa-words.mjs';

const lesson = `
function guide(){meetGuide()}
function hit(el,k,a){
 if(data.finished)return;
 const good=el;
 if(good){$$('[data-a=toggleB][aria-pressed=true]').forEach(x=>x.classList.add('right'));valid()}else wrong()
}
`;
const menu = `
function meetGuide(){
 const measures=[...repairMeasures(),['الصوت القصير والطويل','لم يُجرَ بعد',6]];
 return measures.map(([what,res,limit])=>'<div>'+what+' ('+limit+')<b>'+res+'</b></div>').join('')
}
`;
function trial(){
 const data = {}, scores = new Map(), meRecords = new Map();
 const steps=[{}, {phase:2,kind:'multi',cue:'multi'}];
 const log=ok=>{if(!scores.has(1))scores.set(1,ok)};
 let bits;
 const ctx={steps,data,scores,meRecords,pos:1,current:steps[1],valid(){log(true);data.finished=true},
   wrong(){log(false)},repairMeasures:()=>[['أصحّح اللون','لم يُجرَ بعد',4]],
   $$:q=>q.includes('aria-pressed')?[]:bits.map(x=>({getAttribute:()=>String(!!x)}))};
 const {hit,meetGuide}=runInNewContext(withBaaWords(menu+lesson)+';({hit,meetGuide})',ctx);
 return {scores,meRecords,steps,html:meetGuide,read:()=>Array.from(meetGuide().matchAll(/<td[^>]*><b[^>]*>([^<]+)/g),m=>m[1]),
   check(mask){bits=[1,2,4,8].map(i=>i&mask);hit(mask===11)},again(){delete data.checkedBaaWords;delete data.finished}};
}

it('keeps the first full selection and the latest distinct retry, even after navigating',()=>{
 const t=trial();
 expect(t.read()).toEqual(['لم يُجرَ بعد','لا إعادة بعد']);
 t.check(4);t.check(4);
 expect(t.read()).toEqual(['0 من 1','لا إعادة بعد']);
 t.check(15);
 expect(t.read()).toEqual(['0 من 1','0 من 1']);
 t.check(11);
 expect(t.read()).toEqual(['0 من 1','1 من 1']);
 t.again();
 expect(t.read()).toEqual(['0 من 1','1 من 1']);
 t.check(1);
 expect(t.read()).toEqual(['0 من 1','0 من 1']);
 t.again();t.scores.clear();t.meRecords.clear();
 expect(t.read()).toEqual(['لم يُجرَ بعد','لا إعادة بعد']);
});

it('does not invent a retry for a successful first answer or after completion',()=>{
 const t=trial();t.check(11);t.check(4);
 expect(t.read()).toEqual(['1 من 1','لا إعادة بعد']);
 const s=t.html();
 expect(s.indexOf('أصحّح اللون')<s.indexOf('كلمات فيها باء')&&s.indexOf('كلمات فيها باء')<s.indexOf('الصوت القصير والطويل')).toBe(true);
 expect(s.split('data-baa-words').length).toBe(2);
});

it('handles the staff HTML and scripts once and leaves learner scripts and other lessons intact',async()=>{
 const deliver=async(name,text)=>String(await greetingsDelivery({name},async()=>Buffer.from(text),()=>null));
 const page='<head></head>'+menu+lesson;
 const patched=withBaaWords(page);
 expect(withBaaWords(patched)).toBe(patched);
 expect(await deliver('1/greetings/index.html',page)).toBe(patched);
 for(const [filename,source] of [['lesson',lesson],['meet',menu]]){
   expect(await deliver('1/greetings/'+filename+'.js',source)).toBe(withBaaWords(source));
 }
 const learner=lesson.replace('guide(){meetGuide()}','guide(){return ""}')+'function meetGuide(){return ""}';
 expect(withBaaWords(learner)).toBe(learner);
 expect(await deliver('2/greetings/index.html',page)).toBe(page);
});
