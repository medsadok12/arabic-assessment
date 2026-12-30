// Lesson 2, listening activity 3. Keep the audio-only recognition task separate.
const directory = '1/introductions/';
export const classMovie = directory + 'classroom-cd51876b4ded.mp4';
export const classPoster = directory + 'classroom-58802b84bd69.webp';
export const classMedia = {
  [classMovie]: 'cd51876b4ded93646b21247fd7e59d59acead56f29e19b592af90091cde2e149',
  [classPoster]: '58802b84bd694a7e42c4caef0805956cec0dcb5e29b66d3ac89fabc9e36fbed8',
};
export function withClassMedia(assets) {
  const next = {...assets};
  for (const [name, id] of Object.entries(classMedia)) next[name] = [id,id];
  return next;
}

export const dialogueStyles = `<style data-class-film>
#work.listen .class-film-stack{gap:clamp(9px,1.7dvh,18px);font:800 17px/1.3 var(--ui)}
#work.listen .class-film-frame{
 position:relative;overflow:hidden;isolation:isolate;background:#fff;
 height:clamp(115px,min(58vw,calc(var(--body) - clamp(210px,30dvh,290px))),640px);
 aspect-ratio:3/2;box-shadow:0 0 0 5px white,0 7px 18px #18245224;
 border-radius:clamp(14px,2.3dvh,24px)
}
.class-film-frame video{display:block;width:100%;height:100%;object-fit:contain;cursor:pointer}
.class-film-tools,.class-film-controls{display:flex;justify-content:center;align-items:center;gap:clamp(6px,1vw,14px)}
.class-film-tools{gap:clamp(12px,2.5vw,34px)}
.class-film-controls button{border:1px solid #d5cfee;border-radius:50%;background:#fff;color:#4937ae;
 width:44px;height:44px;box-shadow:0 3px 0 #dedcf0;gap:6px;font:800 17px/1.2 var(--ui)}
.class-film-controls button[data-turn="0"]{width:auto;padding-inline:16px;border-radius:15px;background:#583cc0;color:#fff;border-color:#4f33b2;box-shadow:0 3px 0 #3f2c92;font-size:16px}
.class-film-controls button:hover{border-color:#6449c6}
.class-film-controls button[aria-pressed="true"]{background:#086b5e;color:white;box-shadow:0 3px 0 #00574e;border-color:#086b5e}
.class-film-controls svg{width:18px;height:18px;fill:currentColor;flex:none}
.class-film-stack .class-film-error{font:700 15px/1.25 var(--ui);color:#9a301a}
@media(max-width:600px) and (orientation:portrait){
 #work.listen .class-film-frame{height:clamp(92px,min(58vw,calc(var(--body) - 285px)),375px)}
 .class-film-tools{flex-direction:column;gap:12px}
 .class-film-controls button{width:40px;height:40px}
 .class-film-controls button[data-turn="0"]{padding-inline:10px;font-size:14px}
}
@media(max-height:540px) and (orientation:landscape){
 #work.listen .class-film-stack{flex-direction:row;gap:5vw}
 #work.listen .class-film-frame{height:clamp(86px,min(32vw,calc(var(--body) - 122px)),255px)}
 .class-film-tools{flex-direction:column;gap:8px}
 .class-film-controls{display:grid;grid-template-columns:repeat(3,1fr);gap:7px}
 .class-film-controls button{width:36px;height:32px;font-size:15px}
 .class-film-controls button[data-turn="0"]{grid-column:1/-1;padding-inline:10px;font-size:13px}
 #work.listen+.yes{min-height:20px;font-size:16px}
 #work.listen+#feedback:empty{display:none}
}
</style>`;

// Install after the existing lesson code for both staff and learner editions.
// The original "I listened" button retains its action, state and scoring.
export function dialoguePlayer({movie,poster,cuts,lam=false}) {
 const last=cuts[cuts.length-1];
 const selector=lam
   ? '#work.listen.lamStage:not(.alifStage) > .duo > img.scene[src="art/scene3.webp"]'
   : '#work.listen > .stack > img.scene';
 const confirm=lam?'.stack > button[data-do="said"]':'button[data-do="said"]';
 // The Lam exercise has an independent transcript and confirmation column.
 const attach=lam
   ? `stack.classList.add('lam-film-duo');
   img.replaceWith(frame);
   tools.append(bar);
   said.parentElement.prepend(tools);
   said.parentElement.append(message);paint();`
   : `stack.classList.add('class-film-stack');
   img.replaceWith(frame);said.replaceWith(tools);
   tools.append(bar,said);stack.append(message);paint();`;
 return `<script data-${lam?'lam':'class'}-film>
(()=>{
 'use strict';
 let mounted;
 const stops=${JSON.stringify(cuts)};
 const playIcon='<svg aria-hidden="true" viewBox="0 0 24 24"><path d="M5 3Q5 1 7 2L22 11Q23 12 22 13L7 22Q5 23 5 21Z"/></svg>';
 const pauseIcon='<svg aria-hidden="true" viewBox="0 0 24 24"><path d="M5 3H10V21H5ZM14 3H19V21H14Z"/></svg>';
 const labels={
   ar:['الْحِوَارُ كَامِلًا','الْعِبَارَةُ','إِيقَافٌ مُؤَقَّتٌ','تَعَذَّرَ التَّشْغِيلُ. حَاوِلْ مَرَّةً أُخْرَى.'],
   en:['Full dialogue','Line','Pause','Could not play the video. Try again.'],
   fr:['Tout le dialogue','Réplique','Pause','Lecture impossible. Réessaie.']
 };
 function install(img,said){
   const stack=img.parentElement;
   const lang=document.querySelector('#prompt')?.lang||'ar';
   const [all,one,pause,error]=labels[lang]||labels.ar;
   const frame=document.createElement('div');
   frame.className='class-film-frame';
   const video=document.createElement('video');
   video.width=960;video.height=640;video.playsInline=true;video.setAttribute('playsinline','');
   video.preload='metadata';video.poster='${poster}';
   video.setAttribute('aria-label',all);
   frame.append(video);
   const tools=document.createElement('div');
   tools.className='class-film-tools';
   const bar=document.createElement('div');
   bar.className='class-film-controls';bar.lang=lang;
   bar.dir=lang==='ar'?'rtl':'ltr';bar.setAttribute('role','group');bar.setAttribute('aria-label',all);
   const message=document.createElement('div');
   message.className='class-film-error';message.hidden=true;message.setAttribute('role','status');
   let selected=-1,until=${last},raf=0,serial=0,pending=null;
   const controls=[0,1,2,3].map(i=>{
     const b=document.createElement('button');
     b.type='button';b.dataset.turn=i;
     b.addEventListener('click',()=>toggle(i));bar.append(b);return b;
   });
   function paint(){
     controls.forEach((b,i)=>{
       const active=i===selected&&!video.paused;
       const name=i?one+' '+i:all;
       b.setAttribute('aria-pressed',String(active));
       b.setAttribute('aria-label',active?pause+' · '+name:name);
       b.title=b.getAttribute('aria-label');
       b.innerHTML=i?(active?pauseIcon:String(i)):(active?pauseIcon:playIcon)+all;
     });
   }
   function halt(reset=true){
     ++serial;cancelAnimationFrame(raf);raf=0;pending=null;
     if(reset)selected=-1;
     video.pause();paint();
   }
   function check(){
     if(selected<0||video.seeking||pending!==null||video.paused)return;
     if(video.currentTime>=until){
       const end=until;halt();
       if(end<${last})video.currentTime=end;
     }
   }
   function watch(){
     check();
     if(selected>=0&&!video.paused)raf=requestAnimationFrame(watch);
   }
   function failed(){
     halt();message.textContent=error;message.hidden=false;
   }
   function toggle(i){
     if(i===selected&&!video.paused){halt(false);return}
     const resume=i===selected&&!video.ended&&video.currentTime<until;
     const start=i?stops[i-1]:0;
     const id=++serial;
     message.hidden=true;
     window.Arem175?.stop();window.Arem174?.stop();window.stopLessonClip?.();
     document.dispatchEvent(new CustomEvent('lessonclip',{detail:'start'}));
     selected=i;until=i?stops[i]:${last};
     if(video.error)video.load();
     if(!resume){
       pending=video.readyState?null:start;
       try{video.currentTime=start}catch{pending=start}
     }
     try{
       const request=video.play();
       request?.catch(()=>{if(id===serial)failed()});
       cancelAnimationFrame(raf);watch();paint();
     }catch{failed()}
   }
   video.addEventListener('loadedmetadata',()=>{
     if(pending!==null){const t=pending;pending=null;video.currentTime=t}
   });
   video.addEventListener('click',()=>toggle(selected<0?0:selected));
   video.addEventListener('timeupdate',check);
   video.addEventListener('ended',()=>halt());
   video.addEventListener('pause',()=>{if(video.paused){cancelAnimationFrame(raf);paint()}});
   video.addEventListener('play',()=>{
     if(!video.isConnected||selected<0){video.pause();return}
     cancelAnimationFrame(raf);watch();paint();
   });
   video.addEventListener('error',()=>{if(video.isConnected)failed()});
   ${attach}
   video.src='${movie}';
   return {video,bar,halt};
 }
 function refresh(){
   if(mounted&&!mounted.video.isConnected){mounted.halt();mounted=null}
   if(mounted)return;
   const img=document.querySelector('${selector}');
   const said=img?.parentElement.querySelector('${confirm}');
   if(said)mounted=install(img,said);
 }
 function stop(){mounted?.halt()}
 window.addEventListener('click',e=>{
   if(!mounted||mounted.video===e.target||mounted.bar.contains(e.target))return;
   if(e.target.closest?.('button,a,input,select,summary,[role="button"],[data-clip]'))stop();
 },true);
 document.addEventListener('play',e=>{if(mounted&&e.target!==mounted.video)stop()},true);
 window.addEventListener('pagehide',stop);
 window.addEventListener('hashchange',stop);
 document.addEventListener('visibilitychange',()=>{if(document.hidden)stop()});
 new MutationObserver(refresh).observe(document.getElementById('page')||document.body,{subtree:true,childList:true});
 refresh();
})();
</script>`;
}

const player = dialoguePlayer({
  movie:classMovie.slice(directory.length), poster:classPoster.slice(directory.length),
  cuts:[0,3.17,5.85,8],
});

export function withClassFilm(name, bytes) {
  if(name !== directory+'index.html')return bytes;
  const html=bytes.toString('utf8');
  if(html.includes('<script data-class-film>'))return bytes;
  if(!html.includes('</head>')||!html.includes('</body>'))throw Error('Lesson 2 page structure changed');
  return Buffer.from(html.replace('</head>',()=>dialogueStyles+'\n</head>').replace('</body>',()=>player+'\n</body>'));
}
