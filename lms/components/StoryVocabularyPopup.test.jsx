// @vitest-environment jsdom
import React,{ act } from 'react';
import { createRoot } from 'react-dom/client';
import { beforeEach,afterEach,describe,it,expect,vi } from 'vitest';
import StoryFlipBook from './StoryFlipBook';
import { writeStoryLearning } from '../lib/story-learning';

vi.mock('next/link',()=>({default:({href,children,...props})=><a href={href} {...props}>{children}</a>}));
vi.mock('react-pageflip',()=>({default:()=>null}));
vi.mock('../lib/use-story-read-along',()=>({useStoryReadAlong:()=>({timingsFor:()=>[],enabledFor:()=>false})}));
vi.mock('./StoryReadAlong',async()=>{
  const React=await import('react');
  return {default:function Page(props){
    React.useEffect(()=>{props.onReadingPager?.({snapshot:()=>({part:0,parts:1,canNext:false,canPrevious:false,anchorWord:0})});return()=>props.onReadingPager?.(null);},[props.html]);
    return <div className="story-page-reading" data-test-page dangerouslySetInnerHTML={{__html:props.html}}/>;
  }};
});
let root,host,play,pause;
const audioUrls=['https://example.test/page-1.mp3','https://example.test/page-2.mp3'];
const makePages=(wordAudioEnabled=true)=>['جَزَرَةٌ','أَرْنَبٌ'].map((word,i)=>writeStoryLearning(`<div><p>${word}</p></div>`,{vocabulary:{enabled:true,word,imageUrl:`https://example.test/word-${i}.webp`,audioUrl:`https://example.test/word-${i}.mp3`,audioEnabled:wordAudioEnabled}}));
beforeEach(()=>{
  globalThis.IS_REACT_ACT_ENVIRONMENT=true;localStorage.clear();
  vi.stubGlobal('fetch',vi.fn(async()=>({ok:false})));
  play=vi.spyOn(HTMLMediaElement.prototype,'play').mockImplementation(function(){Object.defineProperty(this,'paused',{value:false,configurable:true});this.dispatchEvent(new Event('play'));this.dispatchEvent(new Event('playing'));return Promise.resolve();});
  pause=vi.spyOn(HTMLMediaElement.prototype,'pause').mockImplementation(function(){Object.defineProperty(this,'paused',{value:true,configurable:true});this.dispatchEvent(new Event('pause'));});
  vi.stubGlobal('requestAnimationFrame',()=>1);vi.stubGlobal('cancelAnimationFrame',()=>{});
  host=document.createElement('div');document.body.append(host);root=createRoot(host);
});
afterEach(()=>{act(()=>root.unmount());host.remove();vi.restoreAllMocks();vi.unstubAllGlobals();delete globalThis.IS_REACT_ACT_ENVIRONMENT;});
const named=(parent,text)=>[...parent.querySelectorAll('button')].find(button=>button.textContent===text);
const finishNarration=audio=>{
  Object.defineProperties(audio,{
    duration:{value:10,configurable:true},ended:{value:true,configurable:true},paused:{value:true,configurable:true},
    played:{value:{length:1,start:()=>0,end:()=>10},configurable:true},
  });
  audio.currentTime=10;
  audio.dispatchEvent(new Event('ended'));
};
async function begin(pages=makePages()){
  await act(async()=>root.render(<StoryFlipBook pages={pages} pageAudio={audioUrls} title="قصة" mode="quiet" immersive isTeacher/>));
  await act(async()=>named(host,'ابدأ القراءة').click());
}
describe('native story vocabulary flow',()=>{
  it('plays prepared local clips while retaining original file identities and navigation order',async()=>{
    const BaseURL=URL;class PreparedURL extends BaseURL {}
    let clip=0;PreparedURL.createObjectURL=vi.fn(()=>`blob:prepared-${++clip}`);PreparedURL.revokeObjectURL=vi.fn();
    vi.stubGlobal('URL',PreparedURL);
    const fetcher=vi.fn(async()=>({ok:true,headers:new Headers({'content-type':'audio/mpeg','content-length':'4'}),blob:async()=>new Blob(['clip'],{type:'audio/mpeg'})}));
    vi.stubGlobal('fetch',fetcher);
    await begin();
    const narration=host.querySelector('audio[data-story-narration-page]');
    expect(narration.getAttribute('src')).toMatch(/^blob:prepared-/);
    expect(narration.dataset.storyAudioSource).toBe(audioUrls[0]);
    await act(async()=>finishNarration(narration));
    const card=host.querySelector('[data-story-vocabulary]'),wordAudio=card.querySelector('audio');
    expect(wordAudio.getAttribute('src')).toMatch(/^blob:prepared-/);
    expect(wordAudio.dataset.storyAudioSource).toBe('https://example.test/word-0.mp3');
    await act(async()=>wordAudio.dispatchEvent(new Event('ended')));
    await act(async()=>named(card,'التالي').click());
    expect(narration.dataset.storyAudioSource).toBe(audioUrls[1]);
    expect(narration.getAttribute('src')).toMatch(/^blob:prepared-/);
    expect(fetcher).toHaveBeenCalledTimes(4);
  });
  it('waits for page audio, shows the correct card and continues only after word audio',async()=>{
    await begin();
    expect(host.querySelector('[data-story-vocabulary]')).toBeNull();
    expect(named(host.querySelector('footer'),'التالي').disabled).toBe(true);
    const narration=host.querySelector('audio[data-story-narration-page]');
    await act(async()=>finishNarration(narration));
    const card=host.querySelector('[data-story-vocabulary]');
    expect(card.textContent).toContain('جَزَرَةٌ');
    const wordAudio=card.querySelector('audio');
    expect(wordAudio.getAttribute('src')).toBe('https://example.test/word-0.mp3');
    expect(named(card,'التالي').disabled).toBe(true);
    await act(async()=>wordAudio.dispatchEvent(new Event('ended')));
    await act(async()=>named(card,'التالي').click());
    expect(host.querySelector('[data-story-vocabulary]')).toBeNull();
    expect(wordAudio.paused).toBe(true);
    expect(narration.getAttribute('src')).toBe(audioUrls[1]);
    expect(host.querySelector('[data-test-page]').textContent).toBe('أَرْنَبٌ');
  });
  it('does not play a disabled word recording and leaves navigation usable',async()=>{
    await begin(makePages(false));
    await act(async()=>finishNarration(host.querySelector('audio[data-story-narration-page]')));
    const card=host.querySelector('[data-story-vocabulary]');
    expect(card.querySelector('audio')).toBeNull();
    expect(named(card,'التالي').disabled).toBe(false);
    expect(play).toHaveBeenCalledTimes(1);
  });
  it('allows an explicit continuation after blocked word playback and stops it on close',async()=>{
    await begin();
    await act(async()=>finishNarration(host.querySelector('audio[data-story-narration-page]')));
    let card=host.querySelector('[data-story-vocabulary]');
    await act(async()=>card.querySelector('audio').dispatchEvent(new Event('error')));
    expect(named(card,'متابعة دون صوت').disabled).toBe(false);
    await act(async()=>card.querySelector('[aria-label="إغلاق بطاقة الكلمة"]').click());
    expect(host.querySelector('[data-story-vocabulary]')).toBeNull();
    expect(host.querySelector('[data-test-page]').textContent).toBe('جَزَرَةٌ');
    expect(pause).toHaveBeenCalled();
  });
  it('keeps the last vocabulary card available in a silent staff preview without awarding points',async()=>{
    const onComplete=vi.fn();
    const pages=makePages(false).map((html)=>html);
    await act(async()=>root.render(<StoryFlipBook pages={pages} pageAudio={[]} title="قصة" mode="quiet" immersive isTeacher onComplete={onComplete}/>));
    await act(async()=>named(host,'ابدأ القراءة').click());
    await act(async()=>named(host.querySelector('footer'),'أنهيت القراءة').click());
    expect(host.querySelector('[data-story-vocabulary]')).toBeNull();
    await act(async()=>named(host.querySelector('footer'),'التالي').click());
    await act(async()=>named(host.querySelector('[data-story-vocabulary]'),'التالي').click());
    await act(async()=>named(host.querySelector('footer'),'أنهيت القراءة').click());
    expect(host.querySelector('[data-story-vocabulary]')).toBeNull();
    const lastNext=named(host.querySelector('footer'),'التالي');
    expect(lastNext.disabled).toBe(false);
    await act(async()=>lastNext.click());
    expect(host.querySelector('[data-story-vocabulary]').textContent).toContain('أَرْنَبٌ');
    await act(async()=>named(host.querySelector('[data-story-vocabulary]'),'التالي').click());
    expect(host.querySelector('[data-story-vocabulary]')).toBeNull();
    expect(onComplete).not.toHaveBeenCalled();
    expect(play).not.toHaveBeenCalled();
  });
});
