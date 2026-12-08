// @vitest-environment jsdom
import React,{act} from 'react';
import {createRoot} from 'react-dom/client';
import {afterEach,beforeEach,describe,expect,it,vi} from 'vitest';
import StorySceneLayers from './StorySceneLayers';
import {normalizeStoryScene,storySceneItemRect,storySceneMaskContains} from '../lib/story-scene';
import {containedStoryImageRect} from '../lib/story-image-vocabulary';

const audio=vi.hoisted(()=>({play:vi.fn(),stop:vi.fn(),failed:false,playingId:null,options:[]}));
vi.mock('../lib/use-story-word-audio',()=>({useStoryWordAudio:options=>{audio.options.push(options);return audio;}}));
const box=(left,top,width,height)=>({left,top,width,height,right:left+width,bottom:top+height});
const config=normalizeStoryScene({enabled:true,backgroundEnabled:true,backgroundUrl:'/base.webp',items:[{id:'rabbit',word:'أَرْنَبٌ',imageUrl:'/rabbit.webp',audioUrl:'/rabbit.mp3',x:51,y:37,width:35,height:35}]});
let host,root,content,contentRef;
beforeEach(()=>{
  vi.clearAllMocks();audio.options=[];audio.failed=false;audio.playingId=null;globalThis.IS_REACT_ACT_ENVIRONMENT=true;
  host=document.createElement('div');host.className='sfb-fullscreen';document.body.append(host);
  Object.defineProperties(host,{clientWidth:{value:800,configurable:true},clientHeight:{value:600,configurable:true}});
  content=document.createElement('div');host.append(content);
  content.innerHTML='<div class="story-page-illustrations"><img src="/original.webp" style="visibility:collapse"></div>';
  const image=content.querySelector('img');Object.defineProperties(image,{naturalWidth:{value:1000},naturalHeight:{value:1000}});
  image.getBoundingClientRect=()=>box(400,0,400,400);
  vi.spyOn(HTMLElement.prototype,'getBoundingClientRect').mockImplementation(function(){return this.classList.contains('story-scene-object')?box(600,200,140,140):box(0,0,800,600);});
  vi.spyOn(HTMLCanvasElement.prototype,'getContext').mockReturnValue({drawImage(){},getImageData(){return{data:new Uint8ClampedArray([0,0,0,255])};}});
  vi.spyOn(HTMLImageElement.prototype,'naturalWidth','get').mockReturnValue(1);vi.spyOn(HTMLImageElement.prototype,'naturalHeight','get').mockReturnValue(1);
  const mount=document.createElement('div');host.append(mount);root=createRoot(mount);contentRef={current:content};
});

const linkedConfig=normalizeStoryScene({enabled:true,items:[
  {id:'noor',word:'نُورٌ',imageUrl:'/noor.webp',audioUrl:'/noor.mp3',x:10,y:10,width:20,height:70,zIndex:0,foregroundZ:4,foreground:[[0,50],[100,50],[100,100],[0,100]]},
  {id:'jug',parentId:'noor',word:'إِبْرِيقٌ',imageUrl:'/jug.webp',audioUrl:'/jug.mp3',x:25,y:40,width:30,height:35,zIndex:1},
  {id:'water',parentId:'jug',word:'مَاءٌ',imageUrl:'/water.webp',audioUrl:'/water.mp3',x:26,y:43,width:15,height:10,zIndex:2},
  {id:'dish',word:'صَحْنٌ',imageUrl:'/dish.webp',audioUrl:'/dish.mp3',x:65,y:65,width:25,height:20,zIndex:3},
  {id:'dish-water',parentId:'dish',word:'مَاءٌ',imageUrl:'/dish-water.webp',audioUrl:'/water.mp3',x:70,y:70,width:10,height:4,zIndex:4},
  {id:'bird',word:'عُصْفُورٌ',imageUrl:'/bird.webp',audioUrl:'/bird.mp3',x:78,y:8,width:10,height:10,zIndex:5},
]});
function sourceFrames(config,initial=box(400,0,400,400)) {
  let scene=initial;
  const image=content.querySelector('img');image.getBoundingClientRect=()=>scene;
  HTMLElement.prototype.getBoundingClientRect.mockImplementation(function(){
    if(this.classList.contains('story-scene-object')) {
      if(this.closest('.story-scene-picture')) {
        const item=config.items.find(item=>item.id===this.dataset.storySceneObject);
        const frame=containedStoryImageRect(scene,image.naturalWidth,image.naturalHeight);
        const r=storySceneItemRect(frame,item);return box(r.left,r.top,r.width,r.height);
      }
      return box(0,0,parseFloat(this.style.width),parseFloat(this.style.height));
    }
    return box(0,0,host.clientWidth,host.clientHeight);
  });
  return next=>{scene=next;};
}
const selectItem=id=>act(()=>host.querySelector(`.story-scene-picture [data-story-scene-object="${id}"]`).click());
const returnItem=()=>act(()=>host.querySelector('.story-scene-return').click());
const sourceIds=()=>[...host.querySelectorAll('.story-scene-picture [data-story-scene-object]')].map(el=>el.dataset.storySceneObject);
const groupIds=()=>[...host.querySelectorAll('[data-story-scene-group] [data-story-scene-member]')].map(el=>el.dataset.storySceneMember);

describe('العناصر المرتبطة بحامل مع الفصل المستقل والعودة',()=>{
  it('يعرض الحامل وحده ويخفي جميع توابعه من الخلفية حتى الإرجاع',()=>{
    const alone={...linkedConfig,items:linkedConfig.items.map(item=>item.id==='noor'?{...item,includeChildrenInSelection:false}:item)};
    sourceFrames(alone);mount({config:alone});ready();selectItem('noor');
    const modal=host.querySelector('[data-story-scene-modal]');
    expect(modal.querySelector('[data-story-scene-object="noor"]')).not.toBeNull();
    expect(modal.querySelector('[data-story-scene-group]')).toBeNull();
    expect([...modal.querySelectorAll('img')].map(image=>image.getAttribute('src'))).toEqual(['/noor.webp']);
    expect(sourceIds()).toEqual(['dish','dish-water','bird']);
    expect(host.querySelectorAll('img[src="/jug.webp"]')).toHaveLength(0);
    expect(host.querySelectorAll('img[src="/water.webp"]')).toHaveLength(0);
    expect(audio.play).toHaveBeenLastCalledWith(expect.objectContaining({id:'noor'}));
    returnItem();expect(sourceIds()).toEqual(alone.items.map(item=>item.id));
    selectItem('jug');expect(groupIds()).toEqual(['jug','water']);
    expect(alone.items.find(item=>item.id==='jug').parentId).toBe('noor');
  });
  it('يعيد الحامل وتوابعه المخفية عند إعادة قفل القراءة دون نافذة قديمة',()=>{
    const alone={...linkedConfig,items:linkedConfig.items.map(item=>item.id==='noor'?{...item,includeChildrenInSelection:false}:item)};
    sourceFrames(alone);mount({config:alone});ready();selectItem('noor');
    expect(sourceIds()).toEqual(['dish','dish-water','bird']);
    mount({config:alone,locked:true});
    expect(host.querySelector('[data-story-scene-modal]')).toBeNull();
    expect(sourceIds()).toEqual(alone.items.map(item=>item.id));
    expect([...host.querySelectorAll('.story-scene-picture button')].every(button=>button.disabled)).toBe(true);
    mount({config:alone,locked:false});expect(host.querySelector('[data-story-scene-modal]')).toBeNull();
    selectItem('noor');expect(sourceIds()).toEqual(['dish','dish-water','bird']);
  });
  it('يعيد الحامل المنفرد إلى حدوده الحالية ويعيد توابعه بعد انتهاء الحركة فقط',()=>{
    const alone={...linkedConfig,items:linkedConfig.items.map(item=>item.id==='noor'?{...item,includeChildrenInSelection:false}:item)},animations=[];
    Object.defineProperty(HTMLElement.prototype,'animate',{configurable:true,value:function(frames,options){
      const animation={cancel:vi.fn(),onfinish:null};animations.push({frames,options,animation});return animation;
    }});
    try {
      content.innerHTML='<div class="story-page-illustrations"><img src="/original.webp"></div>';
      Object.defineProperties(content.querySelector('img'),{naturalWidth:{value:1000},naturalHeight:{value:500}});
      const resize=sourceFrames(alone,box(100,20,800,400));mount({config:alone});ready();selectItem('noor');
      expect(host.querySelector('[data-story-scene-group]')).toBeNull();
      resize(box(20,30,400,200));act(()=>window.dispatchEvent(new Event('resize')));returnItem();
      const returning=animations.at(-1);
      expect(returning.options.duration).toBe(260);
      expect(returning.frames[1].transform).toBe('translate(-80px,-60px) scale(0.2222222222222222,0.2222222222222222)');
      expect(sourceIds()).toEqual(['dish','dish-water','bird']);
      act(()=>returning.animation.onfinish());expect(sourceIds()).toEqual(alone.items.map(item=>item.id));
    }finally{delete HTMLElement.prototype.animate;}
  });
  it('يرسم السهم إلى بكسلات الجسم غير المربع عند تفعيله فقط',()=>{
    vi.spyOn(SVGElement.prototype,'getBoundingClientRect').mockReturnValue(box(0,0,800,600));
    vi.spyOn(HTMLImageElement.prototype,'naturalWidth','get').mockReturnValue(2);
    const pixels=new Uint8ClampedArray([0,0,0,255,0,0,0,255]);
    HTMLCanvasElement.prototype.getContext.mockReturnValue({drawImage(){},getImageData(){return{data:pixels};}});
    const original=HTMLElement.prototype.getBoundingClientRect.getMockImplementation();
    HTMLElement.prototype.getBoundingClientRect.mockImplementation(function(){return this.classList.contains('story-scene-label')?box(600,330,140,80):original.call(this);});
    mount({config:{...config,arrowEnabled:true}});ready();clickRabbit();
    const arrow=host.querySelector('[data-story-scene-arrow]'),path=arrow.querySelector('path');
    const x=Number(path.dataset.arrowTipX),y=Number(path.dataset.arrowTipY);
    expect(storySceneMaskContains(box(600,200,140,140),{width:2,height:1,pixels},x,y)).toBe(true);
    expect(arrow.getAttribute('aria-hidden')).toBe('true');expect(arrow.querySelector('circle')).toBeNull();
  });
  it('يبقي سهم المجموعة مستقلاً عند إخفاء الاسم ويخفيه عند الإرجاع',()=>{
    vi.spyOn(SVGElement.prototype,'getBoundingClientRect').mockReturnValue(box(0,0,800,600));
    sourceFrames(linkedConfig);mount({config:{...linkedConfig,arrowEnabled:true,labelEnabled:false}});ready();selectItem('noor');
    expect(groupIds()).toEqual(['noor','jug','water']);
    expect(host.querySelector('[data-story-scene-arrow] path')).not.toBeNull();
    expect(host.querySelector('.story-scene-label')).toBeNull();
    expect(host.querySelector('.story-scene-arrow-caption').textContent).toBe('');
    returnItem();expect(host.querySelector('[data-story-scene-arrow]')).toBeNull();
  });
  it('يحترم إيقاف سهم العنصر مع بقاء اسمه',()=>{
    mount({config:{...config,arrowEnabled:true,items:config.items.map(item=>({...item,arrowEnabled:false}))}});ready();clickRabbit();
    expect(host.querySelector('[data-story-scene-arrow]')).toBeNull();expect(host.querySelector('.story-scene-label')).not.toBeNull();
  });
  it('يحمل نور والإبريق وماءه فقط، ثم يعيدهم ويتيح إخراج كل تابع وحده',()=>{
    sourceFrames(linkedConfig);mount({config:linkedConfig});ready();selectItem('noor');
    expect(groupIds()).toEqual(['noor','jug','water']);expect(sourceIds()).toEqual(['dish','dish-water','bird']);
    expect(host.querySelectorAll('img[src="/jug.webp"]')).toHaveLength(1);
    expect(host.querySelectorAll('img[src="/water.webp"]')).toHaveLength(1);
    const noor=host.querySelector('[data-story-scene-member="noor"]');
    expect(noor.querySelectorAll('img')).toHaveLength(2);
    expect(noor.querySelectorAll('img')[1].style.clipPath).toBe('polygon(0% 50%,100% 50%,100% 100%,0% 100%)');
    expect(noor.querySelectorAll('img')[1].style.zIndex).toBe('4');
    expect(audio.play).toHaveBeenLastCalledWith(expect.objectContaining({id:'noor'}));
    returnItem();expect(sourceIds()).toEqual(linkedConfig.items.map(item=>item.id));
    selectItem('jug');expect(groupIds()).toEqual(['jug','water']);expect(sourceIds()).toContain('noor');
    expect(host.querySelector('.story-scene-label').textContent).toBe('إِبْرِيقٌ');
    returnItem();selectItem('water');
    expect(host.querySelector('[data-story-scene-group]')).toBeNull();
    expect(sourceIds()).toEqual(['noor','jug','dish','dish-water','bird']);
    expect(host.querySelector('.story-scene-label').textContent).toBe('مَاءٌ');
    expect(audio.play).toHaveBeenLastCalledWith(expect.objectContaining({id:'water'}));
  });
  it('يعيد كل أعضاء المجموعة فور إعادة قفل القراءة دون تغيير روابطها أو إظهار نافذة قديمة',()=>{
    sourceFrames(linkedConfig);mount({config:linkedConfig});ready();selectItem('noor');
    const replay=host.querySelector('.story-scene-replay');
    mount({config:linkedConfig,locked:true});
    expect(host.querySelector('[data-story-scene-modal]')).toBeNull();
    expect(sourceIds()).toEqual(linkedConfig.items.map(item=>item.id));
    expect([...host.querySelectorAll('.story-scene-picture button')].every(button=>button.disabled)).toBe(true);
    act(()=>replay.click());expect(audio.play).toHaveBeenCalledTimes(1);
    mount({config:linkedConfig,locked:false});expect(host.querySelector('[data-story-scene-modal]')).toBeNull();
    selectItem('jug');expect(groupIds()).toEqual(['jug','water']);expect(audio.play).toHaveBeenCalledTimes(2);
  });
  it('يحترم تعطيل حركة أحد التوابع دون إسقاطه أو مسح ارتباطه',()=>{
    const quiet={...linkedConfig,items:linkedConfig.items.map(item=>item.id==='jug'?{...item,motionEnabled:false}:item)};
    const animate=vi.fn(()=>({cancel:vi.fn()}));
    Object.defineProperty(HTMLElement.prototype,'animate',{configurable:true,value:animate});
    try {
      sourceFrames(quiet);mount({config:quiet});ready();selectItem('noor');
      expect(groupIds()).toEqual(['noor','jug','water']);expect(animate).not.toHaveBeenCalled();
      returnItem();expect(sourceIds()).toEqual(quiet.items.map(item=>item.id));
      expect(quiet.items.find(item=>item.id==='jug').parentId).toBe('noor');
    }finally{delete HTMLElement.prototype.animate;}
  });
  it.each([[360,740],[768,1024],[1366,768],[740,360]])('يلائم المجموعة والاسم خارج حدودها في شاشة %s×%s',(width,height)=>{
    Object.defineProperties(host,{clientWidth:{value:width},clientHeight:{value:height}});
    sourceFrames(linkedConfig);mount({config:linkedConfig});ready();selectItem('noor');
    const group=host.querySelector('[data-story-scene-group]'),label=host.querySelector('.story-scene-label');
    const w=parseFloat(group.style.width),h=parseFloat(group.style.height),labelHeight=parseFloat(label.style.fontSize)*1.35;
    // اتحاد المصدر الفعلي 180×280، مع حدّ 12px للفاصل و53px لأزرار القارئ.
    expect(w/h).toBeCloseTo(180/280,6);expect(w).toBeLessThanOrEqual(width*.68);
    expect(h+labelHeight+53+24+24).toBeLessThanOrEqual(height);
    expect(group.contains(label)).toBe(false);expect(group.nextElementSibling).toBe(label);
    for(const member of group.querySelectorAll('[data-story-scene-member]')) {
      expect(parseFloat(member.style.left)).toBeGreaterThanOrEqual(0);
      expect(parseFloat(member.style.top)).toBeGreaterThanOrEqual(0);
      expect(parseFloat(member.style.left)+parseFloat(member.style.width)).toBeLessThanOrEqual(100.000001);
      expect(parseFloat(member.style.top)+parseFloat(member.style.height)).toBeLessThanOrEqual(100.000001);
    }
  });
  it('يعيد قياس اتحاد المصدر الحالي عند الإرجاع بعد تغير مقاس المشهد',()=>{
    const animations=[];
    Object.defineProperty(HTMLElement.prototype,'animate',{configurable:true,value:function(frames,options){
      const animation={cancel:vi.fn(),onfinish:null};animations.push({element:this,frames,options,animation});return animation;
    }});
    try {
      content.innerHTML='<div class="story-page-illustrations"><img src="/original.webp"></div>';
      Object.defineProperties(content.querySelector('img'),{naturalWidth:{value:1000},naturalHeight:{value:500}});
      const resize=sourceFrames(linkedConfig,box(100,20,800,400));mount({config:linkedConfig});ready();selectItem('noor');
      const group=host.querySelector('[data-story-scene-group]');
      expect(parseFloat(group.style.width)/parseFloat(group.style.height)).toBeCloseTo(360/280,6);
      resize(box(20,30,400,200));act(()=>window.dispatchEvent(new Event('resize')));returnItem();
      const returning=animations.at(-1);expect(returning.options.duration).toBe(260);
      expect(returning.frames[1].transform).toBe('translate(-30px,-20px) scale(0.5,0.5)');
      expect(sourceIds()).toEqual(['dish','dish-water','bird']);
      act(()=>returning.animation.onfinish());expect(sourceIds()).toEqual(linkedConfig.items.map(item=>item.id));
    }finally{delete HTMLElement.prototype.animate;}
  });
});
afterEach(()=>{act(()=>root.unmount());host.remove();vi.restoreAllMocks();delete globalThis.IS_REACT_ACT_ENVIRONMENT;});
const mount=props=>act(()=>root.render(<StorySceneLayers contentRef={contentRef} config={config} {...props}/>));
const ready=()=>act(()=>host.querySelectorAll('.story-scene-picture img').forEach(image=>image.dispatchEvent(new Event('load'))));
const clickRabbit=()=>act(()=>host.querySelector('[data-story-scene-object="rabbit"]').click());

describe('فصل عنصر واحد دون نسخة أو حلقة حوله',()=>{
  it('يبقي تركيب المشهد المحمّل ثابتًا أثناء القفل ويمنع اللمس ولوحة المفاتيح قبل القراءة',()=>{
    const interact=vi.fn();mount({active:true,locked:true,onInteract:interact});ready();
    const picture=host.querySelector('.story-scene-picture');
    const rabbit=host.querySelector('[data-story-scene-object="rabbit"]');
    const background=picture.querySelector('.story-scene-background'),sprite=rabbit.querySelector('img');
    expect(picture.style.visibility).toBe('visible');expect(picture.style.pointerEvents).toBe('none');
    expect(content.querySelector('img').style.visibility).toBe('hidden');
    expect(rabbit.disabled).toBe(true);expect(audio.options.at(-1).enabled).toBe(false);
    clickRabbit();
    act(()=>picture.dispatchEvent(new MouseEvent('click',{bubbles:true,detail:1,clientX:670,clientY:220})));
    act(()=>rabbit.dispatchEvent(new MouseEvent('click',{bubbles:true,detail:0})));
    expect(audio.play).not.toHaveBeenCalled();expect(interact).not.toHaveBeenCalled();
    expect(host.querySelector('[data-story-scene-modal]')).toBeNull();expect(host.querySelector('.story-scene-label')).toBeNull();
    mount({active:true,locked:false,onInteract:interact});
    expect(host.querySelector('.story-scene-background')).toBe(background);
    expect(host.querySelector('[data-story-scene-object="rabbit"] img')).toBe(sprite);
    expect(rabbit.disabled).toBe(false);expect(picture.style.pointerEvents).toBe('auto');
    expect(audio.options.at(-1).enabled).toBe(true);clickRabbit();
    expect(audio.play).toHaveBeenCalledTimes(1);expect(interact).toHaveBeenCalledTimes(1);
    expect(host.querySelector('[data-story-scene-modal]')).not.toBeNull();
  });
  it('يغلق التعلم ويوقف التسجيل فور إعادة القفل دون فقد العنصر أو إعادة فتحه تلقائيًا',()=>{
    const interact=vi.fn();mount({locked:false,onInteract:interact});ready();clickRabbit();
    const replay=host.querySelector('.story-scene-replay');
    expect(host.querySelector('[data-story-scene-modal]')).not.toBeNull();
    expect(host.querySelectorAll('[data-story-scene-object="rabbit"]')).toHaveLength(1);
    audio.stop.mockClear();audio.playingId='rabbit';
    mount({locked:true,onInteract:interact});
    expect(audio.stop).toHaveBeenCalled();expect(audio.options.at(-1).enabled).toBe(false);
    expect(host.querySelector('[data-story-scene-modal]')).toBeNull();expect(host.querySelector('.story-scene-label')).toBeNull();
    expect(host.querySelector('.story-scene-picture').style.visibility).toBe('visible');
    expect(host.querySelectorAll('.story-scene-picture [data-story-scene-object="rabbit"]')).toHaveLength(1);
    expect(host.querySelector('[data-story-scene-object="rabbit"]').disabled).toBe(true);
    expect(host.querySelector('[data-story-scene-layer]').hasAttribute('data-story-word-audio-playing')).toBe(false);
    expect(content.inert).not.toBe(true);
    act(()=>replay.click());clickRabbit();
    expect(audio.play).toHaveBeenCalledTimes(1);expect(interact).toHaveBeenCalledTimes(1);
    mount({locked:false,onInteract:interact});
    expect(host.querySelector('[data-story-scene-modal]')).toBeNull();
    expect(audio.play).toHaveBeenCalledTimes(1);
    clickRabbit();expect(audio.play).toHaveBeenCalledTimes(2);expect(interact).toHaveBeenCalledTimes(2);
  });
  it('لا يسمح فتح القفل وحده بالتفاعل مع صفحة غير نشطة',()=>{
    mount({active:false,locked:true});ready();mount({active:false,locked:false});
    const picture=host.querySelector('.story-scene-picture');
    expect(picture.style.visibility).toBe('visible');expect(picture.style.pointerEvents).toBe('none');
    expect(host.querySelector('[data-story-scene-object="rabbit"]').disabled).toBe(true);
    act(()=>picture.dispatchEvent(new MouseEvent('click',{bubbles:true,detail:1,clientX:670,clientY:220})));
    expect(audio.play).not.toHaveBeenCalled();expect(host.querySelector('[data-story-scene-modal]')).toBeNull();
  });
  it('يقفل الجسم باللمس ولوحة المفاتيح مع بقاء الصورة، ثم يفتح التفاعل بعد القراءة',()=>{
    mount({active:false});ready();
    const rabbit=host.querySelector('[data-story-scene-object="rabbit"]');
    expect(rabbit.disabled).toBe(true);
    expect(host.querySelector('.story-scene-picture').style.visibility).toBe('visible');
    clickRabbit();
    act(()=>host.querySelector('.story-scene-picture').dispatchEvent(new MouseEvent('click',{bubbles:true,detail:1,clientX:670,clientY:220})));
    expect(host.querySelector('[data-story-scene-modal]')).toBeNull();
    expect(audio.play).not.toHaveBeenCalled();
    mount({active:true});
    expect(rabbit.disabled).toBe(false);clickRabbit();
    expect(host.querySelector('[data-story-scene-modal]')).not.toBeNull();
  });

  it('يخفي الأصل ويخرج نسخة العنصر الوحيدة، ويعيده مع إيقاف صوته',()=>{
    const interact=vi.fn(),register=vi.fn();mount({onInteract:interact,onAudioStop:register});ready();
    expect(content.querySelector('img').style.visibility).toBe('hidden');clickRabbit();
    expect(host.querySelectorAll('[data-story-scene-object="rabbit"]')).toHaveLength(1);
    expect(host.querySelector('[data-story-scene-modal] [data-story-scene-object="rabbit"]')).not.toBeNull();
    expect(host.querySelector('.story-scene-picture [data-story-scene-object="rabbit"]')).toBeNull();
    expect(host.querySelector('[data-story-image-ring]')).toBeNull();expect(interact).toHaveBeenCalledTimes(1);
    expect(audio.play).toHaveBeenCalledWith(expect.objectContaining({id:'rabbit',word:'أَرْنَبٌ'}));
    expect(register).toHaveBeenCalledWith(audio.stop);
    act(()=>[...host.querySelectorAll('button')].find(button=>button.textContent==='إرجاع').click());
    expect(host.querySelector('[data-story-scene-modal]')).toBeNull();
    expect(host.querySelectorAll('.story-scene-picture [data-story-scene-object="rabbit"]')).toHaveLength(1);
    expect(audio.stop).toHaveBeenCalled();
  });
  it('يبقي العرض مرئيًا مع إيقاف الصوت والاسم، ويلغي النافذة عند تعطيل التفاعل',()=>{
    const quiet={...config,labelEnabled:false};mount({config:quiet,sound:false});ready();clickRabbit();
    expect(audio.options.at(-1).enabled).toBe(false);
    expect(host.querySelector('.story-scene-replay')).toBeNull();expect(host.querySelector('.story-scene-label')).toBeNull();
    mount({config:quiet,sound:false,active:false});
    expect(host.querySelector('[data-story-scene-modal]')).toBeNull();
    expect(content.inert).not.toBe(true);
  });
  it('يعيد الصورة الأصلية عند فشل أصل، ولا يترك صورة مخفية بعد مغادرة الصفحة',()=>{
    mount();act(()=>host.querySelector('.story-scene-background').dispatchEvent(new Event('error')));
    expect(content.querySelector('img').style.visibility).toBe('collapse');
    expect(host.querySelector('[role="status"]').textContent).toContain('تعذّر');
    act(()=>root.unmount());root=createRoot(host.appendChild(document.createElement('div')));
    expect(content.querySelector('img').style.visibility).toBe('collapse');
  });
  it('لا يستبدل قناع الشفافية بإطار مستطيل عندما يمنع المتصفح قراءة البكسلات',()=>{
    HTMLCanvasElement.prototype.getContext.mockImplementation(()=>{throw new Error('Canvas blocked');});
    mount();ready();clickRabbit();
    expect(audio.play).not.toHaveBeenCalled();expect(host.querySelector('[data-story-scene-modal]')).toBeNull();
    expect(content.querySelector('img').style.visibility).toBe('collapse');
    expect(host.querySelector('[role="status"]').textContent).toContain('تعذّر');
  });
  it('يعرض لون الخلفية المحفوظ عندما تخلو الخلفية من صورة',()=>{
    mount({config:{...config,backgroundUrl:'',backgroundColor:'#fff2d6'}});ready();
    expect(host.querySelector('.story-scene-picture').style.backgroundColor).toBe('rgb(255, 242, 214)');
  });
  it('ينقر الجسم داخل الصورة غير المربعة ويتجاهل فراغ contain حوله',()=>{
    vi.spyOn(HTMLImageElement.prototype,'naturalWidth','get').mockReturnValue(2);
    HTMLCanvasElement.prototype.getContext.mockReturnValue({drawImage(){},getImageData(){return{data:new Uint8ClampedArray([0,0,0,255,0,0,0,255])};}});
    mount();ready();
    const picture=host.querySelector('.story-scene-picture');
    act(()=>picture.dispatchEvent(new MouseEvent('click',{bubbles:true,detail:1,clientX:670,clientY:165})));
    expect(host.querySelector('[data-story-scene-modal]')).toBeNull();expect(audio.play).not.toHaveBeenCalled();
    act(()=>picture.dispatchEvent(new MouseEvent('click',{bubbles:true,detail:1,clientX:670,clientY:220})));
    expect(host.querySelector('[data-story-scene-modal]')).not.toBeNull();expect(audio.play).toHaveBeenCalledTimes(1);
  });
});
