import { readFileSync, existsSync } from 'node:fs';
import { createHash } from 'node:crypto';
import { describe, it, expect } from 'vitest';

const root=new URL('../',import.meta.url);
const folder=new URL('content/letter-catcher/nature-20261208/',root);
const read=name=>JSON.parse(readFileSync(new URL(name,folder),'utf8'));
// Public content contracts contain only the curated teaching assets. Database
// snapshots and the guarded rollout payload stay outside the public repository.
const manifest=read('manifest.json'), audio=read('audio-production.json');
const words=manifest.words;
const plain=text=>text.normalize('NFC').replace(/[\u064B-\u0652\u0670\u0640]/g,'');
const approved=['شمس','قمر','هلال','نجمة','سماء','سحابة','مطر','ثلج','برق','قوس قزح','بحر','شاطئ','نهر','بحيرة','شلال','جبل','صحراء','رمل','تراب','حجر','شجرة','زهرة','عشب','غابة'];
describe('approved nature content rollout',()=>{
 it('publishes the exact 24 approved general words in one topic',()=>{
  expect(words.map(row=>plain(row.sourceText))).toEqual(approved);
  expect(new Set(words.map(row=>row.id)).size).toBe(24);
  expect(manifest.category).toBe('الطبيعة');
 });
 it('keeps 15 original identities, adds nine distinct words and archives eleven without recycling them',()=>{
  expect(words.filter(row=>row.existingId)).toHaveLength(15);
  expect(words.filter(row=>!row.existingId)).toHaveLength(9);
  expect(manifest.archivedIds).toHaveLength(11);
  expect(manifest.archivedIds.every(id=>!words.some(row=>row.id===id))).toBe(true);
 });
 it('gives every word a fixed audio and picture with four retained audio assets',()=>{
  const produced=new Set(audio.recordings.map(r=>r.url));
  expect(audio.recordings).toHaveLength(20);
  expect(words.filter(row=>!produced.has(row.audioUrl))).toHaveLength(4);
  for(const row of words){
   expect(row.imageUrl).toBeTruthy(); expect(row.audioUrl).toBeTruthy();
   for(const url of [row.imageUrl,row.audioUrl])if(url.startsWith('/'))expect(existsSync(new URL('public'+url,root))).toBe(true);
  }
 });
 it('uses the approved voice, grammatical endings, measured word level and verified unique audio files',()=>{
  expect(new Set(audio.recordings.map(r=>r.sourceSha256)).size).toBe(20);
  for(const rec of audio.recordings){
   const bytes=readFileSync(new URL(rec.file,root));
   expect(createHash('sha256').update(bytes).digest('hex')).toBe(rec.sha256);
   expect(rec.voiceId).toBe('A9ATTqUUQ6GHu0coCz8t');
   expect(rec.finalLufs).toBeGreaterThan(-24.8); expect(rec.finalLufs).toBeLessThan(-23.2);
   expect(words.some(row=>row.audioUrl===rec.url&&row.sourceText===rec.text)).toBe(true);
  }
  expect(words.find(row=>row.word==='صحراء').sourceText).toBe('صَحْرَاءُ');
  expect(words.find(row=>row.word==='قوس قزح').sourceText).toBe('قَوْسُ قُزَحَ');
 });
});
