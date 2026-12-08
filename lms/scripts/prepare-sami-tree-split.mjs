// Prepare the approved chair/tree split locally; never contacts the database.
import {readFile,writeFile,mkdir} from 'node:fs/promises';
import {createHash} from 'node:crypto';
import {htmlToText} from '../lib/html-text.js';
import {readAlongWords} from '../lib/story-read-along.js';
import {deriveSamiSearchAudio} from './sami-search-audio.mjs';

const [input,directory,output]=process.argv.slice(2);
if(!output)throw Error('Expected current story JSON, reviewed assets directory and output JSON');
const assert=(condition,message)=>{if(!condition)throw Error(message);};
const hash=(bytes,algorithm='sha256')=>createHash(algorithm).update(bytes).digest('hex');
const story=JSON.parse(await readFile(input,'utf8'));
const pages=story.content.split('<!-- PAGE -->');
const id='2eddc112-d20f-4182-95cb-7eaecd719860';
assert(story.id===id && pages.length===11 && story.page_audio.length===11,'Expected the approved eleven-page base');
const paragraphs=['بَحَثَ تَحْتَ الْكُرْسِيِّ، فَلَمْ يَجِدْها.','وَبَحَثَ خَلْفَ الشَّجَرَةِ، فَلَمْ يَجِدْها أَيْضًا.'];
const original=pages[5];
assert(JSON.stringify(readAlongWords(htmlToText(original)).map(w=>w.text))===JSON.stringify(readAlongWords(paragraphs.join(' ')).map(w=>w.text)), 'Search page wording changed');
assert(story.page_audio[5].endsWith('-p4-elevenlabs-hamid-v4-20261205-c5c4d1eaf98f.mp3'),'Teacher replaced the source narration; review before splitting');
const sprites=JSON.parse(await readFile(directory+'/sprite-metadata.json','utf8'));
const required=['house','door','window','vase','plant','table','rug','steps','shrub','grass','chair','tree','sami'];
for(const name of required)assert(sprites[name]?.canvas.join('x')==='1448x1086' && sprites[name].transparentPixels>10000,'Missing transparent scene part '+name);
const learning=JSON.parse(decodeURIComponent(original.match(/data-sp-learning="([^"]*)"/)[1]));
const next=structuredClone(learning);
const assetBase='/story-vocabulary/sami-tree-split-20261208/';
const order={grass:1,house:10,steps:11,rug:12,door:13,table:14,plant:15,window:16,vase:17,shrub:35,chair:40,tree:45,sami:50};
const scale={house:1.025,grass:1.025,tree:1.025,sami:1.065,chair:1.075};
for(const item of next.imageVocabulary.items){
  if(!item.enabled)continue;
  assert(required.includes(item.id),'Unexpected new-scene target');
  Object.assign(item,sprites[item.id].box,{liftImageUrl:assetBase+sprites[item.id].file,liftFitToTarget:false,
    liftZ:order[item.id],liftScale:scale[item.id]||item.liftScale,liftArrowAnchorX:null,liftArrowAnchorY:null});
  if(item.id==='vase'){
    const [l,t,r,b]=sprites.window.bounds,width=(r-l)*.6,height=(b-t)*.42,bottom=b-19;
    Object.assign(item,{x:(l+r)/2/1448*100,y:(bottom-height/2)/1086*100,width:width/1448*100,height:height/1086*100,liftFitToTarget:true});
  }
  item.liftOriginX=item.x;item.liftOriginY=Math.min(100,item.y+item.height/2);
  if(item.id==='tree')Object.assign(item,{liftOriginX:64,liftArrowAnchorX:64,liftArrowAnchorY:55});
  if(item.id==='sami')Object.assign(item,{liftArrowAnchorX:86,liftArrowAnchorY:45});
  if(item.id==='house')Object.assign(item,{liftArrowAnchorX:20,liftArrowAnchorY:32});
}
assert(next.imageVocabulary.items.filter(i=>i.enabled).length===13,'Keep all thirteen independently speaking objects');
const escaped=s=>s.replace(/[.*+?^${}()|[\]\\]/g,'\\$&');
const splitPages=[0,1].map(index=>{
  let html=original.replace(new RegExp('<p[^>]*>'+escaped(paragraphs[1-index])+'</p>'),'');
  if(index){
    const previous=original.match(/data-sp-img="([^"]*)"/)[1];
    html=html.replaceAll(previous,assetBase+'approved-scene.webp')
      .replace(/alt="[^"]*"/,'alt="سامي يبحث خلف جذع الشجرة وينظر إلى الأرض، ولا يجد الكرة."')
      .replace(/data-sp-learning="[^"]*"/,'data-sp-learning="'+encodeURIComponent(JSON.stringify(next))+'"');
  }
  assert(htmlToText(html)===paragraphs[index],'A split page must contain one original sentence');
  return html;
});
const observed=JSON.parse(await readFile(directory+'/original-timings.json','utf8')).timings;
assert(observed.length===11 && observed.every((w,i)=>w.index===i) && observed[4].end<3.1 && observed[5].start>3.1,'Missing actual source sentence boundary');
function pcm(bytes){for(let at=12;at+8<=bytes.length;){const n=bytes.toString('ascii',at,at+4),s=bytes.readUInt32LE(at+4),start=at+8;assert(start+s<=bytes.length,'Truncated waveform');if(n==='data')return bytes.subarray(start,start+s);at=start+s+(s%2);}throw Error('No waveform samples');}
const sourceMp3=await readFile(directory+'/original.mp3');
const derived=await deriveSamiSearchAudio(sourceMp3);
const source=derived.source,[first,second]=derived.parts;
assert(pcm(first).length===136710*2 && pcm(source).equals(Buffer.concat([pcm(first),pcm(second)])),'Retain the exact original voice samples');
const destination=new URL('../content/stories/where-is-the-red-ball/tree-split-20261208/',import.meta.url);
await mkdir(destination,{recursive:true});
const media=[];
for(const [index,name] of ['chair','tree'].entries()){
  const bytes=index?second:first;
  const path=`stories/audio/${id}-search-${name}-${hash(bytes).slice(0,16)}.wav`;
  const url='https://uqspozzkzyytwwidojxv.supabase.co/storage/v1/object/public/media/'+path;
  const timings=observed.slice(index?5:0,index?11:5).map(w=>({index:w.index-(index?5:0),start:Number((w.start-(index?3.1:0)).toFixed(6)),end:Number((w.end-(index?3.1:0)).toFixed(6))}));
  const words=readAlongWords(htmlToText(splitPages[index])).map(w=>w.text);
  assert(timings.length===words.length,'Every new word needs an actual timestamp');
  const timingPath='stories/read-along/timings/v1/'+hash(JSON.stringify([url,words]))+'.json';
  const timingBytes=Buffer.from(JSON.stringify({timings}));
  await writeFile(new URL(name+'-timings.json',destination),timingBytes);
  media.push({pageNumber:index+6,text:paragraphs[index],seconds:pcm(bytes).length/2/44100,
    audio:{file:name+'.wav',derived:true,path,url,contentType:'audio/wav',sha256:hash(bytes)},
    alignment:{file:name+'-timings.json',path:timingPath,contentType:'application/json',sha256:hash(timingBytes),words:words.length}});
}
const updated=[...pages.slice(0,5),...splitPages,...pages.slice(6)];
const page_audio=[...story.page_audio.slice(0,5),...media.map(m=>m.audio.url),...story.page_audio.slice(6)];
for(let i=0;i<11;i++)if(i!==5){const j=i<5?i:i+1;assert(updated[j]===pages[i] && page_audio[j]===story.page_audio[i],'Another page changed');}
const vocabulary=updated.map((html,index)=>{const {items,...lift}=JSON.parse(decodeURIComponent(html.match(/data-sp-learning="([^"]*)"/)[1])).imageVocabulary;return {pageNumber:index+1,imageUrl:html.match(/data-sp-img="([^"]*)"/)[1],items,lift};});
const content=updated.join('<!-- PAGE -->');
const manifest={date:'2026-12-08',storyId:id,previousPages:11,pages:12,splitPages:[6,7],approvedImage:sprites['approved-scene'],
  source:{audioUrl:story.page_audio[5],originalMp3Sha256:hash(sourceMp3),originalPcmSha256:hash(source),decoder:'mpg123-decoder@1.0.3',audioStoredInGit:false,splitSeconds:3.1,splitFrame:136710,sampleRate:44100,sourceFrames:288000,naturalSilence:[2.856689,3.250317],exactPcmPartition:true,actualOriginalWordTimings:observed},
  assets:media,sprites,independentObjects:vocabulary.reduce((n,p)=>n+p.items.filter(i=>i.enabled).length,0),otherTenPagesPreserved:true,
  previousContentMd5:hash(story.content,'md5'),contentMd5:hash(content,'md5')};
assert(manifest.independentObjects===173,'The split must add thirteen scene targets only');
await writeFile(new URL('manifest.json',destination),JSON.stringify(manifest,null,2)+'\n');
await writeFile(new URL('../content/stories/where-is-the-red-ball/image-vocabulary.json',import.meta.url),JSON.stringify(vocabulary,null,2)+'\n');
await writeFile(output,JSON.stringify({...story,content,page_audio,content_md5:manifest.contentMd5,previousHash:manifest.previousContentMd5},null,2)+'\n');
const scene=next.imageVocabulary;
const preview=scene.items.filter(i=>i.enabled).sort((a,b)=>a.liftZ-b.liftZ).map(item=>{
  let frame={left:0,top:0,width:100,height:100};
  if(item.liftFitToTarget){const m=sprites[item.id],b=m.box,left=m.bounds[0]/1448*100,bottom=m.bounds[3]/1086*100,k=Math.min(item.width/b.width,item.height/b.height);frame={left:item.x-(left+b.width/2)*k,top:item.y+item.height/2-bottom*k,width:100*k,height:100*k};}
  return `<img alt="${item.id}" src="${item.liftImageUrl}" style="left:${frame.left}%;top:${frame.top}%;width:${frame.width}%;height:${frame.height}%;z-index:${item.liftZ}">`;
}).join('');
await writeFile(new URL('../public/story-vocabulary/sami-tree-split-20261208/preview.html',import.meta.url),`<!doctype html><html><meta charset="utf-8"><title>Scene review</title><style>body{margin:20px;background:#fff;font:16px sans-serif}.grid{display:grid;grid-template-columns:1fr 1fr;gap:20px}.scene{position:relative;aspect-ratio:4/3;overflow:hidden;background:#fff}.scene img{position:absolute;object-fit:fill}h2{font-size:18px}</style><div class="grid"><section><h2>Approved</h2><div class="scene"><img src="${assetBase}approved-scene.webp" style="inset:0;width:100%;height:100%"></div></section><section><h2>Interactive layers</h2><div class="scene" style="background-image:url('${scene.liftSceneUrl}');background-size:100% 100%">${preview}</div></section></div></html>`);
console.log(JSON.stringify({pages:12,newPages:media.map(m=>({page:m.pageNumber,words:m.alignment.words,seconds:m.seconds})),independentObjects:173,otherTenPagesPreserved:true,contentMd5:manifest.contentMd5}));
