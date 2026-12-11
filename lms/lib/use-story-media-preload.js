'use client';
import { useCallback, useEffect, useMemo, useRef } from 'react';
import { hasStoryVocabulary } from './story-learning';
import { warmStoryReadingPage } from '../components/StoryReadAlong';
import { cachedStoryLiftAlphaMask } from './story-lift-mask-cache';

const AUDIO_LIMIT=3*1024*1024;
function sourceUrl(value) {
  if(typeof value!=='string')return null;
  const source=value.replace(/&amp;/g,'&');
  try {
    const url=new URL(source,window.location.href);
    const localDevelopment=url.protocol==='http:' && url.origin===window.location.origin
      && /^(localhost|127\.0\.0\.1|\[::1\])$/.test(window.location.hostname);
    return url.protocol==='https:' || localDevelopment ? url.href : null;
  } catch {return null;}
}

// نافذة صغيرة حول الصفحة الحالية: لا تنزيل للقصة كلها، ولا تشغيل لصوت مخفي.
export function storyMediaWindow(pages, pageAudio, learning, current, sound=true) {
  const images=new Set(), audio=new Set(), markup=[], maskSources=new Set();
  for(const index of [current,current+1,current-1]) {
    if(index<0 || index>=pages.length)continue;
    const html=pages[index];markup.push(html);
    if(learning[index]?.imageEnabled!==false) {
      for(const match of html.matchAll(/<img\b[^>]*\bsrc\s*=\s*["']([^"']+)["']/gi)) {
        const source=sourceUrl(match[1]);if(source)images.add(source);
      }
      // يطبع القارئ خلفية المحرر كصورة عادية؛ جهّز مرجعها أيضًا قبل الوصول إليها.
      for(const match of html.matchAll(/<[^>]+\bdata-sp-layout\s*=\s*["']img-bg["'][^>]*>/gi)) {
        const picture=match[0].match(/\bdata-sp-img\s*=\s*["']([^"']+)["']/i);
        const source=sourceUrl(picture?.[1]);if(source)images.add(source);
      }
    }
    if(sound && pageAudio[index])audio.add(pageAudio[index]);
    const page=learning[index];
    const scene=page?.imageScene;
    if(page?.imageEnabled!==false && scene?.enabled) {
      if(scene.backgroundEnabled && scene.backgroundUrl)images.add(scene.backgroundUrl);
      for(const item of scene.items || [])if(item.enabled && item.imageEnabled) {
        if(item.imageUrl)images.add(item.imageUrl);
        if(sound && scene.audioEnabled && item.audioEnabled && item.audioUrl)audio.add(item.audioUrl);
      }
    }
    const imageWords=page?.imageVocabulary;
    if(page?.imageEnabled!==false && imageWords?.enabled) {
      if(imageWords.handEnabled && imageWords.handImageUrl)images.add(imageWords.handImageUrl);
      if(imageWords.liftEnabled && !(imageWords.liftForegroundUrl && imageWords.liftForegroundEnabled===false)) {
        if(imageWords.liftSceneUrl)images.add(imageWords.liftSceneUrl);
        if(imageWords.liftForegroundUrl) {
          images.add(imageWords.liftForegroundUrl);maskSources.add(imageWords.liftForegroundUrl);
        }
        // تبقى كل القصاصات جزءًا من المشهد، حتى إن عُطلت كلمة أو حركة قصاصتها.
        // خلفية الرفع خالية منها؛ حذف قصاصة معطّلة سيحذف الشيء من الصورة.
        for(const word of imageWords.items || []) {
          if(word.liftImageUrl) { images.add(word.liftImageUrl);maskSources.add(word.liftImageUrl); }
        }
      }
      if(sound && imageWords.audioEnabled) {
        for(const word of imageWords.items || []) {
          if(word.enabled && word.audioEnabled && word.audioUrl)audio.add(word.audioUrl);
        }
      }
    }
    if(!hasStoryVocabulary(page))continue;
    const word=page.vocabulary;
    if(word.imageEnabled && word.imageUrl)images.add(word.imageUrl);
    if(sound && word.audioEnabled && word.audioUrl)audio.add(word.audioUrl);
  }
  return {images:[...images],audio:[...audio],markup,maskSources:[...maskSources]};
}

async function smallAudioBlob(response,signal) {
  if(!response.ok || !response.headers?.get('content-type')?.startsWith('audio/'))return null;
  if(Number(response.headers.get('content-length'))>AUDIO_LIMIT)return null;
  const reader=response.body?.getReader?.();
  if(!reader) {
    const blob=await response.blob();return blob.size<=AUDIO_LIMIT ? blob : null;
  }
  const parts=[];let size=0;
  try {
    while(!signal.aborted) {
      const {done,value}=await reader.read();if(done)return new Blob(parts,{type:response.headers.get('content-type')});
      size+=value.byteLength;if(size>AUDIO_LIMIT)break;parts.push(value);
    }
    await reader.cancel().catch(()=>{});
  } finally {reader.releaseLock();}
  return null;
}

export function useStoryMediaPreload({pages,pageAudio,learning,current,sound=true,enabled=true}) {
  const cache=useRef(new Map());
  const media=useMemo(()=>enabled ? storyMediaWindow(pages,pageAudio,learning,current,sound) : {images:[],audio:[],markup:[],maskSources:[]},
    [pages,pageAudio,learning,current,sound,enabled]);
  const key=useMemo(()=>JSON.stringify(media),[media]);
  const currentImages=useMemo(()=>new Set(enabled && current>=0 && current<pages.length
    ? storyMediaWindow([pages[current]],[],[learning[current]],0,false).images : []),
    [pages,learning,current,enabled]);
  const dispose=entry=>{
    entry.controller?.abort();
    if(entry.url)URL.revokeObjectURL(entry.url);
    entry.image?.removeAttribute('src');
  };
  useEffect(()=>{
    let active=true;
    const jobs=new Set(),masks=new Set(media.maskSources),maskQueue=[],queuedMasks=new Set();
    let maskJob=null;
    const idle=typeof window.requestIdleCallback==='function';
    const schedule=callback=>{
      if(!active)return null;
      const job={id:null};jobs.add(job);
      const run=()=>{jobs.delete(job);if(active)callback();};
      job.id=idle ? window.requestIdleCallback(run,{timeout:500}) : window.setTimeout(run,0);
      return job;
    };
    const pumpMask=()=>{
      maskJob=null;
      const next=maskQueue.shift();
      if(next) {
        queuedMasks.delete(next.entry);
        if(cache.current.get(next.source)===next.entry) {
          try {cachedStoryLiftAlphaMask(next.entry.image);} catch { /* Rendering retries normally. */ }
        }
      }
      // Only the next sprite gets a new deadline. A busy device must not face
      // dozens of simultaneously expired idle jobs after a page's images load.
      if(maskQueue.length)maskJob=schedule(pumpMask);
    };
    const warmMask=(source,entry)=>{
      if(!masks.has(source))return;
      entry.decoded?.then(ready=>{
        if(!active || !ready || cache.current.get(source)!==entry || queuedMasks.has(entry))return;
        // One sprite per idle callback, never a page-sized batch of readbacks.
        // Readiness still checks the actual rendered image and every layer.
        queuedMasks.add(entry);maskQueue.push({source,entry});
        if(maskJob===null)maskJob=schedule(pumpMask);
      });
    };
    const wanted=new Set([...media.images,...media.audio]);
    for(const [source,entry] of cache.current)if(!wanted.has(source)){dispose(entry);cache.current.delete(source);}
    for(const source of media.images) {
      const priority=currentImages.has(source) ? 'high' : 'low';
      const existing=cache.current.get(source);
      const anonymous=masks.has(source) && /^https:\/\//i.test(source);
      if(existing?.image && (!anonymous || existing.image.crossOrigin==='anonymous')) {
        existing.image.fetchPriority=priority;warmMask(source,existing);continue;
      }
      if(existing)dispose(existing);
      const image=new Image();image.decoding='async';image.fetchPriority=priority;
      if(anonymous)image.crossOrigin='anonymous';
      const entry={image};cache.current.set(source,entry);image.src=source;
      // تُحفظ الصورة المفكوكة في النافذة عند التقدم والرجوع، دون طلب أو فك ثانٍ.
      try {entry.decoded=Promise.resolve(image.decode?.()).then(()=>true,()=>false);}
      catch {entry.decoded=Promise.resolve(false);}
      warmMask(source,entry);
    }
    for(const source of media.audio) {
      if(cache.current.has(source))continue;
      const controller=new AbortController(),entry={controller,url:null};cache.current.set(source,entry);
      // حفظ التسجيل الجاهز محليًا يمنع طلب Range جديدًا عند كل بطاقة أو صفحة.
      fetch(source,{signal:controller.signal,credentials:'omit',cache:'force-cache'})
        .then(response=>smallAudioBlob(response,controller.signal))
        .then(blob=>{if(blob && !controller.signal.aborted)entry.url=URL.createObjectURL(blob);})
        .catch(()=>{}); // يبقى الرابط الأصلي صالحًا إذا لم تسمح الشبكة بالتجهيز المسبق.
    }
    const warm=()=>{
      for(const html of media.markup) {
        try {warmStoryReadingPage(html);} catch { /* تُحضَّر الصفحة عند عرضها إذا تعذّر التجهيز المسبق. */ }
      }
    };
    schedule(warm);
    return ()=>{
      active=false;
      for(const job of jobs)if(idle)window.cancelIdleCallback(job.id);else window.clearTimeout(job.id);
      jobs.clear();maskQueue.length=0;queuedMasks.clear();maskJob=null;
    };
  },[key]); // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(()=>()=>{for(const entry of cache.current.values())dispose(entry);cache.current.clear();},[]);
  return useCallback(source=>cache.current.get(source)?.url || source,[]);
}
