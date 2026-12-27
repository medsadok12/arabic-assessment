import { runInNewContext } from 'node:vm';
import { expect, it } from 'vitest';
import { withGuidePages } from './greetings-guide-pages.mjs';
import { greetingsDelivery } from './greetings-delivery.mjs';

const guide = `function meetGuide(){
 const sections=[['أستمع وأفهم','استمع.'],['أتحدّث وأتفاعل','تبادل الأدوار.'],['القراءة','اقرأ.'],['الكتابة','اكتب.']];
 return modal('دليل المعلّم',sections.map(([title,t],j)=>'<h3>'+title+' · ص '+['1 إلى 3','3 و4','5 إلى 7','8 إلى 10'][j]+'</h3><p>'+t+'</p>'));
}`;
const render = text => runInNewContext(text+';meetGuide()', { modal: (_,cards) => cards });
const deliver = async (name,text) => String(await greetingsDelivery({name},async()=>Buffer.from(text),()=>null));

it('matches the first two workbook sections while preserving the teaching notes',()=>{
  const before = render(guide);
  const after = render(withGuidePages(guide));
  expect(after[0]).toContain('ص 1 إلى 3 · الأنشطة من 1 إلى 6');
  expect(after[0]).toContain('الأنشطة من 3 إلى 6 في الصفحتين 2 و3');
  expect(after[1]).toContain('ص 4 · الأنشطة من 7 إلى 9');
  expect(after[1]).toContain('ابدأ بالنشاط 7 «لِمَنِ السُّؤَالُ؟» في الصفحة 4 من الكرّاسة.');
  expect(after[0]).toContain('استمع.');
  expect(after[1]).toContain('تبادل الأدوار.');
  expect(after.slice(2).join('')).toBe(before.slice(2).join(''));
});

it('updates both staff delivery paths once and leaves other editions and roles intact',async()=>{
  const fixed = withGuidePages(guide);
  const wrap = text => '<head></head><script>'+text+'</script>';
  expect(withGuidePages(fixed)).toBe(fixed);
  expect(await deliver('1/greetings/index.html',wrap(guide))).toBe(wrap(fixed));
  expect(await deliver('1/greetings/meet.js',guide)).toBe(fixed);
  expect(await deliver('2/greetings/meet.js',guide)).toBe(guide);
  for(const source of ["function meetGuide(){return ''}",guide.replace('أستمع وأفهم','الاستماع'),guide.replace('3 و4','4')]){
    expect(withGuidePages(source)).toBe(source);
    expect(await deliver('1/greetings/index.html',wrap(source))).toBe(wrap(source));
  }
});
