'use client';
import { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { containedStoryImageRect } from '../lib/story-image-vocabulary';
import { storySceneItems, storySceneLinkedItems, storySceneBounds, storySceneItemRect, storySceneContainedRect, storySceneMaskContains, storyScenePick, storySceneArrowAnchor, storyScenePolygon } from '../lib/story-scene';
import { useStoryWordAudio } from '../lib/use-story-word-audio';

const layoutEffect=typeof window==='undefined'?useEffect:useLayoutEffect;
const CSS=`
.story-scene-layer{position:absolute;inset:0;z-index:8;pointer-events:none;overflow:visible;}
.story-scene-picture{position:absolute;isolation:isolate;}
.story-scene-picture button.story-scene-object{cursor:inherit;}
.story-scene-background{position:absolute;inset:0;width:100%;height:100%;object-fit:contain;pointer-events:none;}
button.story-scene-object{position:absolute;margin:0;padding:0;border:0;background:transparent;display:block;cursor:pointer;transform-origin:center center;-webkit-tap-highlight-color:transparent;touch-action:manipulation;}
button.story-scene-object:disabled{opacity:1;cursor:default;}
button.story-scene-object:focus:not(:focus-visible){outline:none;box-shadow:none;}
.story-scene-object img{position:absolute;inset:0;width:100%;height:100%;object-fit:contain;user-select:none;pointer-events:none;}
.story-scene-modal{position:absolute;inset:0;z-index:70;background:rgba(255,255,255,.88);direction:rtl;color:#1A2B4A;font-family:var(--font-naskh),'Noto Naskh Arabic',serif;display:flex;flex-direction:column;align-items:center;justify-content:center;gap:12px;padding:12px;box-sizing:border-box;}
.story-scene-modal button.story-scene-object{filter:drop-shadow(0 12px 12px rgba(76,51,26,.16));}
.story-scene-label{position:relative;z-index:3;margin:0;text-align:center;font-size:clamp(42px,7vw,72px);font-weight:700;line-height:1.35;pointer-events:none;flex-shrink:0;}
.story-scene-arrow-caption{flex-shrink:0;pointer-events:none;}
.story-scene-arrow{position:absolute;inset:0;width:100%;height:100%;overflow:visible;pointer-events:none;z-index:2;}
.story-scene-actions{position:relative;z-index:3;display:flex;align-items:center;justify-content:center;gap:12px;flex-shrink:0;}
.story-scene-actions button{min-height:48px;padding:9px 22px;border-radius:14px;border:1px solid #EDE5D8;font:700 22px/1.5 var(--font-naskh),'Noto Naskh Arabic',serif;cursor:pointer;}
.story-scene-replay{background:#1A2B4A;color:#fff;}.story-scene-return{background:#F4E4B7;color:#1A2B4A;}
.story-scene-status{position:absolute;bottom:0;left:8px;right:8px;margin:0;text-align:center;font:700 14px/1.7 Cairo,Tajawal,sans-serif;color:#1A2B4A;background:#fffdf5;}
`;
function SceneObject({item,lifted=false,disabled=false,onLoad,onError,buttonRef,style,onClick,onPointerMove}) {
  const split=item.foreground.length>=3;
  return <button ref={buttonRef} type="button" disabled={disabled} className="story-scene-object" data-story-scene-object={item.id}
    aria-label={`${item.word}، ${lifted?'إعادة سماع الاسم':'إخراج العنصر من الصورة وسماع اسمه'}`} aria-haspopup={lifted?undefined:'dialog'}
    style={{left:`${item.x}%`,top:`${item.y}%`,width:`${item.width}%`,height:`${item.height}%`,zIndex:split&&!lifted?undefined:item.zIndex,...style}}
    onClick={onClick} onPointerMove={onPointerMove}>
    <img crossOrigin="anonymous" src={item.imageUrl} alt="" draggable="false" onLoad={onLoad} onError={onError}
      style={{zIndex:item.zIndex}} />
    {split&&!lifted&&<img crossOrigin="anonymous" src={item.imageUrl} alt="" draggable="false" aria-hidden="true"
      style={{zIndex:item.foregroundZ,clipPath:storyScenePolygon(item.foreground)}} />}
  </button>;
}
function groupLayers(selection,frame) {
  return selection.members.map(member=>({...member,rect:{
    left:frame.left+(member.rect.left-selection.from.left)/selection.from.width*frame.width,
    top:frame.top+(member.rect.top-selection.from.top)/selection.from.height*frame.height,
    width:member.rect.width/selection.from.width*frame.width,height:member.rect.height/selection.from.height*frame.height,
  }}));
}
function SceneGroup({selection,buttonRef,style,onClick,onPointerMove}) {
  const {item,from,members}=selection;
  return <button ref={buttonRef} type="button" className="story-scene-object" data-story-scene-object={item.id} data-story-scene-group
    aria-label={`${item.word}، إعادة سماع الاسم`} style={style} onClick={onClick} onPointerMove={onPointerMove}>
    {members.map(member=><span key={member.item.id} data-story-scene-member={member.item.id} style={{position:'absolute',
      left:`${(member.rect.left-from.left)/from.width*100}%`,top:`${(member.rect.top-from.top)/from.height*100}%`,
      width:`${member.rect.width/from.width*100}%`,height:`${member.rect.height/from.height*100}%`,
      zIndex:member.item.foreground.length?undefined:member.item.zIndex}}>
      <img crossOrigin="anonymous" src={member.item.imageUrl} alt="" draggable="false" style={{zIndex:member.item.zIndex}} />
      {member.item.foreground.length>=3&&<img crossOrigin="anonymous" src={member.item.imageUrl} alt="" draggable="false" aria-hidden="true"
        style={{zIndex:member.item.foregroundZ,clipPath:storyScenePolygon(member.item.foreground)}} />}
    </span>)}
  </button>;
}

function LiftDialog({target,selection,config,sound,play,stop,failed,onRestore,sourceRect}) {
  const dialog=useRef(null),object=useRef(null),replay=useRef(null),back=useRef(null),motion=useRef(null),returning=useRef(false),alive=useRef(false);
  const arrowSvg=useRef(null),caption=useRef(null);
  const cancelMotion=useCallback(()=>{const pending=motion.current;motion.current=null;pending?.cancel();},[]);
  const callbacks=useRef({onRestore,stop,sourceRect});callbacks.current={onRestore,stop,sourceRect};
  const [box,setBox]=useState(null),[arrow,setArrow]=useState(null);
  const item=selection.item;
  const grouped=selection.members.length>1;
  const showLabel=config.labelEnabled&&item.labelEnabled;
  const showArrow=config.arrowEnabled===true&&item.arrowEnabled!==false;
  const anchor=useMemo(()=>{
    if(!showArrow)return null;
    const reference={left:0,top:0,width:selection.naturalWidth,height:selection.naturalHeight};
    const layers=grouped?groupLayers(selection,reference):[{item,rect:reference,mask:selection.mask}];
    const point=storySceneArrowAnchor(layers,item.id);
    return point?{x:point.x/reference.width,y:point.y/reference.height}:null;
  },[selection,grouped,item,showArrow]);
  const hitsLifted=event=>grouped
    ?storyScenePick(groupLayers(selection,event.currentTarget.getBoundingClientRect()),event.clientX,event.clientY)
    :storySceneMaskContains(event.currentTarget.getBoundingClientRect(),selection.mask,event.clientX,event.clientY);
  const mayMove=config.motionEnabled&&item.motionEnabled&&selection.members.every(member=>member.item.motionEnabled!==false);
  const canPlay=sound&&config.audioEnabled&&item.audioEnabled&&!!item.audioUrl;
  layoutEffect(()=>{alive.current=true;return()=>{alive.current=false;cancelMotion();};},[cancelMotion]);
  layoutEffect(()=>{
    const measure=()=>{
      cancelMotion();returning.current=false;
      const width=target.clientWidth,height=target.clientHeight,size=Math.min(width*.68,Math.max(70,height-200),360);
      const fitted=grouped?storySceneContainedRect({left:0,top:0,width:size,height:size},selection.naturalWidth,selection.naturalHeight):null;
      setBox({width:fitted?.width||size,height:fitted?.height||size,labelSize:Math.min(72,Math.max(32,height*.12))});
    };
    measure();const resize=typeof ResizeObserver!=='undefined'?new ResizeObserver(measure):null;resize?.observe(target);
    return()=>{resize?.disconnect();cancelMotion();};
  },[target,cancelMotion,grouped,selection.naturalWidth,selection.naturalHeight]);
  layoutEffect(()=>{
    if(!box||!object.current)return;
    const destination=storySceneContainedRect(object.current.getBoundingClientRect(),selection.naturalWidth,selection.naturalHeight),from=selection.from;
    if(!destination)return;
    const reduced=target.ownerDocument.defaultView?.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
    if(mayMove&&!reduced&&typeof object.current.animate==='function') {
      const dx=from.left-destination.left+(from.width-destination.width)/2,dy=from.top-destination.top+(from.height-destination.height)/2;
      motion.current=object.current.animate([{transform:`translate(${dx}px,${dy}px) scale(${from.width/destination.width},${from.height/destination.height})`},{transform:'none'}],
        {duration:420,easing:'cubic-bezier(.2,.8,.2,1)'});
    }
    (canPlay?replay.current:back.current)?.focus({preventScroll:true});
    return cancelMotion;
  },[selection,box,mayMove,canPlay,target,cancelMotion]);
  layoutEffect(()=>{
    if(!box||!showArrow||!anchor)return;
    const view=target.ownerDocument.defaultView;let frame=null;
    const measure=()=>{
      if(returning.current){setArrow(null);return;}
      const svg=arrowSvg.current?.getBoundingClientRect(),label=caption.current?.getBoundingClientRect();
      const paint=object.current&&storySceneContainedRect(object.current.getBoundingClientRect(),selection.naturalWidth,selection.naturalHeight);
      if(svg?.width>0&&svg.height>0&&label&&paint) {
        const next={width:svg.width,height:svg.height,x1:label.left+label.width/2-svg.left,y1:label.top-3-svg.top,
          x2:paint.left+anchor.x*paint.width-svg.left,y2:paint.top+anchor.y*paint.height-svg.top};
        setArrow(previous=>previous&&Object.keys(next).every(key=>Math.abs(previous[key]-next[key])<.2)?previous:next);
      }
      if(motion.current?.playState==='running'&&view?.requestAnimationFrame)frame=view.requestAnimationFrame(measure);
    };
    const refresh=()=>{if(frame!==null)view?.cancelAnimationFrame?.(frame);frame=null;measure();};
    refresh();const resize=typeof ResizeObserver!=='undefined'?new ResizeObserver(refresh):null;
    for(const node of [target,object.current,caption.current])if(node)resize?.observe(node);
    view?.addEventListener('resize',refresh);
    return()=>{resize?.disconnect();view?.removeEventListener('resize',refresh);if(frame!==null)view?.cancelAnimationFrame?.(frame);};
  },[box,showArrow,showLabel,anchor,selection,target]);
  useEffect(()=>{
    const previous=new Map();
    for(const child of target.children)if(child!==dialog.current&&!child.contains(dialog.current)) {
      previous.set(child,child.inert);child.inert=true;
    }
    return()=>{for(const [child,inert] of previous)child.inert=inert;};
  },[target]);
  const close=()=>{
    if(returning.current)return;
    callbacks.current.stop();cancelMotion();setArrow(null);
    const reduced=target.ownerDocument.defaultView?.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
    const button=object.current,to=callbacks.current.sourceRect(selection);
    if(mayMove&&!reduced&&button?.animate&&to?.width>0) {
      returning.current=true;
      const from=storySceneContainedRect(button.getBoundingClientRect(),selection.naturalWidth,selection.naturalHeight);
      if(!from){callbacks.current.onRestore(item.id);return;}
      const dx=to.left-from.left+(to.width-from.width)/2,dy=to.top-from.top+(to.height-from.height)/2;
      const pending=button.animate([{transform:'none'},{transform:`translate(${dx}px,${dy}px) scale(${to.width/from.width},${to.height/from.height})`}],{duration:260,easing:'ease-in-out',fill:'forwards'});
      motion.current=pending;
      pending.onfinish=()=>{if(alive.current&&motion.current===pending)callbacks.current.onRestore(item.id);};
    }else callbacks.current.onRestore(item.id);
  };
  const arrowPath=()=>{
    const dx=arrow.x1-arrow.x2,dy=arrow.y1-arrow.y2,length=Math.hypot(dx,dy);
    if(length<1)return '';
    const ux=dx/length,uy=dy/length;
    return `M ${arrow.x1} ${arrow.y1} L ${arrow.x2} ${arrow.y2} M ${arrow.x2+ux*8-uy*4} ${arrow.y2+uy*8+ux*4} L ${arrow.x2} ${arrow.y2} L ${arrow.x2+ux*8+uy*4} ${arrow.y2+uy*8-ux*4}`;
  };
  const keyDown=event=>{
    if(event.key==='Escape'){event.preventDefault();event.stopPropagation();close();}
    if(event.key==='Tab') {
      const buttons=[object.current,canPlay?replay.current:null,back.current].filter(Boolean),index=buttons.indexOf(target.ownerDocument.activeElement);
      if(event.shiftKey&&index<=0){event.preventDefault();buttons.at(-1)?.focus();}
      else if(!event.shiftKey&&index===buttons.length-1){event.preventDefault();buttons[0]?.focus();}
    }
  };
  return createPortal(<div ref={dialog} role="dialog" aria-modal="true" aria-label={item.word}
    className="story-scene-modal" data-story-scene-modal data-story-word-audio-playing={undefined}
    onKeyDown={keyDown} onClick={event=>{if(!event.target.closest('button'))close();}}>
    {box&&(grouped?<SceneGroup selection={selection} buttonRef={object} style={{position:'relative',left:'auto',top:'auto',width:box.width,height:box.height,zIndex:1,flex:'0 0 auto'}}
      onPointerMove={event=>{event.currentTarget.style.cursor=hitsLifted(event)?'pointer':'default';}}
      onClick={event=>{event.stopPropagation();if(event.detail===0||hitsLifted(event))play(item);}} />
      :<SceneObject item={item} lifted buttonRef={object} style={{position:'relative',left:'auto',top:'auto',width:box.width,height:box.height,zIndex:1,flex:'0 0 auto'}}
        onPointerMove={event=>{event.currentTarget.style.cursor=hitsLifted(event)?'pointer':'default';}}
        onClick={event=>{event.stopPropagation();if(event.detail===0||hitsLifted(event))play(item);}} />)}
    {showArrow&&<svg ref={arrowSvg} className="story-scene-arrow" data-story-scene-arrow aria-hidden="true" focusable="false" viewBox={arrow?`0 0 ${arrow.width} ${arrow.height}`:undefined}>
      {arrow&&<path d={arrowPath()} data-arrow-tip-x={arrow.x2} data-arrow-tip-y={arrow.y2} fill="none" stroke="#B68C37" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round" opacity=".8"/>}
    </svg>}
    {showLabel?<p ref={caption} className="story-scene-label" style={{fontSize:box?.labelSize}}>{item.word}</p>
      :showArrow&&<div ref={caption} className="story-scene-arrow-caption" aria-hidden="true" style={{height:(box?.labelSize||72)*1.35,width:'100%'}}/>}
    <div className="story-scene-actions">
      {canPlay&&<button ref={replay} type="button" className="story-scene-replay" onClick={()=>play(item)}>استمع</button>}
      <button ref={back} type="button" className="story-scene-return" onClick={close}>إرجاع</button>
    </div>
    {failed&&<p className="story-scene-status" role="status">اضغط «استمع» لتشغيل الصوت.</p>}
  </div>,target);
}

export default function StorySceneLayers({contentRef,config,active=true,locked=false,sound=true,onInteract,onAudioStop,resolveAudioSource}) {
  const items=useMemo(()=>storySceneItems(config),[config]);
  const layer=useRef(null),pictureRef=useRef(null),masks=useRef(new Map()),buttons=useRef(new Map()),pictureBox=useRef(null);
  const [geometry,setGeometry]=useState(null),[loaded,setLoaded]=useState(()=>new Set()),[assetError,setAssetError]=useState(false);
  const [selection,setSelection]=useState(null),[target,setTarget]=useState(null);
  const interaction=useRef(onInteract);interaction.current=onInteract;
  const enabled=!!(config.enabled&&items.length);
  const canInteract=enabled&&active&&!locked;
  const interactionAllowed=useRef(canInteract);interactionAllowed.current=canInteract;
  // يبقى تركيب الصورة ثابتًا؛ القفل يمنع التعلم باللمس حتى اكتمال قراءة الصفحة.
  const visibleSelection=canInteract?selection:null;
  const hiddenIds=new Set(visibleSelection?.hiddenMembers.map(member=>member.item.id));
  const {play:playAudio,stop,failed,playingId}=useStoryWordAudio({enabled:canInteract&&sound&&config.audioEnabled,resolveAudioSource});
  const play=useCallback(item=>{if(!interactionAllowed.current)return;interaction.current?.();return playAudio(item);},[playAudio]);
  useEffect(()=>{onAudioStop?.(stop);return()=>onAudioStop?.(null);},[onAudioStop,stop]);
  useEffect(()=>{if(!active||locked){setSelection(null);stop();}},[active,locked,stop]);
  const required=useMemo(()=>[...(config.backgroundEnabled&&config.backgroundUrl?[config.backgroundUrl]:[]),...items.map(item=>item.imageUrl)],[config,items]);
  const ready=required.every(url=>loaded.has(url));
  const imageReady=event=>{
    const image=event.currentTarget,url=image.getAttribute('src');
    setLoaded(previous=>previous.has(url)?previous:new Set([...previous,url]));
    const id=image.closest('[data-story-scene-object]')?.dataset.storySceneObject;
    if(id)try{
      const canvas=image.ownerDocument.createElement('canvas');canvas.width=image.naturalWidth;canvas.height=image.naturalHeight;
      const ctx=canvas.getContext('2d',{willReadFrequently:true});ctx.drawImage(image,0,0);
      masks.current.set(id,{width:canvas.width,height:canvas.height,pixels:ctx.getImageData(0,0,canvas.width,canvas.height).data});
    }catch{masks.current.delete(id);setAssetError(true);}
  };
  layoutEffect(()=>{
    const root=contentRef.current,overlay=layer.current;
    if(!enabled||!root||!overlay)return;
    const picture=root.querySelector('.story-page-illustrations img')||root.querySelector('img');
    if(!picture)return;
    pictureRef.current=picture;
    setTarget(root.closest('.sfb-fullscreen')||overlay.parentElement);
    const measure=()=>{
      const rect=containedStoryImageRect(picture.getBoundingClientRect(),picture.naturalWidth,picture.naturalHeight);
      pictureBox.current=rect;if(!rect)return;
      const base=overlay.getBoundingClientRect(),sx=overlay.offsetWidth>0?base.width/overlay.offsetWidth:1,sy=overlay.offsetHeight>0?base.height/overlay.offsetHeight:1;
      const next={left:(rect.left-base.left)/(sx||1),top:(rect.top-base.top)/(sy||1),width:rect.width/(sx||1),height:rect.height/(sy||1)};
      setGeometry(previous=>previous&&Object.keys(next).every(key=>Math.abs(previous[key]-next[key])<.2)?previous:next);
    };
    measure();picture.addEventListener('load',measure);
    const resize=typeof ResizeObserver!=='undefined'?new ResizeObserver(measure):null;resize?.observe(root);resize?.observe(picture);
    const changes=typeof MutationObserver!=='undefined'?new MutationObserver(measure):null;
    changes?.observe(root,{subtree:true,attributes:true,attributeFilter:['style','hidden','data-reading-part']});
    root.ownerDocument.defaultView?.addEventListener('resize',measure);
    return()=>{picture.removeEventListener('load',measure);resize?.disconnect();changes?.disconnect();root.ownerDocument.defaultView?.removeEventListener('resize',measure);};
  },[contentRef,enabled]);
  layoutEffect(()=>{
    const picture=pictureRef.current;
    if(!enabled||!picture)return;
    const previous=picture.style.visibility;
    if(ready&&!assetError)picture.style.visibility='hidden';
    return()=>{picture.style.visibility=previous;};
  },[enabled,ready,assetError]);
  const sourceRect=useCallback(item=>pictureBox.current?storySceneItemRect(pictureBox.current,item):null,[]);
  const sourceSpriteRect=useCallback(item=>{
    const rect=sourceRect(item),mask=masks.current.get(item.id);
    return rect&&mask?storySceneContainedRect(rect,mask.width,mask.height):null;
  },[sourceRect]);
  const sourceSelectionRect=useCallback(selected=>selected.members.length>1
    ?storySceneBounds(selected.members.map(member=>sourceRect(member.item)))
    :sourceSpriteRect(selected.item),[sourceRect,sourceSpriteRect]);
  const choose=(item,event)=>{
    if(!interactionAllowed.current||!ready||assetError||selection)return;
    event?.preventDefault();event?.stopPropagation();
    const hiddenMembers=storySceneLinkedItems(items,item.id).map(member=>({item:member,
      rect:buttons.current.get(member.id)?.getBoundingClientRect(),mask:masks.current.get(member.id)}));
    if(!hiddenMembers.length||hiddenMembers.some(member=>!member.mask||!member.rect))return;
    // Hide carried objects in the original scene too, even when the naming
    // picture teaches the parent alone. Restore the whole group on return.
    const members=item.includeChildrenInSelection===false
      ?hiddenMembers.filter(member=>member.item.id===item.id):hiddenMembers;
    const selected=members.find(member=>member.item.id===item.id),mask=selected.mask;
    const grouped=members.length>1;
    const from=grouped?storySceneBounds(members.map(member=>member.rect)):storySceneContainedRect(selected.rect,mask.width,mask.height);
    if(!from?.width)return;
    setSelection({item,members,hiddenMembers,from,naturalWidth:grouped?from.width:mask.width,naturalHeight:grouped?from.height:mask.height,mask});play(item);
  };
  const hit=(x,y)=>storyScenePick(items.map(item=>({item,rect:sourceRect(item),mask:masks.current.get(item.id)})),x,y);
  const click=event=>{
    if(!interactionAllowed.current||selection)return;
    if(event.detail===0){const id=event.target.closest('[data-story-scene-object]')?.dataset.storySceneObject;const item=items.find(item=>item.id===id);if(item)choose(item,event);return;}
    const item=hit(event.clientX,event.clientY);if(item)choose(item,event);
    else event.stopPropagation();
  };
  const restore=id=>{stop();setSelection(null);setTimeout(()=>{if(interactionAllowed.current)buttons.current.get(id)?.focus({preventScroll:true});},0);};
  if(!enabled)return null;
  return <><style>{CSS}</style><div ref={layer} className="story-scene-layer" data-story-scene-layer
    data-story-visual-pending={!ready&&!assetError ? 'true' : undefined} data-story-visual-fallback={assetError ? 'true' : undefined}
    data-story-scene-locked={locked||undefined} data-story-word-audio-playing={canInteract?playingId||undefined:undefined}>
    {geometry&&<div className="story-scene-picture" style={{...geometry,backgroundColor:config.backgroundEnabled?config.backgroundColor:undefined,pointerEvents:canInteract&&ready&&!assetError?'auto':'none',visibility:ready&&!assetError?'visible':'hidden'}}
      role="group" aria-label="عناصر صورة القصة" aria-disabled={!canInteract} onClick={click}
      onPointerMove={event=>{event.currentTarget.style.cursor=canInteract&&hit(event.clientX,event.clientY)?'pointer':'default';}}
      onPointerLeave={event=>{event.currentTarget.style.cursor='';}}>
      {config.backgroundEnabled&&config.backgroundUrl&&<img crossOrigin="anonymous" className="story-scene-background" src={config.backgroundUrl} alt="" onLoad={imageReady} onError={()=>setAssetError(true)} />}
      {items.filter(item=>!hiddenIds.has(item.id)).map(item=><SceneObject key={item.id} item={item} disabled={!canInteract||!ready||assetError}
        buttonRef={button=>{if(button)buttons.current.set(item.id,button);else buttons.current.delete(item.id);}}
        onLoad={imageReady} onError={()=>setAssetError(true)} />)}
    </div>}
    {assetError&&<p className="story-scene-status" role="status">تعذّر تحميل عناصر الصورة.</p>}
    {!ready&&!assetError&&<p className="story-scene-status" role="status">تجهيز الصورة…</p>}
  </div>
  {visibleSelection&&target&&<LiftDialog target={target} selection={visibleSelection} config={config} sound={sound} play={play} stop={stop} failed={failed} onRestore={restore} sourceRect={sourceSelectionRect} />}
  </>;
}
