import { m174Paths } from './m174-assets.mjs';

// Runs inside the authorised unit page, before its first lesson script.
// An ordered stimulus is one explicit request, cancelled as a unit.
export const player = String.raw`<script data-m174-player>
(()=>{
 'use strict';
 const files=${JSON.stringify(m174Paths)};
 const unit=new URL(/\/(greetings|introductions)\/(?:index\.html)?$/.test(location.pathname)?'../':'./',location.href);
 const url=k=>Object.hasOwn(files,k)?new URL('greetings/audio/'+files[k],unit).href:'';
 const escape=s=>String(s).replaceAll('&','&amp;').replaceAll('"','&quot;').replaceAll('<','&lt;').replaceAll('>','&gt;');
 const icon='<svg aria-hidden="true" focusable="false" width="19" height="19" viewBox="0 0 24 24" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" fill="none"><path d="M11 4 5 9H2v6h3l6 5Z M15 9q3 3 0 6 M18 5q7 7 0 14"/></svg>';
 const keys=k=>Array.isArray(k)?k:[k];
 function button(k,label){
  const list=keys(k),name=escape(label||'اِسْتَمِعْ');
  if(!list.length||list.some(x=>!url(x)))return '';
  return '<button type="button" class="m174-play" data-m174="'+list.join(' ')+'" aria-label="'+name+'" title="'+name+'" aria-pressed="false">'+icon+'</button>';
 }
 function parts(ids,label){
  const controls=ids.map((id,i)=>button(id,label+' '+(i+1)).replace('</button>','<b aria-hidden="true" data-ordinal="'+(i+1)+'"></b></button>'));
  if (controls.some(s=>!s))return '';
  return '<span class="orderParts" role="group" dir="rtl" aria-label="'+escape(label)+'">'+controls.join('')+'</span>';
 }
 let current,owner,timer,epoch=0;
 function stop(){
  ++epoch;clearTimeout(timer);
  if(current){current.onended=current.onerror=null;current.pause();current=null}
  if(owner){owner.setAttribute('aria-pressed','false');owner=null}
 }
 function play(k,control){
  const same=control&&owner===control;
  stop();if(same)return;
  const queue=keys(k).map(url);
  if(!queue.length||queue.some(x=>!x))return;
  window.stopLessonClip?.();
  document.querySelectorAll('audio,video').forEach(el=>{if(!el.paused)el.pause()});
  const id=epoch;
  owner=control;owner?.setAttribute('aria-pressed','true');
  const failed=()=>{
   if(id!==epoch)return;
   const target=owner?.closest('dialog[open]')||document.body;
   stop();
   const notice=document.createElement('div');
   notice.className='m174-error';notice.setAttribute('role','alert');
   notice.textContent='تَعَذَّرَ تَشْغِيلُ الصَّوْتِ. حَاوِلْ مَرَّةً أُخْرَى.';
   target.append(notice);setTimeout(()=>notice.remove(),3200);
  };
  const next=()=>{
   if(id!==epoch)return;
   if(!queue.length||(owner&&!owner.isConnected)){stop();return}
   const clip=current=new Audio(queue.shift());
   clip.onerror=failed;
   clip.onended=()=>{
    if(id!==epoch||clip!==current)return;
    if(!queue.length)stop();else timer=setTimeout(next,170);
   };
   try{clip.play()?.catch(failed)}catch{failed()}
  };
  next();
 }
 window.Arem174=Object.freeze({button,parts,url,play,stop});
 document.addEventListener('click',event=>{
  const btn=event.composedPath().find(el=>el?.matches?.('button[data-m174]'));
  if(!btn){if(current)stop();return}
  event.preventDefault();event.stopImmediatePropagation();
  if(!btn.disabled)play(btn.dataset.m174.split(' '),btn);
 },true);
 document.addEventListener('lessonclip',e=>{if(e.detail==='start')stop()},true);
 document.addEventListener('close',stop,true);
 document.addEventListener('visibilitychange',()=>{if(document.hidden)stop()});
 addEventListener('hashchange',stop);addEventListener('pagehide',stop);
})();
</script>
<style data-m174-player>
.orderParts{display:inline-flex;align-items:center;justify-content:center;gap:11px;margin:6px 10px;vertical-align:middle}
.orderParts button.m174-play{position:relative;flex:none;margin:0;width:44px;height:44px}
.orderParts b::after{content:attr(data-ordinal)}
#prompt:has(>.m175-cue)>.orderParts{grid-column:1/-1;justify-self:center}
.orderParts b{position:absolute;bottom:-5px;left:-5px;border:1px solid #ccc4ee;background:#fff;color:#402e99;border-radius:10px;min-width:18px;font:700 13px/18px Cairo,sans-serif}
.orderParts button:focus-visible{outline:3px solid #ab5200;outline-offset:3px}
button.m174-play{display:inline-flex;box-sizing:border-box;align-items:center;justify-content:center;flex:0 0 auto;width:clamp(32px,4.6dvh,42px);height:clamp(32px,4.6dvh,42px);min-width:0;min-height:0;vertical-align:middle;border-radius:50%;padding:2px;border:1px solid #cec5f5;box-shadow:none;background:#f3f0ff;color:#4e36a4;cursor:pointer;touch-action:manipulation}
button.m174-play svg{width:19px;height:19px;pointer-events:none}
button.m174-play:is(:hover,:focus-visible){background:#e4ddff;outline:2px solid #7551c6;outline-offset:1px}
button.m174-play[aria-pressed=true]{background:#583aba;color:#fff}
.m174-error{position:fixed;bottom:8vh;inset-inline:5%;margin:auto;z-index:9999;width:fit-content;background:#631934;color:#fff;font:bold 20px/1.5 sans-serif;padding:.45rem .9rem;border-radius:12px}
.wordsGrid6 .card6 .m174-term{display:flex;align-items:center;justify-content:center;gap:4px;line-height:1.38}
.wordsGrid6 .card6 button.m174-play{height:clamp(28px,4dvh,36px);width:clamp(28px,4dvh,36px)}
.wordsGrid6 .card6 .m174-term button svg{width:16px;height:16px}
@media(max-width:570px){.wordsGrid6 .card6 .m174-term{gap:1px;font-size:min(4.7vw,24px)}}
@media(max-height:480px){.wordsGrid6 .card6 .m174-term{font-size:min(4.6dvh,21px)}.wordsGrid6 .card6 button.m174-play{height:26px;width:26px}}
</style>`;
