// @vitest-environment jsdom
import React,{act} from 'react';
import {createRoot} from 'react-dom/client';
import {beforeEach,afterEach,describe,it,expect,vi} from 'vitest';
import StoryPageEditor from './StoryPageEditor';
import {readStoryLearning,writeStoryLearning} from '../lib/story-learning';

const uploads=vi.hoisted(()=>({audio:vi.fn()}));
vi.mock('../lib/story-audio-client',()=>({
  uploadStoryPageAudio:uploads.audio,STORY_AUDIO_ACCEPT:'audio/*',checkStoryAudioFile:()=>null,
  formatRecSecs:()=> '0:00',useStoryAudioRecorder:()=>({recording:false,secs:0,start:vi.fn(),stop:vi.fn()}),
}));
vi.mock('./StoryReadAlong',()=>({default:()=>null}));
let root,host,changed,busy;
const first=writeStoryLearning('<div data-sp-layout="text-only"><p>نص</p></div>',{imageVocabulary:{liftSceneUrl:'/original-clean.webp'},vocabulary:{enabled:true,word:'جَزَرَةٌ',imageUrl:'https://example.test/carrot.webp',audioUrl:'https://example.test/carrot.mp3'}});
const second=writeStoryLearning('<div data-sp-layout="text-only"><p>نص آخر</p></div>',{vocabulary:{enabled:true,word:'أَرْنَبٌ'}});
beforeEach(()=>{
  globalThis.IS_REACT_ACT_ENVIRONMENT=true;changed=vi.fn();busy=vi.fn();
  vi.spyOn(HTMLMediaElement.prototype,'pause').mockImplementation(()=>{});
  vi.stubGlobal('URL',Object.assign(URL,{createObjectURL:()=> 'blob:test',revokeObjectURL:()=>{}}));
  host=document.createElement('div');document.body.append(host);root=createRoot(host);
});
afterEach(()=>{act(()=>root.unmount());host.remove();vi.restoreAllMocks();vi.unstubAllGlobals();delete globalThis.IS_REACT_ACT_ENVIRONMENT;});
async function render(){const content=first+'\n<!-- PAGE -->\n'+second;await act(async()=>root.render(<StoryPageEditor value={content} savedContent={content} storyId="test-story" audio={[]} onChange={changed} onAudioBusy={busy}/>));}
const checkbox=text=>[...host.querySelectorAll('label')].find(label=>label.textContent.includes(text)).querySelector('input');
describe('editable vocabulary in the story page editor',()=>{
  it('saves the Naskh font choice with the page and keeps it through reordering',async()=>{
    await render();
    const select=[...host.querySelectorAll('select')].find(el=>el.parentElement.textContent.includes('خط نص الصفحة'));
    await act(async()=>{select.value='naskh';select.dispatchEvent(new Event('change',{bubbles:true}));});
    expect(readStoryLearning(changed.mock.lastCall[0].split('<!-- PAGE -->')[0]).readingFont).toBe('naskh');
    await act(async()=>[...host.querySelectorAll('button')].find(b=>b.textContent==='↓ تأخير').click());
    expect(readStoryLearning(changed.mock.lastCall[0].split('<!-- PAGE -->')[1]).readingFont).toBe('naskh');
  });
  it('disables media without dropping file URLs and moves the card with its page',async()=>{
    await render();
    expect(host.querySelector('input[maxlength="120"]').value).toBe('جَزَرَةٌ');
    await act(async()=>checkbox('إظهار صورة الكلمة').click());
    await act(async()=>checkbox('تشغيل صوت الكلمة').click());
    let saved=changed.mock.lastCall[0].split('<!-- PAGE -->').map(readStoryLearning);
    expect(saved[0].vocabulary).toMatchObject({imageEnabled:false,audioEnabled:false,imageUrl:'https://example.test/carrot.webp',audioUrl:'https://example.test/carrot.mp3'});
    await act(async()=>[...host.querySelectorAll('button')].find(b=>b.textContent==='↓ تأخير').click());
    saved=changed.mock.lastCall[0].split('<!-- PAGE -->').map(readStoryLearning);
    expect(saved[0].vocabulary.word).toBe('أَرْنَبٌ');
    expect(saved[1].vocabulary.word).toBe('جَزَرَةٌ');
    expect(saved[1].vocabulary.audioEnabled).toBe(false);
  });
  it('keeps an asynchronous word recording on its original page after changing selection',async()=>{
    let complete;
    uploads.audio.mockImplementation(()=>new Promise(resolve=>{complete=resolve;}));
    await render();
    const inputs=host.querySelectorAll('input[type="file"][accept="audio/*"]');
    const input=inputs[inputs.length-1];
    Object.defineProperty(input,'files',{value:[new File(['voice'],'word.mp3',{type:'audio/mpeg'})],configurable:true});
    await act(async()=>input.dispatchEvent(new Event('change',{bubbles:true})));
    expect(busy).toHaveBeenLastCalledWith(true);
    await act(async()=>host.querySelectorAll('.spe-thumb')[1].click());
    await act(async()=>complete('https://example.test/new-carrot.mp3'));
    const saved=changed.mock.lastCall[0].split('<!-- PAGE -->').map(readStoryLearning);
    expect(saved[0].vocabulary.audioUrl).toBe('https://example.test/new-carrot.mp3');
    expect(saved[1].vocabulary.audioUrl).toBe('');
    expect(busy).toHaveBeenLastCalledWith(false);
  });
  it('keeps an asynchronous fixed foreground on its original page without replacing either background',async()=>{
    let complete;
    const fetch=vi.fn().mockImplementation(()=>new Promise(resolve=>{complete=resolve}));
    vi.stubGlobal('fetch',fetch);
    await render();
    const input=[...host.querySelectorAll('label')].find(label=>label.textContent.includes('استبدال صورة العناصر الثابتة')).querySelector('input');
    Object.defineProperty(input,'files',{configurable:true,value:[new File(['fixed'],'fixed.webp',{type:'image/webp'})]});
    await act(async()=>input.dispatchEvent(new Event('change',{bubbles:true})));
    expect(fetch).toHaveBeenCalledWith('/api/stories/upload-image',expect.objectContaining({method:'POST'}));
    expect(busy).toHaveBeenLastCalledWith(true);
    await act(async()=>host.querySelectorAll('.spe-thumb')[1].click());
    await act(async()=>complete({ok:true,json:async()=>({url:'/new-fixed.webp'})}));
    const saved=changed.mock.lastCall[0].split('<!-- PAGE -->').map(readStoryLearning);
    expect(saved[0].imageVocabulary).toMatchObject({liftForegroundUrl:'/new-fixed.webp',liftSceneUrl:'/original-clean.webp'});
    expect(saved[1].imageVocabulary).toMatchObject({liftForegroundUrl:'',liftSceneUrl:''});
    expect(busy).toHaveBeenLastCalledWith(false);
  });
});
