// Historical ten-page base. For the subsequent 11-page cat split use prepare-sami-cat-split.mjs.
// Prepare sprite settings and the approved page-4 entry illustration; never contacts the DB.
import { readFile, writeFile } from 'node:fs/promises';
import { createHash } from 'node:crypto';
import { normalizeStoryImageVocabulary } from '../lib/story-learning.js';

const [storyPath, assetsPath, metadataPath, outputPath, manifestPath]=process.argv.slice(2);
if(!manifestPath)throw Error('Expected story, uploaded assets, alpha metadata, output story and manifest paths');
const story=JSON.parse(await readFile(storyPath,'utf8'));
const assets=JSON.parse(await readFile(assetsPath,'utf8'));
const metadata=JSON.parse(await readFile(metadataPath,'utf8'));
if(story.slug!=='where-is-the-red-ball')throw Error('Unexpected story');
const pages=story.content.split('<!-- PAGE -->');
if(pages.length!==10)throw Error('Expected the historical ten-page base; the current eleven-page story must not be regenerated with this script');
const box=(left,top,right,bottom)=>({x:(left+right)/2/1448*100,y:(top+bottom)/2/1086*100,width:(right-left)/1448*100,height:(bottom-top)/1086*100});
const order={grass:1,house:10,steps:11,rug:12,door:13,table:14,plant:15,window:16,vase:17,tree:20,mother:30,water:31,shrub:35,leaves:36,chair:40,sami:50,ball:51,cat:60,'cat-leg':61};
const parent={steps:'house',rug:'house',door:'house',table:'house',plant:'table',window:'house',vase:'window',water:'mother',leaves:'shrub','cat-leg':'cat'};
const manifest=[];
const content=pages.map((html,index)=>{
  const learning=JSON.parse(decodeURIComponent(html.match(/data-sp-learning="([^"]*)"/)[1]));
  const current=learning.imageVocabulary;
  const items=current.items.filter(item=>index!==3 || !['mother','water'].includes(item.id)).map(item=>({...item}));
  for(const [id,word] of [['table','طَاوِلَةٌ'],['rug','سَجَّادَةٌ'],['steps','دَرَجٌ']]){
    if(items.some(item=>item.id===id))throw Error(`An existing ${id} needs manual review`);
    items.push({id,word,forms:[word],enabled:true,audioEnabled:true,audioUrl:assets[id+'Audio'],liftImageUrl:assets[id],...metadata[id].box});
  }
  for(const item of items){
    if(item.enabled===false)continue;
    Object.assign(item,{recognitionOnly:false,hitRegions:[],hitRegionsEnabled:false,liftEnabled:true,liftFitToTarget:false,
      highlightEnabled:false,liftOutlineEnabled:false,liftArrowAnchorX:null,liftArrowAnchorY:null,
      liftParentId:parent[item.id] || '',liftZ:order[item.id] ?? item.liftZ,liftScale:1.09});
    if(item.id==='house')Object.assign(item,{liftImageUrl:assets.house,...metadata.house.box,liftScale:1.035});
    if(item.id==='door')Object.assign(item,{liftImageUrl:assets.door,...metadata.door.box,liftScale:1.065});
    if(item.id==='window'){
      item.liftScale=1.07;
      if(index!==9)Object.assign(item,{liftImageUrl:assets.window,...box(600,80,847,402),liftFitToTarget:true});
    }
    if(item.id==='plant')Object.assign(item,{liftImageUrl:assets.plant,...metadata.plant.box,liftScale:1.12});
    if(item.id==='table'||item.id==='steps')Object.assign(item,{...metadata[item.id].box,liftScale:1.09});
    if(item.id==='rug')Object.assign(item,{...box(38,548,263,615),liftFitToTarget:true,liftScale:1.09});
    if(item.id==='grass')Object.assign(item,{liftImageUrl:assets.grass,...metadata.grass.box,liftScale:1.035});
    if(item.id==='tree')Object.assign(item,{liftImageUrl:item.liftImageUrl || '/story-vocabulary/sami-page-02/tree-only.webp',liftScale:1.045});
    if(item.id==='shrub'&&index!==6){
      Object.assign(item,{liftImageUrl:assets.shrub,liftFitToTarget:true});
      // The extracted foliage must meet the lawn rather than float against the wall.
      item.y=Math.max(item.y,62.5-item.height/2);
    }
    if(item.id==='sami')Object.assign(item,{liftImageUrl:assets['boy'+String(index+1).padStart(2,'0')],liftFitToTarget:true,liftScale:1.075});
    if(item.id==='sami'&&index===3)Object.assign(item,{liftImageUrl:assets.entryBoy,...box(66,248,183,595),liftFitToTarget:false,liftParentId:'house'});
    if(item.id==='cat'&&index===9)Object.assign(item,{liftImageUrl:assets.cat10,liftFitToTarget:true});
    if(item.id==='mother'&&index===9)item.liftParentId='window';
    if(item.id==='ball'&&index===0)item.liftParentId='sami';
    item.liftOriginX=item.id==='tree'?92:item.x;
    item.liftOriginY=item.id==='tree'?75:Math.min(100,item.y+item.height/2);
    if(!item.liftImageUrl||!item.audioUrl)throw Error(`Missing cutout or audio: page ${index+1} ${item.id}`);
  }
  const imageVocabulary=normalizeStoryImageVocabulary({...current,enabled:true,liftEnabled:true,liftMotionEnabled:true,
    imageClickEnabled:true,liftLabelEnabled:true,liftArrowEnabled:true,highlightEnabled:false,
    liftSceneUrl:assets.plate,liftForegroundUrl:'',liftForegroundEnabled:true,items});
  for(const item of imageVocabulary.items.filter(item=>item.enabled)){
    if(!item.liftImageUrl||item.recognitionOnly||!item.liftEnabled||item.hitRegionsEnabled)throw Error('Incomplete independent sprite');
  }
  learning.imageVocabulary=imageVocabulary;
  const {items:targets,...lift}=imageVocabulary;
  const previousImage=html.match(/data-sp-img="([^"]*)"/)[1];
  const imageUrl=index===3?assets.entryScene:previousImage;
  if(!imageUrl)throw Error('Missing page illustration');
  manifest.push({pageNumber:index+1,imageUrl,items:targets,lift});
  return html.replaceAll(previousImage,imageUrl).replace(/data-sp-learning="[^"]*"/,'data-sp-learning="'+encodeURIComponent(JSON.stringify(learning))+'"');
}).join('<!-- PAGE -->');
const strip=value=>value.replace(/data-sp-learning="[^"]*"/g,'');
const previousEntryImage=pages[3].match(/data-sp-img="([^"]*)"/)[1];
if(strip(content).replaceAll(assets.entryScene,previousEntryImage)!==strip(story.content))throw Error('Changed story outside settings and the approved entry illustration');
const hash=value=>createHash('md5').update(value).digest('hex');
await writeFile(outputPath,JSON.stringify({...story,content,content_md5:hash(content),previousHash:hash(story.content)},null,2)+'\n');
await writeFile(manifestPath,JSON.stringify(manifest,null,2)+'\n');
console.log(JSON.stringify({pages:10,previousHash:hash(story.content),contentHash:hash(content),enabled:manifest.map(page=>page.items.filter(item=>item.enabled).length),preserved:'story text, other page images, narration, word timings and other learning settings'}));
