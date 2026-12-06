import {readFile} from 'node:fs/promises';
import {createHash} from 'node:crypto';
import {gunzipSync} from 'node:zlib';
import {resolve} from 'node:path';
import {pathToFileURL} from 'node:url';

export const DEFAULT_BIRD_SOURCE_URL=new URL('../content/stories/noor-and-the-bird-level-1/source.parts.json',import.meta.url);
const assert=(condition,message)=>{if(!condition)throw new Error(message);};
const MAX_SOURCE_BYTES=20_000_000;
const decode=bytes=>JSON.parse((bytes[0]===0x1f&&bytes[1]===0x8b?gunzipSync(bytes,{maxOutputLength:MAX_SOURCE_BYTES}):bytes).toString('utf8'));

export function expandBirdMediaSource(packed){
  if(packed?.format!=='bird-source-media-v1')return packed;
  assert(packed.story&&typeof packed.story==='object'&&!Array.isArray(packed.story)&&packed.media&&typeof packed.media==='object'&&!Array.isArray(packed.media),'Invalid packed bird story');
  const walk=(value,depth=0)=>{
    assert(depth<=40,'Bird story source is too deeply nested');
    if(typeof value==='string'){
      if(!value.startsWith('bird-media:'))return value;
      const key=/^bird-media:([a-f0-9]{64})$/.exec(value)?.[1];
      assert(key&&Object.hasOwn(packed.media,key)&&typeof packed.media[key]==='string','Missing packed bird story media');
      const uri=packed.media[key];
      assert(/^data:(?:image\/(?:webp|png)|audio\/(?:mpeg|mp3));base64,[A-Za-z0-9+/=\r\n]+$/.test(uri),'Invalid packed bird story media URI');
      return uri;
    }
    if(Array.isArray(value))return value.map(entry=>walk(entry,depth+1));
    if(value&&typeof value==='object')return Object.fromEntries(Object.entries(value).map(([key,entry])=>[key,walk(entry,depth+1)]));
    return value;
  };
  return walk(packed.story);
}

// The part index and immutable digest keep the source transport separate from story content.
export async function loadBirdStorySource(source=DEFAULT_BIRD_SOURCE_URL){
  const url=source instanceof URL?source:pathToFileURL(resolve(String(source)));
  assert(url.protocol==='file:','Bird story source must be a local build file');
  const first=await readFile(url);assert(first.length<=MAX_SOURCE_BYTES,'Bird story source is too large');
  let packed=decode(first);
  if(packed?.format==='bird-source-parts-v1'){
    assert(/^[a-f0-9]{64}$/.test(packed.sha256)&&Array.isArray(packed.parts)&&packed.parts.length>0&&packed.parts.length<=150,'Invalid bird story part index');
    assert(new Set(packed.parts).size===packed.parts.length&&packed.parts.every(part=>typeof part==='string'&&/^source\.part-\d{3}\.bin$/.test(part)),'Invalid bird story part path');
    const parts=await Promise.all(packed.parts.map(part=>readFile(new URL(part,url))));
    assert(parts.reduce((sum,part)=>sum+part.length,0)<=MAX_SOURCE_BYTES,'Bird story parts are too large');
    const bytes=Buffer.concat(parts);
    assert(createHash('sha256').update(bytes).digest('hex')===packed.sha256,'Bird story part checksum mismatch');
    packed=decode(bytes);
  }
  return expandBirdMediaSource(packed);
}
