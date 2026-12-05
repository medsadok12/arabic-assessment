// @vitest-environment jsdom
import React,{act} from 'react';
import {createRoot} from 'react-dom/client';
import {afterEach,beforeEach,describe,expect,it,vi} from 'vitest';
import {storyMediaWindow,useStoryMediaPreload} from './use-story-media-preload';
import {normalizeStoryLearning} from './story-learning';

vi.mock('../components/StoryReadAlong',()=>({warmStoryReadingPage:vi.fn()}));
const pages=Array.from({length:4},(_,i)=>`<div><img src="https://media.test/page-${i}.webp"><p>نَصٌّ ${i}</p></div>`);
const audio=pages.map((_,i)=>`https://media.test/page-${i}.mp3`);
const learning=pages.map((_,i)=>normalizeStoryLearning({vocabulary:{enabled:true,word:'كَلِمَةٌ',imageUrl:`https://media.test/word-${i}.webp`,audioUrl:`https://media.test/word-${i}.mp3`}}));
let host,root,created,revoked,fetcher;
function Harness({current=0,sound=true,enabled=true,pageLearning=learning,nonce=0}) {
  const resolve=useStoryMediaPreload({pages,pageAudio:audio,learning:pageLearning,current,sound,enabled});
  return <output data-nonce={nonce}>{resolve(audio[current])}</output>;
}
beforeEach(()=>{
  globalThis.IS_REACT_ACT_ENVIRONMENT=true;
  created=vi.fn(()=>`blob:clip-${created.mock.calls.length}`);revoked=vi.fn();
  const OriginalURL=URL;class TestURL extends OriginalURL {}
  TestURL.createObjectURL=created;TestURL.revokeObjectURL=revoked;vi.stubGlobal('URL',TestURL);
  fetcher=vi.fn(async()=>({ok:true,headers:new Headers({'content-type':'audio/mpeg','content-length':'4'}),blob:async()=>new Blob(['clip'],{type:'audio/mpeg'})}));
  vi.stubGlobal('fetch',fetcher);
  host=document.createElement('div');document.body.append(host);root=createRoot(host);
});
afterEach(()=>{act(()=>root.unmount());host.remove();vi.unstubAllGlobals();delete globalThis.IS_REACT_ACT_ENVIRONMENT;});
async function render(props={}) {await act(async()=>root.render(<Harness {...props}/>));}
describe('bounded preparation of nearby story media',()=>{
  it('prepares each nearby clip once, reuses it on navigation and releases clips outside the window',async()=>{
    await render();await render({nonce:1});
    expect(fetcher).toHaveBeenCalledTimes(4);
    expect(host.querySelector('output').textContent).toMatch(/^blob:/);
    await render({current:1});expect(fetcher).toHaveBeenCalledTimes(6);
    await render({current:0});expect(fetcher).toHaveBeenCalledTimes(6);
    expect(revoked).toHaveBeenCalledTimes(2);
    for(const [,options] of fetcher.mock.calls)expect(options.credentials).toBe('omit');
  });
  it('does not download disabled sounds or discard their configured file URLs',async()=>{
    const before=JSON.stringify(learning);
    await render({sound:false});expect(fetcher).not.toHaveBeenCalled();
    expect(created).not.toHaveBeenCalled();expect(JSON.stringify(learning)).toBe(before);
    await render({enabled:false});expect(fetcher).not.toHaveBeenCalled();
  });
  it('honours independent image and word audio switches when preparing assets',()=>{
    const disabled=learning.map(page=>({...page,imageEnabled:false,vocabulary:{...page.vocabulary,imageEnabled:false,audioEnabled:false}}));
    const window=storyMediaWindow(pages,audio,disabled,0,true);
    expect(window.images).toEqual([]);expect(window.audio).toEqual(audio.slice(0,2));
    expect(window.markup).toHaveLength(2);
  });
  it('prepares image vocabulary without a popup and preserves independent sound and hand switches',()=>{
    const pageLearning=pages.map(()=>normalizeStoryLearning({imageVocabulary:{enabled:true,
      handImageUrl:'/story-vocabulary/hand-point-down.webp',items:[
        {id:'ball',word:'كُرَةٌ',forms:['الكرة'],audioUrl:'/story-vocabulary/kuratun.mp3'},
        {id:'cat',word:'قِطَّةٌ',forms:['القطة'],audioUrl:'/story-vocabulary/qittatun.mp3',audioEnabled:false},
      ]}}));
    const prepared=storyMediaWindow(pages,[],pageLearning,0,true);
    expect(prepared.audio).toEqual(['/story-vocabulary/kuratun.mp3']);
    expect(prepared.images).toContain('/story-vocabulary/hand-point-down.webp');
    const disabled=pageLearning.map(page=>({...page,imageVocabulary:{...page.imageVocabulary,handEnabled:false,audioEnabled:false}}));
    const quiet=storyMediaWindow(pages,[],disabled,0,true);
    expect(quiet.audio).toEqual([]);expect(quiet.images).not.toContain('/story-vocabulary/hand-point-down.webp');
    expect(disabled[0].imageVocabulary.items[0].audioUrl).toBe('/story-vocabulary/kuratun.mp3');
    expect(storyMediaWindow(pages,[],pageLearning,0,false).audio).toEqual([]);
  });
  it('falls back to the saved URL for oversized files, without blocking reading',async()=>{
    fetcher.mockImplementation(async()=>({ok:true,headers:new Headers({'content-type':'audio/mpeg','content-length':String(4*1024*1024)})}));
    await render();await render({nonce:1});
    expect(created).not.toHaveBeenCalled();expect(host.querySelector('output').textContent).toBe(audio[0]);
  });
  it('revokes prepared audio and aborts pending work when leaving the story',async()=>{
    await render();const signals=fetcher.mock.calls.map(([,options])=>options.signal);
    act(()=>root.unmount());root=createRoot(host);
    expect(revoked).toHaveBeenCalledTimes(4);
    expect(signals.every(signal=>signal.aborted)).toBe(true);
  });
});
