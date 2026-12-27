// The same controllers are served both in the private page and as scripts.
// Patch only a complete known controller, keeping its audio queues, scores and
// timers. The supplied dialogueFramePath also resolves the inline previews.
const folder = '1/greetings/';
const page = folder + 'index.html';

const description = `function eveningDescription(reply){
 if(lang==='en')return reply?'Maryam raises her right hand to reply in the evening.':'Bilal raises his right hand to greet Maryam in the evening.';
 if(lang==='fr')return reply?'Le soir, Maryam lève la main droite pour répondre.':'Le soir, Bilal lève la main droite pour saluer Maryam.';
 return reply?'عند باب البيت مساءً، تردّ مريم التحيّة بيدها اليمنى.':'عند باب البيت مساءً، يحيّي بلال مريم بيده اليمنى.';
}`;

// P1/T6. Keep the last actual speaker between clips. A stage change into the
// independent reply or a restart always opens with Bilal, without a model.
const conversation = [
  ['art/evening-greeting.webp', 'art/dialogue-turns/evening-bilal.webp'],
  ['let heardGreeting=false;', `let heardGreeting=false;
let eveningReply=false;
${description}
function showEveningSpeaker(reply){
 const picture=$('scene').querySelector('img');
 const src=dialogueFramePath(reply?'evening-maryam-right':'evening-bilal');
 if(picture.getAttribute('src')!==src)picture.src=src;
 eveningReply=reply;
 picture.alt=eveningDescription(reply);
}`],
  ['if(!evening){\n  const reply=playing', 'if(evening)showEveningSpeaker(eveningReply);else{\n  const reply=playing'],
  ['sequence++;clearTimeout(gap);sound.onended=', 'sequence++;clearTimeout(gap);sound.onplaying=sound.onended='],
  ['sound.onerror=fail;\n  sound.onended=', `sound.onerror=fail;
  if(evening)sound.onplaying=()=>{
   if(ticket!==sequence||playing!==id||sound.paused)return;
   if(id==='hello'||id==='reply')showEveningSpeaker(id==='reply')
  };
  sound.onended=`],
  ['if(n!==3)discard();stage=n;ready=false;', `if(n!==3)discard();stage=n;ready=false;
 if(evening&&(n===0||n===2))showEveningSpeaker(false);`],
];

// P1/T11. All three offered replies in the last scene are voiced by Maryam,
// including distractors. Choosing an answer alone must not move either hand.
const choices = [
  ["const scenes=['hello','name','how','bye','am','pm'];", `const scenes=['hello','name','how','bye','am','pm'];
${description}
let eveningSpeaker='evening-bilal';`],
  ['title(scene,t.scene[pos]);', "title(scene,pos===5?eveningDescription(eveningSpeaker==='evening-maryam-right'):t.scene[pos]);"],
  ['const frame=sceneFrames[pos]?.[Number(response)];',
    'const frame=pos===5?eveningSpeaker:sceneFrames[pos]?.[Number(response)];'],
  ['++version;clearTimeout(gap);sound.onended=null;', '++version;clearTimeout(gap);sound.onplaying=sound.onended=null;'],
  ['const [kind,file,finish]=queue[i];playing=kind;draw();', `const [kind,file,finish]=queue[i];playing=kind;draw();
  if(pos===5)sound.onplaying=()=>{
   if(ticket!==version||kind!==playing||pos!==5||sound.paused)return;
   if(kind==='question')eveningSpeaker='evening-bilal';
   else if(kind==='sample'||kind.startsWith('option'))eveningSpeaker='evening-maryam-right';
   else return;
   draw()
  };`],
  ['leave();pos=i;', "leave();pos=i;eveningSpeaker='evening-bilal';"],
];

// P2/T5 already has a guarded playing handler. Use the speaker, not the
// proposed answer's time of day or correctness, for the second scene.
const correction = [
  ['const row=()=>rounds[index],seen=new Set();', `const row=()=>rounds[index],seen=new Set();
${description}
let eveningReply=false;
function showEveningReply(reply){
 eveningReply=!!reply;
 const picture=$('art'),src=dialogueFramePath(reply?'evening-maryam-right':'evening-bilal');
 if(picture.getAttribute('src')!==src)picture.src=src;
 picture.alt=eveningDescription(reply);
}`],
  ["$('art').src=index?'art/evening-greeting.webp':schoolGreetingFrame(a.done);$('art').alt=l.scene[index];",
    `if(index)showEveningReply(eveningReply);
 else{$('art').src=schoolGreetingFrame(a.done);$('art').alt=l.scene[index]}`],
  ["if(!index&&sound.track)$('art').src=schoolGreetingFrame(sound.girl);",
    `if(!index&&sound.track)$('art').src=schoolGreetingFrame(sound.girl);
   if(index&&sound.track&&!player.paused)showEveningReply(sound.girl);`],
  ['clearHint();index=k;render();', 'clearHint();index=k;eveningReply=false;render();'],
];

const controllers = [
  ['morning.js', 'function mountGreeting(', conversation],
  ['reply11.js', 'function mountReply(', choices],
  ['fix.js', 'function mountFix(', correction],
];

export function withEveningTurns(name, source) {
  for (const [filename, start, edits] of controllers) {
    if (name !== page && name !== folder + filename) continue;
    const offset = source.indexOf(start);
    if (offset < 0) continue;
    // Some exports concatenate the mounts into a single script element.
    const end = Math.min(...[source.indexOf('</script>', offset),
      source.indexOf('\nfunction mount', offset), source.length].filter(value => value >= 0));
    const original = source.slice(offset, end);
    if (!edits.every(([before]) => original.split(before).length === 2)) continue;
    let script = original;
    for (const [before, after] of edits) script = script.replace(before, () => after);
    source = source.slice(0, offset) + script + source.slice(offset + original.length);
  }
  return source;
}
