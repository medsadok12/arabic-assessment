// @vitest-environment jsdom
import React, { act } from 'react';
import { createRoot } from 'react-dom/client';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import StoryImageVocabulary from './StoryImageVocabulary';
import { decorateStoryImageVocabulary } from '../lib/story-image-vocabulary';
import { clearStoryLiftMaskCache } from '../lib/story-lift-mask-cache';

const audio = vi.hoisted(()=>({play:vi.fn(),stop:vi.fn(),failed:false,playingId:null}));
vi.mock('../lib/use-story-word-audio',()=>({useStoryWordAudio:()=>audio}));
const box = (left,top,width,height)=>({left,top,width,height,right:left+width,bottom:top+height});
const item=(id,word,x)=>({id,word,enabled:true,forms:[word],x,y:50,width:20,height:20,audioEnabled:true,audioUrl:`/${id}.mp3`});
const config={enabled:true,handEnabled:false,highlightEnabled:true,audioEnabled:true,handImageUrl:'/hand.webp',items:[item('ball','الكرة',50),item('cat','القطة',80)]};
let host,root,content,contentRef,alphaSample,outlinePixels;
beforeEach(()=>{
  clearStoryLiftMaskCache();
  vi.useFakeTimers(); vi.clearAllMocks(); audio.failed=false;
  globalThis.IS_REACT_ACT_ENVIRONMENT=true;
  outlinePixels=[];
  alphaSample=(image,x,y,width,height)=>{
    const id=image?.dataset.storyLiftSprite,px=x/width,py=y/height;
    if(id==='ball')return px>=.4 && px<.6 && py>=.4 && py<.6 ? 255 : 0;
    if(id==='cat')return px>=.7 && px<.9 && py>=.4 && py<.6 ? 255 : 0;
    if(id==='leg')return px>=.65 && px<.75 && py>=.45 && py<.55 ? 255 : 0;
    return 255;
  };
  vi.spyOn(HTMLCanvasElement.prototype,'getContext').mockImplementation(()=>{
    let source;
    return {drawImage:image=>{source=image;},createImageData:(width,height)=>({width,height,data:new Uint8ClampedArray(width*height*4)}),putImageData:image=>outlinePixels.push(image),getImageData:(_x,_y,width,height)=>{
      const data=new Uint8ClampedArray(width*height*4);
      for(let y=0;y<height;y++)for(let x=0;x<width;x++)data[(y*width+x)*4+3]=alphaSample(source,x,y,width,height);
      return {data};
    }};
  });
  vi.spyOn(HTMLCanvasElement.prototype,'toDataURL').mockReturnValue('data:image/png;base64,b3V0bGluZQ==');
  host=document.createElement('div');document.body.append(host);
  content=document.createElement('div');host.append(content);
  content.innerHTML='<div class="story-page-illustrations"><img src="/scene.webp"></div><div class="story-page-reading" data-reading-part="0"><span class="story-read-word" data-story-word="0">الكرة</span> <span class="story-read-word" data-story-word="1">القطة</span></div>';
  content.getBoundingClientRect=()=>box(0,0,500,400);
  content.querySelector('.story-page-reading').getBoundingClientRect=()=>box(0,200,500,200);
  const image=content.querySelector('img');image.getBoundingClientRect=()=>box(0,0,500,200);
  Object.defineProperties(image,{naturalWidth:{value:1000},naturalHeight:{value:800},complete:{value:true}});
  decorateStoryImageVocabulary(content,config);
  content.querySelectorAll('button').forEach((button,index)=>{button.getBoundingClientRect=()=>box(100+index*120,240,80,40);});
  const container=document.createElement('div');host.append(container);root=createRoot(container);contentRef={current:content};
});
afterEach(()=>{act(()=>root.unmount());host.remove();vi.restoreAllMocks();vi.useRealTimers();delete globalThis.IS_REACT_ACT_ENVIRONMENT;});
const mount=props=>act(()=>root.render(<StoryImageVocabulary contentRef={contentRef} config={config} {...props}/>));
const click=id=>act(()=>content.querySelector(`[data-story-image-word="${id}"]`).click());
const liftConfig = changes => ({...config,highlightEnabled:false,liftEnabled:true,liftSceneUrl:'/clean-scene.webp',
  liftMotionEnabled:true,liftLabelEnabled:true,imageClickEnabled:true,
  items:config.items.map(entry=>({...entry,liftEnabled:true,liftImageUrl:`/${entry.id}-only.webp`,liftOriginX:entry.x,liftOriginY:60})),...changes});
const loaded = (image,width=1000,height=800) => {
  Object.defineProperties(image,{naturalWidth:{configurable:true,value:width},naturalHeight:{configurable:true,value:height},complete:{configurable:true,value:true}});
  image.dispatchEvent(new Event('load'));
};
const loadLift = () => act(()=>host.querySelectorAll('[data-story-lift-source]').forEach(image=>loaded(image)));
const clickImage=id=>act(()=>host.querySelector(`[data-story-lift-hit="${id}"]`).click());
const clickPaint=(x,y)=>act(()=>host.querySelector('[data-story-image-lift]').dispatchEvent(new MouseEvent('click',{bubbles:true,detail:1,clientX:x,clientY:y})));
const spriteBoxes=(rect=box(0,0,500,400))=>host.querySelectorAll('[data-story-lift-sprite]').forEach(image=>{image.getBoundingClientRect=()=>rect;});

describe('التفاعل داخل صفحة القصة دون نافذة',()=>{
  it('يحدد الشيء الحقيقي ويعيد الاسم في كل ضغطة ويوقف السرد قبلها',()=>{
    const interact=vi.fn(); mount({onInteract:interact});
    click('ball');click('ball');click('cat');
    expect(audio.play.mock.calls.map(([word])=>word.id)).toEqual(['ball','ball','cat']);
    expect(interact).toHaveBeenCalledTimes(3);
    const ring=host.querySelector('[data-story-image-ring]');
    expect(ring.style.left).toBe('325px');expect(ring.style.top).toBe('100px');
    expect(ring.style.width).toBe('50px');expect(ring.style.height).toBe('40px');
    expect(host.querySelector('dialog')).toBe(null);
    act(()=>vi.advanceTimersByTime(2201));
    expect(host.querySelector('[data-story-image-ring]')).toBe(null);
  });
  it('لا يجعل انتهاء مؤقت الكرة يمحو تحديد القطة الأحدث',()=>{
    mount();click('ball');act(()=>vi.advanceTimersByTime(1200));click('cat');
    act(()=>vi.advanceTimersByTime(1100));
    expect(host.querySelector('[data-story-image-ring]')).not.toBe(null);
    act(()=>vi.advanceTimersByTime(1101));
    expect(host.querySelector('[data-story-image-ring]')).toBe(null);
  });
  it('يسجل إيقاف الصوت ويوقفه عند مغادرة مقطع القراءة',async()=>{
    const register=vi.fn();mount({onAudioStop:register});click('ball');
    expect(register).toHaveBeenCalledWith(audio.stop);
    await act(async()=>{content.querySelector('.story-page-reading').dataset.readingPart='1';await Promise.resolve();});
    expect(audio.stop).toHaveBeenCalled();expect(host.querySelector('[data-story-image-ring]')).toBe(null);
    act(()=>root.render(<StoryImageVocabulary contentRef={contentRef} config={config} active={false} onAudioStop={register}/>));
    expect(host.querySelector('[data-story-image-vocabulary]')).toBe(null);
  });
  it('يبقي تحديد الصورة مستقلاً عن تعطيل الصوت وعن تعطيل الحلقة',()=>{
    mount({sound:false,config:{...config,highlightEnabled:false}});click('ball');
    expect(host.querySelector('[data-story-image-ring]')).toBe(null);
    expect(content.querySelector('[data-story-image-word="ball"]').getAttribute('aria-pressed')).toBe('true');
  });
  it('لا يتفاعل مع كلمة خارج مقطع القراءة المرئي',()=>{
    content.querySelector('[data-story-image-word="cat"]').getBoundingClientRect=()=>box(1000,240,80,40);
    mount();click('cat');expect(audio.play).not.toHaveBeenCalled();
    expect(host.querySelector('[data-story-image-ring]')).toBe(null);
  });
  it('يعرض تعذر الصوت بدل فشل صامت',()=>{
    audio.failed=true;mount();
    expect(host.querySelector('[role="status"]').textContent).toContain('المس الكلمة');
  });
});

describe('إرشاد اليد مرة واحدة',()=>{
  it('يحدد الكرة بعد التماس فقط، ويلغي الوصول القديم عند لمس القطة',async()=>{
    const proto=HTMLImageElement.prototype;
    const complete=Object.getOwnPropertyDescriptor(proto,'complete'),natural=Object.getOwnPropertyDescriptor(proto,'naturalWidth');
    Object.defineProperty(proto,'complete',{configurable:true,get:()=>true});
    Object.defineProperty(proto,'naturalWidth',{configurable:true,get:()=>144});
    let arrive;
    const cancel=vi.fn();
    const animate=Element.prototype.animate;
    Element.prototype.animate=vi.fn(()=>({cancel,finished:new Promise(resolve=>{arrive=resolve;})}));
    try {
      const seen=new Set();mount({config:{...config,handEnabled:true},seen});
      expect(host.querySelector('[data-story-image-ring]')).toBe(null);
      act(()=>vi.advanceTimersByTime(31));
      expect(Element.prototype.animate).toHaveBeenCalled();
      expect(seen.has('story-image-vocabulary-hand')).toBe(true);
      click('cat');expect(cancel).toHaveBeenCalled();
      await act(async()=>{arrive();await Promise.resolve();});
      expect(host.querySelector('[data-story-image-ring]').style.left).toBe('325px');
      expect(audio.play).toHaveBeenCalledTimes(1);
    } finally {
      Object.defineProperty(proto,'complete',complete);Object.defineProperty(proto,'naturalWidth',natural);Element.prototype.animate=animate;
    }
  });
  it('يلغي حركة اليد القديمة عند التدوير دون إعادة التلميح',async()=>{
    const proto=HTMLImageElement.prototype;
    const complete=Object.getOwnPropertyDescriptor(proto,'complete'),natural=Object.getOwnPropertyDescriptor(proto,'naturalWidth');
    Object.defineProperty(proto,'complete',{configurable:true,get:()=>true});
    Object.defineProperty(proto,'naturalWidth',{configurable:true,get:()=>144});
    let arrive;
    const cancel=vi.fn();
    const animate=Element.prototype.animate;
    Element.prototype.animate=vi.fn(()=>({cancel,finished:new Promise(resolve=>{arrive=resolve;})}));
    try {
      const seen=new Set();mount({config:{...config,handEnabled:true},seen});
      act(()=>vi.advanceTimersByTime(31));
      act(()=>window.dispatchEvent(new Event('resize')));
      expect(cancel).toHaveBeenCalled();
      expect(host.querySelector('.story-image-vocabulary-hand').style.visibility).toBe('hidden');
      await act(async()=>{arrive();await Promise.resolve();});
      act(()=>vi.advanceTimersByTime(1500));
      expect(host.querySelector('[data-story-image-ring]')).toBe(null);
      expect(Element.prototype.animate).toHaveBeenCalledTimes(1);
      expect(seen.has('story-image-vocabulary-hand')).toBe(true);
    } finally {
      Object.defineProperty(proto,'complete',complete);Object.defineProperty(proto,'naturalWidth',natural);Element.prototype.animate=animate;
    }
  });
});

describe('تكبير العنصر المنفصل داخل الصورة',()=>{
  it('يبقي التعرف الدقيق متاحًا على الصورة الأصلية إذا تأخرت قصاصات الحركة أو فشلت',()=>{
    const configured=liftConfig();
    configured.items.push({...item('grass','عُشْبٌ',50),recognitionOnly:true,
      hitRegions:[{points:[[0,65],[100,65],[100,100],[0,100]],holes:[]}]});
    mount({config:configured});
    const original=content.querySelector('img'),scene=host.querySelector('[data-story-image-lift]');
    scene.getBoundingClientRect=()=>box(125,0,250,200);
    expect(scene.dataset.storyRegionReady).toBe('true');expect(scene.dataset.storyLiftReady).toBe('false');
    expect(original.style.visibility).toBe('');
    expect(host.querySelector('.story-image-lift-background').style.visibility).toBe('hidden');
    clickPaint(150,180);expect(audio.play).toHaveBeenLastCalledWith(expect.objectContaining({id:'grass'}));
    expect(host.querySelector('[data-story-lift-hit="cat"]')).toBe(null);
    act(()=>host.querySelector('[data-story-lift-source]').dispatchEvent(new Event('error')));
    clickPaint(350,180);expect(audio.play).toHaveBeenCalledTimes(2);
    expect(scene.dataset.storyRegionReady).toBe('true');expect(original.style.visibility).toBe('');
  });

  it('يتعرف على كامل العشب والشجرة عبر الأشكال الدقيقة دون تحريك قصاصة عشب أو إضافة نسخة من الرسم',()=>{
    vi.spyOn(HTMLElement.prototype,'offsetHeight','get').mockImplementation(function(){return this.hasAttribute('data-story-lift-label') ? 36 : 0;});
    vi.spyOn(HTMLElement.prototype,'offsetWidth','get').mockImplementation(function(){return this.hasAttribute('data-story-lift-label') ? 70 : 0;});
    const configured=liftConfig({liftForegroundUrl:'/foreground.webp'});
    configured.items.push({...item('grass','عُشْبٌ',50),y:82,width:100,height:35,liftImageUrl:'/grass-tuft.webp',recognitionOnly:true,
      hitPriority:0,hitRegions:[{points:[[0,65],[100,65],[100,100],[0,100]],holes:[[[40,70],[60,70],[60,100],[40,100]]]}]});
    configured.items.push({...item('tree','شَجَرَةٌ',15),y:30,width:30,height:60,recognitionOnly:true,liftOutlineEnabled:true,
      hitPriority:3,hitRegions:[{points:[[0,0],[30,0],[30,60],[0,60]],holes:[]}]});
    mount({config:configured,locked:true});loadLift();
    const scene=host.querySelector('[data-story-image-lift]');scene.getBoundingClientRect=()=>box(125,0,250,200);spriteBoxes(box(125,0,250,200));
    clickPaint(150,180);clickImage('tree');expect(audio.play).not.toHaveBeenCalled();
    mount({config:configured,locked:false});
    clickPaint(150,180);clickPaint(350,180);
    expect(audio.play.mock.calls.map(([word])=>word.id)).toEqual(['grass','grass']);
    expect(scene.dataset.storyLiftSelected).toBe('grass');
    expect(host.querySelector('[data-story-lift-object="grass"]').classList.contains('is-active')).toBe(false);
    expect(host.querySelectorAll('[data-story-lift-object="grass"]')).toHaveLength(1);
    clickPaint(250,180);expect(audio.play).toHaveBeenCalledTimes(2);
    clickPaint(150,30);
    expect(audio.play).toHaveBeenLastCalledWith(expect.objectContaining({id:'tree'}));
    expect(scene.dataset.storyLiftSelected).toBe('tree');
    expect(host.querySelector('[data-story-lift-object="tree"]')).toBe(null);
    const outline=host.querySelector('[data-story-lift-outline="tree"]');
    expect(outline.style.visibility).toBe('visible');expect(outline.classList.contains('is-active')).toBe(false);
    const label=host.querySelector('[data-story-lift-label]');
    expect(label.textContent).toBe('شَجَرَةٌ');expect(label.style.visibility).toBe('visible');
    const line=host.querySelector('[data-story-lift-arrow-line]');expect(line).not.toBe(null);
    expect(Number(line.getAttribute('x2'))).toBeGreaterThanOrEqual(125);
    expect(Number(line.getAttribute('x2'))).toBeLessThan(200);
    expect(Number(line.getAttribute('y2'))).toBeLessThan(120);
    expect(host.querySelector('[data-story-image-ring]')).toBe(null);
    mount({config:configured,locked:true});clickPaint(150,30);clickImage('grass');
    expect(audio.play).toHaveBeenCalledTimes(3);expect(host.querySelector('[data-story-lift-label]')).toBe(null);
  });

  it('يعطل لمس الشكل الكامل وحده ويحفظ استقلال الصوت والاسم والسهم وبيانات الأشكال',()=>{
    const configured=liftConfig({liftLabelEnabled:false,liftArrowEnabled:false});
    const regions=[{points:[[0,65],[100,65],[100,100],[0,100]],holes:[]}];
    configured.items.push({...item('grass','عُشْبٌ',50),recognitionOnly:true,hitRegions:regions,hitRegionsEnabled:false});
    mount({config:configured});loadLift();
    const scene=host.querySelector('[data-story-image-lift]');scene.getBoundingClientRect=()=>box(0,0,500,400);spriteBoxes();
    expect(host.querySelector('[data-story-lift-hit="grass"]')).toBe(null);
    clickPaint(20,350);expect(audio.play).not.toHaveBeenCalled();
    const enabled={...configured,items:configured.items.map(entry=>({...entry,hitRegionsEnabled:true}))};
    mount({config:enabled,sound:false});clickPaint(20,350);
    expect(scene.dataset.storyLiftSelected).toBe('grass');
    expect(host.querySelector('[data-story-lift-label],[data-story-lift-arrow]')).toBe(null);
    expect(configured.items.at(-1).hitRegions).toEqual(regions);
    expect(configured.items.at(-1).hitRegionsEnabled).toBe(false);
  });

  it('يبقي المشهد مركبًا أثناء قفل القراءة ويمنع لمس الصورة والكلمة ولوحة المفاتيح واليد إلى أن يفتح القفل',()=>{
    const configured=liftConfig({handEnabled:true}),seen=new Set(),interact=vi.fn();
    mount({config:configured,locked:true,seen,onInteract:interact});loadLift();spriteBoxes();
    const scene=host.querySelector('[data-story-image-lift]');
    expect(scene.dataset.storyImageLiftReady).toBe('true');
    expect(scene.style.visibility).toBe('visible');expect(scene.style.pointerEvents).toBe('none');
    expect(content.querySelector('img').style.visibility).toBe('hidden');
    expect(host.querySelector('[data-story-lift-hit="cat"]').disabled).toBe(true);
    click('ball');clickImage('cat');clickPaint(250,200);
    expect(audio.play).not.toHaveBeenCalled();expect(interact).not.toHaveBeenCalled();
    expect(host.querySelector('[data-story-lift-label],[data-story-lift-arrow],[data-story-image-ring]')).toBe(null);
    expect(host.querySelector('.story-image-vocabulary-hand')).toBe(null);
    expect(seen.has('story-image-vocabulary-hand')).toBe(false);
    mount({config:configured,locked:false,seen,onInteract:interact});
    expect(host.querySelector('[data-story-image-lift]')).toBe(scene);
    expect(scene.style.pointerEvents).toBe('auto');
    expect(host.querySelector('[data-story-lift-hit="cat"]').disabled).toBe(false);
    clickImage('cat');expect(audio.play).toHaveBeenCalledTimes(1);expect(interact).toHaveBeenCalledTimes(1);
    expect(scene.dataset.storyLiftSelected).toBe('cat');
  });

  it('يعيد القفل فور إعادة القراءة فيخفي الاسم والسهم ويوقف الصوت ويحفظ تركيب الصورة',()=>{
    const configured=liftConfig();mount({config:configured});loadLift();spriteBoxes();clickImage('cat');
    const scene=host.querySelector('[data-story-image-lift]'),sprite=host.querySelector('[data-story-lift-object="cat"]');
    expect(sprite.classList.contains('is-active')).toBe(true);
    audio.stop.mockClear();mount({config:configured,locked:true});
    expect(audio.stop).toHaveBeenCalled();expect(host.querySelector('[data-story-image-lift]')).toBe(scene);
    expect(sprite.classList.contains('is-active')).toBe(false);
    expect(host.querySelector('[data-story-lift-label],[data-story-lift-arrow]')).toBe(null);
    expect(content.querySelector('[data-story-image-word="cat"]').getAttribute('aria-pressed')).toBe('false');
    clickImage('cat');click('cat');expect(audio.play).toHaveBeenCalledTimes(1);
    mount({config:configured,locked:false});clickImage('cat');expect(audio.play).toHaveBeenCalledTimes(2);
  });

  it('يبقي الصورة الأصلية إلى أن تجهز الخلفية وكل العناصر، ويعرض كل عنصر مرة واحدة',()=>{
    mount({config:liftConfig()});
    const original=content.querySelector('img');
    expect(original.style.visibility).toBe('');
    expect(host.querySelector('[data-story-image-lift]').dataset.storyImageLiftReady).toBe('false');
    const images=host.querySelectorAll('[data-story-lift-source]');
    act(()=>{loaded(images[0]);loaded(images[1]);});
    expect(original.style.visibility).toBe('');
    expect(host.querySelector('[data-story-lift-hit]')).toBe(null);
    act(()=>loaded(images[2]));
    const scene=host.querySelector('[data-story-image-lift]');
    expect(scene.dataset.storyImageLiftReady).toBe('true');
    expect(scene.style.visibility).toBe('visible');
    expect(original.style.visibility).toBe('hidden');
    expect(host.querySelectorAll('[data-story-lift-object="ball"]')).toHaveLength(1);
    expect(host.querySelectorAll('[data-story-lift-object="cat"]')).toHaveLength(1);
    expect(host.querySelector('[data-story-lift-object="cat"]').getAttribute('src')).toBe('/cat-only.webp');
    expect(host.querySelector('svg,clipPath')).toBe(null);
  });

  it('يحرّك القطة وحدها في الضغط المتكرر ويعيد الصوت نفسه دون نسخة كرة أخرى',()=>{
    const interact=vi.fn();mount({config:liftConfig(),onInteract:interact});loadLift();
    const ball=host.querySelector('[data-story-lift-object="ball"]');
    const cat=host.querySelector('[data-story-lift-object="cat"]');
    const initialBall=ball.outerHTML;
    clickImage('cat');clickImage('cat');
    expect(ball.outerHTML).toBe(initialBall);
    expect(cat.classList.contains('is-active')).toBe(true);
    expect(host.querySelector('[data-story-lift-label]').textContent).toBe('القطة');
    expect(host.querySelector('[data-story-image-ring]')).toBe(null);
    expect(audio.play.mock.calls.map(([word])=>word.id)).toEqual(['cat','cat']);
    expect(interact).toHaveBeenCalledTimes(2);
    click('ball');
    expect(cat.classList.contains('is-active')).toBe(false);
    expect(ball.classList.contains('is-active')).toBe(true);
    expect(audio.play.mock.calls.map(([word])=>word.id)).toEqual(['cat','cat','ball']);
    expect(host.querySelectorAll('[data-story-lift-object="ball"]')).toHaveLength(1);
    expect(host.querySelector('dialog')).toBe(null);
  });

  it('يبقي العنصر المعطل في المشهد ويعطّل زره فقط، ويتيح الصوت والاسم دون حركة أو لمس الصورة',()=>{
    const configured=liftConfig({liftMotionEnabled:false,imageClickEnabled:false});
    configured.items[1].enabled=false;
    mount({config:configured});loadLift();
    expect(host.querySelectorAll('[data-story-lift-object]')).toHaveLength(2);
    expect(host.querySelector('[data-story-lift-hit]')).toBe(null);
    click('ball');
    expect(host.querySelector('[data-story-lift-label]').textContent).toBe('الكرة');
    expect(host.querySelector('[data-story-image-vocabulary]').hasAttribute('aria-hidden')).toBe(false);
    expect(host.querySelector('.story-image-lift-sprite.is-active')).toBe(null);
    expect(audio.play).toHaveBeenCalledTimes(1);
  });

  it('يبقي مفردة بلا مجسم قابلة للسماع وعرض الاسم دون تحريك أي عنصر أو رسم دائرة',()=>{
    const configured=liftConfig();
    configured.items.push(item('grass','العشب',40));
    const word=document.createElement('span');word.className='story-read-word';word.dataset.storyWord='2';word.textContent='العشب';
    content.querySelector('.story-page-reading').append(word);decorateStoryImageVocabulary(content,configured);
    content.querySelector('[data-story-image-word="grass"]').getBoundingClientRect=()=>box(340,240,80,40);
    mount({config:configured});loadLift();click('grass');
    expect(host.querySelector('[data-story-lift-label]').textContent).toBe('العشب');
    expect(host.querySelector('.story-image-lift-sprite.is-active')).toBe(null);
    expect(host.querySelector('[data-story-image-ring]')).toBe(null);
    expect(audio.play).toHaveBeenCalledWith(expect.objectContaining({id:'grass'}));
  });

  it('يحافظ على إطار الصورة عند التدوير ويلغي التحديد والصوت عند تغيير مقطع القراءة أو تعطيل الميزة',async()=>{
    const configured=liftConfig();mount({config:configured});loadLift();clickImage('cat');
    content.querySelector('img').getBoundingClientRect=()=>box(50,20,300,400);
    act(()=>window.dispatchEvent(new Event('resize')));
    const scene=host.querySelector('[data-story-image-lift]');
    expect(scene.style.left).toBe('50px');expect(scene.style.top).toBe('100px');
    expect(scene.style.width).toBe('300px');expect(scene.style.height).toBe('240px');
    expect(scene.dataset.storyLiftSelected).toBe('cat');
    await act(async()=>{content.querySelector('.story-page-reading').dataset.readingPart='1';await Promise.resolve();});
    expect(scene.hasAttribute('data-story-lift-selected')).toBe(false);
    expect(audio.stop).toHaveBeenCalled();
    act(()=>root.render(<StoryImageVocabulary contentRef={contentRef} config={{...configured,liftEnabled:false}} />));
    expect(host.querySelector('[data-story-image-lift]')).toBe(null);
    expect(content.querySelector('img').style.visibility).toBe('');
    expect(configured.liftSceneUrl).toBe('/clean-scene.webp');
    expect(configured.items[1].liftImageUrl).toBe('/cat-only.webp');
  });

  it('يرجع للصورة الأصلية إذا أخفق ملف من المشهد ولا يمنع نطق الكلمات',()=>{
    mount({config:liftConfig()});loadLift();
    expect(content.querySelector('img').style.visibility).toBe('hidden');
    act(()=>host.querySelector('[data-story-lift-object="cat"]').dispatchEvent(new Event('error')));
    expect(content.querySelector('img').style.visibility).toBe('');
    expect(host.querySelector('[data-story-image-lift]').dataset.storyImageLiftReady).toBe('false');
    expect(host.querySelector('[data-story-lift-hit]')).toBe(null);
    click('cat');expect(audio.play).toHaveBeenCalledTimes(1);
  });

  it('ينتظر أبعاد الصورة الأصلية ثم يرفض اختلاف نسب الأبعاد دون إخفائها',()=>{
    const oldOriginal=content.querySelector('img');
    const original=oldOriginal.cloneNode();oldOriginal.replaceWith(original);
    original.getBoundingClientRect=()=>box(0,0,500,200);
    mount({config:liftConfig()});loadLift();
    expect(host.querySelector('[data-story-image-lift]').dataset.storyImageLiftReady).toBe('false');
    act(()=>loaded(original,1600,900));
    expect(host.querySelector('[data-story-image-lift]').dataset.storyImageLiftReady).toBe('false');
    expect(original.style.visibility).toBe('');
  });

  it('يبقي إطار التركيز للوحة المفاتيح ويتجنب تركه بعد لمس العنصر',()=>{
    mount({config:liftConfig()});loadLift();
    const button=host.querySelector('[data-story-lift-hit="cat"]');
    const down=new Event('pointerdown',{bubbles:true,cancelable:true});
    act(()=>button.dispatchEvent(down));
    expect(down.defaultPrevented).toBe(true);
    button.focus();expect(document.activeElement).toBe(button);
    act(()=>button.dispatchEvent(new MouseEvent('click',{bubbles:true,detail:1})));
    expect(audio.play).not.toHaveBeenCalled();
    clickImage('cat');expect(audio.play).toHaveBeenCalledTimes(1);
    expect(button.style.right).toBe('10%');
    act(()=>host.querySelector('[data-story-image-lift]').dispatchEvent(new Event('pointerdown',{bubbles:true,cancelable:true})));
    expect(document.activeElement).not.toBe(button);
  });

  it('يختار البكسلات المرئية وحدها ويتجاهل الفراغ بين العناصر',()=>{
    alphaSample=(image,x,y,width,height)=>image.dataset.storyLiftSprite==='ball'
      ? (x<width/2 ? 255 : 0) : (x>width/2 && y<height/2 ? 255 : 0);
    mount({config:liftConfig()});loadLift();spriteBoxes();
    expect(host.querySelector('[data-story-image-lift]').dataset.storyLiftMaskReady).toBe('true');
    clickPaint(125,200);
    expect(audio.play).toHaveBeenLastCalledWith(expect.objectContaining({id:'ball'}));
    clickPaint(400,100);
    expect(audio.play).toHaveBeenLastCalledWith(expect.objectContaining({id:'cat'}));
    clickPaint(450,350);
    expect(audio.play).toHaveBeenCalledTimes(2);
    expect(host.querySelector('[data-story-lift-hit="cat"]').className).toContain('story-image-lift-hit');
  });

  it('يحترم ترتيب الطبقات ويحجب العنصر الخلفي إذا عُطّل العنصر الأمامي',()=>{
    alphaSample=()=>255;
    const configured=liftConfig();
    configured.items[0].liftZ=20;configured.items[1].liftZ=10;
    configured.items[0].enabled=false;
    mount({config:configured});loadLift();spriteBoxes();
    expect([...host.querySelectorAll('[data-story-lift-sprite]')].map(image=>image.dataset.storyLiftSprite)).toEqual(['cat','ball']);
    clickPaint(200,150);
    expect(audio.play).not.toHaveBeenCalled();
    const enabled={...configured,items:configured.items.map(entry=>({...entry,enabled:true}))};
    mount({config:enabled});spriteBoxes();
    clickPaint(200,150);
    expect(audio.play).toHaveBeenLastCalledWith(expect.objectContaining({id:'ball'}));
  });

  it('يكبّر أجزاء القطة معًا بمركز واحد ويترك الكرة ثابتة، ثم يختار الرجل وحدها',()=>{
    const configured=liftConfig();
    configured.items[1]={...configured.items[1],liftScale:1.08,liftOriginX:75,liftOriginY:86};
    configured.items.push({...item('leg','الرجل',70),liftImageUrl:'/leg-only.webp',liftParentId:'cat',liftScale:1.15,liftOriginX:70,liftOriginY:76,liftZ:3});
    mount({config:configured});loadLift();
    const ball=host.querySelector('[data-story-lift-object="ball"]'),before=ball.outerHTML;
    const cat=host.querySelector('[data-story-lift-object="cat"]'),leg=host.querySelector('[data-story-lift-object="leg"]');
    clickImage('cat');
    expect(ball.outerHTML).toBe(before);
    expect(cat.classList.contains('is-active')).toBe(true);expect(leg.classList.contains('is-active')).toBe(true);
    expect(cat.style.transformOrigin).toBe('75% 86%');expect(leg.style.transformOrigin).toBe('75% 86%');
    expect(leg.style.getPropertyValue('--story-lift-scale')).toBe('1.08');
    clickImage('leg');
    expect(cat.classList.contains('is-active')).toBe(false);expect(leg.classList.contains('is-active')).toBe(true);
    expect(leg.style.transformOrigin).toBe('70% 76%');expect(leg.style.getPropertyValue('--story-lift-scale')).toBe('1.15');
    expect(ball.outerHTML).toBe(before);
  });

  it('يتبع مساحة العنصر المكبّرة الحالية ولا يكتفي بمستطيل موضعه القديم',()=>{
    alphaSample=image=>image.dataset.storyLiftSprite==='ball' ? 255 : 0;
    mount({config:liftConfig()});loadLift();spriteBoxes(box(0,0,100,100));
    clickPaint(50,50);
    const ball=host.querySelector('[data-story-lift-object="ball"]');
    ball.getBoundingClientRect=()=>box(-10,-10,120,120);
    clickPaint(105,50);
    expect(audio.play.mock.calls.map(([word])=>word.id)).toEqual(['ball','ball']);
  });

  it('يحتفظ بالأصل عند فشل قناع الشفافية ولا يعود إلى أي دائرة',()=>{
    HTMLCanvasElement.prototype.getContext.mockReturnValue(null);
    mount({config:liftConfig({highlightEnabled:true})});loadLift();
    expect(content.querySelector('img').style.visibility).toBe('');
    expect(host.querySelector('[data-story-image-lift]').dataset.storyImageLiftReady).toBe('false');
    expect(host.querySelector('[data-story-lift-hit]')).toBe(null);
    click('cat');
    expect(audio.play).toHaveBeenCalledWith(expect.objectContaining({id:'cat'}));
    expect(host.querySelector('[data-story-image-ring]')).toBe(null);
  });

  it('يضع المقدمة الثابتة فوق العناصر ويحجب لمس ما وراء الولد، ولا يحركها',()=>{
    const configured=liftConfig({liftForegroundUrl:'/fixed-boy.webp',liftForegroundZ:90});
    mount({config:configured});
    const images=host.querySelectorAll('[data-story-lift-source]');
    act(()=>{loaded(images[0]);loaded(images[1]);loaded(images[2]);});
    expect(content.querySelector('img').style.visibility).toBe('');
    act(()=>loaded(images[3]));spriteBoxes();
    const fixed=host.querySelector('[data-story-lift-static-foreground]');
    expect(fixed.getAttribute('src')).toBe('/fixed-boy.webp');
    expect([...host.querySelectorAll('[data-story-lift-sprite]')].at(-1)).toBe(fixed);
    clickPaint(200,150);expect(audio.play).not.toHaveBeenCalled();
    clickImage('cat');expect(fixed.classList.contains('is-active')).toBe(false);
    mount({config:{...configured,liftForegroundEnabled:false}});
    expect(host.querySelector('[data-story-image-lift]')).toBe(null);
    expect(content.querySelector('img').style.visibility).toBe('');
    expect(configured.liftForegroundUrl).toBe('/fixed-boy.webp');
  });

  it('ينتظر جاهزية لمس المجسم قبل إرشاد اليد ولا يوجّه الطالب إلى النص أثناء التحميل',()=>{
    const seen=new Set();mount({config:liftConfig({handEnabled:true}),seen});
    const hand=host.querySelector('.story-image-vocabulary-hand img');
    act(()=>loaded(hand,144,144));
    expect(seen.has('story-image-vocabulary-hand')).toBe(false);
    expect(host.querySelector('.story-image-vocabulary-hand').style.visibility).toBe('hidden');
    loadLift();
    expect(seen.has('story-image-vocabulary-hand')).toBe(true);
    expect(host.querySelector('.story-image-vocabulary-hint').textContent).toBe('المس العنصر داخل الصورة');
    expect(host.querySelector('[data-story-image-ring]')).toBe(null);
  });

  it('يضع اسم الأم بجانب جسمها دون تغطيته ويوجه السهم إليها لا إلى كأس الماء، ويعيد الحساب عموديًا',()=>{
    vi.spyOn(HTMLElement.prototype,'offsetHeight','get').mockImplementation(function(){return this.hasAttribute('data-story-lift-label') ? 52 : 0;});
    vi.spyOn(HTMLElement.prototype,'offsetWidth','get').mockImplementation(function(){return this.hasAttribute('data-story-lift-label') ? 90 : 0;});
    alphaSample=(image,x,y,width,height)=>{
      const px=x/width,py=y/height,id=image?.dataset.storyLiftSprite;
      const water=px>=.12 && px<.18 && py>=.18 && py<.28;
      if(id==='mother')return px>=.04 && px<.22 && py>=.02 && py<.45 && !water ? 255 : 0;
      if(id==='water')return water ? 255 : 0;
      return px>=.4 && px<.6 && py>=.4 && py<.6 ? 255 : 0;
    };
    const configured=liftConfig();
    configured.items[1]={...configured.items[1],id:'mother',word:'أُمٌّ',x:13,y:23.5,width:18,height:43,liftImageUrl:'/mother-only.webp',liftOriginX:13,liftOriginY:44,liftScale:1.08};
    configured.items.push({...item('water','مَاءٌ',15),liftImageUrl:'/water-only.webp',liftParentId:'mother',liftZ:3});
    mount({config:configured});loadLift();clickImage('mother');
    const label=host.querySelector('[data-story-lift-label]');
    const check=()=>{
      const scene=host.querySelector('[data-story-image-lift]'),x=parseFloat(scene.style.left),y=parseFloat(scene.style.top),width=parseFloat(scene.style.width),height=parseFloat(scene.style.height);
      const left=parseFloat(label.style.left),top=parseFloat(label.style.top);
      const current={left:x+.04*width,top:y+.02*height,right:x+.22*width,bottom:y+.45*height};
      const ex=x+width*.13+(x-(x+width*.13))*1.08,ey=y+height*.44+(y-(y+height*.44))*1.08-2;
      const target={left:Math.min(current.left,ex+.04*width*1.08),top:Math.min(current.top,ey+.02*height*1.08),
        right:Math.max(current.right,ex+.22*width*1.08),bottom:Math.max(current.bottom,ey+.45*height*1.08)};
      const overlap=Math.max(0,Math.min(left+90,target.right)-Math.max(left,target.left))*Math.max(0,Math.min(top+52,target.bottom)-Math.max(top,target.top));
      expect(label.style.visibility).toBe('visible');expect(overlap).toBe(0);
      expect(label.closest('[data-story-image-lift]')).toBe(null);
      const line=host.querySelector('[data-story-lift-arrow-line]');expect(line).not.toBe(null);
      const x1=Number(line.getAttribute('x1')),y1=Number(line.getAttribute('y1')),x2=Number(line.getAttribute('x2')),y2=Number(line.getAttribute('y2'));
      expect(Math.min(Math.abs(x1-left),Math.abs(x1-left-90),Math.abs(y1-top),Math.abs(y1-top-52))).toBeLessThan(1e-6);
      const px=(x2-x)/width,py=(y2-y)/height;
      const mx=Math.floor(px*512),my=Math.floor(py*410);
      expect(alphaSample({dataset:{storyLiftSprite:'mother'}},mx,my,512,410)).toBe(255);
      expect(alphaSample({dataset:{storyLiftSprite:'water'}},mx,my,512,410)).toBe(0);
      const cx=x+.13*width,cy=y+.235*height;
      expect(Math.hypot(x2-cx,y2-cy)).toBeLessThan(Math.hypot(x1-cx,y1-cy));
      expect(host.querySelector('[data-story-image-ring]')).toBe(null);
    };
    check();
    content.getBoundingClientRect=()=>box(0,0,220,500);
    content.querySelector('img').getBoundingClientRect=()=>box(0,20,220,176);
    content.querySelector('.story-page-reading').getBoundingClientRect=()=>box(0,260,220,240);
    act(()=>window.dispatchEvent(new Event('resize')));check();
    expect(label.textContent).toBe('أُمٌّ');
  });

  it('يبقي الاسم والسهم مستقلين في الإعدادات ولا يرسم سهمًا حين يُخفى الاسم',()=>{
    const configured=liftConfig({liftArrowEnabled:false});
    mount({config:configured});loadLift();clickImage('cat');
    expect(host.querySelector('[data-story-lift-label]').style.visibility).toBe('visible');
    expect(host.querySelector('[data-story-lift-arrow]')).toBe(null);
    const withoutLabel={...configured,liftArrowEnabled:true,liftLabelEnabled:false};
    mount({config:withoutLabel});clickImage('cat');
    expect(host.querySelector('[data-story-lift-label]')).toBe(null);
    expect(host.querySelector('[data-story-lift-arrow]')).toBe(null);
    expect(host.querySelector('[data-story-lift-object="cat"]').classList.contains('is-active')).toBe(true);
    expect(withoutLabel.liftArrowEnabled).toBe(true);
  });

  it('يلون حدود العنصر الحقيقية فقط ويحتفظ بالمقدمة والحركة وقفل القراءة',()=>{
    const configured=liftConfig({liftForegroundUrl:'/fixed-boy.webp',liftForegroundZ:90});
    configured.items[0]={...configured.items[0],liftOutlineEnabled:true,liftOutlineColor:'#2F8B57'};
    const sample=alphaSample;
    alphaSample=(image,...args)=>image?.dataset.storyLiftSprite==='@foreground' ? 0 : sample(image,...args);
    mount({config:configured});loadLift();
    const prepared=host.querySelector('[data-story-lift-outline-layer="ball"]');
    expect(prepared.style.visibility).toBe('hidden');
    expect(host.querySelector('[data-story-lift-outline]')).toBe(null);
    const encoded=HTMLCanvasElement.prototype.toDataURL.mock.calls.length;
    clickImage('ball');
    const outline=host.querySelector('[data-story-lift-outline="ball"]');
    const ball=host.querySelector('[data-story-lift-sprite="ball"]');
    expect(outline).toBe(prepared);expect(outline.style.visibility).toBe('visible');
    expect(outline.getAttribute('src')).toMatch(/^data:image\/png;base64,\S+/);
    const pixels=outlinePixels[0].data;
    expect(pixels.some((value,index)=>index%4===3 && value>200)).toBe(true);
    expect(pixels.some((value,index)=>index%4===3 && value>0 && value<50)).toBe(true);
    expect(outline.classList.contains('is-active')).toBe(true);
    expect(outline.style.transformOrigin).toBe(ball.style.transformOrigin);
    expect(outline.style.getPropertyValue('--story-lift-scale')).toBe(ball.style.getPropertyValue('--story-lift-scale'));
    expect(outline.previousElementSibling).toBe(ball);
    const fixed=host.querySelector('[data-story-lift-static-foreground]');
    expect(outline.compareDocumentPosition(fixed)&Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
    expect(host.querySelectorAll('[data-story-lift-sprite="ball"]')).toHaveLength(1);
    expect(host.querySelector('[data-story-lift-label]').style.color).toBe('rgb(47, 139, 87)');
    expect(host.querySelector('[data-story-lift-arrow-line]').getAttribute('stroke')).toBe('#2F8B57');
    expect(host.querySelector('[data-story-image-ring]')).toBe(null);
    clickImage('ball');expect(HTMLCanvasElement.prototype.toDataURL).toHaveBeenCalledTimes(encoded);
    clickImage('cat');expect(prepared.style.visibility).toBe('hidden');
    expect(host.querySelector('[data-story-lift-outline]')).toBe(null);
    mount({config:configured,locked:true});
    expect(host.querySelector('[data-story-lift-outline-layer]')).toBe(null);
    expect(host.querySelector('[data-story-lift-arrow]')).toBe(null);
  });

  it('يوجه سهم الكلمة إلى النقطة المحددة في جسم العنصر ويحفظ تعطيل الحدود مستقلاً',()=>{
    const configured=liftConfig();
    configured.items[0]={...configured.items[0],liftOutlineEnabled:true,liftOutlineColor:'#326AA6',liftArrowAnchorX:50,liftArrowAnchorY:45};
    mount({config:configured});loadLift();clickImage('ball');
    const scene=host.querySelector('[data-story-image-lift]'),line=host.querySelector('[data-story-lift-arrow-line]');
    const x=parseFloat(scene.style.left)+parseFloat(scene.style.width)*.5;
    const y=parseFloat(scene.style.top)+parseFloat(scene.style.height)*.45;
    expect(Number(line.getAttribute('x2'))).toBeCloseTo(x,0);
    expect(Number(line.getAttribute('y2'))).toBeCloseTo(y,0);
    const disabled={...configured,items:configured.items.map(entry=>({...entry,liftOutlineEnabled:false}))};
    mount({config:disabled});clickImage('ball');
    expect(host.querySelector('[data-story-lift-outline-layer]')).toBe(null);
    expect(host.querySelector('[data-story-lift-arrow-line]')).not.toBe(null);
    expect(host.querySelector('[data-story-lift-label]').textContent).toBe('الكرة');
    expect(host.querySelector('[data-story-lift-object="ball"]').classList.contains('is-active')).toBe(true);
  });
});
