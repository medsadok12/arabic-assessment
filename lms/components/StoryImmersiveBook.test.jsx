// @vitest-environment jsdom
import React, { act } from 'react';
import { createRoot } from 'react-dom/client';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import StoryFlipBook from './StoryFlipBook';
import { htmlToText } from '../lib/html-text';
import { writeStoryLearning } from '../lib/story-learning';

const harness = vi.hoisted(() => ({ partCount: 1, anchorStep: 10, controllers: new Map(),
  legacyBook: vi.fn(() => { throw new Error('Immersive reading must remain one page'); }),
  wordStop:vi.fn(),router: { push: vi.fn(), replace: vi.fn(), back: vi.fn() } }));
vi.mock('react-pageflip', () => ({ default: harness.legacyBook }));
vi.mock('next/navigation', () => ({ useRouter: () => harness.router }));

// Keep real narration/fullscreen lifecycles; deterministic measured parts are
// supplied here because jsdom cannot lay out CSS columns.
vi.mock('./StoryReadAlong', async () => {
  const React = await import('react');
  return { default: function ReadingPane(props) {
    const onPager = React.useRef(props.onReadingPager); onPager.current = props.onReadingPager;
    const anchorStep = React.useRef(harness.anchorStep).current;
    const [part, setPart] = React.useState(Math.floor((props.initialReadingAnchor || 0) / anchorStep));
    const partRef = React.useRef(part), partsRef = React.useRef(harness.partCount);
    const [pager] = React.useState(() => {
      const publish = () => { setPart(partRef.current); onPager.current?.(api); };
      const api = {
        snapshot: () => ({ part: partRef.current, parts: partsRef.current, anchorWord: partRef.current * anchorStep,
          canNext: partRef.current + 1 < partsRef.current, canPrevious: partRef.current > 0 }),
        next: () => { if (partRef.current + 1 >= partsRef.current) return false; partRef.current++; publish(); return true; },
        previous: () => { if (!partRef.current) return false; partRef.current--; publish(); return true; },
      };
      return api;
    });
    React.useEffect(() => {
      harness.controllers.set(props.html, pager); onPager.current?.(pager);
      return () => { onPager.current?.(null); harness.controllers.delete(props.html); };
    }, [props.html, pager]);
    React.useEffect(()=>{props.onVocabularyAudioStop?.(harness.wordStop);return()=>props.onVocabularyAudioStop?.(null);},[props.onVocabularyAudioStop]);
    return <div style={props.style} data-test-reading-pane data-part={part} data-active-word={props.activeWord}
      data-vocabulary-sound={String(props.vocabularySound)} data-vocabulary-active={String(props.imageVocabularyActive)} data-vocabulary-locked={String(props.imageVocabularyLocked)}>
      <div className="story-page-reading" tabIndex={0}>{htmlToText(props.html)}</div>
    </div>;
  } };
});

const pages = ['<p>أَنا أَعيشُ مَعَ عائِلَتي.</p>', '<p>أَنا أُحِبُّ عائِلَتي كَثيرًا.</p>'];
const interactivePages=pages.map(html=>writeStoryLearning(`<img src="/family.webp">${html}`,{
  imageVocabulary:{enabled:true,items:[{id:'family',word:'عائِلَةٌ',forms:['عائلتي'],audioUrl:'/family.mp3'}]},
}));
const sources = ['https://example.test/original-first.mp3', 'https://example.test/original-second.mp3'];
const timings = [{ index: 0, start: .2, end: .45 }, { index: 1, start: .5, end: .9 },
  { index: 2, start: 1, end: 1.3 }, { index: 3, start: 1.5, end: 1.9 }];
let root, host, viewport, fullscreenElement, requestFullscreen, exitFullscreen, savedProperties;
let mediaPlay, mediaPause;

function setSize(width, height) {
  Object.defineProperty(window, 'innerWidth', { configurable: true, value: width });
  Object.defineProperty(window, 'innerHeight', { configurable: true, value: height });
  viewport.width = width; viewport.height = height;
}
function property(object, name, descriptor) {
  savedProperties.push([object, name, Object.getOwnPropertyDescriptor(object, name)]);
  Object.defineProperty(object, name, { configurable: true, ...descriptor });
}

beforeEach(() => {
  globalThis.IS_REACT_ACT_ENVIRONMENT = true;
  localStorage.clear(); harness.controllers.clear(); harness.partCount = 1; harness.anchorStep = 10;
  harness.legacyBook.mockClear(); Object.values(harness.router).forEach(mock => mock.mockClear());
  harness.wordStop.mockClear();
  savedProperties = []; fullscreenElement = null;
  property(document, 'fullscreenElement', { get: () => fullscreenElement });
  property(document, 'fullscreenEnabled', { value: true });
  requestFullscreen = vi.fn(function () {
    fullscreenElement = this; document.dispatchEvent(new Event('fullscreenchange'));
    return Promise.resolve();
  });
  exitFullscreen = vi.fn(() => {
    fullscreenElement = null; document.dispatchEvent(new Event('fullscreenchange'));
    return Promise.resolve();
  });
  property(document.documentElement, 'requestFullscreen', { value: requestFullscreen });
  property(document, 'exitFullscreen', { value: exitFullscreen });
  viewport = new EventTarget(); viewport.scale = 1;
  property(window, 'visualViewport', { value: viewport }); setSize(390, 740);
  vi.stubGlobal('ResizeObserver', class { observe() {} disconnect() {} });
  vi.stubGlobal('requestAnimationFrame', () => 1); vi.stubGlobal('cancelAnimationFrame', () => {});
  vi.stubGlobal('fetch', vi.fn(async url => {
    const page = Number(new URL(url, 'https://example.test').searchParams.get('page'));
    return { ok: true, json: async () => ({ enabled: true, source: sources[page], text: htmlToText(pages[page]), timings }) };
  }));
  mediaPlay = vi.spyOn(HTMLMediaElement.prototype, 'play').mockImplementation(function () {
    Object.defineProperty(this, 'paused', { configurable: true, value: false });
    Object.defineProperty(this, 'ended', { configurable: true, value: false });
    this.dispatchEvent(new Event('play')); this.dispatchEvent(new Event('playing'));
    return Promise.resolve();
  });
  mediaPause = vi.spyOn(HTMLMediaElement.prototype, 'pause').mockImplementation(function () {
    Object.defineProperty(this, 'paused', { configurable: true, value: true }); this.dispatchEvent(new Event('pause'));
  });
  vi.spyOn(HTMLMediaElement.prototype,'load').mockImplementation(function(){
    this.currentTime=0;
    Object.defineProperties(this,{ended:{configurable:true,value:false},played:{configurable:true,value:{length:0,start:()=>0,end:()=>0}}});
  });
  host = document.createElement('div'); document.body.append(host); root = createRoot(host);
});

afterEach(async () => {
  await act(async () => root.unmount()); host.remove();
  vi.restoreAllMocks(); vi.unstubAllGlobals();
  for (const [object, name, descriptor] of savedProperties.reverse()) {
    if (descriptor) Object.defineProperty(object, name, descriptor); else delete object[name];
  }
  document.body.style.overflow = ''; document.documentElement.style.overflow = '';
  delete globalThis.IS_REACT_ACT_ENVIRONMENT;
});

async function render(extra = {}) {
  await act(async () => root.render(<StoryFlipBook mode="quiet" immersive pages={pages}
    pageAudio={sources} storyId="immersive-story" points={10} backHref="/library" {...extra} />));
}
function button(label) { return [...host.querySelectorAll('button')].find(node => node.textContent.trim() === label); }
function startButton() { return host.querySelector('[data-story-start]'); }
function page() { return host.querySelector('[data-story-page]')?.dataset.storyPage; }
function pane() { return host.querySelector('[data-test-reading-pane]'); }
async function begin() { await act(async () => startButton().click()); }
async function finishNarration(audio = host.querySelector('audio'), ranges = [[0, 10]]) {
  await act(async () => {
    Object.defineProperties(audio, { paused: { configurable: true, value: true }, ended: { configurable: true, value: true },
      duration: { configurable: true, value: 10 }, played: { configurable: true, value: {
        length: ranges.length, start: index => ranges[index][0], end: index => ranges[index][1],
      } } });
    audio.currentTime = 10; audio.dispatchEvent(new Event('timeupdate')); audio.dispatchEvent(new Event('ended'));
  });
}

function expectOnlyReadingControls() {
  expect(host.querySelector('[data-story-start]')).toBeNull();
  expect(host.querySelector('summary,details,.sfb-quiet-counter,.sfb-quiet-part,.sfb-progress-dots,.snb')).toBeNull();
  const controls = [...host.querySelectorAll('button,a')];
  expect(controls).toHaveLength(3);
  expect(controls.some(node => /خروج/.test(node.textContent))).toBe(true);
  expect(button('التالي') || button('أنهيت القراءة')).toBeDefined(); expect(button('رجوع')).toBeDefined();
}

describe('immersive story reader', () => {
  it('keeps a white canvas from the start screen into reading and after changing pages', async () => {
    await render();
    const canvas = host.querySelector('[data-story-immersive]');
    expect(getComputedStyle(canvas).backgroundColor).toBe('rgb(255, 255, 255)');
    expect(getComputedStyle(host.querySelector('.sfb-reading-gate')).backgroundColor).toBe('rgb(255, 255, 255)');
    await begin();
    for (const selector of ['[data-story-immersive]', '[data-story-header]', '[data-story-footer]']) {
      expect(getComputedStyle(host.querySelector(selector)).backgroundColor).toBe('rgb(255, 255, 255)');
    }
    await finishNarration();
    await act(async () => button('التالي').click());
    expect(page()).toBe('1');
    expect(getComputedStyle(canvas).backgroundColor).toBe('rgb(255, 255, 255)');
    expectOnlyReadingControls();
  });

  it('unlocks image and word interactions only on narration completion, then locks again for replay and each page',async()=>{
    await render();
    expect(pane().dataset.vocabularyLocked).toBe('true');
    await begin();
    const audio=host.querySelector('audio');
    expect(pane().dataset.vocabularyActive).toBe('true');
    expect(pane().dataset.vocabularyLocked).toBe('true');
    await act(async()=>host.querySelector('.story-page-reading').click());
    expect(audio.paused).toBe(false);
    expect(pane().dataset.vocabularyLocked).toBe('true');
    await act(async()=>host.querySelector('.story-page-reading').click());
    await act(async()=>{audio.currentTime=99;audio.dispatchEvent(new Event('timeupdate'));});
    expect(pane().dataset.vocabularyLocked).toBe('true');
    await finishNarration(audio);
    expect(pane().dataset.vocabularyLocked).toBe('false');
    await act(async()=>host.querySelector('.story-page-reading').click());
    expect(pane().dataset.vocabularyLocked).toBe('true');
    expect(audio.paused).toBe(false);
    await finishNarration(audio);
    expect(pane().dataset.vocabularyLocked).toBe('false');
    await act(async()=>button('التالي').click());
    expect(pane().dataset.vocabularyLocked).toBe('true');
    await act(async()=>button('رجوع').click());
    expect(pane().dataset.vocabularyLocked).toBe('true');
  });

  it('requires explicit reading completion before interaction on pages without a recording',async()=>{
    await render({pages:interactivePages,pageAudio:[]});await begin();
    expect(pane().dataset.vocabularyLocked).toBe('true');
    await act(async()=>button('أنهيت القراءة').click());
    expect(page()).toBe('0');
    expect(pane().dataset.vocabularyLocked).toBe('false');
  });

  it('offers the sound choice when image-word recordings are the only audio and propagates silence',async()=>{
    const imagePage=writeStoryLearning('<img src="/scene.webp"><p>الْكُرَةُ.</p>',{imageVocabulary:{enabled:true,
      items:[{id:'ball',word:'كُرَةٌ',forms:['الكرة'],audioUrl:'/word.mp3'}]}});
    await render({pages:[imagePage],pageAudio:[null]});
    const option=[...host.querySelectorAll('label')].find(label=>label.textContent.includes('قراءة بصوت'));
    expect(option).toBeDefined();
    await act(async()=>option.querySelector('input').click());
    await begin();
    expect(pane().dataset.vocabularySound).toBe('false');
    expect(pane().dataset.vocabularyActive).toBe('true');
    expect(mediaPlay).not.toHaveBeenCalled();
  });

  it('stops word playback before replaying the completed page recording or navigating',async()=>{
    await render();await begin();await finishNarration();harness.wordStop.mockClear();
    await act(async()=>host.querySelector('.story-page-reading').click());
    expect(harness.wordStop).toHaveBeenCalled();
    harness.wordStop.mockClear();
    await act(async()=>button('التالي').click());
    expect(harness.wordStop).toHaveBeenCalled();
  });

  it('waits for the start gesture, then requests native fullscreen and original audio while leaving only three controls', async () => {
    await render();
    expect(host.querySelector('[data-story-immersive]')).not.toBeNull();
    expect(startButton()).not.toBeNull(); expect(requestFullscreen).not.toHaveBeenCalled();
    expect(mediaPlay).not.toHaveBeenCalled();
    const audio = host.querySelector('audio');
    await act(async () => {
      startButton().click();
      // These must happen within the click itself, before a promise/effect.
      expect(requestFullscreen).toHaveBeenCalledWith({ navigationUI: 'hide' });
      expect(mediaPlay).toHaveBeenCalledTimes(1);
    });
    expect(fullscreenElement).toBe(document.documentElement);
    expectOnlyReadingControls();
    expect(host.querySelectorAll('audio')).toHaveLength(1); expect(host.querySelector('audio')).toBe(audio);
    expect(audio.getAttribute('src')).toBe(sources[0]); expect(audio.paused).toBe(false);
  });

  it('plays the matching original recording on manual page changes and ignores a stale automatic-turn preference', async () => {
    localStorage.setItem('aarem-story-autoflip', '1');
    await render(); await begin();
    const audio = host.querySelector('audio');
    await act(async () => audio.dispatchEvent(new Event('ended')));
    expect(page()).toBe('0');
    await act(async () => button('التالي').click());
    expect(page()).toBe('1'); expect(audio.getAttribute('src')).toBe(sources[1]); expect(audio.paused).toBe(false);
    await act(async () => button('رجوع').click());
    expect(page()).toBe('0'); expect(audio.getAttribute('src')).toBe(sources[0]);
    expect(host.querySelector('audio')).toBe(audio); expectOnlyReadingControls();
  });

  it('retains the page, part, audio and clock through rotation and pauses for an explicit native fullscreen exit', async () => {
    harness.partCount = 3;
    await render(); await begin();
    const audio = host.querySelector('audio'), reading = pane();
    act(() => { audio.currentTime = .7; audio.dispatchEvent(new Event('timeupdate')); });
    await act(async () => button('التالي').click());
    expect(page()).toBe('0'); expect(pane().dataset.part).toBe('1'); expect(audio.paused).toBe(true);
    await act(async () => {
      setSize(740, 390); window.dispatchEvent(new Event('resize')); viewport.dispatchEvent(new Event('resize'));
      await new Promise(resolve => setTimeout(resolve, 165));
    });
    expect(pane()).toBe(reading); expect(host.querySelector('audio')).toBe(audio); expect(audio.currentTime).toBe(.7);
    await act(async () => exitFullscreen());
    expect(startButton()).not.toBeNull(); expect(audio.paused).toBe(true);
    expect(page()).toBe('0'); expect(pane().dataset.part).toBe('1');
    await begin();
    expect(host.querySelector('audio')).toBe(audio); expect(audio.currentTime).toBe(.7);
    expect(page()).toBe('0'); expect(pane().dataset.part).toBe('1');
    expect(requestFullscreen).toHaveBeenCalledTimes(2); expect(harness.legacyBook).not.toHaveBeenCalled();
  });

  it('seeks the original recording to each part anchor without changing pages or returning to an earlier part', async () => {
    harness.partCount = 2; harness.anchorStep = 1;
    await render(); await begin();
    const audio = host.querySelector('audio'), reading = pane();
    await act(async () => {
      button('التالي').click();
      audio.dispatchEvent(new Event('seeked')); audio.dispatchEvent(new Event('timeupdate'));
    });
    expect(page()).toBe('0'); expect(pane()).toBe(reading); expect(pane().dataset.part).toBe('1');
    expect(audio.getAttribute('src')).toBe(sources[0]); expect(audio.currentTime).toBe(timings[1].start);
    expect(audio.paused).toBe(false); expect(pane().dataset.activeWord).toBe('1');
    await act(async () => {
      button('رجوع').click();
      audio.dispatchEvent(new Event('seeked')); audio.dispatchEvent(new Event('timeupdate'));
    });
    expect(page()).toBe('0'); expect(pane().dataset.part).toBe('0');
    expect(audio.currentTime).toBe(timings[0].start); expect(audio.paused).toBe(false);
    expect(host.querySelectorAll('audio')).toHaveLength(1); expect(host.querySelector('audio')).toBe(audio);
    expectOnlyReadingControls();
  });

  it('ignores accidental taps during reading and starts only one replay after verified completion', async () => {
    await render(); await begin();
    const audio = host.querySelector('audio'), text = host.querySelector('.story-page-reading');
    const playCount = mediaPlay.mock.calls.length, pauseCount = mediaPause.mock.calls.length;
    await act(async () => {
      audio.currentTime = .7; audio.dispatchEvent(new Event('timeupdate'));
      for (let i = 0; i < 8; i++) text.click();
      for (const key of ['Enter', ' ']) text.dispatchEvent(new KeyboardEvent('keydown', { key, bubbles: true, cancelable: true }));
      host.querySelector('.sfb-page-area-inner').click();
    });
    expect(audio.paused).toBe(false); expect(audio.currentTime).toBe(.7);
    expect(mediaPlay).toHaveBeenCalledTimes(playCount); expect(mediaPause).toHaveBeenCalledTimes(pauseCount);
    expectOnlyReadingControls();
    await finishNarration(audio);
    expect(pane().dataset.vocabularyLocked).toBe('false');
    await act(async () => { for (let i = 0; i < 3; i++) text.click(); });
    expect(mediaPlay).toHaveBeenCalledTimes(playCount + 1);
    expect(audio.currentTime).toBe(0); expect(audio.paused).toBe(false);
    expect(pane().dataset.vocabularyLocked).toBe('true');
    expectOnlyReadingControls();
    const exit = host.querySelector('[data-story-exit]');
    // Route navigation belongs to Next; suppress jsdom's unsupported native
    // anchor navigation while exercising the real exit/audio handler.
    exit.addEventListener('click', event => event.preventDefault(), { once: true });
    await act(async () => exit.click());
    expect(audio.paused).toBe(true); expect(exitFullscreen).toHaveBeenCalled();
  });

  for (const state of ['waiting', 'paused', 'error']) {
    it(`does not use a text tap or keyboard activation to resume or restart ${state} narration`, async () => {
      await render(); await begin();
      const audio = host.querySelector('audio'), text = host.querySelector('.story-page-reading');
      await act(async () => {
        audio.currentTime = .7;
        if (state !== 'waiting') Object.defineProperty(audio, 'paused', { configurable: true, value: true });
        audio.dispatchEvent(new Event(state === 'paused' ? 'pause' : state));
      });
      const playCount = mediaPlay.mock.calls.length, pauseCount = mediaPause.mock.calls.length;
      await act(async () => {
        text.click(); text.click();
        for (const key of ['Enter', ' ']) text.dispatchEvent(new KeyboardEvent('keydown', { key, bubbles: true, cancelable: true }));
      });
      expect(mediaPlay).toHaveBeenCalledTimes(playCount); expect(mediaPause).toHaveBeenCalledTimes(pauseCount);
      expect(audio.currentTime).toBe(.7); expect(audio.paused).toBe(state !== 'waiting');
      expect(pane().dataset.vocabularyLocked).toBe('true'); expectOnlyReadingControls();
    });
  }

  it('does not treat an ended event with skipped speech as permission to replay', async () => {
    await render(); await begin();
    await finishNarration(undefined, [[8, 10]]);
    expect(pane().dataset.vocabularyLocked).toBe('true');
    const playCount = mediaPlay.mock.calls.length;
    await act(async () => host.querySelector('.story-page-reading').click());
    expect(mediaPlay).toHaveBeenCalledTimes(playCount);
    expect(host.querySelector('audio').currentTime).toBe(10);
  });

  for (const key of ['Enter', ' ']) {
    it(`allows ${key === ' ' ? 'Space' : key} to replay the completed page once`, async () => {
      await render(); await begin(); await finishNarration();
      const text = host.querySelector('.story-page-reading'), playCount = mediaPlay.mock.calls.length;
      await act(async () => {
        for (let i = 0; i < 3; i++) text.dispatchEvent(new KeyboardEvent('keydown', { key, bubbles: true, cancelable: true }));
      });
      expect(mediaPlay).toHaveBeenCalledTimes(playCount + 1);
      expect(host.querySelector('audio').currentTime).toBe(0);
      expect(pane().dataset.vocabularyLocked).toBe('true'); expectOnlyReadingControls();
    });
  }

  it('keeps silent reading silent across text taps and page changes when sound is unchecked before starting', async () => {
    await render({pages:interactivePages});
    const checkbox = host.querySelector('input[type="checkbox"]');
    expect(checkbox).not.toBeNull(); expect(checkbox.checked).toBe(true);
    await act(async () => checkbox.click()); await begin();
    expect(mediaPlay).not.toHaveBeenCalled();
    await act(async () => host.querySelector('.story-page-reading').click());
    await act(async () => button('أنهيت القراءة').click());
    expect(page()).toBe('0');
    await act(async () => button('التالي').click());
    expect(page()).toBe('1'); expect(mediaPlay).not.toHaveBeenCalled(); expectOnlyReadingControls();
  });

  it('keeps story navigation usable when native fullscreen is refused', async () => {
    requestFullscreen.mockImplementation(() => Promise.reject(new Error('Fullscreen denied')));
    await render(); await begin();
    expect(fullscreenElement).toBeNull();
    // A refusal is explicit, with a usable fallback instead of pretending the
    // phone's system bars have been hidden or trapping the child at the gate.
    const fallback = button('متابعة دون ملء الشاشة');
    expect(fallback).toBeDefined();
    await act(async () => fallback.click());
    expect(button('التالي')).toBeDefined();
    await act(async () => button('التالي').click());
    expect(page()).toBe('1'); expect(host.querySelectorAll('audio')).toHaveLength(1);
  });

  it('retains measured completion requirements and prevents public or staff point credit', async () => {
    harness.partCount = 3; const complete = vi.fn();
    await render({ pages: [pages[0]], pageAudio: [sources[0]], requireReadProgress: true, onComplete: complete });
    await begin();
    expect(complete).not.toHaveBeenCalled();
    await act(async () => button('التالي').click());
    expect(complete).not.toHaveBeenCalled();
    await act(async () => button('التالي').click());
    expect(complete).not.toHaveBeenCalled();
    await act(async () => button('التالي').click());
    expect(complete).toHaveBeenCalledTimes(1);
    await render({ pages: [pages[0]], pageAudio: [sources[0]], isTeacher: true, onComplete: complete });
    expect(button('التالي').disabled).toBe(true);
    await act(async () => button('التالي').click());
    expect(complete).toHaveBeenCalledTimes(1);
  });
});
