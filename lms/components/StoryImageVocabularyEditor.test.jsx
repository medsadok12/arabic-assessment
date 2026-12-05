// @vitest-environment jsdom
import React, { act, useState } from 'react';
import { createRoot } from 'react-dom/client';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import StoryImageVocabularyEditor from './StoryImageVocabularyEditor';
import { normalizeStoryImageVocabulary } from '../lib/story-learning';

vi.mock('./AudioClipField', () => ({ default:({ onChange, upload, texts }) => <button type="button" data-test-upload onClick={() => upload(new Blob(['voice']), () => {}).then(onChange)}>{texts.title}</button> }));
const initial = normalizeStoryImageVocabulary({ enabled:true, handImageUrl:'/hands/selected.webp', items:[
  {id:'ball',word:'كُرَةٌ',forms:['الكرة','كرته'],audioUrl:'/voices/ball.mp3',x:70,y:78,width:12,height:16},
  {id:'cat',word:'قِطَّةٌ',forms:['القطة'],audioUrl:'/voices/cat.mp3',x:30,y:65,width:20,height:30},
] });
let host, root, latest, uploadAudio, uploadHand;
const field = (text, within = host) => [...within.querySelectorAll('label')].find(label => label.textContent.includes(text)).querySelector('input');
const button = (text, within = host) => [...within.querySelectorAll('button')].find(element => element.textContent === text);
async function blurValue(element, value) {
  await act(async () => {
    Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value').set.call(element, value);
    element.dispatchEvent(new FocusEvent('focusout', { bubbles:true }));
  });
}
function Harness() {
  const [value, setValue] = useState(initial); latest = value;
  return <StoryImageVocabularyEditor value={value} pageImageUrl="/scene.webp" uploadHandImage={uploadHand} uploadImageWordAudio={uploadAudio}
    onChange={update => setValue(current => normalizeStoryImageVocabulary(typeof update === 'function' ? update(current) : update))} />;
}
beforeEach(() => {
  globalThis.IS_REACT_ACT_ENVIRONMENT = true;
  uploadAudio = vi.fn().mockResolvedValue('/voices/new.mp3'); uploadHand = vi.fn().mockResolvedValue('/hands/new.webp');
  host = document.createElement('div'); document.body.append(host); root = createRoot(host);
});
afterEach(() => { act(() => root.unmount()); host.remove(); vi.restoreAllMocks(); delete globalThis.IS_REACT_ACT_ENVIRONMENT; });
const render = async () => act(async () => root.render(<Harness />));

describe('story image vocabulary controls', () => {
  it('disables each independent effect while retaining every configured asset and target', async () => {
    await render();
    for (const text of ['تفعيل لمس الكلمات داخل القصة','إظهار تلميح اليد','تحديد العنصر بدائرة داخل الصورة','نطق اسم العنصر عند كل ضغطة']) {
      await act(async () => field(text).click());
    }
    const first = host.querySelector('fieldset');
    for (const text of ['تفعيل هذه الكلمة','إظهار دائرة هذه الكلمة','تشغيل تسجيل هذه الكلمة']) await act(async () => field(text, first).click());
    expect(latest).toMatchObject({ enabled:false, handEnabled:false, handImageUrl:'/hands/selected.webp', highlightEnabled:false, audioEnabled:false });
    expect(latest.items[0]).toEqual({ ...initial.items[0], enabled:false, highlightEnabled:false, audioEnabled:false });
    expect(latest.items[1]).toEqual(initial.items[1]);
  });
  it('accepts comma-separated forms and precise decimal coordinates, with click targeting on the selected word only', async () => {
    await render();
    await blurValue(field('أشكال الكلمة في نص القصة', host.querySelector('fieldset')), 'كُرَتَهُ، الكرة, كرتك، الكرة');
    expect(latest.items[0].forms).toEqual(['كُرَتَهُ','الكرة','كرتك']);
    await blurValue(field('عرض الدائرة (%)', host.querySelector('fieldset')), '12.7');
    expect(latest.items[0].width).toBe(12.7);
    const target = host.querySelector('button[aria-label^="تحديد موضع"]');
    vi.spyOn(target, 'getBoundingClientRect').mockReturnValue({left:100,top:50,width:400,height:300});
    await act(async () => target.dispatchEvent(new MouseEvent('click', { bubbles:true, detail:1, clientX:400, clientY:200 })));
    expect(latest.items[0]).toMatchObject({ x:75, y:50, width:12.7 });
    expect(latest.items[1]).toEqual(initial.items[1]);
  });
  it('keeps words and recordings together when reordered and removes only the requested item', async () => {
    await render();
    await act(async () => button('تقديم الكلمة', host.querySelectorAll('fieldset')[1]).click());
    expect(latest.items.map(item => item.id)).toEqual(['cat','ball']);
    expect(latest.items[0].audioUrl).toBe('/voices/cat.mp3');
    await act(async () => button('حذف الكلمة من هذه الصفحة', host.querySelectorAll('fieldset')[1]).click());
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
    const upload = host.querySelector('input[type="file"]');
    Object.defineProperty(upload, 'files', { configurable:true, value:[new File(['image'], 'hand.webp', { type:'image/webp' })] });
    await act(async () => upload.dispatchEvent(new Event('change', { bubbles:true })));
    await act(async () => field('تفعيل لمس الكلمات داخل القصة').click());
    await act(async () => finish('/hands/replacement.webp'));
    expect(latest.enabled).toBe(false);
    expect(latest.handImageUrl).toBe('/hands/replacement.webp');
    expect(latest.items).toEqual(initial.items);
  });
});
