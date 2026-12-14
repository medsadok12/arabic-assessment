// @vitest-environment jsdom
import React,{act} from 'react';
import {createRoot} from 'react-dom/client';
import {afterEach,beforeEach,describe,expect,it,vi} from 'vitest';
import StoryReadAlong from './StoryReadAlong';
import {writeStoryLearning} from '../lib/story-learning';

vi.mock('./StoryImageVocabulary',async importOriginal=>{
  const {STORY_IMAGE_VOCABULARY_CSS}=await importOriginal();
  return {default:({active,locked})=><>
    <style>{STORY_IMAGE_VOCABULARY_CSS}</style>
    <div data-test-vocabulary data-active={String(active)} data-locked={String(locked)}/>
  </>};
});
vi.mock('./StorySceneLayers',()=>({default:({active,locked})=><div data-test-scene data-active={String(active)} data-locked={String(locked)}/> }));
let host,root;
beforeEach(()=>{globalThis.IS_REACT_ACT_ENVIRONMENT=true;host=document.createElement('div');document.body.append(host);root=createRoot(host);});
afterEach(()=>{act(()=>root.unmount());host.remove();delete globalThis.IS_REACT_ACT_ENVIRONMENT;});
const page=writeStoryLearning('<img src="/scene.webp"><p>مَعَهُ كُرَتُهُ الْحَمْرَاءُ.</p>',{imageVocabulary:{enabled:true,
  items:[{id:'ball',word:'كُرَةٌ',forms:['كرته'],audioUrl:'/ball.mp3'}]}});
const render=(locked,html=page)=>act(()=>root.render(<StoryReadAlong html={html} enabled activeWord={0} imageVocabularyActive imageVocabularyLocked={locked}/>));

describe('قفل مفردات النص إلى أن تكتمل قراءة الصفحة',()=>{
  it('يحافظ على خلفية التتبع عند الانتقال من كلمة عادية إلى مفردة مقفلة ثم إلى الكلمة التالية',()=>{
    const show=index=>act(()=>root.render(<StoryReadAlong html={page} enabled activeWord={index}
      imageVocabularyActive imageVocabularyLocked/>));
    show(0);
    const yellow=getComputedStyle(host.querySelector('[data-story-word="0"]')).backgroundColor;
    expect(yellow).toBe('rgb(255, 223, 131)');
    const ball=host.querySelector('[data-story-image-word="ball"]');
    expect(getComputedStyle(ball).backgroundColor).not.toBe(yellow);
    show(1);
    expect(ball.disabled).toBe(true);
    expect(getComputedStyle(ball).backgroundColor).toBe(yellow);
    show(2);
    expect(getComputedStyle(ball).backgroundColor).not.toBe(yellow);
    expect(getComputedStyle(host.querySelector('[data-story-word="2"]')).backgroundColor).toBe(yellow);
  });
  it('يعطّل زر الكلمة ولوحة المفاتيح مع بقاء النص وتظليل السرد والمشهد ظاهرين ثم يعيد إتاحته',()=>{
    render(true);
    const word=host.querySelector('[data-story-image-word="ball"]'),text=host.querySelector('[data-story-read-along]').textContent;
    expect(word.disabled).toBe(true);expect(word.tabIndex).toBe(-1);expect(word.getAttribute('aria-disabled')).toBe('true');
    expect(host.querySelector('[data-story-word="0"]').classList.contains('story-read-current')).toBe(true);
    expect(host.querySelector('[data-test-vocabulary]').dataset).toMatchObject({active:'true',locked:'true'});
    render(false);
    expect(host.querySelector('[data-story-image-word="ball"]')).toBe(word);
    expect(word.disabled).toBe(false);expect(word.tabIndex).toBe(0);expect(word.getAttribute('aria-disabled')).toBe('false');
    expect(host.querySelector('[data-story-read-along]').textContent).toBe(text);
    expect(host.querySelector('[data-test-vocabulary]').dataset.locked).toBe('false');
    word.setAttribute('aria-pressed','true');render(true);expect(word.getAttribute('aria-pressed')).toBe('false');
  });

  it('يمرر القفل إلى عناصر المشهد أيضًا دون إلغاء عرضها',()=>{
    const scene=writeStoryLearning('<img src="/scene.webp"><p>أَرْنَبٌ.</p>',{imageScene:{enabled:true,backgroundUrl:'/background.webp',
      items:[{id:'rabbit',word:'أَرْنَبٌ',imageUrl:'/rabbit.webp',x:50,y:50,width:20,height:20}]}});
    render(true,scene);expect(host.querySelector('[data-test-scene]').dataset).toMatchObject({active:'true',locked:'true'});
    render(false,scene);expect(host.querySelector('[data-test-scene]').dataset).toMatchObject({active:'true',locked:'false'});
  });
});
