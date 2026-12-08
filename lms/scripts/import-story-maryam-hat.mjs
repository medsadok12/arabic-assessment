// Creation-only import of the teacher-approved seven-page story.
// --draft uploads immutable assets, warms actual word offsets, then inserts a
// draft. It never edits an existing story and never publishes automatically.
import { readFile, realpath } from 'node:fs/promises';
import { createHash } from 'node:crypto';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { resolve, relative, extname, basename } from 'node:path';
import { writeStoryLearning } from '../lib/story-learning.js';
import { normalizeStoryScene } from '../lib/story-scene.js';
import { htmlToText } from '../lib/html-text.js';
import { alignReadAlongWords, readAlongWords } from '../lib/story-read-along.js';
import { decodeReadAlongAudio, readAlongPcmToWav, transcribeShortReadAlong } from '../lib/story-read-along-short.js';

export const SLUG = 'maryam-and-the-flying-hat';
const directory = new URL(`../content/stories/${SLUG}/`, import.meta.url);
const publicRoot = fileURLToPath(new URL('../public/', import.meta.url));
const hash = value => createHash('sha256').update(value).digest('hex');
const assert = (condition,message) => { if (!condition) throw new Error(message); };
const escape = value => String(value).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));

export const APPROVED_TEXT = [
  ['تَضَعُ مَرْيَمُ قُبَّعَةً حَمْرَاءَ.'],
  ['تَهُبُّ الرِّيحُ، فَتَطِيرُ الْقُبَّعَةُ!'],
  ['تَجْرِي مَرْيَمُ خَلْفَ الْقُبَّعَةِ.'],
  ['تَقَعُ الْقُبَّعَةُ عَلى رَأْسِ كَلْبٍ!'],
  ['يَنْظُرُ الْكَلْبُ إِلى مَرْيَمَ.','تَضْحَكُ مَرْيَمُ.'],
  ['تَأْخُذُ مَرْيَمُ الْقُبَّعَةَ.','«شُكْرًا!»'],
  ['تَضَعُ مَرْيَمُ الْقُبَّعَةَ، وَتُمْسِكُهَا بِيدِهَا.'],
];

export function validateMaryamPlan(story,plan) {
  assert(story.slug === SLUG && plan.slug === SLUG,'Unexpected story slug');
  assert(story.pages?.length === 7 && plan.pages?.length === 7,'The approved story has seven pages');
  assert(JSON.stringify(story.pages.map(page=>page.paragraphs)) === JSON.stringify(APPROVED_TEXT),'The approved story text changed');
  assert(story.narration?.femaleSpeech?.page === 6 && story.narration.femaleSpeech.onlyThisPhrase === true
    && story.narration.femaleSpeech.text === 'شُكْرًا!','Only the thank-you phrase uses the girl voice');
  for (let index=0;index<7;index++) {
    const page=story.pages[index],scene=plan.pages[index];
    assert(page.number===index+1 && scene.number===index+1,'Page order changed');
    assert(page.vocabulary?.enabled===false,'Object names belong to click-only scene targets');
    const normalized=normalizeStoryScene(scene.config);
    assert(normalized.enabled && !normalized.backgroundEnabled && normalized.arrowEnabled,'Use the approved white interactive scene');
    assert(normalized.items.length===scene.config.items.length && normalized.items.length>=2,'Missing independent scene objects');
    assert(normalized.items.every(item=>item.enabled && item.imageEnabled && item.audioEnabled && item.motionEnabled
      && item.labelEnabled && item.arrowEnabled && item.imageUrl && item.audioUrl && item.word),'Incomplete scene target');
    const ids=new Set(normalized.items.map(item=>item.id));
    assert(ids.has('maryam') && ids.has('hat'),'Maryam and her separate hat must appear on every page');
    assert(ids.has('dog') === [4,5,6].includes(page.number),'The dog belongs to the specified events');
    for (const item of normalized.items) {
      assert(!item.parentId || ids.has(item.parentId),'Missing parent object');
      const original=scene.config.items.find(original=>original.id===item.id);
      assert(['x','y','width','height'].every(key=>item[key]===original[key]),'Object bounds exceed the canvas');
    }
    const maryam=normalized.items.find(item=>item.id==='maryam');
    assert(maryam.includeChildrenInSelection===false,'Maryam naming selection must show the girl alone');
    const dog=normalized.items.find(item=>item.id==='dog');
    assert(!dog || dog.includeChildrenInSelection===false,'Dog naming selection must show the dog alone');
    const hat=normalized.items.find(item=>item.id==='hat');
    assert(hat.parentId===([1,6,7].includes(page.number)?'maryam':[4,5].includes(page.number)?'dog':''),'Hat must move with its current carrier only');
  }
  return true;
}

export function maryamAssetPaths(story,plan) {
  return [...new Set([story.cover,...story.pages.flatMap(page=>[page.image,page.audio]),
    ...plan.pages.flatMap(page=>page.config.items.flatMap(item=>[item.imageUrl,item.audioUrl]))])];
}

export function buildMaryamContent(story,plan,urls) {
  validateMaryamPlan(story,plan);
  const url=source=>{const result=urls.get(source);assert(result,`Missing prepared asset: ${source}`);return result;};
  return story.pages.map((page,index)=>{
    const imageScene={...plan.pages[index].config,items:plan.pages[index].config.items.map(item=>({...item,imageUrl:url(item.imageUrl),audioUrl:url(item.audioUrl)}))};
    return writeStoryLearning(`<div data-sp-layout="img-top" data-sp-img="${escape(url(page.image))}"><img src="${escape(url(page.image))}" style="width:100%;object-fit:contain;display:block" alt="${escape(page.alt)}"><div class="sp-text">${page.paragraphs.map(text=>`<p>${escape(text)}</p>`).join('')}</div></div>`,
      {readingFont:'naskh',imageEnabled:true,audioEnabled:true,imageScene,vocabulary:page.vocabulary});
  }).join('\n<!-- PAGE -->\n');
}

export function completeMaryamTimings(timings,count,duration) {
  return Array.isArray(timings) && timings.length===count && timings.every((word,index)=>
    word.index===index && Number.isFinite(word.start) && Number.isFinite(word.end)
    && word.start>=0 && word.end>word.start && word.end<=duration+.15
    && (!index || word.start>=timings[index-1].start));
}

// Word identity is checked without a reference phrase. Pronunciation assessment
// uses ReferenceText for alignment, so its returned words alone are not an
// independent check that a file actually contains the intended noun.
export function maryamNounRecognition(expectedWord,result) {
  const normalize=value=>String(value??'').normalize('NFC')
    .replace(/[\u0610-\u061a\u064b-\u065f\u0670\u06d6-\u06ed]/gu,'').trim().replace(/\s+/gu,' ');
  const best=result?.NBest?.[0],expected=normalize(expectedWord),recognized=normalize(best?.Lexical);
  assert(result?.RecognitionStatus==='Success' && typeof best?.Lexical==='string','Noun recognition unavailable');
  assert(/^\p{L}+$/u.test(expected) && expected===recognized,'Spoken noun does not match its label');
  return {expectedWord,recognizedLexical:best.Lexical,recognizedDisplay:typeof best.Display==='string'?best.Display:null,
    confidence:Number.isFinite(best.Confidence)?best.Confidence:null,expectedWords:1,recognizedWords:1,
    semanticMatch:true,referenceTextUsed:false};
}

async function recognizeMaryamNoun(bytes,{key,region}) {
  const decoded=await decodeReadAlongAudio(bytes,'audio/mpeg');
  const response=await fetch(`https://${region}.stt.speech.microsoft.com/speech/recognition/conversation/cognitiveservices/v1?language=ar-SA&format=detailed`,{
    method:'POST',headers:{'Ocp-Apim-Subscription-Key':key,'Content-Type':'audio/wav; codecs=audio/pcm; samplerate=16000',Accept:'application/json'},
    body:readAlongPcmToWav(decoded.channelData,decoded.sampleRate),signal:AbortSignal.timeout(25000),
  });
  assert(response.ok,`Unhinted noun recognition failed (${response.status})`);
  return response.json();
}

async function localAssets(story,plan) {
  const sources=new Map();
  for (const asset of maryamAssetPaths(story,plan)) {
    assert(/^\/(?:story-scenes\/maryam-hat|story-audio\/maryam-hat)\/[a-z0-9_-]+\.(?:webp|mp3)$/.test(asset),'Unexpected story asset path');
    const local=await realpath(resolve(publicRoot,asset.slice(1)));
    assert(!relative(publicRoot,local).startsWith('..'),'Story asset escaped the public directory');
    const bytes=await readFile(local);
    assert(bytes.length>1000 && bytes.length<5_000_000,`Invalid story asset: ${asset}`);
    sources.set(asset,bytes);
  }
  // Different object names must never accidentally reference identical MP3s.
  const words=new Map();
  for (const page of plan.pages) for (const item of page.config.items) words.set(item.word,item.audioUrl);
  assert(new Set([...words.values()].map(path=>hash(sources.get(path)))).size===words.size,'Different object names share the same recording bytes');
  return sources;
}

export async function importMaryamStory({draft=false}={}) {
  const story=JSON.parse(await readFile(new URL('story.json',directory),'utf8'));
  const plan=JSON.parse(await readFile(new URL('scene-layout.json',directory),'utf8'));
  validateMaryamPlan(story,plan);
  if (draft && process.env.VERCEL_ENV!=='production') {
    console.log('Maryam story import skipped outside production');return;
  }
  const base=String(process.env.NEXT_PUBLIC_SUPABASE_URL||'').replace(/\/+$/,'');
  const key=process.env.SUPABASE_SERVICE_ROLE_KEY;
  const authorization={apikey:key,Authorization:`Bearer ${key}`};
  const request=async(path,options={})=>{
    const response=await fetch(base+path,{...options,headers:{...authorization,...options.headers},signal:AbortSignal.timeout(30_000)});
    assert(response.ok,`Maryam story database request failed (${response.status})`);return response.json();
  };
  const current=()=>request(`/rest/v1/stories?slug=eq.${SLUG}&select=id,slug,status`);
  if (draft) {
    assert(base==='https://uqspozzkzyytwwidojxv.supabase.co' && key,'Missing production story import configuration');
    const existing=await current();
    if (existing.length) { console.log(JSON.stringify({storyImport:'already-exists',...existing[0]}));return; }
  }
  const sources=await localAssets(story,plan);
  if (!draft) {
    console.log(JSON.stringify({valid:true,slug:SLUG,pages:7,sceneTargets:plan.pages.map(page=>page.config.items.length),assets:sources.size,publication:'draft-only after actual word alignment'}));return;
  }
  const speechKey=process.env.AZURE_SPEECH_KEY?.trim();
  const region=(process.env.AZURE_SPEECH_REGION||'eastus').trim().toLowerCase();
  assert(speechKey && /^[a-z0-9]+$/.test(region),'Missing actual story read-along transcription configuration');
  const publicUrl=(bucket,path)=>`${base}/storage/v1/object/public/${bucket}/${path}`;
  async function stored(bucket,path) {
    const response=await fetch(publicUrl(bucket,path),{signal:AbortSignal.timeout(20_000)});
    if (response.ok)return response;
    if ([400,404].includes(response.status))return null;
    throw new Error(`Maryam story storage read failed (${response.status})`);
  }
  async function upload(bucket,path,body,type) {
    const bytes=Buffer.isBuffer(body)?body:Buffer.from(body);
    let existing=await stored(bucket,path);
    if (!existing) {
      const response=await fetch(`${base}/storage/v1/object/${bucket}/${path}`,{method:'POST',headers:{...authorization,
        'Content-Type':type,'cache-control':'31536000','x-upsert':'false'},body:bytes,signal:AbortSignal.timeout(30_000)});
      if (!response.ok)assert(await stored(bucket,path),`Maryam story asset upload failed (${response.status})`);
      existing=await stored(bucket,path);
    }
    assert(existing,'Uploaded story asset unavailable');
    const actual=Buffer.from(await existing.arrayBuffer());
    assert(hash(actual)===hash(bytes),'Stored story asset does not match the reviewed file');
    return publicUrl(bucket,path);
  }
  const urls=new Map();
  for (const [asset,bytes] of sources) {
    const audio=asset.endsWith('.mp3'),cover=asset===story.cover;
    const bucket=audio||cover?'media':'stories';
    const name=basename(asset).replace(extname(asset),`-${hash(bytes).slice(0,16)}${extname(asset)}`);
    const path=audio?`stories/audio/${SLUG}/${name}`:cover?`stories/covers/${SLUG}-${name}`:`pages/${SLUG}/${name}`;
    urls.set(asset,await upload(bucket,path,bytes,audio?'audio/mpeg':'image/webp'));
  }
  const nounChecks=[];
  const nouns=new Map();
  for (const page of plan.pages) for (const item of page.config.items) nouns.set(item.word,item.audioUrl);
  for (const [word,asset] of nouns) {
    const source=urls.get(asset),response=await fetch(source,{signal:AbortSignal.timeout(20_000)});
    assert(response.ok,'Stored noun recording unavailable');
    const bytes=Buffer.from(await response.arrayBuffer());
    assert(hash(bytes)===hash(sources.get(asset)),'Stored noun recording changed');
    // No expected text or pronunciation-assessment header is sent in this
    // request: a swapped file cannot pass merely by echoing ReferenceText.
    const recognized=await recognizeMaryamNoun(bytes,{key:speechKey,region});
    const semantic=maryamNounRecognition(word,recognized);
    // Object names have no read-along highlighting. One independent, exact
    // single-word recognition suffices; avoid a second reference-guided call.
    const check={...semantic,source,sha256:hash(bytes)};
    nounChecks.push(check);
    console.log(JSON.stringify({maryamNounVerification:check}));
  }
  assert(nounChecks.length===4,'The story needs four independently verified object names');
  const content=buildMaryamContent(story,plan,urls),pages=content.split('<!-- PAGE -->');
  const alignment=[];
  for (let index=0;index<7;index++) {
    const source=urls.get(story.pages[index].audio);
    // Align the exact stored recording, including the girl's final thank-you.
    const response=await fetch(source,{signal:AbortSignal.timeout(20_000)});
    assert(response.ok,'Stored page recording unavailable');
    const bytes=Buffer.from(await response.arrayBuffer());
    assert(hash(bytes)===hash(sources.get(story.pages[index].audio)),'Stored page recording changed');
    const decoded=await decodeReadAlongAudio(bytes,'audio/mpeg');
    const duration=decoded.channelData[0].length/decoded.sampleRate;
    assert(duration>.3 && duration<=29,'Page recording exceeds short-alignment limits');
    const text=htmlToText(pages[index]),words=readAlongWords(text);
    const cacheKey=hash(JSON.stringify([source,words.map(word=>word.text)]));
    const path=`stories/read-along/timings/v1/${cacheKey}.json`;
    const cache=await stored('media',path);
    let timings=cache?(await cache.json()).timings:null;
    if (!cache) {
      const result=await transcribeShortReadAlong({bytes,type:'audio/mpeg',text,key:speechKey,region});
      timings=alignReadAlongWords(pages[index],result);
      assert(completeMaryamTimings(timings,words.length,duration),`Actual word alignment incomplete on page ${index+1}`);
      await upload('media',path,JSON.stringify({timings}),'application/json');
    }
    assert(completeMaryamTimings(timings,words.length,duration),`Stored word alignment incomplete on page ${index+1}`);
    alignment.push({page:index+1,words:words.length,alignedWords:timings.length,seconds:Math.round(duration*1000)/1000,cache:publicUrl('media',path),source});
    console.log(JSON.stringify({maryamReadAlong:alignment.at(-1)}));
  }
  if ((await current()).length) { console.log(JSON.stringify({storyImport:'concurrent-story-preserved',slug:SLUG}));return; }
  const fields=['slug','title','icon','level','length','points','accent','bg','border_color'];
  const payload={...Object.fromEntries(fields.map(field=>[field,story[field]])),content,
    page_audio:story.pages.map(page=>urls.get(page.audio)),cover_image_url:urls.get(story.cover),status:'draft',is_published:false};
  const inserted=await request('/rest/v1/stories?on_conflict=slug',{method:'POST',headers:{'Content-Type':'application/json',Prefer:'resolution=ignore-duplicates,return=representation'},body:JSON.stringify(payload)});
  if (!inserted.length) { console.log(JSON.stringify({storyImport:'concurrent-story-preserved',slug:SLUG}));return; }
  const saved=inserted[0];
  assert(saved.content===content && JSON.stringify(saved.page_audio)===JSON.stringify(payload.page_audio) && saved.status==='draft','Story draft verification failed');
  await upload('media',`stories/imports/${SLUG}-v1.json`,JSON.stringify({complete:true,storyId:saved.id,slug:SLUG,pages:7,contentSha256:hash(content),nounChecks,alignment}),'application/json');
  console.log(JSON.stringify({storyImport:'draft-ready',id:saved.id,slug:SLUG,pages:7,actualReadAlongPages:7,allWordsAligned:true,verifiedNouns:nounChecks.length,automaticWordCards:false}));
}

if (process.argv[1] && pathToFileURL(resolve(process.argv[1])).href===import.meta.url)
  await importMaryamStory({draft:process.argv.includes('--draft')});
