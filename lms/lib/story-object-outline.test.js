import { describe,expect,it } from 'vitest';
import { createStoryObjectOutline } from './story-object-outline';

const mask=(width,height,paint)=>({width,height,alpha:Uint8Array.from({length:width*height},(_,i)=>paint(i%width,Math.floor(i/width))||0)});
const pixel=(image,x,y)=>Array.from(image.data.slice((y*image.width+x)*4,(y*image.width+x)*4+4));
const opacity=(image,x,y)=>pixel(image,x,y)[3];
const allAlpha=image=>Array.from({length:image.width*image.height},(_,i)=>image.data[i*4+3]);
const square=()=>mask(21,21,(x,y)=>x>=7&&x<=13&&y>=7&&y<=13?255:0);

describe('المحيط الخارجي الملوّن للعنصر',()=>{
  it('يحيط بتاج الشجرة وجذعها كليهما دون رسم مستطيل حول الفراغ بينهما',()=>{
    const tree=mask(21,21,(x,y)=>(x>=4&&x<=16&&y>=3&&y<=7)||(x>=9&&x<=11&&y>=7&&y<=17)?255:0);
    const image=createStoryObjectOutline(tree,{radiusX:1,radiusY:1,color:'#2ABB7A'});
    expect(image).toMatchObject({width:21,height:21});expect(image.data).toBeInstanceOf(Uint8ClampedArray);
    for(const [x,y] of [[10,2],[3,5],[17,5],[8,14],[12,14],[10,18]])expect(opacity(image,x,y)).toBeGreaterThan(200);
    for(const [x,y] of [[0,0],[20,20],[4,14],[16,14]])expect(opacity(image,x,y)).toBe(0);
    expect(pixel(image,10,5)).toEqual([42,187,122,26]);
  });
  it('لا يرسم داخل ثقوب مغلقة في نافذة أو تاج كثيف ولا يملأها بلون',()=>{
    const ring=mask(21,21,(x,y)=>x>=4&&x<=16&&y>=4&&y<=16&&(x<=5||x>=15||y<=5||y>=15)?255:0);
    const image=createStoryObjectOutline(ring,{radiusX:2,radiusY:2,color:'#1266cc'});
    expect(opacity(image,10,2)).toBeGreaterThan(200);
    for(const [x,y] of [[6,10],[14,10],[10,6],[10,14],[10,10]])expect(opacity(image,x,y)).toBe(0);
    expect(pixel(image,5,10)).toEqual([18,102,204,26]);
  });
  it('يعامل الفراغ المتصل بخارج العنصر كفراغ خارجي طبيعي',()=>{
    const open=mask(21,21,(x,y)=>x>=4&&x<=16&&y>=4&&y<=16&&(x<=5||x>=15||y<=5||y>=15)&&!(x<=5&&y>=9&&y<=11)?255:0);
    const image=createStoryObjectOutline(open,{radiusX:2,radiusY:2});
    expect(opacity(image,6,8)).toBeGreaterThan(200);
    expect(opacity(image,10,10)).toBe(0);
  });
  it('يضبط سمك المحيط أفقيًا وعموديًا دون تغيير أبعاد القناع',()=>{
    const image=createStoryObjectOutline(mask(21,21,(x,y)=>x===10&&y===10?255:0),{radiusX:3,radiusY:1,tintOpacity:0});
    expect(image.data).toHaveLength(21*21*4);
    expect(opacity(image,13,10)).toBeGreaterThan(200);expect(opacity(image,10,11)).toBeGreaterThan(200);
    expect(opacity(image,10,12)).toBe(0);expect(opacity(image,13,11)).toBe(0);
  });
  it('يحافظ على اللون الخفيف داخل الشفافية الأصلية فقط',()=>{
    const source=mask(21,21,(x,y)=>x===10&&y===10?100:x===2&&y===2?20:0);
    const image=createStoryObjectOutline(source,{color:'#123',radiusX:1,radiusY:1});
    expect(pixel(image,10,10)).toEqual([17,34,51,10]);
    expect(opacity(image,2,2)).toBe(0);expect(opacity(image,0,0)).toBe(0);
  });
  it('لا يرسم إطارًا على قناع فارغ أو على حدود صورة ممتلئة بالكامل',()=>{
    const empty=createStoryObjectOutline(mask(8,8,()=>0));
    expect(allAlpha(empty).every(value=>value===0)).toBe(true);
    const full=createStoryObjectOutline(mask(8,8,()=>255));
    expect(allAlpha(full).every(value=>value===26)).toBe(true);
  });
  it('يحدّ القيم غير الصالحة ويحافظ على خفة التلوين الداخلي',()=>{
    const image=createStoryObjectOutline(square(),{color:[300,-2,100.4],radiusX:-5,radiusY:-5,tintOpacity:2,outlineOpacity:2});
    expect(pixel(image,10,10)).toEqual([255,0,100,51]);
    expect(opacity(image,6,10)).toBe(255);expect(opacity(image,5,10)).toBe(0);
    const fallback=createStoryObjectOutline(square(),{color:'not-a-color',radiusX:NaN});
    expect(pixel(fallback,10,10)).toEqual([42,187,122,26]);
    const disabled=createStoryObjectOutline(square(),{tintOpacity:-1,outlineOpacity:-1});
    expect(allAlpha(disabled).every(value=>value===0)).toBe(true);
  });
  it('يرفض الأقنعة غير المكتملة أو الضخمة دون تخصيص صورة مضللة',()=>{
    for(const value of [null,{}, {width:0,height:2,alpha:[]},{width:2.5,height:2,alpha:new Uint8Array(6)},
      {width:2,height:2,alpha:new Uint8Array(3)},{width:2000,height:2000,alpha:{length:4000000}}])expect(createStoryObjectOutline(value)).toBe(null);
  });
  it('يعيد استخدام طوبولوجيا القناع دون تعديل المصدر أو مشاركة مخزن النتيجة',()=>{
    const source=square(),before=source.alpha.slice();
    const first=createStoryObjectOutline(source,{color:'#00f'});first.data.fill(0);
    const second=createStoryObjectOutline(source,{color:'#0f0'});
    expect(source.alpha).toEqual(before);expect(pixel(second,10,10)).toEqual([0,255,0,26]);
    expect(opacity(second,10,5)).toBeGreaterThan(200);
  });
});
