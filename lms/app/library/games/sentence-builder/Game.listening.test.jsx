// @vitest-environment jsdom
import React,{act} from 'react';
import {createRoot} from 'react-dom/client';
import {afterEach,beforeEach,describe,expect,it,vi} from 'vitest';
import {freshSentences,newSentence} from '../../../../lib/sentence-builder';
import Game from './Game';

const sound=vi.hoisted(()=>({recording:vi.fn(),clip:vi.fn(),unlock:vi.fn(),preload:vi.fn(),stop:vi.fn(),dispose:vi.fn(),effect:vi.fn(),onEnd:null}));
const nativeFullscreen={request:vi.fn(),webkitRequest:vi.fn()};
vi.mock('next/link',()=>({default:({children,...props})=><a {...props}>{children}</a>}));
vi.mock('../../../../lib/child-fetch',()=>({getActiveChildTab:()=>null,childFetch:vi.fn()}));
vi.mock('../../../../lib/fresh-fetch',()=>({freshFetch:vi.fn(),freshUrl:x=>x}));
vi.mock('../../../../lib/sentence-builder-audio',()=>({sentenceAudio:()=>sound}));
let host,root;
beforeEach(()=>{
 globalThis.React=React;globalThis.IS_REACT_ACT_ENVIRONMENT=true;
 window.matchMedia=()=>({matches:true});
 vi.clearAllMocks();sound.onEnd=null;sound.recording.mockResolvedValue(true);sound.unlock.mockResolvedValue(true);
 nativeFullscreen.request.mockResolvedValue();nativeFullscreen.webkitRequest.mockResolvedValue();
 Object.defineProperty(document,'fullscreenEnabled',{configurable:true,value:true});
 Object.defineProperty(document.documentElement,'requestFullscreen',{configurable:true,value:nativeFullscreen.request});
 Object.defineProperty(document.documentElement,'webkitRequestFullscreen',{configurable:true,value:nativeFullscreen.webkitRequest});
 sound.clip.mockImplementation(async(url,end)=>{sound.onEnd=end;return true});
 host=document.createElement('div');document.body.append(host);root=createRoot(host);
});
afterEach(async()=>{await act(async()=>root.unmount());host.remove();delete document.fullscreenEnabled;delete document.documentElement.requestFullscreen;delete document.documentElement.webkitRequestFullscreen;delete globalThis.IS_REACT_ACT_ENVIRONMENT;delete globalThis.React;vi.restoreAllMocks()});
async function render(extra={},settings={},props={}){
 const config=freshSentences();config.lessons=config.lessons.slice(0,1);
 Object.assign(config.settings,settings);
 Object.assign(config.lessons[0],{prompt_language:'en',english_text:'This is my book.',english_audio_url:'/english-book.mp3',audio_url:'/arabic-book.mp3'},extra);
 await act(async()=>root.render(<Game staff previewConfig={config} initialContent={{config}} {...props}/>));
}
async function click(selector){const el=host.querySelector(selector);expect(el).not.toBeNull();await act(async()=>el.click())}
async function correct(){await click('.sb-bank [data-slot="1"]');await click('.sb-bank [data-slot="2"]');await click('.sb-cta')}

describe('استمع بالإنجليزية ثم ابنِ الجملة العربية',()=>{
 it('يواصل المنهج نفسه خلال الجمل الست وإضافة جديدة بصورتها وتسجيلاتها',async()=>{
  const config=freshSentences(),added=newSentence();Object.assign(added,{enabled:true,words:['أَنَا','أَكْتُبُ'],bank:['أَكْتُبُ','أَنَا'],english_text:'I write.',english_audio_url:'/custom-en.mp3',audio_url:'/custom-ar.mp3',image_url:'/custom-picture.webp'});config.lessons.push(added);
  await act(async()=>root.render(<Game staff previewConfig={config} initialContent={{config}}/>));
  for(const [i,item] of config.lessons.entries()){
   expect(host.textContent).toContain('Listen in English. Build the sentence in Arabic.');expect(host.textContent).not.toContain(item.english_text);
   await click('[aria-label="Listen in English"]');expect(sound.recording.mock.calls.at(-1)[0]).toBe(item.english_audio_url);
   for(const word of item.words)await click(`.sb-bank [data-slot="${item.bank.indexOf(word)}"]`);
   await click('.sb-cta');expect(sound.clip.mock.calls.at(-1)[0]).toBe(item.audio_url);expect(sound.clip).toHaveBeenCalledTimes(i+1);expect(host.textContent).toContain(item.english_text);expect(host.querySelector('.sb-cta').disabled).toBe(true);
   await act(async()=>sound.onEnd());await click('.sb-cta');
  }
  expect(host.textContent).toContain('أكملتَ جميع الجمل');expect(nativeFullscreen.request).not.toHaveBeenCalled();
 });
 it('يعرض تعليمات مفهومة للناطق بالإنجليزية ويشغّل التسجيل الإنجليزي فقط قبل النجاح',async()=>{
  await render();expect(host.textContent).toContain('Listen in English. Build the sentence in Arabic.');expect(host.textContent).not.toContain('This is my book.');
  await click('[aria-label="Listen in English"]');expect(sound.recording.mock.calls[0][0]).toBe('/english-book.mp3');expect(sound.clip).not.toHaveBeenCalled();
  await click('.sb-bank [data-slot="2"]');await click('.sb-bank [data-slot="1"]');await click('.sb-cta');expect(host.textContent).toContain('حاول ترتيبًا آخر');expect(sound.clip).not.toHaveBeenCalled();
 });
 it('يقرأ العربية بعد الصحة ويتيح إعادتها، ولا يقبل المتابعة أثناء القراءة',async()=>{
  await render();await correct();expect(sound.unlock).toHaveBeenCalledOnce();expect(sound.clip.mock.calls[0][0]).toBe('/arabic-book.mp3');expect(host.textContent).toContain('هٰذَا كِتَابِي.');expect(host.textContent).toContain('This is my book.');expect(host.querySelector('.sb-cta').disabled).toBe(true);
  await act(async()=>sound.onEnd());expect(host.querySelector('.sb-cta').disabled).toBe(false);await click('[aria-label="Hear the Arabic sentence"]');expect(sound.clip).toHaveBeenCalledTimes(2);
  await act(async()=>sound.onEnd());await click('.sb-cta');expect(host.textContent).toContain('أكملتَ جميع الجمل');expect(sound.dispose).not.toHaveBeenCalled();expect(sound.stop).toHaveBeenCalled();
 });
 it('يبقي تسجيلات التعلم مستقلة عن إيقاف المؤثرات',async()=>{await render({},{sound:false});await click('[aria-label="Listen in English"]');expect(sound.recording).toHaveBeenCalled();await correct();expect(sound.clip.mock.calls[0][0]).toBe('/arabic-book.mp3');expect(sound.effect).not.toHaveBeenCalled()});
 it('يعرض النص الإنجليزي عند تعطيل التسجيل ولا يشغّل قراءة الإجابة المعطّلة',async()=>{await render({prompt_audio_enabled:false,answer_audio_enabled:false});expect(host.textContent).toContain('This is my book.');expect(host.querySelector('[aria-label="Listen in English"]')).toBeNull();await correct();expect(sound.recording).not.toHaveBeenCalled();expect(sound.clip).not.toHaveBeenCalled();expect(host.querySelector('.sb-answer-audio')).toBeNull()});
 it('يتيح إعادة الصوت والمتابعة بعد فشل ملف الإجابة دون صوت بديل',async()=>{sound.clip.mockResolvedValue(false);await render();await correct();expect(host.textContent).toContain('Tap to hear the Arabic sentence.');expect(host.querySelector('.sb-cta').disabled).toBe(false);expect(host.querySelector('.sb-answer-audio').disabled).toBe(false);expect(sound.effect).not.toHaveBeenCalledWith('success',expect.anything())});
 it('يحافظ على السؤال العربي القديم والاستماع إلى تسجيله الأصلي',async()=>{await render({prompt_language:'ar'});await click('.sb-picture-btn');expect(sound.recording.mock.calls[0][0]).toBe('/arabic-book.mp3');expect(host.textContent).not.toContain('Listen in English');await correct();expect(sound.clip).not.toHaveBeenCalled();expect(host.querySelector('.sb-answer-audio')).toBeNull()});
 it('يبقي اللعبة بحجم الهاتف دون تشغيل ملء شاشة المتصفح أو إظهار تنبيهه',async()=>{
  await render({},{},{embedded:false});
  expect(host.querySelector('[aria-label="تعديل التدريب"]')).not.toBeNull();
  expect(document.documentElement.classList.contains('sb-focus')).toBe(true);
  await click('[aria-label="Listen in English"]');await correct();await act(async()=>sound.onEnd());await click('.sb-cta');
  expect(nativeFullscreen.request).not.toHaveBeenCalled();expect(nativeFullscreen.webkitRequest).not.toHaveBeenCalled();
  expect(host.querySelector('[aria-label="ملء الشاشة"]')).toBeNull();expect(host.textContent).toContain('أكملتَ جميع الجمل');
 });
 it('يبقي معاينة المحرر داخل صفحتها دون طلب ملء الشاشة',async()=>{
  await render();await click('[aria-label="Listen in English"]');
  expect(nativeFullscreen.request).not.toHaveBeenCalled();expect(nativeFullscreen.webkitRequest).not.toHaveBeenCalled();expect(host.querySelector('[aria-label="ملء الشاشة"]')).toBeNull();
  expect(document.documentElement.classList.contains('sb-focus')).toBe(false);
 });
 it('يبقي الخروج إلى المكتبة متاحًا عند إكمال اللعبة على الهاتف',async()=>{
  await render({},{},{embedded:false});await correct();await act(async()=>sound.onEnd());await click('.sb-cta');
  expect(host.textContent).toContain('أكملتَ جميع الجمل');expect(host.querySelector('[aria-label="الخروج إلى المكتبة"]').getAttribute('href')).toBe('/library');
 });
});
