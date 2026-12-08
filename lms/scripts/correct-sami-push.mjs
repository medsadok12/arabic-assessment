// Apply Mohamed's page-10 wording and whole-cat interaction correction locally.
import { readFile, writeFile, mkdir } from 'node:fs/promises';
import { createHash } from 'node:crypto';
import { htmlToText } from '../lib/html-text.js';
import { readAlongWords } from '../lib/story-read-along.js';

const [inputPath, mediaDirectory, outputPath] = process.argv.slice(2);
if (!outputPath) throw Error('Expected current story JSON, reviewed audio directory, output JSON');
const assert = (condition,message) => { if (!condition) throw Error(message); };
const hash = (bytes,algorithm='sha256') => createHash(algorithm).update(bytes).digest('hex');
const story=JSON.parse(await readFile(inputPath,'utf8'));
const pages=story.content.split('<!-- PAGE -->');
const id='2eddc112-d20f-4182-95cb-7eaecd719860';
assert(story.id===id && pages.length===11 && story.page_audio.length===11,'Unexpected Sami story version');
const oldSentence='دَفَعَتْها بِرِجْلِها، فَعَادَتْ إِلَيْهِ.';
const newSentence='دَفَعَتْها، فَعَادَتْ إِلَيْهِ.';
assert(pages[9].includes(oldSentence) && story.page_audio[9].endsWith('-p7-1796454756764-ffjn7d.mp3'),'Page text or narration changed; review it before correcting');
const learning=JSON.parse(decodeURIComponent(pages[9].match(/data-sp-learning="([^"]*)"/)[1]));
assert(learning.imageVocabulary.items.filter(item=>item.id==='cat-leg').length===1,'Expected exactly one separate cat-limb target');
learning.imageVocabulary.items=learning.imageVocabulary.items.filter(item=>item.id!=='cat-leg');
const cat=learning.imageVocabulary.items.find(item=>item.id==='cat');
assert(cat,'Missing cat');
// Reuse the approved complete cat artwork, including its extended paw, in place.
// Alpha bounds use the reader's actual 32/255 threshold; no raster edit occurs.
const bounds=[825,613,1266,936], [left,top,right,bottom]=bounds;
Object.assign(cat,{liftImageUrl:'/story-vocabulary/sami-page-07/cat-only.webp',liftFitToTarget:false,
  x:(left+right)/2/1448*100,y:(top+bottom)/2/1086*100,width:(right-left)/1448*100,height:(bottom-top)/1086*100,
  liftOriginX:(left+right)/2/1448*100,liftOriginY:bottom/1086*100,liftArrowAnchorX:73,liftArrowAnchorY:67});
const html=pages[9].replace(oldSentence,newSentence).replace(/data-sp-learning="[^"]*"/,
  'data-sp-learning="'+encodeURIComponent(JSON.stringify(learning))+'"');
const previousTimings=JSON.parse(await readFile(mediaDirectory+'/original-timings.json','utf8')).timings;
const originalWords=readAlongWords(htmlToText(pages[9]));
assert(originalWords.length===12 && previousTimings.length===12 && originalWords[9].text==='بِرِجْلِها،'
  && previousTimings.every((word,index)=>word.index===index),'Missing observed source word boundaries');
const start=5.68,end=6.64,removed=end-start;
assert(previousTimings[8].end===start && previousTimings[9].start===start && previousTimings[9].end<=end
  && previousTimings[10].start===end,'The reviewed cut must remove only the unwanted word and its following pause');
const timings=previousTimings.filter(word=>word.index!==9).map(word=>word.index<9 ? word :
  {index:word.index-1,start:Number((word.start-removed).toFixed(6)),end:Number((word.end-removed).toFixed(6))});
assert(timings.length===readAlongWords(htmlToText(html)).length && timings.length===11,'Incomplete updated word timing coverage');
const bytes=await readFile(mediaDirectory+'/corrected.wav');
function pcm(wav){
  assert(wav.toString('ascii',0,4)==='RIFF' && wav.toString('ascii',8,12)==='WAVE','Expected reviewed PCM waveform');
  let data=null,format=null;
  for(let offset=12;offset+8<=wav.length;){
    const name=wav.toString('ascii',offset,offset+4),length=wav.readUInt32LE(offset+4),start=offset+8;
    assert(start+length<=wav.length,'Truncated PCM chunk');
    if(name==='fmt ')format=[wav.readUInt16LE(start),wav.readUInt16LE(start+2),wav.readUInt32LE(start+4),wav.readUInt16LE(start+14)];
    if(name==='data')data=wav.subarray(start,start+length);
    offset=start+length+(length%2);
  }
  assert(JSON.stringify(format)==='[1,1,44100,16]' && data,'Expected 44.1 kHz mono 16-bit PCM');
  return data;
}
const originalPcm=pcm(await readFile(mediaDirectory+'/original.wav'));
const editedPcm=pcm(bytes);
assert(editedPcm.subarray(0,250356*2).equals(originalPcm.subarray(0,250356*2))
  && editedPcm.subarray(250488*2).equals(originalPcm.subarray(292824*2)),
  'Retain exact original samples except the reviewed three-millisecond join fade');
for(let frame=250356;frame<250488;frame++)assert(Math.abs(editedPcm.readInt16LE(frame*2))<=Math.abs(originalPcm.readInt16LE(frame*2))+1,'The join fade must not amplify speech');
const directory=new URL('../content/stories/where-is-the-red-ball/push-correction-20261208/',import.meta.url);
await mkdir(directory,{recursive:true});
const audioPath=`stories/audio/${id}-cat-push-${hash(bytes).slice(0,16)}.wav`;
const audioUrl='https://uqspozzkzyytwwidojxv.supabase.co/storage/v1/object/public/media/'+audioPath;
const words=readAlongWords(htmlToText(html)).map(word=>word.text);
const timingKey=hash(JSON.stringify([audioUrl,words]));
const timingBytes=Buffer.from(JSON.stringify({timings}));
await writeFile(new URL('corrected.wav',directory),bytes);
await writeFile(new URL('timings.json',directory),timingBytes);
const originalAudio=await readFile(mediaDirectory+'/original.mp3');
const manifest={date:'2026-12-08',storyId:id,pageNumber:10,pages:11,words:11,
  text:htmlToText(html),oldSentence,newSentence,removedTarget:'cat-leg',catImage:cat.liftImageUrl,catAlphaBounds:bounds,
  source:{audioUrl:story.page_audio[9],sha256:hash(originalAudio),removedSeconds:[start,end],removedFrames:[250488,292824],
    sampleRate:44100,joinFadeFrames:132,retainedPcmExactOutsideJoinFade:true,actualOriginalWordTimings:previousTimings},
  audio:{file:'corrected.wav',path:audioPath,url:audioUrl,contentType:'audio/wav',sha256:hash(bytes),seconds:312480/44100},
  alignment:{file:'timings.json',path:`stories/read-along/timings/v1/${timingKey}.json`,contentType:'application/json',sha256:hash(timingBytes)},
  otherTenPagesPreserved:true};
const updated=[...pages];updated[9]=html;
const content=updated.join('<!-- PAGE -->');const page_audio=[...story.page_audio];page_audio[9]=audioUrl;
for(let index=0;index<11;index++)if(index!==9)assert(updated[index]===pages[index] && page_audio[index]===story.page_audio[index],'Another page changed');
const vocabulary=updated.map((page,index)=>{const {items,...lift}=JSON.parse(decodeURIComponent(page.match(/data-sp-learning="([^"]*)"/)[1])).imageVocabulary;
  return {pageNumber:index+1,imageUrl:page.match(/data-sp-img="([^"]*)"/)[1],items,lift};});
assert(!vocabulary.some(page=>page.items.some(item=>item.id==='cat-leg')),'Unwanted target remains in the story');
manifest.independentObjects=vocabulary.reduce((total,page)=>total+page.items.filter(item=>item.enabled).length,0);
manifest.previousContentMd5=hash(story.content,'md5');manifest.contentMd5=hash(content,'md5');
await writeFile(new URL('manifest.json',directory),JSON.stringify(manifest,null,2)+'\n');
await writeFile(new URL('../content/stories/where-is-the-red-ball/image-vocabulary.json',import.meta.url),JSON.stringify(vocabulary,null,2)+'\n');
await writeFile(outputPath,JSON.stringify({...story,content,page_audio,content_md5:manifest.contentMd5,previousHash:manifest.previousContentMd5},null,2)+'\n');
console.log(JSON.stringify({pages:11,correctedPage:10,words:11,independentObjects:manifest.independentObjects,otherTenPagesPreserved:true,contentMd5:manifest.contentMd5}));
