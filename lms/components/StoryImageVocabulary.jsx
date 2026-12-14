'use client';
import { Fragment, useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import { containedStoryImageRect, imageVocabularyItems, storyImageTargetRect, storyVocabularyWordVisible } from '../lib/story-image-vocabulary';
import { useStoryWordAudio } from '../lib/use-story-word-audio';
import { createStoryRegionAlphaMask, pickStoryVocabularyTarget, storyLiftMotionItem } from '../lib/story-lift-hit';
import { cachedStoryLiftAlphaMask } from '../lib/story-lift-mask-cache';
import { layoutStoryVocabularyCallout, storyLiftAlphaBounds, storyVocabularyCalloutArrow } from '../lib/story-vocabulary-callout';
import { createStoryObjectOutline } from '../lib/story-object-outline';
import { storyLiftSpriteFrame, storyLiftFrameOrigin } from '../lib/story-lift-frame';

export const STORY_IMAGE_VOCABULARY_CSS = `
  button.story-image-word{font:inherit;line-height:inherit;color:#765307;border:0;padding:0;
    margin:0;vertical-align:baseline;letter-spacing:inherit;text-align:inherit;cursor:pointer;
    text-decoration:underline dotted;text-decoration-thickness:2px;text-underline-offset:.2em;
    -webkit-tap-highlight-color:transparent;}
  /* Keep the read-along highlight while the spoken word is locked against taps. */
  button.story-image-word:not(.story-read-current){background:transparent;}
  button.story-image-word[aria-pressed="true"]{background:#ffdf83;color:#654100;}
  button.story-image-word:focus-visible{outline:2px solid #1A2B4A;outline-offset:3px;}
  button.story-image-word:disabled{color:inherit;cursor:default;text-decoration:none;}
  /* A marked word gains its accent only after the reading gate unlocks it. */
  [data-sp-vocabulary-accent="red"] button.story-image-word:not(:disabled){color:#C62828;}
  .story-image-vocabulary-layer{position:absolute;inset:0;z-index:6;pointer-events:none;overflow:visible;}
  .story-image-vocabulary-ring{position:absolute;box-sizing:border-box;border:4px solid #E8B84B;
    border-radius:50%;box-shadow:0 0 0 2px #fffdf5,0 0 0 3px #654100;transform:translate(-50%,-50%);}
  .story-image-vocabulary-hand{position:absolute;transform:translate(-44.097222%,-93.055556%);}
  .story-image-vocabulary-hand img{display:block;width:100%;height:100%;object-fit:contain;}
  .story-image-vocabulary-hint{position:absolute;transform:translateX(-50%);padding:3px 8px;
    background:#fffdf5;color:#765307;border-radius:6px;font:700 12px/1.5 Cairo,Tajawal,sans-serif;
    white-space:nowrap;}
  .story-image-vocabulary-error{position:absolute;bottom:4px;left:12px;right:12px;margin:0;padding:5px 8px;
    border-radius:8px;background:#fffdf5;color:#1A2B4A;text-align:center;font:700 14px/1.6 Cairo,Tajawal,sans-serif;}
  .story-image-lift-scene{position:absolute;overflow:hidden;isolation:isolate;pointer-events:none;}
  .story-image-lift-background,.story-image-lift-sprite{position:absolute;inset:0;display:block;width:100%;height:100%;
    object-fit:fill;pointer-events:none;user-select:none;}
  .story-image-lift-sprite{transition:transform .28s cubic-bezier(.2,.8,.25,1),filter .28s ease;}
  .story-image-lift-sprite.is-active{transform:translateY(-2px) scale(var(--story-lift-scale,1.1));filter:drop-shadow(0 5px 4px #1A2B4A44);}
  .story-image-lift-outline.is-active{filter:none;}
  .story-image-lift-hit{position:absolute;padding:0;border:0;background:transparent;color:inherit;
    min-width:44px;min-height:44px;pointer-events:none;-webkit-tap-highlight-color:transparent;}
  .story-image-lift-hit:focus-visible{outline:2px solid #1A2B4A;outline-offset:3px;border-radius:6px;}
  .story-image-lift-label{position:absolute;z-index:2;width:max-content;padding:2px 10px;box-sizing:border-box;
    border-radius:8px;background:#fffdf5;color:#1A2B4A;white-space:normal;overflow-wrap:anywhere;text-align:center;pointer-events:none;
    font:700 clamp(18px,3vw,28px)/1.7 var(--font-naskh),'Noto Naskh Arabic',serif;}
  .story-image-lift-arrow{position:absolute;inset:0;z-index:1;width:100%;height:100%;overflow:visible;pointer-events:none;}
  @media(prefers-reduced-motion:reduce){.story-image-lift-sprite{transition:none;}
    .story-image-lift-sprite.is-active{transform:none;filter:none;}}
`;

const sameBox = (a,b) => a === b || (!!a && !!b && a.targetId === b.targetId && ['left','top','width','height'].every(key=>Math.abs(a[key]-b[key])<.1));
const useClientLayoutEffect = typeof window === 'undefined' ? useEffect : useLayoutEffect;
const outlineSources = new WeakMap();
const colorForOutline=item=>/^#[\da-f]{6}$/i.test(item?.liftOutlineColor || '') ? item.liftOutlineColor : '#2F8B57';
function objectOutlineSource(mask,color,box,document) {
  if(!mask || !(box?.width>0 && box?.height>0))return null;
  const radiusX=Math.max(1,Math.min(12,Math.round(3*mask.width/box.width)));
  const radiusY=Math.max(1,Math.min(12,Math.round(3*mask.height/box.height)));
  let cache=outlineSources.get(mask);
  if(!cache){cache=new Map();outlineSources.set(mask,cache);}
  const key=`${color}:${radiusX}:${radiusY}`;
  if(cache.has(key))return cache.get(key);
  try{
    const pixels=createStoryObjectOutline(mask,{color,radiusX,radiusY});
    if(!pixels)return null;
    const canvas=document.createElement('canvas');canvas.width=pixels.width;canvas.height=pixels.height;
    const context=canvas.getContext('2d');if(!context)return null;
    const image=context.createImageData(pixels.width,pixels.height);image.data.set(pixels.data);
    context.putImageData(image,0,0);
    const source=canvas.toDataURL('image/png');
    cache.set(key,source);if(cache.size>24)cache.delete(cache.keys().next().value);
    return source;
  }catch{return null;}
}

export default function StoryImageVocabulary({ contentRef, contentKey, config, active = true, locked = false, sound = true,
  onInteract, onAudioStop, seen, resolveAudioSource }) {
  const items = useMemo(() => imageVocabularyItems(config), [config]);
  const enabled = !!(active && config?.enabled && items.length);
  const lockedRef = useRef(locked); lockedRef.current = locked;
  // Every sprite remains in the static composition, even if its vocabulary button is disabled.
  const sprites = useMemo(() => {
    const layers=(Array.isArray(config?.items) ? config.items : [])
      .map((item,index)=>({item,index})).filter(({item})=>item?.id && item.liftImageUrl);
    if(config?.liftForegroundUrl)layers.push({item:{id:'@foreground',static:true,liftImageUrl:config.liftForegroundUrl,
      liftZ:Number.isFinite(config.liftForegroundZ) ? config.liftForegroundZ : 90},index:layers.length});
    return layers.sort((a,b)=>(Number.isFinite(a.item.liftZ) ? a.item.liftZ : a.index)-(Number.isFinite(b.item.liftZ) ? b.item.liftZ : b.index))
      .map(({item})=>item);
  }, [config]);
  const liftRequested = !!(enabled && config?.liftEnabled && config?.liftSceneUrl && sprites.some(item=>!item.static)
    && (!config.liftForegroundUrl || config.liftForegroundEnabled !== false));
  const liftSources = useMemo(() => liftRequested ? [...new Set([config.liftSceneUrl,...sprites.map(item=>item.liftImageUrl)])] : [], [liftRequested,config,sprites]);
  const liftKey = useMemo(()=>JSON.stringify([contentKey || '',liftSources]),[contentKey,liftSources]);
  const liftKeyRef = useRef(liftKey); liftKeyRef.current = liftKey;
  const [liftAssets, setLiftAssets] = useState({key:'',loaded:[],failed:false});
  const liftMasks = useRef({key:'',items:new Map()});
  const [liftBox, setLiftBox] = useState(null), [liftSelection, setLiftSelection] = useState(null);
  const [callout, setCallout] = useState(null);
  const regionItems = useMemo(() => (Array.isArray(config?.items) ? config.items : [])
    .filter(item=>item?.id && item.hitRegionsEnabled !== false && item.hitRegions?.length), [config]);
  const sceneAspect = liftBox?.width > 0 && liftBox?.height > 0 ? Math.round(liftBox.width/liftBox.height*1e6)/1e6 : 4/3;
  const regionMasks = useMemo(() => new Map(regionItems.map(item=>[item.id,
    createStoryRegionAlphaMask(item.hitRegions,sceneAspect,1)]).filter(([,mask])=>mask)), [regionItems,sceneAspect]);
  const liftMasksReady = liftMasks.current.key === liftKey && sprites.every(item=>liftMasks.current.items.has(item.id));
  const liftReady = liftRequested && liftAssets.key === liftKey && !liftAssets.failed && liftMasksReady
    && liftSources.every(source=>liftAssets.loaded.includes(source));
  const spriteFrames = useMemo(() => new Map(sprites.map(item=>[item.id,
    storyLiftSpriteFrame(item,liftMasks.current.items.get(item.id)?.mask)])), [sprites,liftAssets]);
  const regionRequested = !!(enabled && config?.liftEnabled && regionMasks.size);
  const regionReady = !!(regionRequested && liftBox?.width > 0 && liftBox?.height > 0);
  const imageReady = liftReady || regionReady;
  const targetable = useMemo(() => items.filter(item=>regionMasks.has(item.id) || liftReady && sprites.some(sprite=>sprite.id===item.id)), [items,sprites,regionMasks,liftReady]);
  const layerRef = useRef(null), handRef = useRef(null), liftSceneRef = useRef(null), labelRef = useRef(null), localSeen = useRef(new Set());
  const selectImageRef = useRef(null);
  const interactRef = useRef(onInteract); interactRef.current = onInteract;
  const { play, stop, failed, playingId } = useStoryWordAudio({
    enabled: enabled && !locked && sound && config?.audioEnabled !== false,
    resolveAudioSource,
  });
  const playRef = useRef(play); playRef.current = play;
  const stopRef = useRef(stop); stopRef.current = stop;
  const [ring, setRing] = useState(null), [hand, setHand] = useState(null);

  useClientLayoutEffect(() => {
    if (!locked) return;
    stopRef.current(); setRing(null); setHand(null); setLiftSelection(null);
  }, [locked]);

  const recordLiftAsset = (image, source, key = liftKey) => {
    if (!image || key !== liftKeyRef.current) return;
    const picture = contentRef.current?.querySelector('.story-page-illustrations img') || contentRef.current?.querySelector('img');
    if (!picture?.complete || !(picture.naturalWidth > 0 && picture.naturalHeight > 0)
      || !image.complete || !(image.naturalWidth > 0 && image.naturalHeight > 0)) return;
    if (Math.abs(image.naturalWidth/image.naturalHeight-picture.naturalWidth/picture.naturalHeight)>=.02) {
      failLiftAsset(key); return;
    }
    const spriteId = image.getAttribute('data-story-lift-sprite');
    let maskChanged = false;
    if (spriteId) {
      if (liftMasks.current.key !== key) liftMasks.current = {key,items:new Map()};
      const cached = liftMasks.current.items.get(spriteId);
      if (!cached || cached.image !== image || cached.source !== source) {
        try { liftMasks.current.items.set(spriteId,{image,source,mask:cachedStoryLiftAlphaMask(image)}); maskChanged = true; }
        catch { failLiftAsset(key); return; }
      }
    }
    setLiftAssets(previous => {
      const state = previous.key === key ? previous : {key,loaded:[],failed:false};
      return state.loaded.includes(source) ? (maskChanged ? {...state} : state) : {...state,loaded:[...state.loaded,source]};
    });
  };
  const failLiftAsset = (key = liftKey) => {
    if (key !== liftKeyRef.current) return;
    setLiftAssets(previous => ({key,loaded:previous.key === key ? previous.loaded : [],failed:true}));
  };

  useEffect(() => {
    if (!liftRequested) {
      liftMasks.current = {key:liftKey,items:new Map()};
      setLiftAssets(previous=>previous.key === liftKey && !previous.loaded.length && !previous.failed
        ? previous : {key:liftKey,loaded:[],failed:false});
      return;
    }
    liftSceneRef.current?.querySelectorAll('img[data-story-lift-source]').forEach(image=>{
      recordLiftAsset(image,image.getAttribute('src'),liftKey);
    });
  }, [liftKey,liftRequested]);

  useEffect(() => () => {
    if (liftMasks.current.key === liftKey) liftMasks.current = {key:'',items:new Map()};
  }, [liftKey]);

  useClientLayoutEffect(() => {
    if (!liftReady || !liftBox) return;
    const picture = contentRef.current?.querySelector('.story-page-illustrations img') || contentRef.current?.querySelector('img');
    if (!picture) return;
    const previous = picture.style.visibility;
    picture.style.visibility = 'hidden';
    return () => { picture.style.visibility = previous; };
  }, [contentRef,contentKey,liftReady,!!liftBox]);

  useClientLayoutEffect(() => {
    const label=labelRef.current,layer=layerRef.current,scene=liftSceneRef.current,root=contentRef.current;
    const item=items.find(entry=>entry.id===liftSelection?.id);
    if(!imageReady || !liftBox || !label || !item || !layer || !scene || !root || config.liftLabelEnabled===false){
      setCallout(previous=>previous ? null : previous);return;
    }
    const view=root.ownerDocument.defaultView,byId=new Map(sprites.map(sprite=>[sprite.id,sprite]));
    const selectedParts=regionMasks.has(item.id) ? [item] : sprites.filter(sprite=>{
      const visited=new Set();let current=sprite;
      while(current && !visited.has(current.id)){
        if(current.id===item.id)return true;
        visited.add(current.id);current=byId.get(current.liftParentId);
      }
      return false;
    });
    const groupIds=new Set(selectedParts.map(sprite=>sprite.id)),reading=root.querySelector('.story-page-reading');
    let disposed=false,frame,finish,stable=null;
    const position=(keepCard=false)=>{
      if(disposed)return;
      const layerBox=layer.getBoundingClientRect(),rootBox=root.getBoundingClientRect();
      const width=layer.offsetWidth || layerBox.width || rootBox.width,height=layer.offsetHeight || layerBox.height || rootBox.height;
      if(!(width>0 && height>0))return;
      const sx=layerBox.width>0 ? layerBox.width/width : 1,sy=layerBox.height>0 ? layerBox.height/height : 1;
      const local=box=>({left:(box.left-layerBox.left)/sx,top:(box.top-layerBox.top)/sy,width:box.width/sx,height:box.height/sy});
      const observed=scene.getBoundingClientRect(),base=observed.width>0 && observed.height>0 ? local(observed) : {...liftBox};
      const rootBounds={left:0,top:0,width,height};
      label.style.maxWidth=`${Math.max(1,Math.min(width-16,Math.max(120,base.width-16)))}px`;
      const labelSize={width:label.offsetWidth || Math.min(96,width-16),height:label.offsetHeight || 52};
      const nativeLayers=liftReady ? sprites.map(sprite=>{
        const cached=liftMasks.current.items.get(sprite.id),observed=cached?.image?.getBoundingClientRect();
        return {id:sprite.id,static:sprite.static,enabled:items.some(entry=>entry.id===sprite.id),mask:cached?.mask,
          rect:observed?.width>0 && observed?.height>0 ? local(observed) : base};
      }) : [];
      const semanticLayers=regionItems.map(entry=>({id:entry.id,enabled:items.some(item=>item.id===entry.id),
        hitPriority:entry.hitPriority,mask:regionMasks.get(entry.id),rect:base}));
      const layers=[...nativeLayers.filter(entry=>!regionMasks.has(entry.id)),...semanticLayers];
      const targetMasks=layers.filter(entry=>entry.id===item.id);
      const selectedRect=targetMasks[0]?.rect;
      const preferredTarget=selectedRect && Number.isFinite(item.liftArrowAnchorX) && Number.isFinite(item.liftArrowAnchorY)
        ? {x:selectedRect.left+selectedRect.width*item.liftArrowAnchorX/100,y:selectedRect.top+selectedRect.height*item.liftArrowAnchorY/100} : undefined;
      const inside=(point,box)=>point.x>=box.left && point.x<=box.left+box.width && point.y>=box.top && point.y<=box.top+box.height;
      const isPointVisible=(x,y)=>inside({x,y},base) && inside({x,y},rootBounds) && pickStoryVocabularyTarget(nativeLayers,semanticLayers,x,y)===item.id;
      const collisionMasks=[];
      const reduced=view?.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
      for(const part of selectedParts){
        const current=layers.find(entry=>entry.id===part.id);if(!current?.mask)continue;
        const motion=!reduced && config.liftMotionEnabled!==false ? storyLiftMotionItem(part,item.id,sprites) : null;
        const number=Number(motion?.liftScale),scale=motion ? (Number.isFinite(number)?Math.max(1.02,Math.min(1.15,number)):1.1) : 1;
        const ox=base.left+base.width*(motion?.liftOriginX ?? motion?.x ?? 50)/100;
        const oy=base.top+base.height*(motion?.liftOriginY ?? Math.min(100,(motion?.y ?? 50)+(motion?.height ?? 0)/2))/100;
        const frame=spriteFrames.get(part.id) || {left:0,top:0,width:100,height:100};
        const rest={left:base.left+base.width*frame.left/100,top:base.top+base.height*frame.top/100,
          width:base.width*frame.width/100,height:base.height*frame.height/100};
        const end=motion ? {left:ox+(rest.left-ox)*scale,top:oy+(rest.top-oy)*scale-2,width:rest.width*scale,height:rest.height*scale} : rest;
        collisionMasks.push(current);
        // حجز المساحة التي تمرّ بها الأجزاء أثناء التكبير، قبل اختيار موضع الاسم.
        for(const t of [0,.25,.5,.75,1])collisionMasks.push({mask:current.mask,rect:{left:rest.left+(end.left-rest.left)*t,
          top:rest.top+(end.top-rest.top)*t,width:rest.width+(end.width-rest.width)*t,height:rest.height+(end.height-rest.height)*t}});
      }
      const boxes=collisionMasks.map(entry=>storyLiftAlphaBounds(entry.mask,entry.rect)).filter(Boolean);
      const targetBounds=boxes.length ? {left:Math.min(...boxes.map(box=>box.left)),top:Math.min(...boxes.map(box=>box.top)),
        width:Math.max(...boxes.map(box=>box.right))-Math.min(...boxes.map(box=>box.left)),
        height:Math.max(...boxes.map(box=>box.bottom))-Math.min(...boxes.map(box=>box.top))}
        : {left:base.left+(item.x-item.width/2)/100*base.width,top:base.top+(item.y-item.height/2)/100*base.height,
          width:item.width/100*base.width,height:item.height/100*base.height};
      const observedReading=reading?.getBoundingClientRect(),avoidRects=observedReading?.width>0 && observedReading?.height>0 ? [local(observedReading)] : [];
      let layout;
      if(keepCard && stable && stable.width===width && stable.height===height && stable.labelWidth===labelSize.width && stable.labelHeight===labelSize.height){
        const arrow=targetMasks.length ? storyVocabularyCalloutArrow({card:stable.layout.card,sceneBounds:base,targetMasks,isPointVisible,preferredTarget}) : null;
        layout=arrow || !targetMasks.length ? {...stable.layout,arrow} : null;
      }else{
        layout=layoutStoryVocabularyCallout({rootBounds,sceneBounds:base,targetBounds,labelSize,avoidRects,
          softAvoidRects:layers.filter(entry=>!groupIds.has(entry.id)).map(entry=>storyLiftAlphaBounds(entry.mask,entry.rect)).filter(Boolean),
          targetMasks,collisionMasks,isPointVisible,preferredTarget,requireArrow:targetMasks.length>0});
        stable=layout ? {layout,width,height,labelWidth:labelSize.width,labelHeight:labelSize.height} : null;
      }
      const next=layout ? {...layout,targetId:item.id,width,height,targetBounds} : null;
      setCallout(previous=>JSON.stringify(previous)===JSON.stringify(next) ? previous : next);
    };
    position();
    const resize=typeof ResizeObserver!=='undefined' ? new ResizeObserver(()=>position()) : null;
    [label,layer,reading].filter(Boolean).forEach(node=>resize?.observe(node));
    const transitioned=()=>position(true);
    selectedParts.forEach(part=>liftMasks.current.items.get(part.id)?.image?.addEventListener('transitionend',transitioned));
    const moving=config.liftMotionEnabled!==false && selectedParts.some(part=>storyLiftMotionItem(part,item.id,sprites));
    if(moving && typeof view?.requestAnimationFrame==='function'){
      let start;
      const tick=time=>{if(disposed)return;position(true);start ??= time;if(time-start<320)frame=view.requestAnimationFrame(tick);};
      frame=view.requestAnimationFrame(tick);
    }
    if(moving)finish=view?.setTimeout(()=>position(true),340);
    view?.addEventListener('resize',transitioned);
    return ()=>{
      disposed=true;resize?.disconnect();view?.cancelAnimationFrame?.(frame);view?.clearTimeout(finish);
      view?.removeEventListener('resize',transitioned);
      selectedParts.forEach(part=>liftMasks.current.items.get(part.id)?.image?.removeEventListener('transitionend',transitioned));
    };
  }, [liftReady,imageReady,liftSelection,liftBox,items,sprites,spriteFrames,contentRef,config?.liftLabelEnabled,config?.liftMotionEnabled,regionItems,regionMasks]);

  useEffect(() => {
    onAudioStop?.(stop);
    return () => onAudioStop?.(null);
  }, [onAudioStop,stop]);

  useEffect(() => {
    const root = contentRef.current, layer = layerRef.current;
    setRing(null); setHand(null); setLiftSelection(null);
    if (!enabled || !root || !layer) return;
    const view = root.ownerDocument.defaultView;
    const picture = root.querySelector('.story-page-illustrations img') || root.querySelector('img');
    if (!picture) return;
    const handImage = handRef.current;
    const seenWords = seen || localSeen.current;
    const timers = new Set();
    let disposed = false, selection = null, selectionVersion = 0, guideVersion = 0, motion;
    let guideStarted = false, guideArrived = false;
    let geometryKey;
    let part = root.querySelector('.story-page-reading')?.dataset.readingPart;
    const schedule = (fn,delay) => {
      const timer = setTimeout(() => { timers.delete(timer); if (!disposed) fn(); },delay);
      timers.add(timer); return timer;
    };
    const clearPressed = () => root.querySelectorAll('[data-story-image-word]').forEach(button => {
      button.setAttribute('aria-pressed','false');
    });
    const localPoint = (x,y) => {
      const box = layer.getBoundingClientRect();
      const scaleX = layer.offsetWidth > 0 ? box.width / layer.offsetWidth : 1;
      const scaleY = layer.offsetHeight > 0 ? box.height / layer.offsetHeight : 1;
      return { left:(x-box.left)/(scaleX || 1),top:(y-box.top)/(scaleY || 1),scaleX:scaleX || 1,scaleY:scaleY || 1 };
    };
    const positionRing = item => {
      if (!item || config.liftEnabled || config.highlightEnabled === false || item.highlightEnabled === false) return null;
      const box = picture.getBoundingClientRect();
      const target = storyImageTargetRect(box,picture.naturalWidth,picture.naturalHeight,item);
      if (!target) return null;
      const point = localPoint(target.left,target.top);
      return { targetId:item.id,left:point.left,top:point.top,width:target.width/point.scaleX,height:target.height/point.scaleY };
    };
    const buttons = () => [...root.querySelectorAll('button[data-story-image-word]')];
    const visibleButton = id => buttons().find(button=>button.dataset.storyImageWord===id && storyVocabularyWordVisible(button,root));
    const showTarget = item => {
      if (lockedRef.current) return;
      const version = ++selectionVersion;
      selection = item;
      clearPressed();
      buttons().filter(button=>button.dataset.storyImageWord===item.id).forEach(button=>button.setAttribute('aria-pressed','true'));
      const lifted = imageReady && targetable.some(target=>target.id===item.id);
      setLiftSelection(imageReady ? {id:item.id,version} : null);
      setRing(lifted ? null : positionRing(item));
      schedule(() => {
        if (version !== selectionVersion) return;
        selection = null; clearPressed(); setRing(null); setLiftSelection(null);
      },2200);
    };
    const cancelGuide = () => {
      guideVersion += 1;
      motion?.cancel(); motion = null;
      setHand(null);
    };
    const click = event => {
      if (lockedRef.current) return;
      const button = event.target.closest?.('button[data-story-image-word]');
      if (!button || !root.contains(button)) return;
      const item = items.find(item=>item.id===button.dataset.storyImageWord);
      if (!item || !storyVocabularyWordVisible(button,root)) return;
      event.preventDefault(); event.stopPropagation();
      cancelGuide(); interactRef.current?.(); showTarget(item); playRef.current(item);
    };
    selectImageRef.current = id => {
      if (lockedRef.current || !imageReady || config.imageClickEnabled === false) return;
      const item = items.find(entry=>entry.id===id);
      if (!item || !targetable.some(target=>target.id===id) || root.closest('[hidden],[aria-hidden="true"]')) return;
      cancelGuide(); interactRef.current?.(); showTarget(item); playRef.current(item);
    };
    const positionHand = button => {
      let box = button.getBoundingClientRect();
      const range = root.ownerDocument.createRange();
      range.selectNodeContents(button);
      const textBox = range.getBoundingClientRect?.();
      if (textBox?.width > 0 && textBox?.height > 0) box = textBox;
      const point = localPoint(box.left + box.width/2,box.top + 2);
      return { left:point.left,top:point.top,size:64 };
    };
    const positionImageHand = item => {
      const box = picture.getBoundingClientRect();
      const target = storyImageTargetRect(box,picture.naturalWidth,picture.naturalHeight,item);
      if (!target) return null;
      const point = localPoint(target.left,target.top-target.height*.28);
      return {left:point.left,top:point.top,size:64,image:true};
    };
    const guide = () => {
      if (lockedRef.current || guideStarted || config.handEnabled === false || !config.handImageUrl || seenWords.has('story-image-vocabulary-hand')) return;
      if (config.liftEnabled && !imageReady) return;
      if (!picture.complete || !(picture.naturalWidth > 0) || !handRef.current?.complete || !(handRef.current.naturalWidth > 0)) return;
      if (!(picture.getBoundingClientRect().width > 0 && picture.getBoundingClientRect().height > 0)) return;
      const imageItem = imageReady && config.imageClickEnabled !== false ? targetable[0] : null;
      const button = imageItem ? null : buttons().find(button=>storyVocabularyWordVisible(button,root));
      const item = imageItem || items.find(item=>item.id===button?.dataset.storyImageWord);
      if ((!button && !imageItem) || !item) return;
      guideStarted = true; guideArrived = false;
      const version = ++guideVersion;
      seenWords.add('story-image-vocabulary-hand');
      setHand(imageItem ? positionImageHand(imageItem) : positionHand(button));
      const arrive = () => {
        if (version !== guideVersion || disposed || guideArrived) return;
        guideArrived = true; showTarget(item);
        schedule(() => { if (version===guideVersion) setHand(null); },220);
      };
      // React places the hand at its exact endpoint before this inner-only motion.
      schedule(() => {
        if (version !== guideVersion) return;
        const sprite = handRef.current;
        const reduced = view?.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
        if (!sprite || reduced || typeof sprite.animate !== 'function') { arrive(); return; }
        motion = sprite.animate([{transform:'translateY(-14px)'},{transform:'translateY(0)'}],
          {duration:850,easing:'ease-in-out',fill:'both'});
        motion.finished.then(arrive).catch(()=>{});
        schedule(arrive,1000);
      },30);
    };
    const measure = () => {
      if (disposed) return;
      const contentBox = root.getBoundingClientRect(), pictureBox = picture.getBoundingClientRect();
      const nextGeometry = [contentBox.left,contentBox.top,contentBox.width,contentBox.height,
        pictureBox.left,pictureBox.top,pictureBox.width,pictureBox.height].join(',');
      if (geometryKey !== undefined && nextGeometry !== geometryKey) cancelGuide();
      geometryKey = nextGeometry;
      if (liftRequested || regionRequested) {
        // A cached sprite may finish before the original picture supplies its dimensions.
        // Validate it again on the original image's load, before hiding that original.
        liftSceneRef.current?.querySelectorAll('img[data-story-lift-source]').forEach(image=>{
          recordLiftAsset(image,image.getAttribute('src'),liftKey);
        });
        const contained = containedStoryImageRect(pictureBox,picture.naturalWidth,picture.naturalHeight);
        const point = contained && localPoint(contained.left,contained.top);
        const next = contained && {left:point.left,top:point.top,width:contained.width/point.scaleX,
          height:contained.height/point.scaleY,borderRadius:view?.getComputedStyle(picture).borderRadius || '0px'};
        setLiftBox(previous => sameBox(previous,next) ? previous : next);
      }
      const nextPart = root.querySelector('.story-page-reading')?.dataset.readingPart;
      if (nextPart !== part) {
        part = nextPart; cancelGuide(); selectionVersion += 1; selection=null;
        clearPressed(); setRing(null); setLiftSelection(null); stopRef.current();
      }
      if (selection) {
        const imageSelection = imageReady && config.imageClickEnabled !== false && targetable.some(target=>target.id===selection.id);
        if (!imageSelection && !visibleButton(selection.id)) { selectionVersion += 1; selection=null; clearPressed(); setRing(null); setLiftSelection(null); }
        else if (!imageReady || !targetable.some(target=>target.id===selection.id)) setRing(previous => { const next = positionRing(selection); return sameBox(previous,next) ? previous : next; });
      }
      guide();
    };
    const resized = () => { cancelGuide(); measure(); };
    root.addEventListener('click',click);
    picture.addEventListener('load',measure);
    handImage?.addEventListener('load',measure);
    view?.addEventListener('resize',resized);
    const resize = typeof ResizeObserver !== 'undefined' ? new ResizeObserver(measure) : null;
    resize?.observe(root); resize?.observe(picture);
    const mutations = typeof MutationObserver !== 'undefined' ? new MutationObserver(measure) : null;
    mutations?.observe(root,{subtree:true,attributes:true,attributeFilter:['style','data-reading-part','hidden','aria-hidden']});
    measure(); schedule(measure,250);
    return () => {
      disposed = true; guideVersion += 1; selectionVersion += 1;
      selectImageRef.current = null;
      timers.forEach(clearTimeout); motion?.cancel(); clearPressed(); stopRef.current();
      root.removeEventListener('click',click); picture.removeEventListener('load',measure);
      handImage?.removeEventListener('load',measure); view?.removeEventListener('resize',resized);
      resize?.disconnect(); mutations?.disconnect();
    };
  }, [contentRef,contentKey,config,enabled,items,seen,liftReady,imageReady,liftRequested,regionRequested,sprites,targetable,locked]);

  const pointerTarget = (clientX,clientY) => {
    if (lockedRef.current || !imageReady || config.imageClickEnabled === false) return null;
    const enabledIds = new Set(items.map(item=>item.id));
    return pickStoryVocabularyTarget(liftReady ? sprites.map(item=>{
      const cached = liftMasks.current.items.get(item.id);
      return {id:item.id,static:item.static,enabled:enabledIds.has(item.id),mask:cached?.mask,rect:cached?.image?.getBoundingClientRect()};
    }) : [],regionItems.map(item=>({id:item.id,enabled:enabledIds.has(item.id),hitPriority:item.hitPriority,
      mask:regionMasks.get(item.id),rect:liftSceneRef.current?.getBoundingClientRect()})),clientX,clientY);
  };
  const labelItem=items.find(item=>item.id===liftSelection?.id);
  const outlineColor=colorForOutline(labelItem);
  const contours=useMemo(()=>{
    const sources=new Map();if(locked || !imageReady)return sources;
    for(const item of [...sprites,...regionItems.filter(item=>!sprites.some(sprite=>sprite.id===item.id))]){
      if(!item.liftOutlineEnabled || item.static)continue;
      const source=objectOutlineSource(regionMasks.get(item.id) || liftMasks.current.items.get(item.id)?.mask,colorForOutline(item),liftBox,contentRef.current?.ownerDocument);
      if(source)sources.set(item.id,source);
    }
    return sources;
  },[locked,liftReady,imageReady,sprites,liftBox,contentRef,regionItems,regionMasks]);
  const calloutColor=labelItem?.liftOutlineEnabled ? outlineColor : '#1A2B4A';
  const visibleCallout=!locked && callout?.targetId===liftSelection?.id ? callout : null;
  const arrow=visibleCallout?.arrow;
  let arrowHead='';
  if(arrow){
    const dx=arrow.x2-arrow.x1,dy=arrow.y2-arrow.y1,length=Math.hypot(dx,dy)||1,ux=dx/length,uy=dy/length;
    const x=arrow.x2-ux*9,y=arrow.y2-uy*9;
    arrowHead=`M ${arrow.x2} ${arrow.y2} L ${x-uy*4} ${y+ux*4} L ${x+uy*4} ${y-ux*4} Z`;
  }

  if (!enabled) return null;
  return <>
    <style dangerouslySetInnerHTML={{__html:STORY_IMAGE_VOCABULARY_CSS}} />
    <div ref={layerRef} className="story-image-vocabulary-layer" data-story-image-vocabulary
      data-story-visual-pending={liftRequested && !liftReady && !liftAssets.failed ? 'true' : undefined}
      data-story-visual-fallback={liftAssets.failed ? 'true' : undefined}
      data-story-interactions-locked={String(locked)}
      data-story-image-playing={!locked && playingId || undefined} data-story-word-audio-playing={!locked && playingId || undefined}
      aria-hidden={failed || imageReady ? undefined : true}>
      {(liftRequested || regionRequested) && <div key={liftKey} ref={liftSceneRef} className="story-image-lift-scene" data-story-image-lift
        data-story-region-ready={String(regionReady)} data-story-lift-ready={String(liftReady)} data-story-image-lift-ready={String(liftReady)} data-story-lift-mask-ready={String(liftMasksReady)} data-story-lift-selected={!locked && liftSelection?.id || undefined}
        style={{left:liftBox?.left || 0,top:liftBox?.top || 0,width:liftBox?.width || 0,height:liftBox?.height || 0,
          borderRadius:liftBox?.borderRadius,visibility:imageReady && liftBox ? 'visible' : 'hidden',
          pointerEvents:imageReady && !locked && config.imageClickEnabled !== false ? 'auto' : 'none'}}
        onPointerDown={event=>{
          if(event.isPrimary === false)return;
          event.preventDefault();
          const focused=event.currentTarget.ownerDocument.activeElement;
          if(focused?.matches?.('button.story-image-word,button.story-image-lift-hit'))focused.blur();
        }}
        onPointerMove={event=>{event.currentTarget.style.cursor=pointerTarget(event.clientX,event.clientY) ? 'pointer' : 'default';}}
        onClick={event=>{
          if (!event.detail) return;
          const id=pointerTarget(event.clientX,event.clientY);
          if (!id) return;
          event.preventDefault();event.stopPropagation();selectImageRef.current?.(id);
        }}>
        <img className="story-image-lift-background" data-story-lift-source src={config.liftSceneUrl} alt="" draggable="false" style={{visibility:liftReady ? 'visible' : 'hidden'}}
          onLoad={event=>recordLiftAsset(event.currentTarget,config.liftSceneUrl)} onError={()=>failLiftAsset()} />
        {sprites.map(item=>{
          const motionItem=!locked && !item.static && config.liftMotionEnabled !== false ? storyLiftMotionItem(item,liftSelection?.id,sprites) : null;
          const originItem=motionItem || item;
          const configuredScale=Number(originItem.liftScale);
          const scale=Number.isFinite(configuredScale) ? Math.max(1.02,Math.min(1.15,configuredScale)) : 1.1;
          const frame=spriteFrames.get(item.id) || {left:0,top:0,width:100,height:100};
          const transformStyle={left:`${frame.left}%`,top:`${frame.top}%`,width:`${frame.width}%`,height:`${frame.height}%`,right:'auto',bottom:'auto',
            transformOrigin:storyLiftFrameOrigin(frame,originItem.liftOriginX ?? originItem.x ?? 50,
              originItem.liftOriginY ?? Math.min(100,(originItem.y ?? 50)+(originItem.height ?? 0)/2)),
            '--story-lift-scale':scale};
          return <Fragment key={item.id}><img className={`story-image-lift-sprite${motionItem ? ' is-active' : ''}`}
            data-story-lift-source data-story-lift-sprite={item.id} data-story-lift-object={item.static ? undefined : item.id}
            data-story-lift-static-foreground={item.static || undefined} data-story-lift-press={motionItem ? liftSelection?.version : undefined}
            data-story-lift-motion-parent={motionItem?.id || undefined}
            crossOrigin={/^https:\/\//i.test(item.liftImageUrl) ? 'anonymous' : undefined}
            src={item.liftImageUrl} alt="" draggable="false"
            style={{...transformStyle,visibility:liftReady ? 'visible' : 'hidden'}}
            onLoad={event=>recordLiftAsset(event.currentTarget,item.liftImageUrl)} onError={()=>failLiftAsset()} />
            {!locked && contours.has(item.id) && <img className={`story-image-lift-sprite story-image-lift-outline${motionItem ? ' is-active' : ''}`}
              data-story-lift-outline={item.id===labelItem?.id ? item.id : undefined} data-story-lift-outline-layer={item.id}
              data-story-outline-color={colorForOutline(item)} src={contours.get(item.id)} alt="" aria-hidden="true"
              draggable="false" style={{...transformStyle,visibility:item.id===labelItem?.id && (liftReady || regionMasks.has(item.id)) ? 'visible' : 'hidden'}} />}
          </Fragment>;
        })}
        {regionItems.filter(item=>!sprites.some(sprite=>sprite.id===item.id) && contours.has(item.id)).map(item=><img key={`contour-${item.id}`}
          className="story-image-lift-sprite story-image-lift-outline" data-story-lift-outline={item.id===labelItem?.id ? item.id : undefined}
          data-story-lift-outline-layer={item.id} data-story-outline-color={colorForOutline(item)} src={contours.get(item.id)}
          alt="" aria-hidden="true" draggable="false" style={{visibility:item.id===labelItem?.id && !locked ? 'visible' : 'hidden'}} />)}
        {imageReady && config.imageClickEnabled !== false && targetable.map(item=><button key={item.id}
          type="button" disabled={locked} className="story-image-lift-hit" data-story-lift-hit={item.id}
          aria-label={`${item.word}، سماع الاسم${item.recognitionOnly ? '' : ' وتكبير العنصر'}`} aria-pressed={!locked && liftSelection?.id===item.id}
          style={{right:`${100-item.x-item.width/2}%`,bottom:`${100-item.y-item.height/2}%`,width:`${item.width}%`,height:`${item.height}%`}}
          onPointerDown={event=>{if(event.isPrimary !== false)event.preventDefault();}}
          onClick={event=>{event.preventDefault();event.stopPropagation();if(!event.detail)selectImageRef.current?.(item.id);}} />)}
      </div>}
      {!locked && imageReady && labelItem && config.liftLabelEnabled!==false && <>
        {visibleCallout && arrow && config.liftArrowEnabled!==false && <svg className="story-image-lift-arrow" data-story-lift-arrow
          data-story-arrow-target={labelItem.id} viewBox={`0 0 ${visibleCallout.width} ${visibleCallout.height}`} aria-hidden="true">
          <line x1={arrow.x1} y1={arrow.y1} x2={arrow.x2} y2={arrow.y2} stroke="#fffdf5" strokeWidth="5" strokeLinecap="round" />
          <line data-story-lift-arrow-line x1={arrow.x1} y1={arrow.y1} x2={arrow.x2} y2={arrow.y2} stroke={calloutColor} strokeWidth="2.25" strokeLinecap="round" />
          <path d={arrowHead} fill={calloutColor} stroke="#fffdf5" strokeWidth="3" strokeLinejoin="round" paintOrder="stroke" />
        </svg>}
        <span ref={labelRef} className="story-image-lift-label" data-story-lift-label data-story-callout-target={labelItem.id}
          data-story-callout-placement={visibleCallout?.placement} aria-live="polite" aria-hidden={visibleCallout ? undefined : true}
          style={{left:visibleCallout?.card.x || 0,top:visibleCallout?.card.y || 0,visibility:visibleCallout ? 'visible' : 'hidden',
            color:calloutColor,boxShadow:labelItem.liftOutlineEnabled ? `inset 0 0 0 1px ${outlineColor}66` : undefined}}>{labelItem.word}</span>
      </>}
      {!locked && ring && <span className="story-image-vocabulary-ring" data-story-image-ring data-story-image-target={ring.targetId}
        style={{left:ring.left,top:ring.top,width:ring.width,height:ring.height}} />}
      {!locked && config.handEnabled !== false && config.handImageUrl && <span className="story-image-vocabulary-hand"
        style={{left:hand?.left || 0,top:hand?.top || 0,width:64,height:64,visibility:hand ? 'visible' : 'hidden'}}>
        <img ref={handRef} src={config.handImageUrl} alt="" width="144" height="144" draggable="false" />
      </span>}
      {!locked && hand && <span className="story-image-vocabulary-hint" style={{left:hand.left,top:Math.max(0,hand.top-85)}}>{hand.image ? 'المس العنصر داخل الصورة' : 'المس الكلمة الملوّنة'}</span>}
      {!locked && failed && <p className="story-image-vocabulary-error" role="status">المس الكلمة مرة أخرى لسماع اسمها.</p>}
    </div>
  </>;
}
