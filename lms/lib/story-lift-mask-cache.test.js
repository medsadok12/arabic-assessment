// @vitest-environment jsdom
import { beforeEach,afterEach,describe,expect,it,vi } from 'vitest';
import { createStoryLiftMaskCache } from './story-lift-mask-cache';
import { createStoryLiftAlphaMask } from './story-lift-hit';

let readback,fail;
function image(src='/sprite.webp',width=4,height=2) {
  const node=document.createElement('img');node.src=src;
  Object.defineProperties(node,{complete:{configurable:true,value:true},
    naturalWidth:{configurable:true,value:width},naturalHeight:{configurable:true,value:height}});
  return node;
}
beforeEach(()=>{
  fail=false;readback=vi.fn((_x,_y,width,height)=>{
    if(fail)throw new Error('canvas rejected');
    const data=new Uint8ClampedArray(width*height*4);
    for(let i=0;i<width*height;i++)data[i*4+3]=i%2 ? 255 : 0;
    return {data};
  });
  vi.spyOn(HTMLCanvasElement.prototype,'getContext').mockImplementation(()=>({drawImage:vi.fn(),getImageData:readback}));
});
afterEach(()=>vi.restoreAllMocks());

describe('bounded exact sprite alpha cache',()=>{
  it('reuses the same pixels for a new DOM node on return to a page',()=>{
    const cache=createStoryLiftMaskCache(),first=cache.get(image());
    const again=cache.get(image(new URL('/sprite.webp',document.baseURI).href));
    expect(again).toBe(first);expect(readback).toHaveBeenCalledTimes(1);
    expect(first.width).toBe(4);expect(first.height).toBe(2);
    expect([...first.alpha]).toEqual([0,255,0,255,0,255,0,255]);
  });
  it('keeps exactly the existing alpha computation and size',()=>{
    const cache=createStoryLiftMaskCache(),node=image('/wide.webp',1408,768);
    const cached=cache.get(node),original=createStoryLiftAlphaMask(node);
    expect(cached).toEqual(original);expect(cached.width).toBe(512);expect(cached.height).toBe(279);
  });
  it('invalidates for source, natural dimensions and requested maximum size',()=>{
    const cache=createStoryLiftMaskCache();
    const first=cache.get(image('/sprite.webp?v=1'));
    expect(cache.get(image('/sprite.webp?v=2'))).not.toBe(first);
    expect(cache.get(image('/sprite.webp?v=1',8,2))).not.toBe(first);
    expect(cache.get(image('/sprite.webp?v=1'),2)).not.toBe(first);
    expect(readback).toHaveBeenCalledTimes(4);
  });
  it('uses the actual currentSrc when responsive media differs from src',()=>{
    const cache=createStoryLiftMaskCache(),first=image('/fallback.webp'),second=image('/fallback.webp');
    Object.defineProperty(first,'currentSrc',{value:new URL('/one.webp',document.baseURI).href});
    Object.defineProperty(second,'currentSrc',{value:new URL('/two.webp',document.baseURI).href});
    expect(cache.get(second)).not.toBe(cache.get(first));expect(readback).toHaveBeenCalledTimes(2);
  });
  it('never returns cached readiness for an unfinished or zero-sized image',()=>{
    const cache=createStoryLiftMaskCache();cache.get(image());
    const pending=image();Object.defineProperty(pending,'complete',{value:false});
    expect(()=>cache.get(pending)).toThrow('غير جاهزة');
    expect(()=>cache.get(image('/sprite.webp',0,2))).toThrow('غير جاهزة');
    expect(readback).toHaveBeenCalledTimes(1);
  });
  it('does not cache a failed readback and permits a later successful retry',()=>{
    const cache=createStoryLiftMaskCache(),node=image();fail=true;
    expect(()=>cache.get(node)).toThrow('canvas rejected');expect(cache.stats().entries).toBe(0);
    fail=false;expect(cache.get(node).alpha).toHaveLength(8);expect(readback).toHaveBeenCalledTimes(2);
  });
  it('evicts least recently used entries at the entry limit',()=>{
    const cache=createStoryLiftMaskCache({maxEntries:2}),a=image('/a.webp'),b=image('/b.webp');
    const saved=cache.get(a);cache.get(b);expect(cache.get(a)).toBe(saved);cache.get(image('/c.webp'));
    expect(cache.stats()).toEqual({entries:2,bytes:16});cache.get(b);
    expect(readback).toHaveBeenCalledTimes(4);
  });
  it('enforces the byte budget and does not retain an oversized mask',()=>{
    const cache=createStoryLiftMaskCache({maxBytes:12});cache.get(image('/a.webp'));cache.get(image('/b.webp'));
    expect(cache.stats()).toEqual({entries:1,bytes:8});
    cache.get(image('/oversized.webp',20,20));expect(cache.stats()).toEqual({entries:1,bytes:8});
    cache.clear();expect(cache.stats()).toEqual({entries:0,bytes:0});
  });
});
