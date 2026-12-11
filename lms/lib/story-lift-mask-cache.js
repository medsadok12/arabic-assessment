import { createStoryLiftAlphaMask } from './story-lift-hit';

// Cache pixels, never DOM nodes or failed/unfinished images. The source URL and
// natural dimensions identify the exact sprite; teacher replacements use their
// new URL, and a differently sized resource cannot reuse an old hit mask.
export function createStoryLiftMaskCache({ maxEntries=96, maxBytes=16*1024*1024 }={}) {
  const entries=new Map();
  let bytes=0;
  const clear=()=>{entries.clear();bytes=0;};
  const get=(image,maxSize=512)=>{
    if(!image?.complete || !(image.naturalWidth>0 && image.naturalHeight>0))
      throw new Error('صورة العنصر غير جاهزة');
    const limit=Math.max(1,Math.min(512,Number(maxSize)||512));
    const raw=image.currentSrc || image.src || image.getAttribute?.('src');
    let source;
    try { source=raw ? new URL(raw,image.ownerDocument?.baseURI).href : null; } catch {source=null;}
    const key=source && JSON.stringify([source,image.naturalWidth,image.naturalHeight,limit]);
    if(key && entries.has(key)) {
      const mask=entries.get(key);entries.delete(key);entries.set(key,mask);return mask;
    }
    // Keep the existing full-resolution (up to512px) alpha computation exactly.
    // Exceptions propagate without poisoning the cache, so retry stays usable.
    const mask=createStoryLiftAlphaMask(image,limit),size=mask.alpha.byteLength;
    if(key && maxEntries>0 && size<=maxBytes) {
      entries.set(key,mask);bytes+=size;
      while(entries.size>maxEntries || bytes>maxBytes) {
        const oldest=entries.keys().next().value;
        bytes-=entries.get(oldest).alpha.byteLength;entries.delete(oldest);
      }
    }
    return mask;
  };
  return {get,clear,stats:()=>({entries:entries.size,bytes})};
}

const sharedMasks=createStoryLiftMaskCache();
export const cachedStoryLiftAlphaMask=(image,maxSize)=>sharedMasks.get(image,maxSize);
export const clearStoryLiftMaskCache=()=>sharedMasks.clear();
