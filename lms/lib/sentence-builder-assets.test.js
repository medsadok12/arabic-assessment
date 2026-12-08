import {readFileSync} from 'node:fs';
import {createHash} from 'node:crypto';
import {describe,expect,it} from 'vitest';
import {freshSentences} from './sentence-builder';

const asset=url=>readFileSync(new URL('../public'+url,import.meta.url));
const digest=bytes=>createHash('sha256').update(bytes).digest('hex');
const base='/sentence-builder/listening-20261208/';
const provenance=JSON.parse(asset(base+'provenance.json'));

describe('تسجيلات التدريب كاملة ومطابقة للأسئلة',()=>{
 it('لكل جملة من الست ملفان موجودان ومختلفان دون تكرار صوت الجملة الأولى',()=>{
  const hashes=[];
  for(const item of freshSentences().lessons){
   for(const url of [item.english_audio_url,item.audio_url]){
    const bytes=asset(url);expect(bytes.length).toBeGreaterThan(1000);
    expect(bytes.subarray(0,3).toString()==='ID3'||bytes[0]===255).toBe(true);
    hashes.push(digest(bytes));
   }
   const english=provenance.recordings.find(r=>base+r.file===item.english_audio_url);
   expect(english.text).toBe(item.english_text);expect(english.language).toBe('en');
  }
  expect(new Set(hashes).size).toBe(12);
 });
 it('التسجيلات المولدة من ElevenLabs والتسجيل العربي المعتمد محفوظ دون تغيير',()=>{
  expect(provenance.provider).toBe('ElevenLabs');expect(provenance.recordings).toHaveLength(11);
  for(const recording of [...provenance.recordings,...provenance.preserved_recordings])expect(digest(asset(base+recording.file))).toBe(recording.sha256);
  expect(provenance.preserved_recordings).toHaveLength(1);expect(provenance.preserved_recordings[0].file).toBe('ar/book.mp3');
 });
});
