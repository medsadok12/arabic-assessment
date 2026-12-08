import {describe,it,expect} from 'vitest';
import {freshSentences,newSentence,validateSentences,sentenceHint,sentenceRight,sentenceSlots,publicSentence,sentenceStamp,sentencePrompt,sentenceAnswerAudio} from './sentence-builder';
describe('تدريب بناء الجملة',()=>{
 it('محتوى متدرج صحيح بعلامة سؤال عربية',()=>{const c=freshSentences();expect(validateSentences(c).config.lessons).toHaveLength(6);expect(c.lessons.at(-1).end).toBe('؟');expect(c.lessons.map(x=>x.level)).toEqual([1,1,2,2,3,3])});
 it('لا يقبل كلمات غير موجودة أو استعمال البطاقة نفسها مرتين',()=>{const l=freshSentences().lessons[0];expect(sentenceSlots(l,[1,1])).toBe(false);expect(sentenceRight(l,[1,2])).toBe(true);expect(sentenceRight(l,[2,1])).toBe(false);expect(sentenceSlots(l,[1,999])).toBe(false)});
 it('يصحح الترتيب الخاطئ بمساعدة كلمة واحدة ويحافظ على الصحيح',()=>{const l=freshSentences().lessons[0];expect(sentenceHint(l,[0])).toEqual({position:0,slots:[1]});expect(sentenceHint(l,[1])).toEqual({position:1,slots:[1,2]});expect(sentenceHint(l,[1,2])).toBeNull();expect(sentenceHint(l,[1],'first')).toBeNull();expect(sentenceHint(l,[],'off')).toBeNull()});
 it('يدعم الكلمات المكررة ببطاقات مستقلة',()=>{const c=freshSentences();c.lessons[0].words=['فِي','فِي'];c.lessons[0].bank=['فِي'];expect(validateSentences(c).error).toBeTruthy();c.lessons[0].bank.push('فِي');expect(validateSentences(c).error).toBeUndefined();expect(sentenceHint(c.lessons[0],[0]).slots).toEqual([0,1])});
 it('يرفض النقاط السالبة والمحتوى والروابط غير الآمنة',()=>{const c=freshSentences();c.settings.helpCost=-1;expect(validateSentences(c).error).toBeTruthy();c.settings.helpCost=5;c.lessons[0].image_url='javascript:alert(1)';expect(validateSentences(c).error).toBeTruthy();c.lessons[0].image_url='data:image/png;base64,xx';expect(validateSentences(c).error).toBeTruthy()});
 it('لا يرسل الحل للطفل ولا يعيد التقدم عند تغيير صورة أو صوت',()=>{const l=freshSentences().lessons[0];expect(publicSentence(l).words).toBeUndefined();const stamp=sentenceStamp(l);l.image_url='/changed.webp';l.audio_url='/voice.mp3';expect(sentenceStamp(l)).toBe(stamp);l.words.reverse();expect(sentenceStamp(l)).not.toBe(stamp)});
 it('أصوات اللعبة: تقبل الإعدادات القديمة بلا أصوات وترفض الروابط الخارجية',()=>{const c=freshSentences();delete c.settings.sounds;expect(validateSentences(c).config.settings.sounds).toEqual({tap:'',success:'',wrong:''});c.settings.sounds={success:'/media/win.mp3'};expect(validateSentences(c).config.settings.sounds).toEqual({tap:'',success:'/media/win.mp3',wrong:''});c.settings.sounds={tap:'https://evil.example/x.mp3'};expect(validateSentences(c).error).toBeTruthy();c.settings.sounds={wrong:'javascript:alert(1)'};expect(validateSentences(c).error).toBeTruthy();c.settings.sounds=['x'];expect(validateSentences(c).error).toBeTruthy()});
});

describe('الاستماع بالإنجليزية وبناء المعنى بالعربية',()=>{
 const bilingual=()=>{const c=freshSentences();Object.assign(c.lessons[0],{prompt_language:'en',english_text:'This is my book.',english_audio_url:'/english-book.mp3',audio_url:'/arabic-book.mp3'});return c};
 it('يقبل الأسئلة القديمة ويختار التسجيل العربي دون تغيير إجاباتها',()=>{const old=freshSentences();for(const item of old.lessons)for(const key of ['prompt_language','english_text','english_audio_url','prompt_audio_enabled','answer_audio_enabled','show_english_text'])delete item[key];const c=validateSentences(old).config,l=c.lessons[0];expect(l.prompt_language).toBe('ar');expect(l.prompt_audio_enabled).toBe(true);l.audio_url='/arabic.mp3';expect(sentencePrompt(l)).toEqual({english:false,text:'',audioUrl:'/arabic.mp3'});expect(sentenceAnswerAudio(l)).toBe('')});
 it('يختار التسجيل الإنجليزي ويحجب التسجيل العربي حتى صحة الإجابة',()=>{const l=validateSentences(bilingual()).config.lessons[0];expect(sentencePrompt(l)).toEqual({english:true,text:'This is my book.',audioUrl:'/english-book.mp3'});expect(publicSentence(l).audio_url).toBe('');expect(publicSentence(l).words).toBeUndefined();expect(sentenceAnswerAudio(l)).toBe('/arabic-book.mp3');expect(sentenceRight(l,[1,2])).toBe(true)});
 it('يحفظ الملفات والنص عند تعطيل كل تسجيل ويقبل عرض الإنجليزية نصيًا',()=>{const c=bilingual(),l=c.lessons[0];Object.assign(l,{prompt_audio_enabled:false,answer_audio_enabled:false,show_english_text:true});const saved=validateSentences(c).config.lessons[0];expect(saved.english_audio_url).toBe(l.english_audio_url);expect(saved.audio_url).toBe(l.audio_url);expect(saved.english_text).toBe(l.english_text);expect(sentencePrompt(saved).audioUrl).toBe('');expect(sentenceAnswerAudio(saved)).toBe('');expect(saved.show_english_text).toBe(true)});
 it('يرفض سؤالًا إنجليزيًا نشطًا دون معنى أو تسجيلاته المطلوبة',()=>{for(const field of ['english_text','english_audio_url','audio_url']){const c=bilingual();c.lessons[0][field]='';expect(validateSentences(c).error).toBeTruthy()}const c=bilingual();c.lessons[0].english_audio_url='';c.lessons[0].prompt_audio_enabled=false;expect(validateSentences(c).error).toBeUndefined()});
 it('يرفض اللغات والروابط والمفاتيح غير الصالحة',()=>{for(const [key,value] of [['prompt_language','fr'],['english_audio_url','https://outside.example/en.mp3'],['english_text','<script>'],['answer_audio_enabled','false'],['show_english_text',1]]){const c=bilingual();c.lessons[0][key]=value;expect(validateSentences(c).error).toBeTruthy()}});
 it('لا يعيد منح مكافآت مكتملة لمجرد إضافة الاستماع الإنجليزي أو تبديل التسجيل',()=>{const c=bilingual(),l=c.lessons[0],old=freshSentences().lessons[0];expect(sentenceStamp(l)).toBe(sentenceStamp(old));l.prompt_language='ar';l.english_audio_url='/replaced.mp3';expect(sentenceStamp(l)).toBe(sentenceStamp(old))});
});

describe('كل الأسئلة والإضافات تتبع التدريب المسموع',()=>{
 it('الجمل الست لها سؤال إنجليزي وإجابة عربية مستقلة ولا تغيّر الصور طريقة السؤال',()=>{
  const config=validateSentences(freshSentences()).config;
  for(const item of config.lessons){
   expect(sentencePrompt(item)).toMatchObject({english:true,text:expect.any(String),audioUrl:expect.stringMatching(/\.mp3$/)});
   expect(sentenceAnswerAudio(item)).toMatch(/\/ar\/.+\.mp3$/);
   expect(item.english_text.length).toBeGreaterThan(4);
   item.image_url='/new-picture.webp';expect(sentencePrompt(item).english).toBe(true);
  }
  expect(new Set(config.lessons.map(l=>l.english_audio_url)).size).toBe(6);
  expect(new Set(config.lessons.map(l=>l.audio_url)).size).toBe(6);
 });
 it('الإضافة تبدأ فارغة بنمط الإنجليزية وتحفظ مسودتها دون نسخ تسجيل الجملة الأولى',()=>{
  const c=freshSentences(),item=newSentence();c.lessons.push(item);
  expect(item).toMatchObject({enabled:false,prompt_language:'en',prompt_audio_enabled:true,answer_audio_enabled:true,words:[],bank:[],image_url:'',audio_url:'',english_text:'',english_audio_url:''});
  expect(validateSentences(c).error).toBeUndefined();expect(newSentence().id).not.toBe(item.id);
  item.enabled=true;expect(validateSentences(c).error).toBeTruthy();
  Object.assign(item,{words:['أَنَا','أَكْتُبُ'],bank:['أَكْتُبُ','أَنَا'],english_text:'I write.'});
  expect(validateSentences(c).error).toBeTruthy();item.english_audio_url='/custom-en.mp3';expect(validateSentences(c).error).toBeTruthy();
  item.audio_url='/custom-ar.mp3';expect(validateSentences(c).error).toBeUndefined();
  expect(sentencePrompt(item).audioUrl).toBe('/custom-en.mp3');expect(sentenceAnswerAudio(item)).toBe('/custom-ar.mp3');
 });
});
