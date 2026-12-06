// @vitest-environment jsdom
import React,{act} from 'react';
import {createRoot} from 'react-dom/client';
import {afterEach,beforeEach,describe,expect,it,vi} from 'vitest';
import StorySceneLayers from './StorySceneLayers';
import {normalizeStoryScene} from '../lib/story-scene';

const audio=vi.hoisted(()=>({play:vi.fn(),stop:vi.fn(),failed:false,playingId:null,options:[]}));
vi.mock('../lib/use-story-word-audio',()=>({useStoryWordAudio:options=>{audio.options.push(options);return audio;}}));
const box=(left,top,width,height)=>({left,top,width,height,right:left+width,bottom:top+height});
const config=normalizeStoryScene({enabled:true,backgroundUrl:'/base.webp',items:[{id:'rabbit',word:'أَرْنَبٌ',imageUrl:'/rabbit.webp',audioUrl:'/rabbit.mp3',x:51,y:37,width:35,height:35}]});
let host,root,content,contentRef;
beforeEach(()=>{
  vi.clearAllMocks();audio.options=[];audio.failed=false;audio.playingId=null;globalThis.IS_REACT_ACT_ENVIRONMENT=true;
  host=document.createElement('div');host.className='sfb-fullscreen';document.body.append(host);
  Object.defineProperties(host,{clientWidth:{value:800},clientHeight:{value:600}});
  content=document.createElement('div');host.append(content);
  content.innerHTML='<div class="story-page-illustrations"><img src="/original.webp" style="visibility:collapse"></div>';
  const image=content.querySelector('img');Object.defineProperties(image,{naturalWidth:{value:1000},naturalHeight:{value:1000}});
  image.getBoundingClientRect=()=>box(400,0,400,400);
  vi.spyOn(HTMLElement.prototype,'getBoundingClientRect').mockImplementation(function(){return this.classList.contains('story-scene-object')?box(600,200,140,140):box(0,0,800,600);});
  vi.spyOn(HTMLCanvasElement.prototype,'getContext').mockReturnValue({drawImage(){},getImageData(){return{data:new Uint8ClampedArray([0,0,0,255])};}});
  vi.spyOn(HTMLImageElement.prototype,'naturalWidth','get').mockReturnValue(1);vi.spyOn(HTMLImageElement.prototype,'naturalHeight','get').mockReturnValue(1);
  const mount=document.createElement('div');host.append(mount);root=createRoot(mount);contentRef={current:content};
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
