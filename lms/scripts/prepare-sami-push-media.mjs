// Publish the reviewed wording correction and cache; never edits the story row.
import { readFile } from 'node:fs/promises';
import { createHash } from 'node:crypto';
import { normalizeReadAlongWord, readAlongWords } from '../lib/story-read-along.js';
import { decodeReadAlongAudio, readAlongPcmToWav } from '../lib/story-read-along-short.js';

const directory=new URL('../content/stories/where-is-the-red-ball/push-correction-20261208/',import.meta.url);
const manifest=JSON.parse(await readFile(new URL('manifest.json',directory),'utf8'));
const assert=(condition,message)=>{if(!condition)throw Error(message);};
const hash=bytes=>createHash('sha256').update(bytes).digest('hex');
const id='2eddc112-d20f-4182-95cb-7eaecd719860';
assert(manifest.storyId===id && manifest.pageNumber===10 && manifest.words===11 && manifest.removedTarget==='cat-leg','Unexpected Sami correction');
const files=[];
for(const asset of [manifest.audio,manifest.alignment]){
  assert(['corrected.wav','timings.json'].includes(asset.file),'Unexpected local correction asset');
  const bytes=await readFile(new URL(asset.file,directory));
  assert(hash(bytes)===asset.sha256,'Reviewed correction bytes changed');
  assert(asset.path.startsWith(`stories/audio/${id}-cat-push-`) || /^stories\/read-along\/timings\/v1\/[a-f0-9]{64}\.json$/.test(asset.path),'Unexpected media destination');
  files.push({...asset,bytes});
}
const timings=JSON.parse(files[1].bytes).timings,words=readAlongWords(manifest.text);
assert(words.length===11 && !manifest.text.includes('بِرِجْلِها') && timings.length===11
  && timings.every((word,index)=>word.index===index && word.start>=0 && word.end>word.start && word.end<manifest.audio.seconds
    && (!index || word.start>=timings[index-1].start)),'Incomplete corrected word timings');
const timingKey=hash(JSON.stringify([manifest.audio.url,words.map(word=>word.text)]));
assert(manifest.alignment.path===`stories/read-along/timings/v1/${timingKey}.json`,'Word cache must match the corrected recording');
if(!process.argv.includes('--publish')){
  console.log(JSON.stringify({samiPushMedia:'validated',words:11,assets:2,noDatabaseMutation:true}));process.exit(0);
}
const base=String(process.env.NEXT_PUBLIC_SUPABASE_URL||'').replace(/\/+$/,'');
const key=process.env.SUPABASE_SERVICE_ROLE_KEY;
assert(process.env.VERCEL_ENV==='production' && base==='https://uqspozzkzyytwwidojxv.supabase.co' && key,'Missing production correction configuration');
const publicUrl=path=>`${base}/storage/v1/object/public/media/${path}`;
async function stored(path){
  const response=await fetch(publicUrl(path),{signal:AbortSignal.timeout(20000),cache:'no-store'});
  if(response.ok)return response;
  if([400,404].includes(response.status))return null;
  throw Error(`Sami correction storage read failed (${response.status})`);
}
async function upload(path,bytes,type){
  let response=await stored(path);
  if(!response){
    const result=await fetch(`${base}/storage/v1/object/media/${path}`,{method:'POST',headers:{apikey:key,Authorization:`Bearer ${key}`,
      'Content-Type':type,'cache-control':'31536000','x-upsert':'false'},body:bytes,signal:AbortSignal.timeout(30000)});
    assert(result.ok || result.status===409,`Sami correction upload failed (${result.status})`);response=await stored(path);
  }
  assert(response && response.headers.get('content-type')?.split(';')[0]===type,'Stored correction type differs');
  assert(hash(Buffer.from(await response.arrayBuffer()))===hash(bytes),'Stored correction bytes differ');
}
for(const file of files)await upload(file.path,file.bytes,file.contentType);
const marker=`stories/imports/sami-push-without-leg-${manifest.audio.sha256.slice(0,16)}.json`;
const existing=await stored(marker);let proof=existing?await existing.json():null;
const expected=normalizeReadAlongWord(manifest.newSentence);
if(!proof){
  const speechKey=process.env.AZURE_SPEECH_KEY?.trim();const region=(process.env.AZURE_SPEECH_REGION||'eastus').trim().toLowerCase();
  assert(speechKey && /^[a-z0-9]+$/.test(region),'Missing speech verification configuration');
  // Verify the exact uploaded waveform without ReferenceText or expected-word hints.
  const audio=await stored(manifest.audio.path);const bytes=Buffer.from(await audio.arrayBuffer());
  assert(hash(bytes)===manifest.audio.sha256,'Stored narration changed before recognition');
  const pcm=await decodeReadAlongAudio(bytes,'audio/wav');
  // The first sentence is sample-identical. Independently recognize the edited sentence only.
  const recognitionStart=4.8;
  const excerpt=pcm.channelData.map(channel=>channel.subarray(Math.floor(recognitionStart*pcm.sampleRate)));
  const response=await fetch(`https://${region}.stt.speech.microsoft.com/speech/recognition/conversation/cognitiveservices/v1?language=ar-SA&format=detailed`,{
    method:'POST',headers:{'Ocp-Apim-Subscription-Key':speechKey,'Content-Type':'audio/wav; codecs=audio/pcm; samplerate=16000',Accept:'application/json'},
    body:readAlongPcmToWav(excerpt,pcm.sampleRate),signal:AbortSignal.timeout(25000)});
  assert(response.ok,`Sami narration recognition failed (${response.status})`);
  const recognized=await response.json();const lexical=recognized.NBest?.[0]?.Lexical;
  console.log(JSON.stringify({samiPushRecognized:lexical,referenceTextUsed:false}));
  assert(recognized.RecognitionStatus==='Success' && typeof lexical==='string' && normalizeReadAlongWord(lexical)===expected,
    'Corrected narration does not independently match the approved wording');
  proof={complete:true,storyId:id,pageNumber:10,audioSha256:manifest.audio.sha256,lexical,
    expectedText:manifest.newSentence,fullText:manifest.text,recognitionSourceStart:recognitionStart,
    referenceTextUsed:false,actualWordTimings:11,removedWordAbsent:true};
  await upload(marker,Buffer.from(JSON.stringify(proof)),'application/json');
}
assert(proof.complete===true && proof.audioSha256===manifest.audio.sha256 && proof.referenceTextUsed===false
  && normalizeReadAlongWord(proof.lexical)===expected,'Invalid prior narration verification');
console.log(JSON.stringify({samiPushMedia:'published-and-independently-verified',words:11,storyRowModified:false}));
