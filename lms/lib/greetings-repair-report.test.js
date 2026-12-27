import { runInNewContext } from 'node:vm';
import { expect, it } from 'vitest';
import { withRepairReport } from './greetings-repair-report.mjs';
import { greetingsDelivery } from './greetings-delivery.mjs';

const staff = `
let repairSession = null;
function repairMeasures() {
  const result = 'لم يُجرَ بعد';
  return [['أصحّح اللون · الباء من أوّل لمسة', result, BaaRepair.words.length]];
}
function mountBaaRepair(session) {
  repairSession = session;
  function chooseLetter(index) {
    const correct = select(session.current, index);
    if (correct === null) return;
  }
  function showGuide() {
    const correct = session.rounds.filter(round => round.first === true).length;
    ui('totals').textContent = 'اختار الباء من أوّل لمسة في ' + correct + ' من ' + session.rounds.length + ' كلمات.';
    const round = session.current;
    return round.first === null ? '—' :
        round.first ? 'الباء' : 'حرف آخر';
  }
  return { chooseLetter, showGuide };
}`;
function open(){
  const totals={};
  const words=['بِنْت','صَبَاح','كَلْب','بُومَة'].map(text=>({letters:text.match(/\P{M}\p{M}*/gu)}));
  function select(round,i){
    if (round.complete || !round.word.letters[i]) return null;
    const correct=round.word.letters[i][0]==='ب';
    if (round.first===null) round.first=correct;
    round.complete=correct;
    return correct;
  }
  const api=runInNewContext(withRepairReport(staff)+';({mountBaaRepair,repairMeasures})',
    {BaaRepair:{words},ui:()=>totals,select});
  const rounds=words.map(word=>({word,first:null,complete:false}));
  const session={rounds,current:rounds[0]};
  const view=api.mountBaaRepair(session);
  function inspect(){
    const letter=view.showGuide();
    const report=totals.innerHTML;
    expect(api.repairMeasures()[0][1]).toBe(report);
    return [letter,...Array.from(report.matchAll(/white-space:nowrap[^>]*>([^<]+)/g),m=>m[1])];
  }
  return {tap:view.chooseLetter,inspect,session,rounds};
}
it('keeps the first valid grapheme after another error and a correction',()=>{
  for(const [first,expected] of [[1,'النون (نْ)'],[2,'التاء (ت)']]){
    const t=open();t.tap(-1);
    expect(t.inspect()).toEqual(['—','لم يُجرَ بعد','0 من 4','4']);
    t.tap(first);t.tap(3-first);
    expect(t.inspect()).toEqual([expected,'0 من 1','0 من 4','4']);
    t.tap(0);t.tap(1);
    expect(t.inspect()).toEqual([expected,'0 من 1','1 من 4','3']);
  }
});
it('counts first taps and completed words independently and resets with the session',()=>{
  const t=open();
  t.tap(0);
  expect(t.inspect()).toEqual(['الباء (بِ)','1 من 1','1 من 4','3']);
  for(const [i,index] of [[1,1],[2,2],[3,0]]){t.session.current=t.rounds[i];if(i===3)t.tap(3);t.tap(index)}
  expect(t.inspect()).toEqual(['التاء المربوطة (ة)','3 من 4','4 من 4','0']);
  expect(open().inspect()).toEqual(['—','لم يُجرَ بعد','0 من 4','4']);
});
it('changes staff repair code only, for either delivery path, exactly once', async()=>{
  const deliver=async(name,s)=>String(await greetingsDelivery({name},async()=>Buffer.from(s),()=>null));
  const fixed=withRepairReport(staff);
  expect(withRepairReport(fixed)).toBe(fixed);
  const page='<head></head><script>'+staff+'</script>';
  expect(await deliver('1/greetings/index.html',page)).toBe(withRepairReport(page));
  expect(await deliver('1/greetings/repair.js',staff)).toBe(fixed);
  const learner=staff.split('function showGuide()')[0]+'function showGuide(){} }';
  expect(await deliver('1/greetings/repair.js',learner)).toBe(learner);
  expect(await deliver('2/greetings/repair.js',staff)).toBe(staff);
  expect(await deliver('1/greetings/repair-rounds.js',staff)).toBe(staff);
});
it('attributes the practice to the child only in the teacher’s colour report', async () => {
  const prior = 'تتدرّب هذه الكلمات على الباء في أوّل الكلمة ووسطها وآخرها.';
  const next = 'يتدرّب الطفل في هذه الكلمات على تمييز الباء في أوّل الكلمة ووسطها وآخرها.';
  const context = text => '<p>اعرض الكلمة بالحرف الملوَّن ودَعِ الطفل يلمس الباء. ينتقل اللون إليها فورًا. ' +
    text + '</p>\n      <h3>نتائج هذه المحاولة</h3>';
  const source = staff + context(prior);
  const expected = withRepairReport(staff) + context(next);
  const deliver = async (name, text) => String(await greetingsDelivery({name}, async () => Buffer.from(text), () => null));
  expect(await deliver('1/greetings/repair.js', source)).toBe(expected);
  expect(await deliver('1/greetings/index.html', '<head></head><script>' + source + '</script>'))
    .toBe('<head></head><script>' + expected + '</script>');
  expect(withRepairReport(expected)).toBe(expected);
  expect(withRepairReport(context(prior))).toBe(context(prior));
  expect(await deliver('2/greetings/repair.js', source)).toBe(source);
});
