import { describe, expect, it } from 'vitest';
import { normalizeTerm, readCatalog, searchCatalog, sessionLabel } from './curriculum-units';

const source = {
  site_url:'https://example.glossyhill18.chatgpt.site/', unit_no:2, restricted:true,
  title:'محيطي', cover_webp:'fixture', lessons:[{
    id:5,title:'أسمّي الأماكن',letter:'د',letterName:'الدال',path:'example/',sheet:'example/writing.html',
    sessions:['أستمع','أتحدث','أقرأ','أكتب'].map((title, i)=>({ title, items:[
      {title:i === 2 ? 'الْكَلِمَةُ وَالصُّورَةُ' : 'الحي', hash:i===2?'#5/s3/link':null, number:1},
    ]})),
  }],
};
const units=readCatalog([source]);
describe('فهرس الوحدات الإداري',()=>{
  it('يعرض رقم الدرس والحرف المستهدف والعنوان مع التشكيل وبدونه',()=>{
    for (const q of ['5','٥','الدرس 5','الدرس الخامس','د','حرف الدال','أُسَمِّي الأماكن','محيطي']) {
      expect(searchCatalog(units,q)[0].lessons[0].id).toBe(5);
    }
    expect(searchCatalog(units,'ب')).toEqual([]);
    expect(normalizeTerm('الْـــكَلِمَة')).toBe('الكلمة');
    expect(searchCatalog(units,'')).toEqual(units);
  });
  it('يبقي رقم الحصة الفعلي ومسار النشاط بعد التصفية',()=>{
    const match=searchCatalog(units,'الكلمة والصورة')[0].lessons[0];
    expect(match.results).toMatchObject([{session:2,hash:'#5/s3/link',number:1}]);
    expect(searchCatalog(units,'الحي')[0].lessons[0].results[0].hash).toBeNull();
    expect(units[0].lessons[0].sessions).toHaveLength(4);
    expect(units[0].lessons[0].paper).toBe(source.site_url+'example/writing.html');
  });
  it('يرفض وجهات خارج مضيف المنهج وملفات غير متوقعة',()=>{
    expect(readCatalog([{...source, site_url:'https://example.invalid/'}])).toEqual([]);
    for(const path of ['//bad.test','../a','javascript:alert(1)']) {
      expect(readCatalog([{...source,lessons:[{...source.lessons[0],path}]}])).toEqual([]);
    }
  });
});

describe('حصص الخطة المعتمدة', () => {
  const eighth = {
    id:8, title:'مَن هذا؟', letter:'ف', letterName:'الفاء', path:'lesson8/', sheet:'lesson8/writing8.pdf',
    sessions:[22,23].map(number => ({ number, title: number === 22 ? 'أستمع وأتحدث' : 'أقرأ وأكتب وأطبق',
      items:[{number:1, title:number === 22 ? 'أسرتي' : 'أكتشف الفاء',hash:'#8/s'+number+'/t1'}] })),
  };
  const unit = {...source,unit_no:3,title:'أسرتي وبيتي',lessons:[eighth]};
  it('يعرض الحصتين بأرقام الخطة ويجد الدرس بحرفه ورقمه واسمه', () => {
    const catalog=readCatalog([source,unit]);
    expect(catalog.map(u=>u.id)).toEqual([2,3]);
    for (const q of ['٨','الدرس الثامن','حرف الفاء','ف','من هذا','أسرتي وبيتي']) {
      expect(searchCatalog(catalog,q)[0].lessons[0].id).toBe(8);
    }
    expect(searchCatalog(catalog,'الدرس التاسع')).toEqual([]);
    expect(searchCatalog(catalog,'اكتشف الفاء')[0].lessons[0].results[0].hash).toBe('#8/s23/t1');
    expect(catalog[1].lessons[0].sessions.map(sessionLabel)).toEqual([22,23]);
    expect(catalog[0].lessons[0].sessions.map(sessionLabel)).toEqual(['الأولى','الثانية','الثالثة','الرابعة']);
    expect(catalog[1].lessons[0].paper).toBe(source.site_url+'lesson8/writing8.pdf');
  });
  it('يدعم ثلاث حصص ويرفض السجل الفارغ أو رقم الحصة غير الصحيح', () => {
    const inCatalog = sessions => readCatalog([{...unit,lessons:[{...eighth,sessions}]}]);
    expect(inCatalog([22,23,24].map(number=>({...eighth.sessions[0],number})))).toHaveLength(1);
    expect(inCatalog([])).toEqual([]);
    expect(inCatalog([{...eighth.sessions[0],number:81}])).toEqual([]);
    expect(inCatalog([{...eighth.sessions[0],items:[]}])).toEqual([]);
  });
});
