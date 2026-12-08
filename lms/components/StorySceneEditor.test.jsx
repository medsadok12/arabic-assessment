// @vitest-environment jsdom
import React,{act,useState} from 'react';
import {createRoot} from 'react-dom/client';
import {afterEach,beforeEach,describe,expect,it,vi} from 'vitest';
import StorySceneEditor from './StorySceneEditor';

vi.mock('./AudioClipField',()=>({default:()=>null}));
let host,root,saved;
const initial={enabled:true,items:[
  {id:'noor',word:'نُورٌ',imageUrl:'/noor.webp',audioUrl:'/noor.mp3',enabled:false},
  {id:'jug',parentId:'noor',word:'إِبْرِيقٌ',imageUrl:'/jug.webp',audioUrl:'/jug.mp3'},
  {id:'water',parentId:'jug',word:'مَاءٌ',imageUrl:'/water.webp',audioUrl:'/water.mp3'},
  {id:'dish',word:'صَحْنٌ',imageUrl:'/dish.webp',audioUrl:'/dish.mp3'},
]};
beforeEach(()=>{globalThis.IS_REACT_ACT_ENVIRONMENT=true;host=document.body.appendChild(document.createElement('div'));root=createRoot(host);});
afterEach(()=>{act(()=>root.unmount());host.remove();delete globalThis.IS_REACT_ACT_ENVIRONMENT;});
function Harness({value}) {
  const [config,setConfig]=useState(value);saved=config;
  return <StorySceneEditor value={config} onChange={setConfig}/>;
}
const render=value=>act(()=>root.render(<Harness value={value}/>));
const field=(name,selector)=>[...host.querySelectorAll('label')].find(label=>label.textContent.startsWith(name)).querySelector(selector);
const select=(name,value)=>act(()=>{const input=field(name,'select');input.value=value;input.dispatchEvent(new Event('change',{bubbles:true}));});
const toggle=name=>act(()=>field(name,'input[type="checkbox"]').click());

describe('تحرير ارتباط العناصر دون فقد الوسائط أو خيارات الإدارة',()=>{
  it('يحفظ اختيار عرض الحامل وحده مستقلاً عن ارتباط التوابع والوسائط',()=>{
    render(initial);
    expect(field('إظهار العناصر التابعة مع الاسم','input[type="checkbox"]').checked).toBe(true);
    toggle('إظهار العناصر التابعة مع الاسم');
    expect(saved.items.find(item=>item.id==='noor')).toMatchObject({includeChildrenInSelection:false,imageUrl:'/noor.webp',audioUrl:'/noor.mp3',enabled:false});
    expect(saved.items.find(item=>item.id==='jug').parentId).toBe('noor');
    select('العنصر','jug');select('العنصر','noor');
    expect(field('إظهار العناصر التابعة مع الاسم','input[type="checkbox"]').checked).toBe(false);
    toggle('إظهار العناصر التابعة مع الاسم');
    expect(saved.items.find(item=>item.id==='noor').includeChildrenInSelection).toBe(true);
    expect(saved.items.find(item=>item.id==='water').parentId).toBe('jug');
  });
  it('يمنع اختيار النفس والأحفاد ويسمح بالأب المعطل، مع بقاء الربط عند تعطيل الخيارات',()=>{
    render(initial);
    expect([...field('يتحرك مع العنصر الحامل','select').options].map(option=>option.value)).toEqual(['','dish']);
    select('العنصر','jug');
    const parents=field('يتحرك مع العنصر الحامل','select');
    expect([...parents.options].map(option=>option.value)).toEqual(['','noor','dish']);
    expect(parents.value).toBe('noor');
    toggle('تشغيل صوته');toggle('إظهار صورة هذا العنصر');toggle('تحريك خروج العناصر وعودتها');
    expect(saved.items.find(item=>item.id==='jug')).toMatchObject({parentId:'noor',imageUrl:'/jug.webp',audioUrl:'/jug.mp3',audioEnabled:false,imageEnabled:false});
    expect(saved.motionEnabled).toBe(false);
    toggle('إظهار الأسهم نحو العناصر');toggle('إظهار سهمه');
    expect(saved.arrowEnabled).toBe(true);expect(saved.items.find(item=>item.id==='jug').arrowEnabled).toBe(false);
    expect(saved.items.find(item=>item.id==='jug').parentId).toBe('noor');
    select('يتحرك مع العنصر الحامل','dish');
    expect(saved.items.find(item=>item.id==='jug').parentId).toBe('dish');
    expect(saved.items.find(item=>item.id==='water').parentId).toBe('jug');
  });
  it('يحفظ معرّف أب مفقود إلى أن يُختار بلا ارتباط صراحة',()=>{
    render({...initial,items:initial.items.map(item=>item.id==='jug'?{...item,parentId:'missing-parent'}:item)});
    select('العنصر','jug');
    const parents=field('يتحرك مع العنصر الحامل','select');
    expect(parents.value).toBe('missing-parent');expect(parents.selectedOptions[0].disabled).toBe(true);
    toggle('تفعيل هذا العنصر');
    expect(saved.items.find(item=>item.id==='jug').parentId).toBe('missing-parent');
    select('يتحرك مع العنصر الحامل','');
    expect(saved.items.find(item=>item.id==='jug')).toMatchObject({parentId:'',imageUrl:'/jug.webp',audioUrl:'/jug.mp3'});
  });
});
