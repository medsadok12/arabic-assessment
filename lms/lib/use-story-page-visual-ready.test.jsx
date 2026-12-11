// @vitest-environment jsdom
import React,{act,useRef} from 'react';
import {createRoot} from 'react-dom/client';
import {afterEach,beforeEach,describe,expect,it,vi} from 'vitest';
import {useStoryPageVisualReady} from './use-story-page-visual-ready';

let host,root;
function Harness({contentKey='page-1',enabled=true,prepared=true,pending=false,children}) {
  const frame=useRef(null);
  const visual=useStoryPageVisualReady(frame,contentKey,{enabled});
  return <><output data-status={visual.status} data-attempt={visual.attempt}/>
    <button onClick={visual.retry}>retry</button>
    <div ref={frame} data-frame><div key={`${contentKey}-${visual.attempt}`} data-story-markup-ready={String(prepared)}
      data-story-visual-pending={String(pending)}>{children}</div></div></>;
}
const status=()=>host.querySelector('output').dataset.status;
const deferred=()=>{let resolve,reject;const promise=new Promise((yes,no)=>{resolve=yes;reject=no;});return {promise,resolve,reject};};
function loaded(image,promise=Promise.resolve()) {
  Object.defineProperties(image,{complete:{configurable:true,value:true},naturalWidth:{configurable:true,value:320}});
  image.decode=vi.fn(()=>promise);
}
async function render(props={}) {await act(async()=>root.render(<Harness {...props}/>));}
async function load(image) {await act(async()=>image.dispatchEvent(new Event('load')));}
beforeEach(()=>{globalThis.IS_REACT_ACT_ENVIRONMENT=true;host=document.createElement('div');document.body.append(host);root=createRoot(host);});
afterEach(()=>{act(()=>root.unmount());host.remove();vi.restoreAllMocks();delete globalThis.IS_REACT_ACT_ENVIRONMENT;});

describe('actual story page visual readiness',()=>{
  it('waits for actual decoding after an image load, then reveals readiness without a delay',async()=>{
    const decoded=deferred();
    await render({children:<img src="https://media.test/cold.webp"/>});
    expect(status()).toBe('loading');
    const image=host.querySelector('img');loaded(image,decoded.promise);await load(image);
    expect(image.decode).toHaveBeenCalledTimes(1);expect(status()).toBe('loading');
    await act(async()=>decoded.resolve());expect(status()).toBe('ready');
  });
  it('recognizes an already loaded picture without depending on a new load event',async()=>{
    const decode=vi.fn(()=>Promise.resolve());
    await render({children:<img src="https://media.test/warm.webp" ref={image=>{
      if(image){loaded(image);image.decode=decode;}
    }}/>});
    expect(status()).toBe('ready');expect(decode).toHaveBeenCalledTimes(1);
  });
  it('requires prepared markup even when the page has no images, and supports text-only pages',async()=>{
    await render({prepared:false,children:<p>قِصَّةٌ.</p>});expect(status()).toBe('loading');
    await render({prepared:true,children:<p>قِصَّةٌ.</p>});expect(status()).toBe('ready');
    await render({contentKey:'text-only',children:<p>أَرْنَبٌ.</p>});expect(status()).toBe('ready');
  });
  it('waits for native scene readiness after its images have decoded',async()=>{
    await render({pending:true,children:<img src="https://media.test/scene.webp"/>});
    const image=host.querySelector('img');loaded(image);await load(image);expect(status()).toBe('loading');
    await render({pending:false,children:<img src="https://media.test/scene.webp"/>});expect(status()).toBe('ready');
    expect(image.decode).toHaveBeenCalledTimes(1);
  });
  it('ignores optional hand, outlines and failed native fallback layers while retaining the base image requirement',async()=>{
    await render({children:<><img data-base src="https://media.test/base.webp"/>
      <span className="story-image-vocabulary-hand"><img src="https://media.test/hand.webp"/></span>
      <img data-story-lift-outline-layer="bird" src="https://media.test/outline.webp"/>
      <div data-story-visual-fallback="true"><img src="https://media.test/failed-layer.webp"/></div></>});
    expect(status()).toBe('loading');
    const base=host.querySelector('[data-base]');loaded(base);await load(base);expect(status()).toBe('ready');
    await act(async()=>{for(const image of host.querySelectorAll('img:not([data-base])'))image.dispatchEvent(new Event('error'));});
    expect(status()).toBe('ready');
  });
  it('reports image and decode failures instead of claiming readiness',async()=>{
    await render({children:<img src="https://media.test/failure.webp"/>});
    const failed=host.querySelector('img');await act(async()=>failed.dispatchEvent(new Event('error')));
    expect(status()).toBe('error');
    await render({contentKey:'decode-error',children:<img src="https://media.test/decode-error.webp"/>});
    const decoded=deferred(),image=host.querySelector('img');loaded(image,decoded.promise);await load(image);
    await act(async()=>decoded.reject(new Error('decode failed')));expect(status()).toBe('error');
  });
  it('can recover to a decoded original picture when a native failed layer becomes fallback',async()=>{
    const children=fallback=><><img data-base src="https://media.test/original.webp"/>
      <div data-story-visual-fallback={String(fallback)}><img data-layer src="https://media.test/layer.webp"/></div></>;
    await render({children:children(false)});
    const base=host.querySelector('[data-base]');loaded(base);await load(base);
    await act(async()=>host.querySelector('[data-layer]').dispatchEvent(new Event('error')));expect(status()).toBe('error');
    await render({children:children(true)});expect(status()).toBe('ready');
  });
  it('ignores an earlier page decoding after navigation and an unmounted page completion',async()=>{
    const oldDecode=deferred(),nextDecode=deferred();
    await render({children:<img src="https://media.test/old.webp"/>});
    const oldImage=host.querySelector('img');loaded(oldImage,oldDecode.promise);await load(oldImage);
    await render({contentKey:'next-page',children:<img src="https://media.test/next.webp"/>});
    const nextImage=host.querySelector('img');loaded(nextImage,nextDecode.promise);await load(nextImage);
    await act(async()=>oldDecode.resolve());expect(status()).toBe('loading');
    await act(async()=>nextDecode.resolve());expect(status()).toBe('ready');
    const finalDecode=deferred();
    await render({contentKey:'leaving',children:<img src="https://media.test/leaving.webp"/>});
    const finalImage=host.querySelector('img');loaded(finalImage,finalDecode.promise);await load(finalImage);
    act(()=>root.unmount());root=createRoot(host);
    await act(async()=>finalDecode.resolve());expect(host.childNodes).toHaveLength(0);
  });
  it('invalidates a pending decode when the same rendered image source changes',async()=>{
    const firstDecode=deferred(),secondDecode=deferred();
    await render({children:<img src="https://media.test/source-1.webp"/>});
    const image=host.querySelector('img');loaded(image,firstDecode.promise);await load(image);
    await act(async()=>{
      Object.defineProperty(image,'complete',{configurable:true,value:false});
      image.setAttribute('src','https://media.test/source-2.webp');
    });
    await act(async()=>firstDecode.resolve());expect(status()).toBe('loading');
    loaded(image,secondDecode.promise);await load(image);expect(status()).toBe('loading');
    await act(async()=>secondDecode.resolve());expect(status()).toBe('ready');
  });
  it('increments retry and resets readiness for a fresh keyed image',async()=>{
    await render({children:<img src="https://media.test/retry.webp"/>});
    const first=host.querySelector('img');await act(async()=>first.dispatchEvent(new Event('error')));expect(status()).toBe('error');
    await act(async()=>host.querySelector('button').click());
    expect(host.querySelector('output').dataset.attempt).toBe('1');expect(status()).toBe('loading');
    const retried=host.querySelector('img');expect(retried).not.toBe(first);loaded(retried);await load(retried);expect(status()).toBe('ready');
  });
  it('does not block a disabled readiness gate on pending media',async()=>{
    await render({enabled:false,prepared:false,pending:true,children:<img src="https://media.test/disabled.webp"/>});
    expect(status()).toBe('ready');
  });
});
