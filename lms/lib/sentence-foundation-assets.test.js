import {describe,it,expect} from 'vitest';
import {readFileSync,existsSync} from 'node:fs';
import {createHash} from 'node:crypto';
import {freshSentences,validateSentences} from './sentence-builder';
import {FOUNDATION_WORDS,FOUNDATION_ROOT,buildSentenceFoundation} from './sentence-foundation-content';
const manifest=JSON.parse(readFileSync('public'+FOUNDATION_ROOT+'audio-manifest.json','utf8'));
describe('مواد المنهج الأول وتسجيلاته المعتمدة',()=>{
 it('يحفظ 14 تسجيلًا منفصلًا من ElevenLabs دون تكرار البايتات أو خلط اللغتين',()=>{expect(manifest.provider).toBe('ElevenLabs');expect(manifest.recordings).toHaveLength(14);const hashes=[];for(const row of manifest.recordings){const bytes=readFileSync('public'+FOUNDATION_ROOT+row.file);expect(bytes.length).toBeGreaterThan(10000);expect(createHash('sha256').update(bytes).digest('hex')).toBe(row.sha256);expect(row.duration).toBeGreaterThan(.5);expect(row.duration).toBeLessThan(10);expect(row.voice).toContain(row.language==='ar'?'Hamid':'Alice');hashes.push(row.sha256)}expect(new Set(hashes).size).toBe(14)});
 it('يربط كل جملة جديدة بالتسجيل المطابق لنصها، ويبقي تسجيل الكتاب المعتمد',()=>{const old=freshSentences(),c=buildSentenceFoundation(old,FOUNDATION_WORDS.map(word=>({id:word.questId,image_url:'/picture-quest/'+word.key+'.svg'})));expect(validateSentences(c).error).toBeUndefined();for(const item of c.lessons.filter(item=>item.enabled)){if(item.audio_url.startsWith(FOUNDATION_ROOT))expect(manifest.recordings.find(row=>FOUNDATION_ROOT+row.file===item.audio_url)?.text).toBe(item.words.join(' ')+item.end);if(item.english_audio_url.startsWith(FOUNDATION_ROOT))expect(manifest.recordings.find(row=>FOUNDATION_ROOT+row.file===item.english_audio_url)?.text).toBe(item.english_text);if(item.learning.unit==='my-object')expect(existsSync('public'+item.image_url)).toBe(true)}expect(c.lessons[10].audio_url).toBe(old.lessons[0].audio_url)});
});
