import { describe,expect,it } from 'vitest';
import { hasCompleteStoryPlayback } from './StoryNarration';

function media({duration=10,currentTime=duration,ended=true,seeking=false,ranges=[[0,duration]]}={}){
  return {duration,currentTime,ended,seeking,played:{length:ranges.length,
    start:index=>ranges[index][0],end:index=>ranges[index][1]}};
}

describe('اكتمال سماع تسجيل الصفحة الأصلي',()=>{
  it('يقبل نهاية حقيقية بعد سماع التسجيل كله',()=>{
    expect(hasCompleteStoryPlayback(media())).toBe(true);
  });
  it('يجمع الاستماع الفعلي قبل الإيقاف المؤقت وبعده دون اشتراط محاولة واحدة',()=>{
    expect(hasCompleteStoryPlayback(media({ranges:[[0,2],[2,5],[5,10]]}))).toBe(true);
    expect(hasCompleteStoryPlayback(media({ranges:[[0,6],[4,10]]}))).toBe(true);
  });
  it('لا يحسب المناطق المتداخلة عند الإعادة مرتين لتعويض جزء لم يُسمع',()=>{
    expect(hasCompleteStoryPlayback(media({ranges:[[0,4],[0,4],[0,4],[9,10]]}))).toBe(false);
  });
  it('لا يقبل الوصول للنهاية بعد القفز إلى آخر جزء أو كلمة',()=>{
    expect(hasCompleteStoryPlayback(media({ranges:[[8,10]]}))).toBe(false);
    expect(hasCompleteStoryPlayback(media({ranges:[[0,2],[8,10]]}))).toBe(false);
  });
  it('يظل مغلقًا أثناء التشغيل والإيقاف المؤقت أو البحث رغم وجود نطاقات سابقة',()=>{
    expect(hasCompleteStoryPlayback(media({ended:false,currentTime:4}))).toBe(false);
    expect(hasCompleteStoryPlayback(media({ended:false}))).toBe(false);
    expect(hasCompleteStoryPlayback(media({seeking:true}))).toBe(false);
  });
  it('يرفض حدث نهاية متأخرًا عندما لا تكون ساعة المورد الحالي عند نهايته',()=>{
    expect(hasCompleteStoryPlayback(media({currentTime:1}))).toBe(false);
    expect(hasCompleteStoryPlayback(media({currentTime:10.5}))).toBe(false);
  });
  it('يسمح فقط بفارق تقني صغير في مجموع الفجوات، لا بفارق مستقل لكل قفزة',()=>{
    expect(hasCompleteStoryPlayback(media({ranges:[[.05,4],[4.04,9.97]]}))).toBe(true);
    expect(hasCompleteStoryPlayback(media({ranges:[[0,2],[2.1,5],[5.1,10]]}))).toBe(false);
    expect(hasCompleteStoryPlayback(media({ranges:[[.1,9.9]]}))).toBe(false);
  });
  it('لا يحوّل سماحية الزمن إلى إعفاء من سماع مقطع قصير كامل',()=>{
    expect(hasCompleteStoryPlayback(media({duration:.1,ranges:[[.09,.1]]}))).toBe(false);
    expect(hasCompleteStoryPlayback(media({duration:.1}))).toBe(true);
  });
  it('يرفض مدة مجهولة أو صفرية وساعة غير صالحة',()=>{
    for(const duration of [0,-1,NaN,Infinity])expect(hasCompleteStoryPlayback(media({duration}))).toBe(false);
    for(const currentTime of [-1,NaN,Infinity])expect(hasCompleteStoryPlayback(media({currentTime}))).toBe(false);
  });
  it('لا يدّعي القراءة الكاملة عند غياب قياس المقاطع المشغّلة أو تعطّله',()=>{
    expect(hasCompleteStoryPlayback(null)).toBe(false);
    expect(hasCompleteStoryPlayback({...media(),played:undefined})).toBe(false);
    expect(hasCompleteStoryPlayback(media({ranges:[]}))).toBe(false);
    expect(hasCompleteStoryPlayback({...media(),played:{length:1,start:()=>{throw new Error('unavailable')},end:()=>10}})).toBe(false);
    const value=media();Object.defineProperty(value,'played',{get:()=>{throw new Error('unavailable')}});
    expect(hasCompleteStoryPlayback(value)).toBe(false);
  });
});
