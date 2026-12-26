import { describe, expect, it } from 'vitest';
import { displayDigits, normalizeTerm, readCatalog, searchCatalog, sessionLabel } from './curriculum-units';

const labels=['أستمع وأفهم','أتحدّث وأتفاعل','أميّز الحرف وأقرأ','أكتب وأطبّق'];
const names=['الأوّل','الثاني','الثالث','الرابع'];
const source = {
  unit_no:2,
  title:'محيطي', cover_webp:'fixture', lessons:[{
    id:5,title:'أسمّي الأماكن',letter:'د',letterName:'الدال',path:'example/',sheet:'example/writing.html',
    sessions:labels.map((title, i)=>({ title, items:[
      {title:i === 2 ? 'الْكَلِمَةُ وَالصُّورَةُ' : 'الحي', hash:i===2?'#5/s3/link':null, number:1},
    ]})),
  }],
};
const units=readCatalog([source]);
describe('فهرس الوحدات الإداري',()=>{
  it('يعرض رقم الدرس والحرف المستهدف والعنوان مع التشكيل وبدونه',()=>{
    for (const q of ['5','\u0665','الدرس 5','الدرس الخامس','د','حرف الدال','أُسَمِّي الأماكن','محيطي']) {
      expect(searchCatalog(units,q)[0].lessons[0].id).toBe(5);
    }
    expect(searchCatalog(units,'ب')).toEqual([]);
    expect(normalizeTerm('الْـــكَلِمَة')).toBe('الكلمة');
    expect(searchCatalog(units,'')).toEqual(units);
  });
  it('يوحّد الأرقام من دون المساس بقيمها أو تغيير الروابط أو المصدر',()=>{
    expect(displayDigits('\u0660\u0661\u0662\u0663\u0664\u0665\u0666\u0667\u0668\u0669 \u06f0\u06f1\u06f2\u06f3\u06f4\u06f5\u06f6\u06f7\u06f8\u06f9')).toBe('0123456789 0123456789');
    expect(displayDigits(12)).toBe(12);
    const data=structuredClone(source);
    data.title='الوحدة \u0662';
    data.lessons[0].title='الدرس \u06f5';
    const item=data.lessons[0].sessions[2].items[0];
    item.number='\u0661\u0662';
    item.title='بطاقة \u0663';
    const [unit]=readCatalog([data]);
    expect(unit.title).toBe('الوحدة 2');
    expect(unit.lessons[0].title).toBe('الدرس 5');
    expect(unit.lessons[0].sessions[2].items[0]).toEqual({number:'12',title:'بطاقة 3',hash:'#5/s3/link'});
    for (const q of ['بطاقة \u0663','بطاقة \u06f3','بطاقة 3']) {
      expect(searchCatalog([unit],q)[0].lessons[0].results[0].number).toBe('12');
    }
    expect(item.title).toBe('بطاقة \u0663');
  });
  it('يبقي رقم الجزء ومسار النشاط بعد التصفية',()=>{
    const match=searchCatalog(units,'الكلمة والصورة')[0].lessons[0];
    expect(match.results).toMatchObject([{session:2,hash:'#5/s3/link',number:1}]);
    expect(searchCatalog(units,'الحي')[0].lessons[0].results[0].hash).toBeNull();
    expect(units[0].lessons[0].sessions).toHaveLength(4);
    expect(units[0].lessons[0].paper).toBe('/learn/units/2/example/writing.html');
  });
  it('يبني روابط الوحدات التسع من أرقامها ويحصر بيانات العرض في الفهرس',()=>{
    for (let unit_no=1; unit_no<=9; unit_no++) {
      const [u]=readCatalog([{...source,unit_no,site_url:'https://example.invalid/',restricted:true,
        lessons:[{...source.lessons[0],internal:'hidden'}]}]);
      expect(u.url).toBe('/learn/units/'+unit_no+'/');
      expect(u.lessons[0].url).toBe(u.url+'example/');
      expect(u.lessons[0].paper).toBe(u.url+'example/writing.html');
      expect(JSON.stringify(u)).not.toMatch(/example\.invalid|restricted|hidden/);
    }
  });
  it('يرفض أرقام الوحدات والمواقع ومسارات الطباعة غير الصالحة',()=>{
    for(const unit_no of [0,10,'2',2.5,'../a']) {
      expect(readCatalog([{...source,unit_no}])).toEqual([]);
    }
    for(const path of ['//bad.test','../a','javascript:alert(1)','https://example.invalid/','a/%2e%2e/b']) {
      for(const field of ['path','sheet']) {
        expect(readCatalog([{...source,lessons:[{...source.lessons[0],[field]:path}]}])).toEqual([]);
      }
    }
  });
});

describe('أجزاء الدرس المرنة', () => {
  const eighth = {
    id:8, title:'مَن هذا؟', letter:'ف', letterName:'الفاء', path:'lesson8/', sheet:'lesson8/writing8.pdf',
    sessions:labels.map((title,i) => ({ number:i+1, title,
      items:[{number:1, title:['أسرتي','أجيب','أكتشف الفاء','أكتب الفاء'][i],hash:'#8/s'+(i+1)+'/t1'}] })),
  };
  const unit = {...source,unit_no:3,title:'أسرتي وبيتي',lessons:[eighth]};
  const catalog=readCatalog([source,unit]);
  it('يعرض أربعة أجزاء بالترتيب نفسه في كلّ درس ويبحث عن الدرس المعتمد فقط', () => {
    expect(catalog.map(u=>u.id)).toEqual([2,3]);
    for (const q of ['\u0668','الدرس الثامن','حرف الفاء','ف','من هذا','أسرتي وبيتي']) {
      expect(searchCatalog(catalog,q)[0].lessons[0].id).toBe(8);
    }
    expect(searchCatalog(catalog,'الدرس التاسع')).toEqual([]);
    expect(searchCatalog(catalog,'اكتشف الفاء')[0].lessons[0].results[0].hash).toBe('#8/s3/t1');
    for (const {lessons} of catalog) {
      expect(lessons[0].sessions.map(sessionLabel)).toEqual(names);
      expect(lessons[0].sessions.map(s=>s.title)).toEqual(labels);
      expect(lessons[0].sessions.map(s=>s.number)).toEqual([1,2,3,4]);
    }
    expect(catalog[1].lessons[0].paper).toBe('/learn/units/3/lesson8/writing8.pdf');
  });
  it('يبحث عن الجزء بعنوانه أو ترتيبه دون الخلط برقم الدرس', () => {
    for (const q of ['الجزء الثالث','الجزء \u0663','جزء 3','أُمَيِّزُ الْحَرْفَ وَأَقْرَأُ']) {
      const results=searchCatalog(catalog,q);
      expect(results.map(u=>u.lessons[0].results.map(a=>a.hash))).toEqual([['#5/s3/link'],['#8/s3/t1']]);
    }
    expect(searchCatalog(catalog,'الجزء الرابع')[1].lessons[0].results[0].session).toBe(3);
    expect(searchCatalog(catalog,'الثالث')).toEqual([]);
  });
  it('يرفض الأجزاء الناقصة والترقيم المتضارب والوجهات غير الصالحة', () => {
    const inCatalog = sessions => readCatalog([{...unit,lessons:[{...eighth,sessions}]}]);
    const [first,...rest] = eighth.sessions;
    expect(inCatalog(rest)).toEqual([]);
    expect(inCatalog([])).toEqual([]);
    for (const patch of [{number:2},{number:0},{title:'جزء آخر'},{items:[]},
                         {items:[{title:'خارجي',hash:'https://example.invalid/'}]}]) {
      expect(inCatalog([{...first,...patch},...rest])).toEqual([]);
    }
  });
  it('يفتح الأجزاء بروابط الوحدات المختلفة ويحفظ رابط الكتابة', () => {
    for (const [unit_no,id,path,hash,sheet] of [[1,1,'greetings/','#p1-t1','greetings/writing80.pdf'],
      [1,3,'lesson.html?lesson=3','#p1-t1','docs/writing3.pdf'],
      [2,5,'lesson5/','#5/p1/warmup','lesson5/dal-paper.html']]) {
      const sessions=eighth.sessions.map((s,i)=>i?s:{...s,items:[{number:1,title:'صورة',hash}]});
      const [u]=readCatalog([{...unit, unit_no, lessons:[{...eighth,id,path,sheet,sessions}]}]);
      expect(u.lessons[0].url).toBe('/learn/units/'+unit_no+'/'+path);
      expect(u.lessons[0].paper).toBe('/learn/units/'+unit_no+'/'+sheet);
      expect(u.lessons[0].sessions[0].items[0].hash).toBe(hash);
    }
  });
});
