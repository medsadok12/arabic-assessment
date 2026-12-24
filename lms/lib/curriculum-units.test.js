import { describe, expect, it } from 'vitest';
import { normalizeTerm, readCatalog, searchCatalog, sessionLabel } from './curriculum-units';

const labels=['أستمع وأفهم','أتحدّث وأتفاعل','أميّز الحرف وأقرأ','أكتب وأطبّق'];
const names=['الأوّل','الثاني','الثالث','الرابع'];
const source = {
  site_url:'https://example.glossyhill18.chatgpt.site/', unit_no:2, restricted:true,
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
    for (const q of ['5','٥','الدرس 5','الدرس الخامس','د','حرف الدال','أُسَمِّي الأماكن','محيطي']) {
      expect(searchCatalog(units,q)[0].lessons[0].id).toBe(5);
    }
    expect(searchCatalog(units,'ب')).toEqual([]);
    expect(normalizeTerm('الْـــكَلِمَة')).toBe('الكلمة');
    expect(searchCatalog(units,'')).toEqual(units);
  });
  it('يبقي رقم الجزء ومسار النشاط بعد التصفية',()=>{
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
    for (const q of ['٨','الدرس الثامن','حرف الفاء','ف','من هذا','أسرتي وبيتي']) {
      expect(searchCatalog(catalog,q)[0].lessons[0].id).toBe(8);
    }
    expect(searchCatalog(catalog,'الدرس التاسع')).toEqual([]);
    expect(searchCatalog(catalog,'اكتشف الفاء')[0].lessons[0].results[0].hash).toBe('#8/s3/t1');
    for (const {lessons} of catalog) {
      expect(lessons[0].sessions.map(sessionLabel)).toEqual(names);
      expect(lessons[0].sessions.map(s=>s.title)).toEqual(labels);
      expect(lessons[0].sessions.map(s=>s.number)).toEqual([1,2,3,4]);
    }
    expect(catalog[1].lessons[0].paper).toBe(source.site_url+'lesson8/writing8.pdf');
  });
  it('يبحث عن الجزء بعنوانه أو ترتيبه دون الخلط برقم الدرس', () => {
    for (const q of ['الجزء الثالث','الجزء ٣','جزء 3','أُمَيِّزُ الْحَرْفَ وَأَقْرَأُ']) {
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
    for (const [id,path,hash,sheet] of [[1,'greetings/','#p1-t1','greetings/writing80.pdf'],
      [3,'lesson.html?lesson=3','#p1-t1','docs/writing3.pdf'],
      [5,'lesson5/','#5/p1/warmup','lesson5/dal-paper.html']]) {
      const sessions=eighth.sessions.map((s,i)=>i?s:{...s,items:[{number:1,title:'صورة',hash}]});
      const [u]=readCatalog([{...unit, lessons:[{...eighth,id,path,sheet,sessions}]}]);
      expect(u.lessons[0].url).toBe(source.site_url+path);
      expect(u.lessons[0].paper).toBe(source.site_url+sheet);
      expect(u.lessons[0].sessions[0].items[0].hash).toBe(hash);
    }
  });
});
