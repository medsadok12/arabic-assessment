// استيراد مُراجع لمرة واحدة؛ لا يعيد كتابة صور المعلم أو تسجيلاته أو إعداداته.
import {loadBirdStorySource,DEFAULT_BIRD_SOURCE_URL} from '../lib/story-bird-source.js';
import {
  BIRD_STORY_ID,BIRD_STORY_SLUG,BIRD_STORAGE_BASE,BIRD_MEDIA_BUCKET,BIRD_MEDIA_PREFIX,
  birdMediaEntries,birdMediaPublicUrl,birdPublicMediaUrls,birdNativePayload,
} from '../lib/story-bird-import.js';

const assert=(condition,message)=>{if(!condition)throw new Error(message);};
assert(!process.argv.includes('--publish'),'Publish from the verified draft explicitly; the build never publishes this story');
const argument=process.argv.find(value=>value.startsWith('--source='));
const sourceUrl=argument?argument.slice('--source='.length):DEFAULT_BIRD_SOURCE_URL;
const story=await loadBirdStorySource(sourceUrl);
const entries=birdMediaEntries(story),urls=birdPublicMediaUrls(story),payload=birdNativePayload(story,urls);
const summary={slug:BIRD_STORY_SLUG,id:BIRD_STORY_ID,pages:story.pages.length,objects:story.pages.reduce((total,page)=>total+page.imageScene.items.length,0),uniqueMedia:entries.length};
if(process.argv.includes('--check')){console.log(JSON.stringify({storyImport:'valid',...summary}));process.exit(0);}

const base=String(process.env.NEXT_PUBLIC_SUPABASE_URL||'').replace(/\/+$/,'');
const key=process.env.SUPABASE_SERVICE_ROLE_KEY;
assert(base===BIRD_STORAGE_BASE&&key,'Missing correct story storage configuration');
async function request(path,options={}){
  const response=await fetch(base+path,{...options,headers:{apikey:key,Authorization:`Bearer ${key}`,...options.headers},signal:AbortSignal.timeout(30_000)});
  assert(response.ok,`Bird story request failed (${response.status}) at ${path.split('?')[0]}`);
  return response;
}
const targetPath=`/rest/v1/stories?or=(slug.eq.${BIRD_STORY_SLUG},id.eq.${BIRD_STORY_ID})&select=id,slug,status`;
const readTarget=async()=>{
  const rows=await(await request(targetPath)).json();
  assert(rows.length<=1&&rows.every(row=>row.id===BIRD_STORY_ID&&row.slug===BIRD_STORY_SLUG),'Bird story ID or slug collision; preserve the existing story');
  return rows[0];
};
if(process.argv.includes('--draft')){
  const existing=await readTarget();
  if(existing){console.log(JSON.stringify({storyImport:'already-exists',...summary,status:existing.status}));process.exit(0);}
}

// Small immutable hashed assets; no upsert and no overwrite of an existing recording.
async function upload(entry){
  const publicUrl=birdMediaPublicUrl(entry);
  const available=async()=>{
    const response=await fetch(publicUrl,{method:'HEAD',signal:AbortSignal.timeout(15_000)});
    return response.ok&&response.headers.get('content-type')?.startsWith(entry.contentType.startsWith('audio/')?'audio/':'image/');
  };
  if(await available())return;
  const response=await fetch(`${base}/storage/v1/object/${BIRD_MEDIA_BUCKET}/${BIRD_MEDIA_PREFIX}${entry.fileName}`,{
    method:'POST',headers:{apikey:key,Authorization:`Bearer ${key}`,'Content-Type':entry.contentType,'cache-control':'31536000','x-upsert':'false'},body:entry.bytes,signal:AbortSignal.timeout(30_000),
  });
  assert(response.ok||await available(),`Bird story asset upload failed (${response.status})`);
  assert(await available(),'Bird story media verification failed');
}
for(let index=0;index<entries.length;index+=4)await Promise.all(entries.slice(index,index+4).map(upload));
if(!process.argv.includes('--draft')){console.log(JSON.stringify({storyImport:'prepared',...summary}));process.exit(0);}
const existing=await readTarget();
if(!existing)await request('/rest/v1/stories?on_conflict=slug',{
  method:'POST',headers:{'Content-Type':'application/json',Prefer:'resolution=ignore-duplicates,return=minimal'},body:JSON.stringify(payload),
});
const saved=await readTarget();
assert(saved&&saved.id===BIRD_STORY_ID,'Bird story draft was not saved');
console.log(JSON.stringify({storyImport:existing?'already-exists':'draft-created',...summary,status:saved.status}));
