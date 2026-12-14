import { readFile } from 'node:fs/promises';
import { createHash } from 'node:crypto';
import { normalizeStoryImageVocabulary } from '../lib/story-learning.js';

const path=process.argv[2] || new URL('../content/stories/where-is-the-red-ball/image-vocabulary.json',import.meta.url);
const pages=JSON.parse(await readFile(path,'utf8'));
const dialogue=JSON.parse(await readFile(new URL('../content/stories/where-is-the-red-ball/window-dialogue-20261214/scenes.json',import.meta.url),'utf8'));
const audioQA=JSON.parse(await readFile(new URL('../content/stories/where-is-the-red-ball/word-audio-qa-20261208.json',import.meta.url),'utf8'));
const stepsBytes=await readFile(new URL('../public'+audioQA.replacement.audioUrl,import.meta.url));
const stepsHash=createHash('sha256').update(stepsBytes).digest('hex');
if(stepsHash!==audioQA.replacement.sha256 || stepsHash===audioQA.problem.rugSha256)throw Error('Steps audio is not the verified separate recording');
const required=['house','door','window','plant','shrub','sami','tree','chair','vase','grass','table','rug','steps'];
if(pages.length!==13)throw Error('Sami must keep separate pages for the window question and reply');
let targets=0;
for(const [index,page] of pages.entries()){
  const config=normalizeStoryImageVocabulary({...page.lift,items:page.items});
  const active=config.items.filter(item=>item.enabled);
  if(active.find(item=>item.id==='steps')?.audioUrl!==audioQA.replacement.audioUrl)throw Error(`Wrong steps audio on page ${index+1}`);
  if(index===3){
    if(config.items.some(item=>['mother','water'].includes(item.id)))throw Error('The entry page must not show the mother or cup');
    const boy=active.find(item=>item.id==='sami');
    if(!boy?.liftImageUrl.endsWith('/sami-entry-20261207/boy-back-inside-v2.webp') || boy.liftParentId!=='house'
      || !page.imageUrl.endsWith('/sami-entry-20261207/page-04-entered-house-v2.webp'))throw Error('Entry illustration and interactive boy must agree');
  }
  if(index===6){
    if(page.imageUrl!=='/story-vocabulary/sami-tree-split-20261208/approved-scene.webp')throw Error('Use the approved tree-search illustration');
    for(const item of active)if(item.liftImageUrl!==`/story-vocabulary/sami-tree-split-20261208/${item.id}.webp`)
      throw Error(`Tree-search object must use its matching independent artwork: ${item.id}`);
  }
  if(index===9){
    for(const [id,file] of [['sami','laughing-boy'],['cat','listening-cat']]){
      const actor=active.find(item=>item.id===id);
      if(actor?.liftImageUrl!==`/story-vocabulary/sami-cat-split-20261208/${file}.webp` || actor.liftFitToTarget)
        throw Error(`Dialogue scene requires its own independent ${id} pose`);
    }
    if(page.imageUrl!=='/story-vocabulary/sami-cat-split-20261208/dialogue-scene.webp')throw Error('Dialogue fallback must agree with its actors');
  }
  if(config.items.some(item=>item.id==='cat-leg'))throw Error('The removed cat-limb teaching target must not return');
  if(index===10 && active.find(item=>item.id==='cat')?.liftImageUrl!=='/story-vocabulary/sami-page-07/cat-only.webp')
    throw Error('The play scene must keep the complete cat as one target');
  if(index>=11){
    const scene=dialogue.scenes[index+1];
    const listener=active.find(item=>item.id===scene.character);
    if(active.length!==16 || !['mother','cat','ball'].every(id=>active.some(item=>item.id===id)))
      throw Error(`Missing dialogue target on page ${index+1}`);
    if(page.imageUrl!==scene.scene || !listener || Object.entries(scene.patch).some(([key,value])=>listener[key]!==value))
      throw Error(`Wrong window illustration or listening pose on page ${index+1}`);
    for(const {url,sha256} of scene.artwork){
      const bytes=await readFile(new URL('../public'+url,import.meta.url));
      if(createHash('sha256').update(bytes).digest('hex')!==sha256)throw Error(`Unexpected artwork: ${url}`);
    }
  }
  if(page.pageNumber!==index+1 || !config.enabled || !config.liftEnabled || !config.liftMotionEnabled
    || !config.imageClickEnabled || !config.liftSceneUrl || config.liftForegroundUrl)throw Error(`Incomplete scene ${index+1}`);
  for(const id of required)if(!active.some(item=>item.id===id))throw Error(`Missing ${id} on page ${index+1}`);
  for(const item of active){
    if(!item.liftImageUrl || !item.audioUrl || !item.liftEnabled || item.recognitionOnly || item.hitRegionsEnabled
      || item.liftScale<=1 || item.liftScale>1.15)throw Error(`Incomplete cutout ${index+1}:${item.id}`);
    if(item.liftParentId && !active.some(parent=>parent.id===item.liftParentId))throw Error(`Missing carrier ${item.id}`);
  }
  targets+=active.length;
}
if(targets!==189)throw Error('Keep all prior targets and the sixteen independent window reply objects');
console.log(`Verified ${targets} independent speaking cutouts across all ${pages.length} Sami pages.`);
