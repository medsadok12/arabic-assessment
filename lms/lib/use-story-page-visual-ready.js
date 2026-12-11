'use client';
import { useCallback, useEffect, useMemo, useState } from 'react';

const OPTIONAL_IMAGE = '.story-image-vocabulary-hand,[data-story-lift-outline-layer]';
const MARKUP_PENDING = '[data-story-markup-ready="false"],[data-story-visual-pending="true"]';
const sourceKey = image => JSON.stringify([image.getAttribute('src'),image.getAttribute('srcset'),image.getAttribute('sizes')]);

// Readiness follows the actual rendered picture, including native scene layers.
// A hidden frame still has layout, so its pager and scene geometry can settle.
export function useStoryPageVisualReady(frameRef,contentKey,{enabled=true}={}) {
  const [attempt,setAttempt]=useState(0);
  const scope=useMemo(()=>JSON.stringify([contentKey,attempt,enabled]),[contentKey,attempt,enabled]);
  const [state,setState]=useState({scope:null,status:'loading'});
  const retry=useCallback(()=>setAttempt(value=>value+1),[]);
  useEffect(()=>{
    const frame=frameRef.current;
    let alive=true;
    const records=new Map();
    const report=status=>{if(alive)setState(previous=>previous.scope===scope&&previous.status===status ? previous : {scope,status});};
    if(!enabled){report('ready');return()=>{alive=false;};}
    if(!frame){report('loading');return()=>{alive=false;};}
    const release=record=>{
      record.active=false;
      record.image.removeEventListener('load',record.load);
      record.image.removeEventListener('error',record.error);
    };
    const current=record=>alive&&record.active&&records.get(record.image)===record
      &&sourceKey(record.image)===record.source&&frame.contains(record.image);
    const inspect=record=>{
      if(!current(record)||record.status!=='loading'||record.decoding)return;
      const image=record.image;
      if(!image.complete)return;
      if(!(image.naturalWidth>0)){record.status='error';return;}
      record.decoding=true;
      let decoded;
      try{decoded=image.decode ? image.decode() : undefined;}
      catch{record.status='error';record.decoding=false;return;}
      Promise.resolve(decoded).then(()=>{
        if(!current(record))return;
        record.decoding=false;
        record.status=image.complete&&image.naturalWidth>0 ? 'ready' : 'loading';
        scan();
      },()=>{
        if(!current(record))return;
        record.decoding=false;record.status='error';scan();
      });
    };
    function scan() {
      if(!alive)return;
      const images=[...frame.querySelectorAll('img')].filter(image=>!image.closest(OPTIONAL_IMAGE)
        &&!image.closest('[data-story-visual-fallback="true"]'));
      const wanted=new Set(images);
      for(const [image,record] of records)if(!wanted.has(image)||record.source!==sourceKey(image)){
        release(record);records.delete(image);
      }
      for(const image of images) {
        let record=records.get(image);
        if(!record) {
          record={image,source:sourceKey(image),status:'loading',decoding:false,active:true};
          record.load=()=>{if(current(record)){inspect(record);scan();}};
          record.error=()=>{if(current(record)){record.status='error';scan();}};
          records.set(image,record);
          image.addEventListener('load',record.load);image.addEventListener('error',record.error);
        }
        inspect(record);
      }
      const statuses=[...records.values()].map(record=>record.status);
      const pending=frame.matches(MARKUP_PENDING)||!!frame.querySelector(MARKUP_PENDING);
      report(statuses.includes('error') ? 'error' : pending||statuses.some(status=>status!=='ready') ? 'loading' : 'ready');
    }
    const observer=new MutationObserver(scan);
    observer.observe(frame,{childList:true,subtree:true,attributes:true,attributeFilter:[
      'src','srcset','sizes','data-story-markup-ready','data-story-visual-pending','data-story-visual-fallback','data-story-lift-outline-layer',
    ]});
    scan();
    return()=>{alive=false;observer.disconnect();for(const record of records.values())release(record);records.clear();};
  },[frameRef,scope,enabled]);
  return {status:!enabled ? 'ready' : state.scope===scope ? state.status : 'loading',retry,attempt};
}
