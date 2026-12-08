import {describe,expect,it} from 'vitest';
import {freshSentences,validateSentences} from './sentence-builder';
import {englishExampleFor,sentenceEnglishPreview} from './sentence-builder-english';

describe('مثال الاستماع الإنجليزي للمعلم',()=>{
 it('يستخدم تسجيل المعلم العربي الحالي دون تغيير المحتوى الأصلي',()=>{
  const config=freshSentences();config.lessons[0].audio_url='/teacher-book.mp3';const original=structuredClone(config);
  const preview=sentenceEnglishPreview(config);
  expect(preview.lessons).toHaveLength(1);expect(preview.lessons[0]).toMatchObject({prompt_language:'en',audio_url:'/teacher-book.mp3',english_text:'This is my book.'});
  expect(validateSentences(preview).error).toBeUndefined();expect(config).toEqual(original);
 });
 it('لا يفرض ترجمة جاهزة على جملة تغيرت ولا يشغّل مثالًا بلا تسجيل عربي',()=>{
  const config=freshSentences();expect(sentenceEnglishPreview(config)).toBeNull();config.lessons[0].audio_url='/teacher.mp3';config.lessons[0].words=['كِتَابِي'];expect(englishExampleFor(config.lessons[0])).toBeNull();expect(sentenceEnglishPreview(config)).toBeNull();
 });
 it('يحفظ تسجيل المعلم الإنجليزي ونصه إذا استبدل المثال',()=>{
  const item=freshSentences().lessons[0];Object.assign(item,{english_text:'Here is my book.',english_audio_url:'/teacher-english.mp3'});
  expect(englishExampleFor(item)).toEqual({english_text:'Here is my book.',english_audio_url:'/teacher-english.mp3'});
 });
});
