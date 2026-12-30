// Lesson 1 / part 1 / activity 2 only. The film and its poster live in the
// same private, content-addressed release as the recordings.
export const gardenMovie = '1/greetings/garden-d5e9201260a5.mp4';
export const gardenPoster = '1/greetings/garden-d0abca05d463.webp';
export const gardenFiles = {
  [gardenMovie]: 'd5e9201260a5d22314b7c87b1b5e4c72153f5b32ea861fc779a6f5b9488f85e8',
  [gardenPoster]: 'd0abca05d463955e0b5ae0ad3723b72b56e6064bdbec7d6a177b8163deee1512',
};
export function withGardenAssets(assets) {
  const next = {...assets};
  for (const [name, id] of Object.entries(gardenFiles)) next[name] = [id,id];
  return next;
}

// The same script can be delivered standalone or in the private HTML.
// Retain the original separate speech, quiz, guide and teardown for each role.
export function withGardenVideo(source) {
  const start = source.indexOf('function mountDialogue(');
  if (start < 0) return source;
  const end = source.indexOf('function nav()',start);
  if (end < 0) throw Error('Missing dialogue navigation');
  let body = source.slice(start,end);
  const movieName = gardenMovie.split('/').pop();
  if (body.includes(movieName)) return source;
  // An already prepared dialogue keeps its player, scene timings and replay controls.
  const previous = 'src="garden-a32833875467.mp4"';
  if (body.includes(previous)) {
    return source.slice(0,start) + body.replace(previous, 'src="' + movieName + '"') + source.slice(end);
  }
  function edit(before,after) {
    if (!body.includes(before)) throw Error('Review the dialogue player: '+before.slice(0,26));
    body = body.replace(before, () => after);
  }
  function span(first,last,after) {
    const a = body.indexOf(first), b = body.indexOf(last, a+first.length);
    if (a<0 || b<0) throw Error('Review the dialogue player section: '+first);
    body = body.slice(0,a)+after+body.slice(b);
  }
  const sound = body.match(/<audio id="dialogue"[^>]* src="([^"]+)"[^>]*><\/audio>/);
  if (!sound) throw Error('Missing original recording for listening clues');
  edit(sound[0],'');
  edit('<main id="lesson">',`<style>
#picture #dialogue{position:absolute;inset:0;display:block;width:100%;height:100%;object-fit:contain;pointer-events:none}
#listening #faces{flex-direction:row-reverse}
@media(max-height:460px) and (orientation:landscape){
 #listening #rail{display:flex;min-height:34px}
 #rail .step{min-height:34px;font-size:17px;flex-direction:row}
 #rail .step i{width:24px}
 #listening .frame{width:min(100%,(100dvh - 171px)*1.5)}
}
</style><main id="lesson">`);
  edit('<span id="bubble" aria-hidden="true" class="wave"></span>',
    `<video id="dialogue" playsinline preload="none" aria-hidden="true" poster="${gardenPoster.split('/').pop()}" src="${movieName}"></video>`);
  edit('id="total">0:19','id="total">0:30');
  span('const frames=dialogueTurns.map','const scenes=[',`// Edit points at 24 fps. Speech times below refer to the mixed film, not the MP3.
const segments=[[102,217],[217,315],[315,526],[526,636]].map(([a,b])=>[a/24,b/24]);
const voices=[[5.23,6.445],[7.02,8.43],[9.42,11.395],[11.945,12.93],[13.79,14.845],[15.43,18.36],[18.93,21.28],[22.21,23.09],[23.7,24.615]];
`);
  edit('عند المدرسة.','في الحديقة.');
  edit('وهما جالسان.','في الحديقة.');
  edit('عند بوّابة المدرسة.','ثمّ يفترقان.');
  edit('const segments=scenes.map','const audioSegments=scenes.map');
  edit('done?i:-1','i');
  edit("initWave('bubble',[23,42,60,42,23]);",'');
  edit("id==='dialogue'?talk.src:", "id==='dialogue'?"+JSON.stringify(sound[1])+":");
  edit("segments[questions[qn].scene]","audioSegments[questions[qn].scene]");
  edit('dialogueTurns.findIndex(([sc,p,a,b])','voices.findIndex(([a,b])');
  edit('if(active>=0)showFrame(active);','');
  edit("((who==='b')===(current===0)?'right':'left')","(who==='b'?'right':'left')");
  edit('showFrame(dialogueTurns.findIndex(([scene])=>scene===i));','');
  edit('b.disabled=!done&&j>nextUnlocked;', 'b.disabled=false;');
  edit("b.title=b.disabled?'يُتاح بعد سماع المشهد السابق':done?'سماع هذا المشهد':'الاستماع من هنا';","b.title='تشغيل مشهد '+scenes[j][0]+' وحده';");
  edit('talk.duration||19.788','talk.duration||30');
  if (!body.includes('function sync(){')) throw Error('Missing timeline');
  body=body.slice(0,body.indexOf('function sync(){'))+`
let cutoff=0, pendingTime=null;
function stopAtEnd(){
 if(playingScene<0)return;
 const end=segments[playingScene][1];
 pause();playingScene=-1;
 // Hold the last frame in the selected shot, before the cut to the next.
 talk.currentTime=end-1/48;position(end);control('replay');
}
function deadline(){
 clearTimeout(cutoff);
 if(playingScene<0||talk.paused||talk.seeking||pendingTime!==null)return;
 const left=segments[playingScene][1]-talk.currentTime;
 if(left<=0.004){stopAtEnd();return}
 cutoff=setTimeout(deadline,Math.max(8,left*1000/talk.playbackRate));
}
function sync(){
 if(stage!=='listen'||talk.paused||talk.seeking||pendingTime!==null)return;
 const t=talk.currentTime;
 if(playingScene>=0&&t>=segments[playingScene][1]-.004){stopAtEnd();return}
 let i=0;
 for(let j=1;j<segments.length;j++)if(t>=segments[j][0])i=j;
 if(i!==current)showScene(i);
 activeTurn(t);position(t);
}
function repaint(){sync();if(!talk.paused)anim=requestAnimationFrame(repaint)}
function pause(){
 playSerial++;clearTimeout(cutoff);talk.pause();cancelAnimationFrame(anim);activeTurn(-1);
 if(playMode==='pause')control('resume');
}
function seek(){
 if(pendingTime!==null&&talk.readyState>0){
  talk.currentTime=pendingTime;pendingTime=null;
 }
}
async function start(time=null,scene=-1){
 resetError();clearShort();pause();
 if(talk.error)talk.load();
 if(time!==null){
  playingScene=scene;pendingTime=time;
  showScene(scene<0?0:scene,true);position(time);
 }
 const id=playSerial;control('pause');
 try{
  seek();await talk.play();
  if(id===playSerial){cancelAnimationFrame(anim);repaint();deadline()}
 }catch(e){if(id===playSerial){pause();issue('تَعَذَّرَ تَشْغِيلُ الْفِيدْيُو. حَاوِلْ مَرَّةً أُخْرَى.');}}
}
talk.ontimeupdate=sync;
talk.onloadedmetadata=()=>{$('total').textContent=clock(Math.round(talk.duration));seek()};
talk.onplaying=talk.onseeked=deadline;
talk.onended=()=>{
 if(stage!=='listen')return;
 if(playingScene>=0){stopAtEnd();return}
 done=true;activeTurn(-1);position(talk.duration);showScene(3);control('replay');nav();
};
$('play').onclick=$('picture').onclick=()=>playMode==='pause'?pause():start(playMode==='resume'?null:0);
$('reset').onclick=()=>start(0);
`;
  const tail=source.slice(end)
    .replace("switchStage('listen');current=-1;showScene(0);", "switchStage('listen');playingScene=-1;pendingTime=null;current=-1;showScene(0);")
    .replace('talk.onended=talk.onloadedmetadata=talk.ontimeupdate=null;', 'talk.onplaying=talk.onseeked=talk.onended=talk.onloadedmetadata=talk.ontimeupdate=null;');
  return source.slice(0,start)+body+tail;
}
