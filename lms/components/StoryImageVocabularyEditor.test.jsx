// @vitest-environment jsdom
import React, { act, useState } from 'react';
import { createRoot } from 'react-dom/client';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import StoryImageVocabularyEditor from './StoryImageVocabularyEditor';
import { MAX_STORY_IMAGE_VOCABULARY_ITEMS, normalizeStoryImageVocabulary, readStoryLearning, writeStoryLearning } from '../lib/story-learning';

vi.mock('./AudioClipField', () => ({ default:({ onChange, upload, texts }) => <button type="button" data-test-upload onClick={() => upload(new Blob(['voice']), () => {}).then(onChange)}>{texts.title}</button> }));
const initial = normalizeStoryImageVocabulary({ enabled:true, handImageUrl:'/hands/selected.webp', liftEnabled:true, liftSceneUrl:'/layers/background.webp', liftForegroundUrl:'/layers/fixed-boy.webp', liftForegroundZ:90, items:[
  {id:'ball',word:'كُرَةٌ',forms:['الكرة','كرته'],audioUrl:'/voices/ball.mp3',liftImageUrl:'/layers/ball.webp',liftOriginX:70,liftOriginY:86,x:70,y:78,width:12,height:16},
  {id:'cat',word:'قِطَّةٌ',forms:['القطة'],audioUrl:'/voices/cat.mp3',liftImageUrl:'/layers/cat.webp',liftOriginX:30,liftOriginY:80,x:30,y:65,width:20,height:30},
] });
let host, root, latest, uploadAudio, uploadHand, uploadScene, uploadForeground, uploadItem;
const field = (text, within = host) => [...within.querySelectorAll('label')].find(label => label.textContent.includes(text)).querySelector('input');
const button = (text, within = host) => [...within.querySelectorAll('button')].find(element => element.textContent === text);
const wordEditor = (id = 'ball') => host.querySelector(`[data-story-image-word-editor="${id}"]`);
async function blurValue(element, value) {
  await act(async () => {
    Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value').set.call(element, value);
    element.dispatchEvent(new FocusEvent('focusout', { bubbles:true }));
  });
}
function Harness({ startingValue = initial }) {
  const [value, setValue] = useState(startingValue); latest = value;
  return <StoryImageVocabularyEditor value={value} pageImageUrl="/scene.webp" uploadHandImage={uploadHand} uploadImageWordAudio={uploadAudio}
    uploadLiftSceneImage={uploadScene} uploadLiftForegroundImage={uploadForeground} uploadImageWordImage={uploadItem}
    onChange={update => setValue(current => normalizeStoryImageVocabulary(typeof update === 'function' ? update(current) : update))} />;
}
beforeEach(() => {
  globalThis.IS_REACT_ACT_ENVIRONMENT = true;
  uploadAudio = vi.fn().mockResolvedValue('/voices/new.mp3'); uploadHand = vi.fn().mockResolvedValue('/hands/new.webp');
  uploadScene = vi.fn().mockResolvedValue('/layers/new-background.webp'); uploadForeground = vi.fn().mockResolvedValue('/layers/new-fixed.webp'); uploadItem = vi.fn().mockResolvedValue('/layers/new-item.webp');
  host = document.createElement('div'); document.body.append(host); root = createRoot(host);
});
afterEach(() => { act(() => root.unmount()); host.remove(); vi.restoreAllMocks(); delete globalThis.IS_REACT_ACT_ENVIRONMENT; });
const render = async startingValue => act(async () => root.render(<Harness startingValue={startingValue} />));

describe('story image vocabulary controls', () => {
  it('adds a 40th image object and then disables adding another object', async () => {
    const startingValue=normalizeStoryImageVocabulary({...initial,items:Array.from({length:39},(_,index)=>({
      id:`object-${index}`,word:`عُنْصُرٌ ${index}`,liftImageUrl:`/layers/object-${index}.webp`,
    }))});
    await render(startingValue);
    expect(button('إضافة كلمة مرتبطة بالصورة').disabled).toBe(false);
    await act(async()=>button('إضافة كلمة مرتبطة بالصورة').click());
    expect(latest.items).toHaveLength(MAX_STORY_IMAGE_VOCABULARY_ITEMS);
    expect(latest.items.slice(0,39)).toEqual(startingValue.items);
    expect(button('إضافة كلمة مرتبطة بالصورة').disabled).toBe(true);
    await act(async()=>button('إضافة كلمة مرتبطة بالصورة').click());
    expect(latest.items).toHaveLength(MAX_STORY_IMAGE_VOCABULARY_ITEMS);
  });
  it('keeps traced shapes, holes and media when region recognition is disabled, reordered and saved', async () => {
    const hitRegions=[{points:[[0,65],[100,65],[100,100],[0,100]],holes:[[[40,65],[60,65],[60,85],[40,85]]]}];
    const startingValue=normalizeStoryImageVocabulary({...initial,items:[...initial.items,{
      id:'grass',word:'عُشْبٌ',hitRegions,hitRegionsEnabled:true,hitPriority:0,recognitionOnly:true,
      audioUrl:'/voices/grass.mp3',liftImageUrl:'/layers/grass.webp',liftOutlineEnabled:true,liftOutlineColor:'#4A8A57',
    }]});
    await render(startingValue);
    const grass=wordEditor('grass');
    expect(host.querySelector('[data-story-image-region-settings="ball"]')).toBeNull();
    expect(field('تفعيل لمس كامل شكل العنصر',grass).checked).toBe(true);
    expect(field('التعرّف في مكان العنصر',grass).checked).toBe(true);
    await act(async()=>field('تفعيل لمس كامل شكل العنصر',grass).click());
    await act(async()=>field('التعرّف في مكان العنصر',grass).click());
    for(const label of ['تفعيل هذه الكلمة','تشغيل تسجيل هذه الكلمة','إبراز حدود رسم العنصر كاملًا']) {
      await act(async()=>field(label,grass).click());
    }
    await act(async()=>button('تقديم الكلمة',grass).click());
    const saved=readStoryLearning(writeStoryLearning('<p>نص الصفحة</p>',{imageVocabulary:latest})).imageVocabulary;
    expect(saved.items.map(item=>item.id)).toEqual(['ball','grass','cat']);
    expect(saved.items[1]).toEqual({...startingValue.items[2],hitRegionsEnabled:false,recognitionOnly:false,
      enabled:false,audioEnabled:false,liftOutlineEnabled:false});
    expect(saved.items[1].hitRegions).toEqual(hitRegions);
    expect(saved.items[0]).toEqual(initial.items[0]);
    expect(saved.items[2]).toEqual(initial.items[1]);
    await act(async()=>field('تفعيل لمس كامل شكل العنصر',wordEditor('grass')).click());
    expect(latest.items.find(item=>item.id==='grass')).toMatchObject({hitRegionsEnabled:true,hitRegions,
      hitPriority:0,audioUrl:'/voices/grass.mp3',liftImageUrl:'/layers/grass.webp',recognitionOnly:false});
  });
  it('disables each independent effect while retaining every configured asset and target', async () => {
    await render();
    for (const text of ['تفعيل لمس الكلمات داخل القصة','إظهار تلميح اليد','تحديد العنصر بدائرة داخل الصورة','نطق اسم العنصر عند كل ضغطة']) {
      await act(async () => field(text).click());
    }
    const first = wordEditor();
    for (const text of ['تفعيل هذه الكلمة','إظهار دائرة هذه الكلمة','تشغيل تسجيل هذه الكلمة']) await act(async () => field(text, first).click());
    expect(latest).toMatchObject({ enabled:false, handEnabled:false, handImageUrl:'/hands/selected.webp', highlightEnabled:false, audioEnabled:false });
    expect(latest.items[0]).toEqual({ ...initial.items[0], enabled:false, highlightEnabled:false, audioEnabled:false });
    expect(latest.items[1]).toEqual(initial.items[1]);
  });
  it('accepts comma-separated forms and precise decimal coordinates, with click targeting on the selected word only', async () => {
    await render();
    await blurValue(field('أشكال الكلمة في نص القصة', wordEditor()), 'كُرَتَهُ، الكرة, كرتك، الكرة');
    expect(latest.items[0].forms).toEqual(['كُرَتَهُ','الكرة','كرتك']);
    await blurValue(field('عرض الدائرة (%)', wordEditor()), '12.7');
    expect(latest.items[0].width).toBe(12.7);
    const target = host.querySelector('button[aria-label^="تحديد موضع"]');
    vi.spyOn(target, 'getBoundingClientRect').mockReturnValue({left:100,top:50,width:400,height:300});
    await act(async () => target.dispatchEvent(new MouseEvent('click', { bubbles:true, detail:1, clientX:400, clientY:200 })));
    expect(latest.items[0]).toMatchObject({ x:75, y:50, width:12.7 });
    expect(latest.items[1]).toEqual(initial.items[1]);
  });
  it('keeps words and recordings together when reordered and removes only the requested item', async () => {
    await render();
    await act(async () => button('تقديم الكلمة', wordEditor('cat')).click());
    expect(latest.items.map(item => item.id)).toEqual(['cat','ball']);
    expect(latest.items[0].audioUrl).toBe('/voices/cat.mp3');
    await act(async () => button('حذف الكلمة من هذه الصفحة', wordEditor()).click());
    expect(latest.items.map(item => item.id)).toEqual(['cat']);
    await act(async () => button('إضافة كلمة مرتبطة بالصورة').click());
    expect(latest.items).toHaveLength(2);
    expect(latest.items[0]).toEqual(initial.items[1]);
    expect(latest.items[1].id).not.toBe('cat');
  });
  it('applies a delayed recording to its original word after switching selection', async () => {
    let finish; uploadAudio.mockImplementation(() => new Promise(resolve => { finish = resolve; }));
    await render();
    await act(async () => host.querySelector('[data-test-upload]').click());
    expect(uploadAudio.mock.calls[0][0]).toBe('ball');
    const select = host.querySelector('select');
    await act(async () => { select.value = 'cat'; select.dispatchEvent(new Event('change', { bubbles:true })); });
    await act(async () => finish('/voices/new-ball.mp3'));
    expect(latest.items[0].audioUrl).toBe('/voices/new-ball.mp3');
    expect(latest.items[1].audioUrl).toBe('/voices/cat.mp3');
  });
  it('retains a replacement hand when the feature is disabled during upload', async () => {
    let finish; uploadHand.mockImplementation(() => new Promise(resolve => { finish = resolve; }));
    await render();
    const upload = field('استبدال صورة اليد');
    Object.defineProperty(upload, 'files', { configurable:true, value:[new File(['image'], 'hand.webp', { type:'image/webp' })] });
    await act(async () => upload.dispatchEvent(new Event('change', { bubbles:true })));
    await act(async () => field('تفعيل لمس الكلمات داخل القصة').click());
    await act(async () => finish('/hands/replacement.webp'));
    expect(latest.enabled).toBe(false);
    expect(latest.handImageUrl).toBe('/hands/replacement.webp');
    expect(latest.items).toEqual(initial.items);
  });
  it('retains the clean scene and independent object images when every new effect is disabled', async () => {
    await render();
    for (const text of ['تفعيل العناصر المنفصلة داخل الصورة','تكبير العنصر قليلًا عند اختياره','السماح بلمس العنصر مباشرة في الصورة','إظهار اسم العنصر عند اختياره','إظهار سهم من الاسم إلى العنصر']) {
      await act(async () => field(text).click());
    }
    await act(async () => field('تكبير هذا العنصر عند اختياره', wordEditor()).click());
    expect(latest).toMatchObject({ liftEnabled:false, liftMotionEnabled:false, imageClickEnabled:false, liftLabelEnabled:false, liftArrowEnabled:false, liftSceneUrl:'/layers/background.webp' });
    expect(latest.items[0]).toEqual({ ...initial.items[0], liftEnabled:false });
    expect(latest.items[1]).toEqual(initial.items[1]);
    await blurValue(field('مركز التكبير الأفقي (%)', wordEditor()), '54.25');
    expect(latest.items[0].liftOriginX).toBe(54.25);
    expect(latest.items[0].liftImageUrl).toBe('/layers/ball.webp');
  });
  it('keeps delayed scene and sprite uploads attached to their original targets while disabled', async () => {
    let finish; uploadItem.mockImplementation(() => new Promise(resolve => { finish = resolve; }));
    await render();
    const sceneUpload = field('استبدال خلفية المشهد المنفصل');
    Object.defineProperty(sceneUpload, 'files', { configurable:true, value:[new File(['scene'], 'scene.webp', { type:'image/webp' })] });
    await act(async () => sceneUpload.dispatchEvent(new Event('change', { bubbles:true })));
    expect(latest.liftSceneUrl).toBe('/layers/new-background.webp');
    const itemUpload = field('استبدال صورة العنصر المنفصل', wordEditor());
    Object.defineProperty(itemUpload, 'files', { configurable:true, value:[new File(['sprite'], 'ball.webp', { type:'image/webp' })] });
    await act(async () => itemUpload.dispatchEvent(new Event('change', { bubbles:true })));
    expect(uploadItem.mock.calls[0][0]).toBe('ball');
    const select = host.querySelector('select');
    await act(async () => { select.value='cat'; select.dispatchEvent(new Event('change', { bubbles:true })); });
    await act(async () => field('تفعيل العناصر المنفصلة داخل الصورة').click());
    await act(async () => finish('/layers/replacement-ball.webp'));
    expect(latest.liftEnabled).toBe(false);
    expect(latest.items[0].liftImageUrl).toBe('/layers/replacement-ball.webp');
    expect(latest.items[1].liftImageUrl).toBe('/layers/cat.webp');
    expect(host.querySelector('img[alt="صورة الصفحة لتحديد مواضع الكلمات"]').getAttribute('src')).toBe('/scene.webp');
  });
  it('edits composite parent, layer order and scale independently and retains them while disabled and reordered', async () => {
    await render();
    const parent=[...wordEditor().querySelectorAll('label')].find(label=>label.textContent.includes('يتحرك مع العنصر')).querySelector('select');
    await act(async () => { parent.value='cat'; parent.dispatchEvent(new Event('change',{bubbles:true})); });
    await blurValue(field('ترتيب طبقة العنصر',wordEditor()),'5');
    await blurValue(field('تكبير العنصر (×)',wordEditor()),'1.035');
    const expected={...initial.items[0],liftParentId:'cat',liftZ:5,liftScale:1.035,liftEnabled:false};
    await act(async () => field('تكبير هذا العنصر عند اختياره',wordEditor()).click());
    await act(async () => field('تفعيل العناصر المنفصلة داخل الصورة').click());
    expect(latest.items[0]).toEqual(expected);
    const catParent=[...wordEditor('cat').querySelectorAll('label')].find(label=>label.textContent.includes('يتحرك مع العنصر')).querySelector('select');
    expect([...catParent.options].map(option=>option.value)).not.toContain('ball');
    await act(async () => button('تقديم الكلمة',wordEditor('cat')).click());
    expect(latest.items.find(item=>item.id==='ball')).toEqual(expected);
    expect(latest.items.find(item=>item.id==='cat')).toEqual(initial.items[1]);
  });
  it('keeps the fixed foreground image and layer when disabled independently from motion and sound', async () => {
    await render();
    await blurValue(field('صورة العناصر الثابتة أمام المشهد'),'/layers/fixed-child.webp');
    await blurValue(field('ترتيب طبقة العناصر الثابتة'),'86');
    await act(async () => field('إظهار العناصر الثابتة أمام المشهد').click());
    expect(latest).toMatchObject({liftForegroundUrl:'/layers/fixed-child.webp',liftForegroundEnabled:false,liftForegroundZ:86,
      liftEnabled:true,liftMotionEnabled:true,audioEnabled:true,liftSceneUrl:'/layers/background.webp'});
    expect(latest.items).toEqual(initial.items);
    await act(async () => field('إظهار العناصر الثابتة أمام المشهد').click());
    expect(latest).toMatchObject({liftForegroundUrl:'/layers/fixed-child.webp',liftForegroundEnabled:true,liftForegroundZ:86});
  });
  it('uploads a fixed foreground independently and preserves the background while disabled', async () => {
    let finish; uploadForeground.mockImplementation(()=>new Promise(resolve=>{finish=resolve}));
    await render();
    const input=field('استبدال صورة العناصر الثابتة');
    Object.defineProperty(input,'files',{configurable:true,value:[new File(['fixed'],'fixed.webp',{type:'image/webp'})]});
    await act(async()=>input.dispatchEvent(new Event('change',{bubbles:true})));
    await act(async()=>field('إظهار العناصر الثابتة أمام المشهد').click());
    await act(async()=>finish('/layers/replacement-fixed.webp'));
    expect(uploadForeground).toHaveBeenCalledTimes(1);
    expect(uploadScene).not.toHaveBeenCalled();
    expect(latest).toMatchObject({liftForegroundUrl:'/layers/replacement-fixed.webp',liftForegroundEnabled:false,liftSceneUrl:'/layers/background.webp'});
    expect(latest.items).toEqual(initial.items);
  });
  it('toggles the arrow and word label independently without replacing scene, sprite or recording URLs', async () => {
    await render();
    await act(async()=>field('إظهار سهم من الاسم إلى العنصر').click());
    expect(latest.liftArrowEnabled).toBe(false);
    expect(latest.liftLabelEnabled).toBe(true);
    expect(latest.items).toEqual(initial.items);
    await act(async()=>field('إظهار اسم العنصر عند اختياره').click());
    await act(async()=>field('إظهار سهم من الاسم إلى العنصر').click());
    expect(latest).toMatchObject({liftLabelEnabled:false,liftArrowEnabled:true,liftSceneUrl:initial.liftSceneUrl,
      liftForegroundUrl:initial.liftForegroundUrl,audioEnabled:initial.audioEnabled});
    expect(latest.items).toEqual(initial.items);
  });
  it('edits a whole-object contour and explicit arrow target independently without touching other objects or media', async () => {
    await render();
    expect(latest.items.every(item=>item.liftOutlineEnabled===false)).toBe(true);
    await blurValue(field('لون حدود رسم العنصر',wordEditor()),'#397da8');
    await blurValue(field('نهاية السهم أفقيًا (%)',wordEditor()),'23.65331');
    await blurValue(field('نهاية السهم عموديًا (%)',wordEditor()),'16.52855');
    await act(async()=>field('إبراز حدود رسم العنصر كاملًا',wordEditor()).click());
    expect(latest.items[0]).toEqual({...initial.items[0],liftOutlineEnabled:true,liftOutlineColor:'#397DA8',liftArrowAnchorX:23.65331,liftArrowAnchorY:16.52855});
    await act(async()=>field('إبراز حدود رسم العنصر كاملًا',wordEditor()).click());
    expect(latest.items[0]).toMatchObject({liftOutlineEnabled:false,liftOutlineColor:'#397DA8',liftArrowAnchorX:23.65331,liftArrowAnchorY:16.52855,
      liftImageUrl:initial.items[0].liftImageUrl,audioUrl:initial.items[0].audioUrl});
    expect(latest.items[1]).toEqual(initial.items[1]);
    await blurValue(field('نهاية السهم أفقيًا (%)',wordEditor()),'');
    await blurValue(field('نهاية السهم عموديًا (%)',wordEditor()),'');
    expect(latest.items[0]).toMatchObject({liftArrowAnchorX:null,liftArrowAnchorY:null,liftOutlineColor:'#397DA8'});
  });
});
