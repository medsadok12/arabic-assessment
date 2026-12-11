// @vitest-environment jsdom
import React,{act} from 'react';
import {createRoot} from 'react-dom/client';
import {afterEach,beforeEach,describe,expect,it,vi} from 'vitest';
import StoryFlipBook from './StoryFlipBook';
import {htmlToText} from '../lib/html-text';

vi.mock('react-pageflip',()=>({default:()=>{throw new Error('Quiet stories must keep one page');}}));
vi.mock('next/navigation',()=>({useRouter:()=>({push:vi.fn(),replace:vi.fn()})}));

const pictures=['https://media.test/cold-garden.webp','https://media.test/next-garden.webp'];
const audio=['https://media.test/cold-garden.mp3','https://media.test/next-garden.mp3'];
const pages=[
  `<div><img src="${pictures[0]}"><p>كَانَتْ تَسْقِيهَا كُلَّ صَبَاحٍ.</p></div>`,
  `<div><img src="${pictures[1]}"><p>ظَهَرَتْ زَهْرَةٌ جَمِيلَةٌ.</p></div>`,
];
let host,root,loaded,failed,decodes,plays,mediaPlay,saved,hidden;
const key=image=>new URL(image.getAttribute('src')||'',document.baseURI).href;
function deferred(){let resolve,reject;const promise=new Promise((a,b)=>{resolve=a;reject=b;});return {promise,resolve,reject};}
function decodeFor(source){if(!decodes.has(source))decodes.set(source,deferred());return decodes.get(source);}
function property(object,name,descriptor){saved.push([object,name,Object.getOwnPropertyDescriptor(object,name)]);Object.defineProperty(object,name,{configurable:true,...descriptor});}
const frame=()=>host.querySelector('[data-story-page]');
const sheet=()=>host.querySelector('.sfb-quiet-sheet');
const start=()=>host.querySelector('[data-story-start]');
const button=label=>[...host.querySelectorAll('button')].find(node=>node.textContent.trim()===label);
const picture=()=>sheet()?.querySelector('.story-page-illustrations img');
async function render(extra={}){await act(async()=>root.render(<StoryFlipBook pages={pages} pageAudio={audio} storyId="visual-readiness" mode="quiet" immersive isTeacher backHref="/library" {...extra}/>));}
async function load(source,{decode=true}={}){
  await act(async()=>{
    loaded.add(source);failed.delete(source);
    for(const image of host.querySelectorAll('img'))if(key(image)===source)image.dispatchEvent(new Event('load'));
    if(decode)decodeFor(source).resolve();
  });
}
async function begin(){await act(async()=>start().click());}

beforeEach(()=>{
  globalThis.IS_REACT_ACT_ENVIRONMENT=true;localStorage.clear();
  loaded=new Set();failed=new Set();decodes=new Map();plays=[];saved=[];hidden=false;
  property(HTMLImageElement.prototype,'complete',{get(){return loaded.has(key(this))||failed.has(key(this));}});
  property(HTMLImageElement.prototype,'naturalWidth',{get(){return loaded.has(key(this))?800:0;}});
  property(HTMLImageElement.prototype,'naturalHeight',{get(){return loaded.has(key(this))?480:0;}});
  property(HTMLImageElement.prototype,'decode',{value:function(){return decodeFor(key(this)).promise;}});
  property(HTMLElement.prototype,'clientWidth',{get(){return 600;}});
  property(HTMLElement.prototype,'clientHeight',{get(){return 740;}});
  property(HTMLElement.prototype,'offsetWidth',{get(){return this.matches('.story-read-word')?70:600;}});
  property(HTMLElement.prototype,'offsetHeight',{get(){return this.matches('.story-read-word')?30:740;}});
  property(document,'hidden',{get:()=>hidden});
  vi.stubGlobal('ResizeObserver',class{observe(){}disconnect(){}});
  vi.stubGlobal('requestAnimationFrame',()=>1);vi.stubGlobal('cancelAnimationFrame',()=>{});
  vi.stubGlobal('fetch',vi.fn(async source=>{
    const index=Number(new URL(source,'https://site.test').searchParams.get('page')||0);
    return {ok:true,headers:new Headers({'content-type':'application/json'}),json:async()=>({enabled:true,source:audio[index],text:htmlToText(pages[index]),timings:[{index:0,start:.1,end:.4},{index:1,start:.4,end:.8},{index:2,start:.8,end:1.2},{index:3,start:1.2,end:1.6}]})};
  }));
  mediaPlay=vi.spyOn(HTMLMediaElement.prototype,'play').mockImplementation(function(){
    plays.push(this.getAttribute('src'));Object.defineProperties(this,{paused:{configurable:true,value:false},ended:{configurable:true,value:false}});
    this.dispatchEvent(new Event('play'));this.dispatchEvent(new Event('playing'));return Promise.resolve();
  });
  vi.spyOn(HTMLMediaElement.prototype,'pause').mockImplementation(function(){Object.defineProperty(this,'paused',{configurable:true,value:true});this.dispatchEvent(new Event('pause'));});
  vi.spyOn(HTMLMediaElement.prototype,'load').mockImplementation(function(){this.currentTime=0;});
  host=document.createElement('div');document.body.append(host);root=createRoot(host);
});
afterEach(async()=>{
  await act(async()=>root.unmount());host.remove();vi.restoreAllMocks();vi.unstubAllGlobals();
  for(const [object,name,descriptor] of saved.reverse()){if(descriptor)Object.defineProperty(object,name,descriptor);else delete object[name];}
  delete globalThis.IS_REACT_ACT_ENVIRONMENT;
});

describe('atomic scene and reading in the real quiet story reader',()=>{
  it('keeps cold ordinary-page text hidden and speech locked until the actual image has loaded AND decoded',async()=>{
    await render();
    expect(frame().dataset.storyPageVisual).toBe('loading');expect(sheet().style.opacity).toBe('0');expect(start().disabled).toBe(true);
    expect(picture().getAttribute('src')).toBe(pictures[0]);expect(sheet().textContent).toContain('تَسْقِيهَا');expect(mediaPlay).not.toHaveBeenCalled();
    await load(pictures[0],{decode:false});
    expect(frame().dataset.storyPageVisual).toBe('loading');expect(sheet().style.opacity).toBe('0');expect(start().disabled).toBe(true);expect(mediaPlay).not.toHaveBeenCalled();
    await act(async()=>decodeFor(pictures[0]).resolve());
    expect(frame().dataset.storyPageVisual).toBe('ready');expect(sheet().style.opacity).toBe('1');expect(start().disabled).toBe(false);
    await begin();expect(plays).toEqual([audio[0]]);
  });

  it('does not reveal or narrate the next page before its scene decodes, then uses the same authorized audio element',async()=>{
    await render();await load(pictures[0]);await begin();
    const element=host.querySelector('audio');
    await act(async()=>button('التالي').click());
    expect(frame().dataset.storyPage).toBe('1');expect(sheet().style.opacity).toBe('0');expect(sheet().textContent).toContain('زَهْرَةٌ');expect(plays).toEqual([audio[0]]);
    await load(pictures[1],{decode:false});expect(sheet().style.opacity).toBe('0');expect(plays).toEqual([audio[0]]);
    await act(async()=>decodeFor(pictures[1]).resolve());
    expect(sheet().style.opacity).toBe('1');expect(frame().dataset.storyPageVisual).toBe('ready');expect(plays).toEqual([audio[0],audio[1]]);expect(host.querySelector('audio')).toBe(element);
  });

  it('ignores a delayed next-page completion after going back',async()=>{
    await render();await load(pictures[0]);await begin();
    await act(async()=>button('التالي').click());expect(frame().dataset.storyPage).toBe('1');
    await act(async()=>button('رجوع').click());expect(frame().dataset.storyPage).toBe('0');
    const before=[...plays];
    await load(pictures[1]);expect(frame().dataset.storyPage).toBe('0');expect(plays).toEqual(before);expect(plays.every(source=>source===audio[0])).toBe(true);
  });

  it('cancels a queued narration when the reader unmounts before the pending image decode finishes',async()=>{
    await render();await load(pictures[0]);await begin();
    await act(async()=>button('التالي').click());
    await load(pictures[1],{decode:false});expect(frame().dataset.storyPageVisual).toBe('loading');expect(plays).toEqual([audio[0]]);
    await act(async()=>root.unmount());root=createRoot(host);
    await act(async()=>decodeFor(pictures[1]).resolve());expect(host.textContent).toBe('');expect(plays).toEqual([audio[0]]);
  });

  it('offers retry on a failed picture without playing or exposing its text, then loads the same saved scene',async()=>{
    await render();
    await act(async()=>{failed.add(pictures[0]);picture().dispatchEvent(new Event('error'));});
    expect(frame().dataset.storyPageVisual).toBe('error');expect(sheet().style.opacity).toBe('0');expect(start().textContent).toBe('إعادة تحميل الصورة');expect(mediaPlay).not.toHaveBeenCalled();
    failed.delete(pictures[0]);decodes.delete(pictures[0]);
    await act(async()=>start().click());
    expect(frame().dataset.storyPageVisual).toBe('loading');expect(picture().getAttribute('src')).toBe(pictures[0]);
    await load(pictures[0]);expect(frame().dataset.storyPageVisual).toBe('ready');expect(sheet().style.opacity).toBe('1');expect(mediaPlay).not.toHaveBeenCalled();
    await begin();expect(plays).toEqual([audio[0]]);
  });

  it('never resumes a queued page automatically after background decoding and returning to the tab',async()=>{
    await render();await load(pictures[0]);await begin();
    await act(async()=>button('التالي').click());
    await load(pictures[1],{decode:false});expect(frame().dataset.storyPageVisual).toBe('loading');
    await act(async()=>{hidden=true;document.dispatchEvent(new Event('visibilitychange'));});
    expect(host.querySelector('[data-story-reading-started]').dataset.storyReadingStarted).toBe('false');
    await act(async()=>decodeFor(pictures[1]).resolve());
    expect(frame().dataset.storyPageVisual).toBe('ready');expect(plays).toEqual([audio[0]]);
    await act(async()=>{hidden=false;document.dispatchEvent(new Event('visibilitychange'));});
    expect(frame().dataset.storyPage).toBe('1');expect(start().textContent).toBe('متابعة القراءة');expect(plays).toEqual([audio[0]]);
    await begin();expect(plays).toEqual([audio[0],audio[1]]);
  });
});
