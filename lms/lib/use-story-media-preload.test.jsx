// @vitest-environment jsdom
import React,{act} from 'react';
import {createRoot} from 'react-dom/client';
import {afterEach,beforeEach,describe,expect,it,vi} from 'vitest';
import {storyMediaWindow,useStoryMediaPreload} from './use-story-media-preload';
import {normalizeStoryLearning} from './story-learning';
import {cachedStoryLiftAlphaMask} from './story-lift-mask-cache';

vi.mock('../components/StoryReadAlong',()=>({warmStoryReadingPage:vi.fn()}));
vi.mock('./story-lift-mask-cache',()=>({cachedStoryLiftAlphaMask:vi.fn()}));
const pages=Array.from({length:4},(_,i)=>`<div><img src="https://media.test/page-${i}.webp"><p>نَصٌّ ${i}</p></div>`);
const audio=pages.map((_,i)=>`https://media.test/page-${i}.mp3`);
const learning=pages.map((_,i)=>normalizeStoryLearning({vocabulary:{enabled:true,word:'كَلِمَةٌ',imageUrl:`https://media.test/word-${i}.webp`,audioUrl:`https://media.test/word-${i}.mp3`}}));
let host,root,created,revoked,fetcher;
function Harness({current=0,sound=true,enabled=true,pageLearning=learning,nonce=0}) {
  const resolve=useStoryMediaPreload({pages,pageAudio:audio,learning:pageLearning,current,sound,enabled});
  return <output data-nonce={nonce}>{resolve(audio[current])}</output>;
}
beforeEach(()=>{
  cachedStoryLiftAlphaMask.mockClear();
  globalThis.IS_REACT_ACT_ENVIRONMENT=true;
  created=vi.fn(()=>`blob:clip-${created.mock.calls.length}`);revoked=vi.fn();
  const OriginalURL=URL;class TestURL extends OriginalURL {}
  TestURL.createObjectURL=created;TestURL.revokeObjectURL=revoked;vi.stubGlobal('URL',TestURL);
  fetcher=vi.fn(async()=>({ok:true,headers:new Headers({'content-type':'audio/mpeg','content-length':'4'}),blob:async()=>new Blob(['clip'],{type:'audio/mpeg'})}));
  vi.stubGlobal('fetch',fetcher);
  host=document.createElement('div');document.body.append(host);root=createRoot(host);
});

describe('idle preparation of exact nearby sprite masks',()=>{
  let images,idleJobs,nextJob;
  const liftLearning=()=>pages.map((_,index)=>({imageEnabled:true,imageVocabulary:{enabled:true,
    handEnabled:false,liftEnabled:true,liftSceneUrl:`https://media.test/clean-${index}.webp`,items:[
      {id:'ball',enabled:true,liftImageUrl:`https://media.test/ball-${index}.webp`},
      {id:'cat',enabled:false,liftImageUrl:`https://media.test/cat-${index}.webp`},
    ]}}));
  const runIdle=()=>{
    while(idleJobs.size) {
      const [id,callback]=idleJobs.entries().next().value;idleJobs.delete(id);
      const before=cachedStoryLiftAlphaMask.mock.calls.length;
      callback({didTimeout:false,timeRemaining:()=>50});
      expect(cachedStoryLiftAlphaMask.mock.calls.length-before).toBeLessThanOrEqual(1);
    }
  };
  const resolveImages=async()=>act(async()=>{
    images.forEach(image=>image.resolve?.());await Promise.resolve();await Promise.resolve();
  });
  beforeEach(()=>{
    images=[];idleJobs=new Map();nextJob=0;
    vi.stubGlobal('requestIdleCallback',vi.fn(callback=>{idleJobs.set(++nextJob,callback);return nextJob;}));
    vi.stubGlobal('cancelIdleCallback',vi.fn(id=>idleJobs.delete(id)));
    class PreparedImage {
      constructor(){
        this.ownerDocument=document;this.complete=true;this.naturalWidth=1408;this.naturalHeight=768;
        this.removeAttribute=vi.fn();this.srcAssignments=[];images.push(this);
        this.decode=vi.fn(()=>new Promise((resolve,reject)=>{this.resolve=resolve;this.reject=reject;}));
      }
      set src(value){this.source=value;this.srcAssignments.push({value,crossOrigin:this.crossOrigin});}
      get src(){return this.source;}
    }
    vi.stubGlobal('Image',PreparedImage);
  });
  it('waits for decoded sprites and warms one mask per idle callback in the current±1 window',async()=>{
    await render({current:1,pageLearning:liftLearning(),sound:false});
    runIdle();expect(cachedStoryLiftAlphaMask).not.toHaveBeenCalled();
    await resolveImages();expect(cachedStoryLiftAlphaMask).not.toHaveBeenCalled();
    expect(idleJobs.size).toBe(1); // One pump, not six expiring mask jobs.
    runIdle();
    const sources=cachedStoryLiftAlphaMask.mock.calls.map(([image])=>image.src);
    expect(sources).toEqual([1,2,0].flatMap(index=>[
      `https://media.test/ball-${index}.webp`,`https://media.test/cat-${index}.webp`,
    ]));
    expect(sources.some(source=>source.includes('-3.webp'))).toBe(false);
  });
  it('matches rendered sprite CORS before setting src, without changing other picture requests',async()=>{
    await render({current:1,pageLearning:liftLearning(),sound:false});
    for(const image of images) {
      const sprite=/\/(ball|cat)-/.test(image.src);
      expect(image.srcAssignments[0].crossOrigin).toBe(sprite ? 'anonymous' : undefined);
    }
  });
  it('cancels old queued work on navigation and never warms sources outside the new window',async()=>{
    await render({current:0,pageLearning:liftLearning(),sound:false});await resolveImages();
    await render({current:3,pageLearning:liftLearning(),sound:false});await resolveImages();runIdle();
    const sources=cachedStoryLiftAlphaMask.mock.calls.map(([image])=>image.src);
    expect(sources).toHaveLength(4);
    expect(sources.every(source=>/-(2|3)\.webp$/.test(source))).toBe(true);
  });
  it('does not schedule masks after an old decode resolves following disable',async()=>{
    const pageLearning=liftLearning();await render({pageLearning,sound:false});
    await render({pageLearning,sound:false,enabled:false});await resolveImages();runIdle();
    expect(cachedStoryLiftAlphaMask).not.toHaveBeenCalled();
    expect(images.every(image=>image.removeAttribute.mock.calls.some(([name])=>name==='src'))).toBe(true);
  });
  it('cancels already queued sprite masks when lift media is disabled',async()=>{
    const pageLearning=liftLearning();await render({pageLearning,sound:false});await resolveImages();
    await render({pageLearning:pageLearning.map(page=>({...page,imageVocabulary:{...page.imageVocabulary,liftEnabled:false}})),sound:false});
    runIdle();expect(cachedStoryLiftAlphaMask).not.toHaveBeenCalled();
    expect(pageLearning[0].imageVocabulary.items[0].liftImageUrl).toBe('https://media.test/ball-0.webp');
  });
  it('does not warm failed decodes or block ordinary scene preparation',async()=>{
    await render({pageLearning:liftLearning(),sound:false});
    await act(async()=>{images.forEach(image=>image.reject(new Error('decode failed')));await Promise.resolve();});
    runIdle();expect(cachedStoryLiftAlphaMask).not.toHaveBeenCalled();
    expect(host.querySelector('output')).not.toBe(null);
  });
  it('cancels queued and late decode work on unmount',async()=>{
    await render({pageLearning:liftLearning(),sound:false});await resolveImages();
    act(()=>root.unmount());root=createRoot(host);runIdle();
    expect(cachedStoryLiftAlphaMask).not.toHaveBeenCalled();
  });
});
afterEach(()=>{act(()=>root.unmount());host.remove();vi.unstubAllGlobals();delete globalThis.IS_REACT_ACT_ENVIRONMENT;});
async function render(props={}) {await act(async()=>root.render(<Harness {...props}/>));}
describe('bounded preparation of nearby story media',()=>{
  it('prepares ordinary pictured stories without vocabulary in current, next and back order',()=>{
    const ordinary=pages.map(()=>normalizeStoryLearning({}));
    const prepared=storyMediaWindow(pages,[],ordinary,1,false);
    expect(prepared.images).toEqual([
      'https://media.test/page-1.webp','https://media.test/page-2.webp','https://media.test/page-0.webp',
    ]);
    expect(prepared.markup).toEqual([pages[1],pages[2],pages[0]]);
    expect(prepared.audio).toEqual([]);
    expect(prepared.images).not.toContain('https://media.test/page-3.webp');
  });
  it('prepares relative pictures and the validated editor background reference, excluding unsafe sources',()=>{
    const ordinary=[normalizeStoryLearning({})];
    const html='<div data-sp-img="https://media.test/background.webp" data-sp-layout="img-bg">'
      +'<img src="/story-vocabulary/flower.webp"><img src="javascript:alert(1)">'
      +'<img src="http://untrusted.test/image.webp"></div>';
    const prepared=storyMediaWindow([html],[],ordinary,0,false);
    expect(prepared.images).toEqual([
      new URL('/story-vocabulary/flower.webp',window.location.href).href,
      'https://media.test/background.webp',
    ]);
    expect(storyMediaWindow([html],[],[{...ordinary[0],imageEnabled:false}],0,false).images).toEqual([]);
  });
  it('prioritizes the current ordinary scene and retains decoded nearby images on navigation',async()=>{
    const images=[];
    class PreparedImage {
      constructor(){this.removeAttribute=vi.fn();this.decode=vi.fn(()=>Promise.resolve());images.push(this);}
    }
    vi.stubGlobal('Image',PreparedImage);
    const ordinary=pages.map(()=>normalizeStoryLearning({}));
    await render({current:1,pageLearning:ordinary,sound:false});
    expect(images.map(image=>image.src)).toEqual([
      'https://media.test/page-1.webp','https://media.test/page-2.webp','https://media.test/page-0.webp',
    ]);
    const current=images[0],next=images[1],back=images[2];
    expect(current.fetchPriority).toBe('high');
    expect(next.fetchPriority).toBe('low');expect(back.fetchPriority).toBe('low');
    await render({current:2,pageLearning:ordinary,sound:false});
    expect(images).toHaveLength(4);
    expect(next.fetchPriority).toBe('high');expect(current.fetchPriority).toBe('low');
    expect(next.decode).toHaveBeenCalledTimes(1);expect(current.decode).toHaveBeenCalledTimes(1);
    expect(next.removeAttribute).not.toHaveBeenCalled();expect(current.removeAttribute).not.toHaveBeenCalled();
    expect(back.removeAttribute).toHaveBeenCalledWith('src');
    await render({current:1,pageLearning:ordinary,sound:false});
    expect(next.decode).toHaveBeenCalledTimes(1);expect(current.decode).toHaveBeenCalledTimes(1);
    expect(current.fetchPriority).toBe('high');expect(next.fetchPriority).toBe('low');
  });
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
  it('prepares only nearby lift scenes and every sprite needed to compose them, including disabled word sprites',()=>{
    const pageLearning=pages.map((_,index)=>({imageEnabled:true,imageVocabulary:{
      enabled:true,handEnabled:false,liftEnabled:true,liftSceneUrl:`/lift/scene-${index}.webp`,
      liftMotionEnabled:false,liftLabelEnabled:false,imageClickEnabled:false,items:[
        {id:'ball',enabled:true,liftEnabled:true,liftImageUrl:`/lift/ball-${index}.webp`},
        {id:'cat',enabled:false,liftEnabled:false,liftImageUrl:`/lift/cat-${index}.webp`},
      ],
    }}));
    const before=JSON.stringify(pageLearning);
    const prepared=storyMediaWindow(pages,[],pageLearning,1,false);
    for(const index of [0,1,2]) {
      expect(prepared.images).toContain(`/lift/scene-${index}.webp`);
      expect(prepared.images).toContain(`/lift/ball-${index}.webp`);
      expect(prepared.images).toContain(`/lift/cat-${index}.webp`);
    }
    expect(prepared.images.some(url=>url.includes('-3.webp'))).toBe(false);
    expect(prepared.images).toHaveLength(12);
    expect(prepared.audio).toEqual([]);
    expect(JSON.stringify(pageLearning)).toBe(before);
    const noLift=pageLearning.map(page=>({...page,imageVocabulary:{...page.imageVocabulary,liftEnabled:false}}));
    expect(storyMediaWindow(pages,[],noLift,1,false).images).toEqual([
      'https://media.test/page-1.webp','https://media.test/page-2.webp','https://media.test/page-0.webp',
    ]);
    expect(noLift[0].imageVocabulary.items[1].liftImageUrl).toBe('/lift/cat-0.webp');
    const noVocabulary=pageLearning.map(page=>({...page,imageVocabulary:{...page.imageVocabulary,enabled:false}}));
    expect(storyMediaWindow(pages,[],noVocabulary,1,false).images).toHaveLength(3);
    const noImages=pageLearning.map(page=>({...page,imageEnabled:false}));
    expect(storyMediaWindow(pages,[],noImages,1,false).images).toEqual([]);
  });
  it('releases prepared lift images when the effect is disabled and retains their saved URLs',async()=>{
    const images=[];
    class PreparedImage {
      constructor(){this.removeAttribute=vi.fn();images.push(this);}
      decode(){return Promise.resolve();}
    }
    vi.stubGlobal('Image',PreparedImage);
    const pageLearning=pages.map(()=>({imageEnabled:true,imageVocabulary:{enabled:true,handEnabled:false,
      liftEnabled:true,liftSceneUrl:'/lift/scene.webp',items:[
        {id:'ball',enabled:true,liftImageUrl:'/lift/ball.webp'},
        {id:'cat',enabled:false,liftImageUrl:'/lift/cat.webp'},
      ],
    }}));
    await render({pageLearning,sound:false});
    const liftImages=images.filter(image=>image.src.startsWith('/lift/'));
    expect(liftImages).toHaveLength(3);
    const disabled=pageLearning.map(page=>({...page,imageVocabulary:{...page.imageVocabulary,liftEnabled:false}}));
    await render({pageLearning:disabled,sound:false});
    expect(liftImages.every(image=>image.removeAttribute.mock.calls.some(([attribute])=>attribute==='src'))).toBe(true);
    expect(disabled[0].imageVocabulary.liftSceneUrl).toBe('/lift/scene.webp');
    expect(disabled[0].imageVocabulary.items[1].liftImageUrl).toBe('/lift/cat.webp');
  });
  it('prepares the fixed foreground and falls back to the original scene if that required occluder is disabled',()=>{
    const pageLearning=pages.map(()=>({imageEnabled:true,imageVocabulary:{enabled:true,handEnabled:false,
      liftEnabled:true,liftSceneUrl:'/lift/empty-house.webp',liftForegroundUrl:'/lift/fixed-child.webp',liftForegroundEnabled:true,
      items:[{id:'house',enabled:true,liftImageUrl:'/lift/house.webp'}]}}));
    const prepared=storyMediaWindow(pages,[],pageLearning,0,false);
    expect(prepared.images).toContain('/lift/fixed-child.webp');
    const disabled=pageLearning.map(page=>({...page,imageVocabulary:{...page.imageVocabulary,liftForegroundEnabled:false}}));
    const fallback=storyMediaWindow(pages,[],disabled,0,false);
    expect(fallback.images.some(url=>url.startsWith('/lift/'))).toBe(false);
    expect(disabled[0].imageVocabulary.liftForegroundUrl).toBe('/lift/fixed-child.webp');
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
