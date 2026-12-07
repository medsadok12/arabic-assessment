import { createHash } from 'node:crypto';
import { writeStoryLearning } from './story-learning.js';

export const BIRD_STORY_SLUG='noor-and-the-bird-level-1';
export const BIRD_STORY_ID='f846e029-c0c8-42ab-b699-9601f82c1b86';
export const BIRD_STORAGE_BASE='https://uqspozzkzyytwwidojxv.supabase.co';
export const BIRD_MEDIA_BUCKET='media';
export const BIRD_MEDIA_PREFIX=`stories/${BIRD_STORY_SLUG}/`;
const assert=(condition,message)=>{if(!condition)throw new Error(message);};
const escape=value=>String(value).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const sourceKey=(page,kind)=>`${kind}/${String(page.number).padStart(2,'0')}`;
export const birdSceneAssetKey=asset=>`objects/${asset}`;
export const birdObjectAudioKey=(page,item)=>`object-audio/${String(page.number).padStart(2,'0')}-${item.id}`;

export function validateBirdStorySource(story) {
  assert(story?.id===BIRD_STORY_SLUG,'Unexpected bird story source');
  assert(story.title?.trim()&&Array.isArray(story.pages)&&story.pages.length===8,'The approved bird story needs eight pages');
  const expectedCounts=[3,3,4,6,7,7,5,7];
  story.pages.forEach((page,index)=>{
    assert(page.number===index+1&&page.text?.trim()&&Array.isArray(page.lines)&&page.lines.length,'Missing or reordered bird story text');
    assert(page.lines.every(line=>typeof line==='string'&&line.trim()),'Empty story paragraph');
    assert(page.word?.text?.trim()&&page.audio&&page.image&&page.word.audio&&page.word.image,'Missing approved story media');
    assert(page.imageScene?.enabled&&page.imageScene.items?.length===expectedCounts[index],'Incomplete interactive scene');
    const ids=new Set();
    for(const item of page.imageScene.items){
      assert(/^[a-z0-9_-]+$/i.test(item.id)&&!ids.has(item.id),'Invalid or repeated scene object');ids.add(item.id);
      assert(item.word?.trim()&&item.audio&&story.assets?.[item.asset],'Missing object image, noun or recording');
      assert(!item.flip,'Mirror source assets before native import');
      const asset=story.assets[item.asset];
      assert(asset.contentBox?.length===4&&asset.contentBox[0]===0&&asset.contentBox[1]===0&&asset.contentBox[2]===asset.width&&asset.contentBox[3]===asset.height,'Crop source transparent margins before native import');
      assert([item.x,item.y,item.width,item.height].every(Number.isFinite)&&item.x>=0&&item.y>=0&&item.width>0&&item.height>0&&item.x+item.width<=100.001&&item.y+item.height<=100.001,'Object frame outside the page');
    }
    for(const item of page.imageScene.items)if(item.parentId)assert(ids.has(item.parentId)&&item.parentId!==item.id,'Invalid scene object parent');
  });
  return story;
}

// Deduplicate repeated noun recordings, cards and shared sprites before uploading.
export function birdMediaEntries(story) {
  validateBirdStorySource(story);
  const records=new Map(),aliases=new Map();
  const add=(key,uri)=>{
    const match=/^data:(image\/webp|image\/png|audio\/mpeg|audio\/mp3);base64,([A-Za-z0-9+/=\r\n]+)$/.exec(uri||'');
    assert(match,`Unsupported source media: ${key}`);
    const bytes=Buffer.from(match[2],'base64');assert(bytes.length>0&&bytes.length<2_000_000,`Invalid source media size: ${key}`);
    const contentType=match[1]==='audio/mp3'?'audio/mpeg':match[1];
    const hash=createHash('sha256').update(bytes).digest('hex');
    const token=`${contentType}:${hash}`;
    if(aliases.has(key))assert(aliases.get(key)===token,`Conflicting source media key: ${key}`);
    aliases.set(key,token);
    if(!records.has(token)){
      const extension=contentType==='audio/mpeg'?'mp3':contentType==='image/png'?'png':'webp';
      const stem=key.replace(/[^a-z0-9_-]+/gi,'-');
      records.set(token,{key,keys:[],hash,bytes,contentType,fileName:`${stem}-${hash.slice(0,16)}.${extension}`});
    }
    const record=records.get(token);if(!record.keys.includes(key))record.keys.push(key);
  };
  for(const [key,asset] of Object.entries(story.assets))add(birdSceneAssetKey(key),asset.src);
  for(const page of story.pages){
    add(sourceKey(page,'scene'),page.image);add(sourceKey(page,'page-audio'),page.audio);
    add(sourceKey(page,'word-image'),page.word.image);add(sourceKey(page,'word-audio'),page.word.audio);
    for(const item of page.imageScene.items)add(birdObjectAudioKey(page,item),item.audio);
  }
  return [...records.values()];
}

export function birdMediaPublicUrl(entry,base=BIRD_STORAGE_BASE) {
  assert(base===BIRD_STORAGE_BASE,'Unexpected bird story storage project');
  return `${base}/storage/v1/object/public/${BIRD_MEDIA_BUCKET}/${BIRD_MEDIA_PREFIX}${entry.fileName}`;
}
export function birdPublicMediaUrls(story,base=BIRD_STORAGE_BASE) {
  const urls=new Map();
  for(const entry of birdMediaEntries(story))for(const key of entry.keys)urls.set(key,birdMediaPublicUrl(entry,base));
  return urls;
}

export function birdNativePayload(story,urls,{status='draft'}={}) {
  validateBirdStorySource(story);
  assert(status==='draft','The importer creates drafts only; publish after live verification');
  const resolve=key=>{
    const url=urls instanceof Map?urls.get(key):urls?.[key];
    assert(typeof url==='string'&&url.startsWith(`${BIRD_STORAGE_BASE}/storage/v1/object/public/`),`Missing uploaded source media: ${key}`);
    return url;
  };
  const content=story.pages.map(page=>{
    const image=resolve(sourceKey(page,'scene'));
    const imageScene={...page.imageScene,arrowEnabled:true,backgroundEnabled:false,backgroundUrl:story.sceneBackgroundUrl||'',backgroundColor:story.backgroundColor||'#FFFFFF',
      items:page.imageScene.items.map(item=>({...item,imageUrl:resolve(birdSceneAssetKey(item.asset)),audioUrl:resolve(birdObjectAudioKey(page,item))}))};
    const markup=`<div data-sp-layout="img-top" data-sp-img="${escape(image)}"><img src="${escape(image)}" style="width:100%;object-fit:contain;display:block" alt="${escape(page.image_alt||'')}"><div class="sp-text">${page.lines.map(text=>`<p>${escape(text)}</p>`).join('')}</div></div>`;
    return writeStoryLearning(markup,{readingFont:'naskh',imageEnabled:true,audioEnabled:true,imageScene,vocabulary:{enabled:true,word:page.word.text,imageEnabled:true,imageUrl:resolve(sourceKey(page,'word-image')),audioEnabled:true,audioUrl:resolve(sourceKey(page,'word-audio'))}});
  }).join('\n<!-- PAGE -->\n');
  return {id:BIRD_STORY_ID,slug:BIRD_STORY_SLUG,title:story.title,level:'1',icon:'🐦',length:'قصيرة',points:10,accent:'#1A2B4A',bg:'#FFF7E9',border_color:'#E8B84B',content,
    page_audio:story.pages.map(page=>resolve(sourceKey(page,'page-audio'))),cover_image_url:resolve(sourceKey(story.pages[0],'scene')),status:'draft',is_published:false};
}
