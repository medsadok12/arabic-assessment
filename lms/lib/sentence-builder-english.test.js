import {describe,expect,it} from 'vitest';
import {freshSentences,validateSentences} from './sentence-builder';
import {englishExampleFor,sentenceEnglishPreview,sentenceListeningDefaults} from './sentence-builder-english';

describe('الاستماع الإنجليزي لكل التدريب',()=>{
 it('يعاين الجمل الست ويحفظ تسجيلات المعلم والمحتوى الأصلي',()=>{
  const config=freshSentences();config.lessons[0].audio_url='/teacher-book.mp3';const original=structuredClone(config);
  const preview=sentenceEnglishPreview(config);
  expect(preview.lessons).toHaveLength(6);expect(preview.lessons[0]).toMatchObject({prompt_language:'en',audio_url:'/teacher-book.mp3',english_text:'This is my book.'});
  expect(validateSentences(preview).error).toBeUndefined();expect(config).toEqual(original);
 });
 it('يربط التسجيل بالنص وعلامة النهاية لجميع الجمل دون استبدال ملفات المعلم',()=>{
  for(const item of freshSentences().lessons){
   expect(englishExampleFor(item).english_text).toBe(item.english_text);
   expect(sentenceListeningDefaults({...item,audio_url:'/teacher-ar.mp3'}).audio_url).toBe('/teacher-ar.mp3');
   expect(englishExampleFor({...item,words:['كَلِمَةٌ']})).toBeNull();
   expect(englishExampleFor({...item,end:'!'})).toBeNull();
  }
 });
 it('لا يقدّم أول جملة وحدها على أنها معاينة لتدريب تنقصه تسجيلات أخرى',()=>{
  const config=freshSentences();config.lessons[3].audio_url='';expect(sentenceEnglishPreview(config)).toBeNull();
  config.lessons[3].enabled=false;expect(sentenceEnglishPreview(config).lessons).toHaveLength(5);
 });
 it('يحفظ الترجمة والصوت المخصصين ومفاتيح التعطيل أثناء المعاينة',()=>{
  const config=freshSentences(),item=config.lessons[0];Object.assign(item,{english_text:'Here is my book.',english_audio_url:'/teacher-english.mp3',prompt_audio_enabled:false,answer_audio_enabled:false});
  expect(englishExampleFor(item)).toEqual({english_text:'Here is my book.',english_audio_url:'/teacher-english.mp3'});
  expect(sentenceEnglishPreview(config).lessons[0]).toMatchObject({prompt_audio_enabled:false,answer_audio_enabled:false,english_audio_url:'/teacher-english.mp3'});
 });
});
