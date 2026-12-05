// @vitest-environment jsdom
import React, { act } from 'react';
import { createRoot } from 'react-dom/client';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import StoryImageVocabulary from './StoryImageVocabulary';
import { decorateStoryImageVocabulary } from '../lib/story-image-vocabulary';

const audio = vi.hoisted(()=>({play:vi.fn(),stop:vi.fn(),failed:false,playingId:null}));
vi.mock('../lib/use-story-word-audio',()=>({useStoryWordAudio:()=>audio}));
const box = (left,top,width,height)=>({left,top,width,height,right:left+width,bottom:top+height});
const item=(id,word,x)=>({id,word,enabled:true,forms:[word],x,y:50,width:20,height:20,audioEnabled:true,audioUrl:`/${id}.mp3`});
const config={enabled:true,handEnabled:false,highlightEnabled:true,audioEnabled:true,handImageUrl:'/hand.webp',items:[item('ball','الكرة',50),item('cat','القطة',80)]};
let host,root,content,contentRef;
beforeEach(()=>{
  vi.useFakeTimers(); vi.clearAllMocks(); audio.failed=false;
  globalThis.IS_REACT_ACT_ENVIRONMENT=true;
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
afterEach(()=>{act(()=>root.unmount());host.remove();vi.useRealTimers();delete globalThis.IS_REACT_ACT_ENVIRONMENT;});
const mount=props=>act(()=>root.render(<StoryImageVocabulary contentRef={contentRef} config={config} {...props}/>));
const click=id=>act(()=>content.querySelector(`[data-story-image-word="${id}"]`).click());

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
