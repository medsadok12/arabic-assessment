// استيراد لمرة واحدة: لا يستبدل أي صورة أو تسجيل يعدّله المعلم بعد النشر.
import { readFile } from 'node:fs/promises';
import { createHash } from 'node:crypto';
import { writeStoryLearning } from '../lib/story-learning.js';

const slug='noor-and-the-rabbit-level-1';
const directory=new URL(`../content/stories/${slug}/`,import.meta.url);
const story=JSON.parse(await readFile(new URL('story.json',directory),'utf8'));
const assert=(condition,message)=>{if(!condition)throw new Error(message);};
assert(story.slug===slug && story.pages.length===8,'Unexpected approved story');
const sources=new Map();
for(const page of story.pages){
  assert(page.paragraphs.length && page.paragraphs.every(p=>typeof p==='string'&&p.trim()),'Missing page text');
  assert(page.word.text?.trim(),'Missing new vocabulary');
  for(const file of [page.image,page.audio,page.word.image,page.word.audio]){
    assert(/^(scenes\/page|vocabulary\/word|audio\/(?:page|word))-0[1-8]\.(webp|mp3)$/.test(file),'Unexpected asset path');
    sources.set(file,await readFile(new URL(file,directory)));
    assert(sources.get(file).length>1000 && sources.get(file).length<1_000_000,'Invalid story asset size');
  }
}
sources.set('cover.webp',await readFile(new URL('cover.webp',directory)));
assert(sources.size===33,'The story needs eight scenes, eight cards and sixteen recordings');
if(!process.argv.includes('--publish')){
  console.log(JSON.stringify({valid:true,slug,pages:8,images:16,pageRecordings:8,wordRecordings:8}));
  process.exit(0);
}
if(process.env.VERCEL_ENV!=='production'){
  console.log('Noor story import skipped outside production');process.exit(0);
}
const base=String(process.env.NEXT_PUBLIC_SUPABASE_URL||'').replace(/\/+$/,'');
const key=process.env.SUPABASE_SERVICE_ROLE_KEY;
assert(base==='https://uqspozzkzyytwwidojxv.supabase.co' && key,'Missing production story import configuration');
async function request(path,options={}){
  const response=await fetch(base+path,{...options,headers:{apikey:key,Authorization:`Bearer ${key}`,...options.headers},signal:AbortSignal.timeout(30_000)});
  assert(response.ok,`Story import failed (${response.status}) at ${path.split('?')[0]}`);
  return response;
}
const existing=await(await request(`/rest/v1/stories?slug=eq.${slug}&select=id,slug`)).json();
if(existing.length){console.log(JSON.stringify({storyImport:'already-exists',slug}));process.exit(0);}

const urls=new Map();
for(const [file,bytes] of sources){
  const hash=createHash('sha256').update(bytes).digest('hex').slice(0,16);
  const audio=file.endsWith('.mp3');
  const cover=file==='cover.webp';
  const name=file.split('/').pop().replace(/\.(webp|mp3)$/,`-${hash}.$1`);
  const bucket=audio||cover?'media':'stories';
  const path=audio?`stories/audio/${slug}/${name}`:cover?`stories/covers/${slug}-${name}`:`${file.startsWith('vocabulary/')?'vocabulary':'pages'}/${slug}/${name}`;
  const publicUrl=`${base}/storage/v1/object/public/${bucket}/${path}`;
  const present=await fetch(publicUrl,{method:'HEAD',signal:AbortSignal.timeout(15_000)});
  if(!present.ok){
    const response=await fetch(`${base}/storage/v1/object/${bucket}/${path}`,{
      method:'POST',headers:{apikey:key,Authorization:`Bearer ${key}`,'Content-Type':audio?'audio/mpeg':'image/webp','cache-control':'31536000','x-upsert':'false'},
      body:bytes,signal:AbortSignal.timeout(30_000),
    });
    if(!response.ok){
      const check=await fetch(publicUrl,{method:'HEAD',signal:AbortSignal.timeout(15_000)});
      assert(check.ok,`Story asset upload failed (${response.status})`);
    }
  }
  const check=await fetch(publicUrl,{method:'HEAD',signal:AbortSignal.timeout(15_000)});
  assert(check.ok && check.headers.get('content-type')?.startsWith(audio?'audio/':'image/'),'Unavailable story asset');
  urls.set(file,publicUrl);
}
const escape=value=>String(value).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const content=story.pages.map(page=>writeStoryLearning(
  `<div data-sp-layout="img-top" data-sp-img="${escape(urls.get(page.image))}"><img src="${escape(urls.get(page.image))}" style="width:100%;object-fit:contain;display:block" alt="${escape(page.alt)}"><div class="sp-text">${page.paragraphs.map(text=>`<p>${escape(text)}</p>`).join('')}</div></div>`,
  {readingFont:'naskh',imageEnabled:true,audioEnabled:true,vocabulary:{enabled:true,word:page.word.text,imageEnabled:true,imageUrl:urls.get(page.word.image),audioEnabled:true,audioUrl:urls.get(page.word.audio)}},
)).join('\n<!-- PAGE -->\n');
const {pages,...metadata}=story;
const payload={...metadata,content,page_audio:pages.map(page=>urls.get(page.audio)),cover_image_url:urls.get('cover.webp'),status:'published',is_published:true};
assert(payload.page_audio.length===8 && payload.page_audio.every(Boolean),'A published story needs all recordings');
await request('/rest/v1/stories?on_conflict=slug',{
  method:'POST',headers:{'Content-Type':'application/json',Prefer:'resolution=ignore-duplicates,return=representation'},body:JSON.stringify(payload),
});
const saved=await(await request(`/rest/v1/stories?slug=eq.${slug}&select=id,slug,status,content,page_audio`)).json();
assert(saved.length===1 && saved[0].status==='published' && saved[0].content.split('<!-- PAGE -->').length===8 && saved[0].page_audio.every(Boolean),'Story publication verification failed');
console.log(JSON.stringify({storyImport:'published',slug,pages:8,wordCards:8,url:`https://www.aarem.net/library/stories/${slug}`}));
