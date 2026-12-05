import { describe, expect, it } from 'vitest';
import { JSDOM } from 'jsdom';
import { decorateStoryImageVocabulary, imageVocabularyWord, storyImageTargetRect } from './story-image-vocabulary';

const config = {enabled:true,items:[{id:'ball',word:'كُرَةٌ',forms:['كرته','الكرة'],enabled:true}]};
function rootFor(html) { const document = new JSDOM().window.document; const root=document.createElement('div');root.innerHTML=html;return root; }

describe('ربط كلمة القصة بعنصر الصورة',()=>{
  it('يطابق التشكيل وعلامات التنصيص والاستفهام دون خلط الكلمات',()=>{
    expect(imageVocabularyWord('«كُرَتَهُ؟»')).toBe('كرته');
    expect(imageVocabularyWord('قِطَّةٌ')).toBe('قطة');
    const root=rootFor('<p><span class="story-read-word" data-story-word="7">«كُرَتَهُ؟»</span> <span class="story-read-word" data-story-word="8">كُراتُهُ</span></p>');
    expect(decorateStoryImageVocabulary(root,config)).toBe(1);
    expect(root.querySelector('button').textContent).toBe('«كُرَتَهُ؟»');
    expect(root.querySelector('[data-story-word="8"]').tagName).toBe('SPAN');
  });
  it('يحفظ فهرس التوقيت والنص والعناصر والخط والتوكيد',()=>{
    const root=rootFor('<p><span class="story-read-word story-read-current" data-story-word="3" style="font-family:serif;color:red">الْ<strong>كُرَةَ</strong></span></p>');
    const text=root.textContent;
    decorateStoryImageVocabulary(root,config);
    const button=root.querySelector('button');
    expect(root.textContent).toBe(text);
    expect(button.dataset.storyWord).toBe('3');
    expect(button.classList.contains('story-read-current')).toBe(true);
    expect(button.querySelector('strong').textContent).toBe('كُرَةَ');
    expect(button.style.fontFamily).toBe('serif');
    expect(button.type).toBe('button');
  });
  it('لا ينشئ أزرارًا داخل رابط أو صورة ولا عند التعطيل',()=>{
    const markup='<a href="/x"><span class="story-read-word" data-story-word="0">الكرة</span></a><span class="story-read-word" data-story-word="1">الكرة<img src="/scene.webp"></span>';
    const root=rootFor(markup);
    expect(decorateStoryImageVocabulary(root,config)).toBe(0);
    expect(root.querySelectorAll('button')).toHaveLength(0);
    const plain=rootFor('<span class="story-read-word" data-story-word="0">الكرة</span>');
    expect(decorateStoryImageVocabulary(plain,{...config,enabled:false})).toBe(0);
    expect(decorateStoryImageVocabulary(plain,{...config,items:[{...config.items[0],enabled:false}]})).toBe(0);
  });
  it('لا يغير نصًا ثانيًا ولا يعيد تغليف الزر عند استدعاء التحضير مرتين',()=>{
    const root=rootFor('<span class="story-read-word" data-story-word="0">الكرة</span>');
    expect(decorateStoryImageVocabulary(root,config)).toBe(1);
    expect(decorateStoryImageVocabulary(root,config)).toBe(0);
    expect(root.querySelectorAll('[data-story-word]')).toHaveLength(1);
  });
});

describe('موضع الدائرة داخل الصورة الكاملة',()=>{
  it('يستبعد الفراغ الأفقي الناتج عن contain',()=>{
    expect(storyImageTargetRect({left:20,top:30,width:500,height:200},1000,800,
      {x:50,y:50,width:20,height:30})).toEqual({left:270,top:130,width:50,height:60});
  });
  it('يستبعد الفراغ الرأسي بعد تدوير الشاشة',()=>{
    expect(storyImageTargetRect({left:20,top:30,width:200,height:500},1000,800,
      {x:25,y:75,width:20,height:30})).toEqual({left:70,top:320,width:40,height:48});
  });
  it('ينتظر الأبعاد الحقيقية بدل وضع حلقة على صورة غير محملة',()=>{
    expect(storyImageTargetRect({left:0,top:0,width:200,height:100},0,0,{x:50,y:50,width:20,height:20})).toBe(null);
  });
});
