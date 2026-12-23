import { describe, expect, it } from 'vitest';
import { normalizeTerm, readCatalog, searchCatalog } from './curriculum-units';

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
