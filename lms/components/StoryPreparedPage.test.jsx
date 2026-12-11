// @vitest-environment jsdom
import React,{act} from 'react';
import {createRoot} from 'react-dom/client';
import DOMPurify from 'dompurify';
import {afterEach,beforeEach,describe,expect,it,vi} from 'vitest';
import StoryReadAlong,{warmStoryReadingPage} from './StoryReadAlong';
import {writeStoryLearning} from '../lib/story-learning';
let host,root;
beforeEach(()=>{globalThis.IS_REACT_ACT_ENVIRONMENT=true;host=document.createElement('div');document.body.append(host);root=createRoot(host);});
afterEach(()=>{act(()=>root.unmount());host.remove();vi.restoreAllMocks();delete globalThis.IS_REACT_ACT_ENVIRONMENT;});
describe('prepared Naskh story pages',()=>{
  it('uses safe prepared markup immediately and keeps its image when highlighting becomes available',async()=>{
    const html=writeStoryLearning('<div><img src="https://media.test/prepared.webp" onerror="alert(1)"><p>أَرْنَبٌ جَميلٌ.</p></div>',{readingFont:'naskh'});
    const sanitize=vi.spyOn(DOMPurify,'sanitize');warmStoryReadingPage(html);
    await act(async()=>root.render(<StoryReadAlong html={html} paged balanced/>));
    const image=host.querySelector('img'),reading=host.querySelector('[data-story-paged]');
    expect(image).not.toBeNull();expect(image.hasAttribute('onerror')).toBe(false);
    expect(reading.style.fontFamily).toContain('--font-naskh');expect(reading.style.fontWeight).toBe('700');
    await act(async()=>root.render(<StoryReadAlong html={html} paged balanced enabled activeWord={0}/>));
    expect(host.querySelector('img')).toBe(image);expect(sanitize).toHaveBeenCalledTimes(1);
    expect(host.querySelector('[data-story-word="0"]').textContent).toBe('أَرْنَبٌ');
  });

  it('does not repeatedly decode page settings on spoken-word updates with fresh parent style objects',async()=>{
    const html=writeStoryLearning('<p>تَزْرَعُ مَرْيَمُ زَهْرَةً.</p>',{readingFont:'naskh'});
    const decode=vi.spyOn(globalThis,'decodeURIComponent');
    await act(async()=>root.render(<StoryReadAlong html={html} paged balanced enabled activeWord={0} style={{flex:'1 1 auto'}}/>));
    const initial=decode.mock.calls.length;
    expect(initial).toBeGreaterThan(0);
    for(const word of [1,2,1,0]) {
      await act(async()=>root.render(<StoryReadAlong html={html} paged balanced enabled activeWord={word} style={{flex:'1 1 auto'}}/>));
      expect(host.querySelector('.story-read-current')?.dataset.storyWord).toBe(String(word));
    }
    expect(decode).toHaveBeenCalledTimes(initial);
    expect(host.querySelector('[data-story-paged]').style.fontFamily).toContain('--font-naskh');
  });
});
