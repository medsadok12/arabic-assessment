import { describe,expect,it } from 'vitest';
import { layoutStoryVocabularyCallout,storyLiftAlphaBounds,storyVocabularyCalloutArrow } from './story-vocabulary-callout';
import { storyLiftAlphaHit } from './story-lift-hit';

const box=(left,top,width,height)=>({left,top,width,height});
const mask=(width,height,paint)=>({width,height,alpha:Uint8Array.from({length:width*height},(_,i)=>paint(i%width,Math.floor(i/width))?255:0)});
const solid=()=>mask(10,10,()=>true);
const overlaps=(a,b)=>a.x<b.left+b.width&&a.x+a.width>b.left&&a.y<b.top+b.height&&a.y+a.height>b.top;
function coversOpaque(card,layers,gap=14){
  const check={x:card.x-gap,y:card.y-gap,width:card.width+gap*2,height:card.height+gap*2};
  for(const {mask:m,rect:r} of layers)for(let y=0;y<m.height;y++)for(let x=0;x<m.width;x++){
    if(m.alpha[y*m.width+x]<=32)continue;
    if(overlaps(check,box(r.left+x/m.width*r.width,r.top+y/m.height*r.height,r.width/m.width,r.height/m.height)))return true;
  }
  return false;
}
const setup=extra=>({rootBounds:box(0,0,600,400),sceneBounds:box(200,30,380,330),labelSize:{width:100,height:48},
  targetMasks:[{mask:solid(),rect:box(380,180,70,90)}],avoidRects:[box(10,80,160,220)],...extra});

describe('موضع اسم العنصر وسهمه',()=>{
  it('يستخرج حدود الشفافية نفسها مرة في إحداثيات مطبعة ومرة بعد التكبير',()=>{
    const m=mask(4,4,(x,y)=>x===2&&y===1);
    expect(storyLiftAlphaBounds(m)).toMatchObject({left:.5,top:.25,width:.25,height:.25});
    expect(storyLiftAlphaBounds(m,box(100,50,200,80))).toMatchObject({left:200,top:70,width:50,height:20});
    expect(storyLiftAlphaBounds(mask(4,4,()=>false))).toBe(null);
  });
  it('يضع الكلمة خارج العنصر ويصل السهم إلى بكسل حقيقي فيه',()=>{
    const input=setup(),result=layoutStoryVocabularyCallout(input);
    expect(result).not.toBe(null);
    expect(coversOpaque(result.card,input.targetMasks)).toBe(false);
    expect(storyLiftAlphaHit(input.targetMasks[0].mask,input.targetMasks[0].rect,result.arrow.x2,result.arrow.y2)).toBe(true);
    expect(result.card.x).toBeGreaterThanOrEqual(8);expect(result.card.y).toBeGreaterThanOrEqual(8);
    expect(result.card.x+result.card.width).toBeLessThanOrEqual(592);
    expect(result.card.y+result.card.height).toBeLessThanOrEqual(392);
  });
  it('لا يغطي نص القراءة ولو كان أقرب مكان للعنصر',()=>{
    const reading=box(200,30,380,140),input=setup({avoidRects:[reading]}),result=layoutStoryVocabularyCallout(input);
    expect(result).not.toBe(null);expect(overlaps(result.card,reading)).toBe(false);
    expect(coversOpaque(result.card,input.targetMasks)).toBe(false);
  });
  it('يستعمل المساحة الشفافة داخل حدود شجرة كبيرة على شاشة أفقية قصيرة',()=>{
    const tree=mask(100,75,(x,y)=>y<14||x>85),layers=[{mask:tree,rect:box(0,0,400,300)}];
    const result=layoutStoryVocabularyCallout({rootBounds:box(0,0,400,300),sceneBounds:box(0,0,400,300),
      targetMasks:layers,targetBounds:box(0,0,400,300),labelSize:{width:120,height:52}});
    expect(result).not.toBe(null);expect(overlaps(result.card,box(0,0,400,300))).toBe(true);
    expect(coversOpaque(result.card,layers)).toBe(false);
    expect(storyLiftAlphaHit(tree,layers[0].rect,result.arrow.x2,result.arrow.y2)).toBe(true);
  });
  it('يجد موضعًا واضحًا في الصورة العمودية دون الوقوع في نص القراءة أسفلها',()=>{
    const tree=mask(100,75,(x,y)=>y<14||x>85),layers=[{mask:tree,rect:box(12,5,366,274.5)}],reading=box(12,300,366,390);
    const result=layoutStoryVocabularyCallout({rootBounds:box(0,0,390,700),sceneBounds:layers[0].rect,
      targetMasks:layers,labelSize:{width:120,height:52},avoidRects:[reading]});
    expect(result).not.toBe(null);expect(overlaps(result.card,reading)).toBe(false);expect(coversOpaque(result.card,layers)).toBe(false);
  });
  it('يحمي أجزاء المجموعة وموضعها النهائي أثناء حركة التكبير',()=>{
    const layers=[{mask:solid(),rect:box(240,140,70,80)},{mask:solid(),rect:box(310,160,55,30)}];
    const predicted=[{mask:layers[0].mask,rect:box(230,130,85,100)},{mask:layers[1].mask,rect:box(315,150,66,38)}];
    const input=setup({targetMasks:layers,collisionMasks:[...layers,...predicted]}),result=layoutStoryVocabularyCallout(input);
    expect(result).not.toBe(null);expect(coversOpaque(result.card,[...layers,...predicted])).toBe(false);
    expect(layers.some(layer=>storyLiftAlphaHit(layer.mask,layer.rect,result.arrow.x2,result.arrow.y2))).toBe(true);
  });
  it('لا ينهي السهم على جزء تحجبه صورة أخرى',()=>{
    const input=setup({isPointVisible:(x,y)=>y>225}),result=layoutStoryVocabularyCallout(input);
    expect(result).not.toBe(null);expect(result.arrow.y2).toBeGreaterThan(225);
  });
  it('يحدّث طرف السهم وحده دون تحريك موضع الكلمة أثناء تكبير العنصر',()=>{
    const input=setup(),result=layoutStoryVocabularyCallout(input),card={...result.card};
    const shifted=input.targetMasks.map(layer=>({...layer,rect:box(370,170,84,108)}));
    const arrow=storyVocabularyCalloutArrow({card,sceneBounds:input.sceneBounds,targetMasks:shifted});
    expect(arrow).not.toBe(null);expect(card).toEqual(result.card);
    expect(storyLiftAlphaHit(shifted[0].mask,shifted[0].rect,arrow.x2,arrow.y2)).toBe(true);
    expect(storyVocabularyCalloutArrow()).toBe(null);
  });
  it('يراعي مجال الحركة أيضًا إذا أعطاه المستدعي حدود العنصر الأصلية فقط',()=>{
    const layers=[{mask:solid(),rect:box(380,180,70,90)}],future=[{mask:solid(),rect:box(320,110,140,150)}];
    const input=setup({targetMasks:layers,targetBounds:layers[0].rect,collisionMasks:[...layers,...future]});
    const result=layoutStoryVocabularyCallout(input);
    expect(result).not.toBe(null);expect(coversOpaque(result.card,input.collisionMasks)).toBe(false);
  });
  it('يرفض سهمًا بلا بكسل ظاهر بدل الإشارة إلى مستطيل فارغ',()=>{
    expect(layoutStoryVocabularyCallout(setup({isPointVisible:()=>false}))).toBe(null);
    expect(layoutStoryVocabularyCallout(setup({targetMasks:[{mask:mask(10,10,()=>false),rect:box(200,80,200,200)}]}))).toBe(null);
  });
  it('يحفظ اسم مفردة قديمة بلا قصاصة ولا يختلق سهمًا أو يغطي موضعها التقريبي',()=>{
    const targetBounds=box(380,180,70,90),input=setup({targetBounds,targetMasks:[],requireArrow:false});
    const result=layoutStoryVocabularyCallout(input);
    expect(result).not.toBe(null);expect(result.arrow).toBe(null);expect(overlaps(result.card,targetBounds)).toBe(false);
    expect(layoutStoryVocabularyCallout({...input,rootBounds:box(0,0,300,200),sceneBounds:box(0,0,300,200),
      targetBounds:box(0,0,300,200),avoidRects:[]})).toBe(null);
  });
  it('لا يفرض اسمًا فوق عنصر يملأ المجال بالكامل',()=>{
    const all=[{mask:solid(),rect:box(0,0,300,200)}];
    expect(layoutStoryVocabularyCallout({rootBounds:box(0,0,300,200),sceneBounds:all[0].rect,targetMasks:all,labelSize:{width:120,height:52}})).toBe(null);
  });
  it('يحافظ على الحساب عند نقل الصفحة وإعادة استخدام القناع في مستطيل مختلف',()=>{
    const input=setup({avoidRects:[]}),first=layoutStoryVocabularyCallout(input),dx=37,dy=51;
    const move=r=>box(r.left+dx,r.top+dy,r.width,r.height);
    const second=layoutStoryVocabularyCallout({...input,rootBounds:move(input.rootBounds),sceneBounds:move(input.sceneBounds),targetMasks:input.targetMasks.map(layer=>({...layer,rect:move(layer.rect)}))});
    expect(second.card.x).toBeCloseTo(first.card.x+dx);expect(second.card.y).toBeCloseTo(first.card.y+dy);
    expect(second.arrow.x2).toBeCloseTo(first.arrow.x2+dx);expect(second.arrow.y2).toBeCloseTo(first.arrow.y2+dy);
  });
  it('يرفض القياسات غير الصالحة أو كلمة أعرض من المساحة قبل تحريك أي شيء',()=>{
    expect(layoutStoryVocabularyCallout()).toBe(null);
    expect(layoutStoryVocabularyCallout(setup({labelSize:{width:800,height:48}}))).toBe(null);
  });
});
