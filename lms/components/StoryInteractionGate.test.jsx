// @vitest-environment jsdom
import React, { act } from 'react';
import { createRoot } from 'react-dom/client';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import StoryFlipBook from './StoryFlipBook';
import { htmlToText } from '../lib/html-text';
import { writeStoryLearning } from '../lib/story-learning';

const harness=vi.hoisted(()=>({parts:1,anchorStep:2,pagers:new Map(),wordPlay:vi.fn(),ranges:[],ended:false,pages:[],sources:[]}));
vi.mock('react-pageflip',()=>({default:()=>{throw new Error('The quiet reader must remain a single measured page')}}));
vi.mock('next/navigation',()=>({useRouter:()=>({push:vi.fn(),replace:vi.fn(),back:vi.fn()})}));
vi.mock('../lib/use-story-media-preload',()=>({useStoryMediaPreload:()=>source=>source}));

// Use real StoryFlipBook and narration. Only layout is replaced: jsdom cannot
// measure text columns or synthesize native keyboard activation on a button.
vi.mock('./StoryReadAlong',async()=>{
  const React=await import('react');
  return {default:function GateReadingPane(props){
    const pagerCallback=React.useRef(props.onReadingPager);pagerCallback.current=props.onReadingPager;
    const [part,setPart]=React.useState(Math.floor((props.initialReadingAnchor||0)/harness.anchorStep));
    const partRef=React.useRef(part),partsRef=React.useRef(harness.parts);
    const [pager]=React.useState(()=>{
      const publish=()=>{setPart(partRef.current);pagerCallback.current?.(api)};
      const move=to=>{const next=Math.max(0,Math.min(partsRef.current-1,to));if(next===partRef.current)return false;partRef.current=next;publish();return true};
      const api={snapshot:()=>({part:partRef.current,parts:partsRef.current,anchorWord:partRef.current*harness.anchorStep,
        canNext:partRef.current+1<partsRef.current,canPrevious:partRef.current>0}),
        next:()=>move(partRef.current+1),previous:()=>move(partRef.current-1),
        revealWord:index=>move(Math.floor(index/harness.anchorStep))};
      return api;
    });
    React.useEffect(()=>{harness.pagers.set(props.html,pager);pagerCallback.current?.(pager);
      return()=>{harness.pagers.delete(props.html);pagerCallback.current?.(null)}},[props.html,pager]);
    React.useEffect(()=>{if(props.enabled&&props.activeWord>=0)pager.revealWord(props.activeWord)},[props.enabled,props.activeWord,pager]);
    const locked=!!props.imageVocabularyLocked;
    const activate=(event,type)=>{event.preventDefault();event.stopPropagation();if(!locked){harness.wordPlay(type);props.onVocabularyInteract?.()}};
    return <div data-gate-pane data-part={part} data-locked={String(locked)} data-active={String(props.imageVocabularyActive)}>
      <div className="story-page-reading" tabIndex={0}>{htmlToText(props.html)}
        <button type="button" data-gate-word disabled={locked} onClick={event=>activate(event,'word')}
          onKeyDown={event=>{if(event.key==='Enter')activate(event,'keyboard')}}>كُرَةٌ</button>
      </div>
      <button type="button" data-gate-image disabled={locked} onClick={event=>activate(event,'image')}>العنصر</button>
      {!locked&&<span data-gate-hand aria-hidden="true"/>}
    </div>;
  }};
});

const pageTexts=['لَعِبَ سَامِي مَعَ الْقِطَّةِ.','عَادَ سَامِي إِلَى الْبَيْتِ.'];
const pages=pageTexts.map(text=>writeStoryLearning(`<p>${text}</p>`,{imageVocabulary:{enabled:true,items:[
  {id:'ball',word:'كُرَةٌ',forms:['الكرة'],audioUrl:'/word-ball.mp3'},
]}}));
const sources=['https://example.test/reading-first.mp3','https://example.test/reading-second.mp3'];
const timings=[{index:0,start:.2,end:2.2},{index:1,start:2.5,end:4.8},{index:2,start:5,end:7.2},{index:3,start:7.5,end:9.8}];
let host,root,play;

beforeEach(()=>{
  globalThis.IS_REACT_ACT_ENVIRONMENT=true;
  localStorage.clear();harness.parts=1;harness.anchorStep=2;harness.pagers.clear();harness.wordPlay.mockClear();
  harness.ranges=[];harness.ended=false;harness.pages=pages;harness.sources=sources;
  vi.stubGlobal('ResizeObserver',class{observe(){}disconnect(){}});
  vi.stubGlobal('requestAnimationFrame',()=>1);vi.stubGlobal('cancelAnimationFrame',()=>{});
  vi.stubGlobal('fetch',vi.fn(async url=>{
    const page=Number(new URL(url,'https://example.test').searchParams.get('page'));
    return {ok:true,json:async()=>({enabled:true,source:harness.sources[page],text:htmlToText(harness.pages[page]),timings})};
  }));
  vi.spyOn(HTMLMediaElement.prototype,'duration','get').mockReturnValue(10);
  vi.spyOn(HTMLMediaElement.prototype,'ended','get').mockImplementation(()=>harness.ended);
  vi.spyOn(HTMLMediaElement.prototype,'played','get').mockImplementation(()=>({length:harness.ranges.length,
    start:index=>harness.ranges[index][0],end:index=>harness.ranges[index][1]}));
  const sourceSetter=Object.getOwnPropertyDescriptor(HTMLMediaElement.prototype,'src').set;
  vi.spyOn(HTMLMediaElement.prototype,'src','set').mockImplementation(function(source){
    harness.ranges=[];harness.ended=false;this.currentTime=0;sourceSetter.call(this,source);
  });
  vi.spyOn(HTMLMediaElement.prototype,'load').mockImplementation(function(){harness.ranges=[];harness.ended=false;this.currentTime=0});
  play=vi.spyOn(HTMLMediaElement.prototype,'play').mockImplementation(function(){
    harness.ended=false;Object.defineProperty(this,'paused',{configurable:true,value:false});
    this.dispatchEvent(new Event('play'));this.dispatchEvent(new Event('playing'));return Promise.resolve();
  });
  vi.spyOn(HTMLMediaElement.prototype,'pause').mockImplementation(function(){
    Object.defineProperty(this,'paused',{configurable:true,value:true});this.dispatchEvent(new Event('pause'));
  });
  host=document.createElement('div');document.body.append(host);root=createRoot(host);
});
afterEach(async()=>{
  await act(async()=>root.unmount());host.remove();vi.restoreAllMocks();vi.unstubAllGlobals();
  document.body.style.overflow='';document.documentElement.style.overflow='';delete globalThis.IS_REACT_ACT_ENVIRONMENT;
});
const pane=()=>host.querySelector('[data-gate-pane]');
const locked=()=>pane()?.dataset.locked==='true';
const page=()=>host.querySelector('[data-story-page]')?.dataset.storyPage;
const next=()=>host.querySelector('[data-story-footer] .sfb-next');
const previous=()=>host.querySelector('[data-story-footer] .sfb-prev');
const narration=()=>host.querySelector('audio[data-story-narration-page]');
async function render(extra={}){
  const audio=extra.pageAudio||sources;harness.sources=audio;
  await act(async()=>root.render(<StoryFlipBook mode="quiet" immersive pages={pages} pageAudio={audio}
    storyId="strict-story-gate" points={10} backHref="/library" {...extra}/>));
}
async function begin(){await act(async()=>host.querySelector('[data-story-start]').click())}
async function progress(time,ranges=[[0,time]]){
  await act(async()=>{harness.ranges=ranges;harness.ended=false;const audio=narration();audio.currentTime=time;audio.dispatchEvent(new Event('timeupdate'))});
}
async function end(ranges=[[0,10]],nativeEnded=true){
  await act(async()=>{harness.ranges=ranges;harness.ended=nativeEnded;const audio=narration();audio.currentTime=10;
    Object.defineProperty(audio,'paused',{configurable:true,value:true});
    audio.dispatchEvent(new Event('timeupdate'));audio.dispatchEvent(new Event('ended'))});
}
async function complete(){await progress(9.7);await end()}

describe('page reading completes before story-object interaction',()=>{
  it('keeps image, word, keyboard and hand locked through playback, pause, waiting and an unverified ended event',async()=>{
    await render();await begin();expect(locked()).toBe(true);
    expect(pane().dataset.active).toBe('true');
    await act(async()=>{
      host.querySelector('[data-gate-word]').click();host.querySelector('[data-gate-image]').click();
      host.querySelector('[data-gate-word]').dispatchEvent(new KeyboardEvent('keydown',{key:'Enter',bubbles:true}));
    });
    expect(harness.wordPlay).not.toHaveBeenCalled();expect(host.querySelector('[data-gate-hand]')).toBeNull();
    await progress(4);
    await act(async()=>narration().dispatchEvent(new Event('pause')));expect(locked()).toBe(true);
    await act(async()=>narration().dispatchEvent(new Event('waiting')));expect(locked()).toBe(true);
    await end([],false);expect(locked()).toBe(true);
  });
  it('unlocks only after verified full recording coverage ends, then allows the unchanged interaction callbacks',async()=>{
    await render();await begin();await progress(9.7);expect(locked()).toBe(true);
    await end();expect(page()).toBe('0');expect(locked()).toBe(false);
    expect(host.querySelector('[data-gate-hand]')).not.toBeNull();
    await act(async()=>host.querySelector('[data-gate-image]').click());
    expect(harness.wordPlay).toHaveBeenCalledWith('image');
  });
  it('does not treat seeking to the final part or ending its tail as reading the earlier part',async()=>{
    harness.parts=2;
    await render();await begin();
    await act(async()=>next().click());expect(pane().dataset.part).toBe('1');
    expect(narration().currentTime).toBe(timings[2].start);
    await end([[5,10]]);expect(locked()).toBe(true);
    expect(harness.wordPlay).not.toHaveBeenCalled();expect(host.querySelector('[data-gate-hand]')).toBeNull();
  });
  it('opens a multipart page after its full recording rather than after the first visible part',async()=>{
    harness.parts=2;
    await render();await begin();await progress(4.7);expect(pane().dataset.part).toBe('0');expect(locked()).toBe(true);
    await progress(9.7);expect(pane().dataset.part).toBe('1');expect(locked()).toBe(true);
    await end();expect(locked()).toBe(false);
  });
  it('locks the next page, revisited page and restarted reading until each current run ends',async()=>{
    await render();await begin();await complete();expect(locked()).toBe(false);
    await act(async()=>next().click());expect(page()).toBe('1');expect(locked()).toBe(true);
    await complete();expect(locked()).toBe(false);
    await act(async()=>previous().click());expect(page()).toBe('0');expect(locked()).toBe(true);
    await complete();expect(locked()).toBe(false);
    await act(async()=>host.querySelector('.story-page-reading').click());
    expect(locked()).toBe(true);expect(harness.ranges).toEqual([]);
    await complete();expect(locked()).toBe(false);
  });
  it.each(['no-recording','sound-off'])('requires an explicit last-part completion before interaction in %s mode',async mode=>{
    harness.parts=2;
    await render(mode==='no-recording'?{pageAudio:[]}:{});
    if(mode==='sound-off')await act(async()=>host.querySelector('input[type="checkbox"]').click());
    await begin();expect(locked()).toBe(true);expect(play).not.toHaveBeenCalled();
    await act(async()=>next().click());expect(pane().dataset.part).toBe('1');expect(locked()).toBe(true);
    expect(next().textContent.trim()).toBe('أنهيت القراءة');
    await act(async()=>next().click());expect(page()).toBe('0');expect(locked()).toBe(false);
    expect(next().textContent.trim()).toBe('التالي');
    await act(async()=>next().click());expect(page()).toBe('1');expect(locked()).toBe(true);expect(play).not.toHaveBeenCalled();
  });
  it('keeps failed narration locked until explicit completion rather than treating the error as an ending',async()=>{
    await render();await begin();await progress(2);
    await act(async()=>narration().dispatchEvent(new Event('error')));expect(locked()).toBe(true);
    expect(next().textContent.trim()).toBe('أنهيت القراءة');
    await act(async()=>next().click());expect(page()).toBe('0');expect(locked()).toBe(false);
  });
});
