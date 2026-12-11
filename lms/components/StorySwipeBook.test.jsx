// @vitest-environment jsdom
import React, { act } from 'react';
import { createRoot } from 'react-dom/client';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import StoryFlipBook from './StoryFlipBook';
import { htmlToText } from '../lib/html-text';
import { writeStoryLearning } from '../lib/story-learning';

const harness = vi.hoisted(() => ({ parts: 1, pagers: new Map(), wordPlay: vi.fn(), control: vi.fn(),
  ranges: [], ended: false, pages: [], sources: [] }));
vi.mock('react-pageflip', () => ({ default: () => { throw new Error('Quiet stories remain a single measured page'); } }));
vi.mock('next/navigation', () => ({ useRouter: () => ({ push: vi.fn(), replace: vi.fn(), back: vi.fn() }) }));
vi.mock('../lib/use-story-media-preload', () => ({ useStoryMediaPreload: () => source => source }));

// Only layout is replaced: jsdom cannot measure text columns. Navigation,
// visual readiness, narration coverage and the reading gate are real.
vi.mock('./StoryReadAlong', async () => {
  const React = await import('react');
  return { default: function SwipeReadingPane(props) {
    const onPager = React.useRef(props.onReadingPager); onPager.current = props.onReadingPager;
    const [part, setPart] = React.useState(Math.floor((props.initialReadingAnchor || 0) / 2));
    const partRef = React.useRef(part), partsRef = React.useRef(harness.parts), paneRef = React.useRef(null);
    const locked = !!props.imageVocabularyLocked;
    const lockedRef = React.useRef(locked); lockedRef.current = locked;
    const [pager] = React.useState(() => {
      const move = destination => {
        const next = Math.max(0, Math.min(partsRef.current - 1, destination));
        if (next === partRef.current) return false;
        partRef.current = next; setPart(next); onPager.current?.(api); return true;
      };
      const api = { snapshot: () => ({ part: partRef.current, parts: partsRef.current,
        anchorWord: partRef.current * 2, canNext: partRef.current + 1 < partsRef.current, canPrevious: partRef.current > 0 }),
        next: () => move(partRef.current + 1), previous: () => move(partRef.current - 1) };
      return api;
    });
    React.useEffect(() => {
      harness.pagers.set(props.html, pager); onPager.current?.(pager);
      return () => { harness.pagers.delete(props.html); onPager.current?.(null); };
    }, [props.html, pager]);
    // Real vocabulary prose uses a native click listener. Parent capture must
    // stop this too, not only React bubble handlers.
    React.useEffect(() => {
      const node = paneRef.current;
      const click = event => {
        if (!event.target.closest('[data-story-image-word]') || lockedRef.current) return;
        event.preventDefault(); event.stopPropagation(); harness.wordPlay('word');
      };
      node.addEventListener('click', click); return () => node.removeEventListener('click', click);
    }, []);
    const select = event => { event.preventDefault(); event.stopPropagation(); if (!locked) harness.wordPlay('image'); };
    return <div ref={paneRef} data-swipe-pane data-part={part} data-locked={String(locked)}>
      <div className="story-page-reading" tabIndex={0}>
        <span data-swipe-prose>{htmlToText(props.html)}</span>
        <button type="button" data-story-image-word="ball" disabled={locked}>كُرَةٌ</button>
      </div>
      <div data-swipe-picture>المشهد</div>
      <div data-story-image-lift onClick={select}>
        <button type="button" data-story-lift-hit="ball" disabled={locked}>الكرة في المشهد</button>
      </div>
      <button type="button" data-story-scene-object="tree" disabled={locked} onClick={select}>الشجرة</button>
      <button type="button" data-swipe-control onClick={harness.control}>تحكم مستقل</button>
      <div role="dialog" data-swipe-dialog><button type="button" data-story-scene-object="dialog-tree" onClick={harness.control}>عنصر داخل حوار</button></div>
    </div>;
  } };
});

const texts = ['لَعِبَ سَامِي مَعَ الْقِطَّةِ.', 'عَادَ سَامِي إِلَى الْبَيْتِ.'];
const plainPages = texts.map(text => `<p>${text}</p>`);
const pages = plainPages.map(html => writeStoryLearning(html, { imageVocabulary: { enabled: true,
  items: [{ id: 'ball', word: 'كُرَةٌ', forms: ['الكرة'], audioUrl: '/word-ball.mp3' }] } }));
const sources = ['https://example.test/reading-first.mp3', 'https://example.test/reading-second.mp3'];
const timings = [{ index: 0, start: .2, end: 2.2 }, { index: 1, start: 2.5, end: 4.8 },
  { index: 2, start: 5, end: 7.2 }, { index: 3, start: 7.5, end: 9.8 }];
let host, root, play, onComplete;

beforeEach(() => {
  globalThis.IS_REACT_ACT_ENVIRONMENT = true;
  localStorage.clear(); harness.parts = 1; harness.pagers.clear(); harness.wordPlay.mockClear(); harness.control.mockClear();
  harness.ranges = []; harness.ended = false; harness.pages = pages; harness.sources = sources;
  onComplete = vi.fn();
  vi.stubGlobal('ResizeObserver', class { observe() {} disconnect() {} });
  vi.stubGlobal('requestAnimationFrame', () => 1); vi.stubGlobal('cancelAnimationFrame', () => {});
  vi.stubGlobal('fetch', vi.fn(async url => {
    const page = Number(new URL(url, 'https://example.test').searchParams.get('page'));
    return { ok: true, json: async () => ({ enabled: true, source: harness.sources[page], text: htmlToText(harness.pages[page]), timings }) };
  }));
  vi.spyOn(HTMLMediaElement.prototype, 'duration', 'get').mockReturnValue(10);
  vi.spyOn(HTMLMediaElement.prototype, 'ended', 'get').mockImplementation(() => harness.ended);
  vi.spyOn(HTMLMediaElement.prototype, 'played', 'get').mockImplementation(() => ({ length: harness.ranges.length,
    start: index => harness.ranges[index][0], end: index => harness.ranges[index][1] }));
  const sourceSetter = Object.getOwnPropertyDescriptor(HTMLMediaElement.prototype, 'src').set;
  vi.spyOn(HTMLMediaElement.prototype, 'src', 'set').mockImplementation(function (source) {
    harness.ranges = []; harness.ended = false; this.currentTime = 0; sourceSetter.call(this, source);
  });
  vi.spyOn(HTMLMediaElement.prototype, 'load').mockImplementation(function () { harness.ranges = []; harness.ended = false; this.currentTime = 0; });
  play = vi.spyOn(HTMLMediaElement.prototype, 'play').mockImplementation(function () {
    harness.ended = false; Object.defineProperty(this, 'paused', { configurable: true, value: false });
    this.dispatchEvent(new Event('play')); this.dispatchEvent(new Event('playing')); return Promise.resolve();
  });
  vi.spyOn(HTMLMediaElement.prototype, 'pause').mockImplementation(function () {
    Object.defineProperty(this, 'paused', { configurable: true, value: true }); this.dispatchEvent(new Event('pause'));
  });
  host = document.createElement('div'); document.body.append(host); root = createRoot(host);
});
afterEach(async () => {
  await act(async () => root.unmount()); host.remove(); vi.useRealTimers(); vi.restoreAllMocks(); vi.unstubAllGlobals();
  document.body.style.overflow = ''; document.documentElement.style.overflow = ''; delete globalThis.IS_REACT_ACT_ENVIRONMENT;
});

const pane = () => host.querySelector('[data-swipe-pane]');
const page = () => host.querySelector('[data-story-page]')?.dataset.storyPage;
const area = () => host.querySelector('.sfb-page-area-inner');
const narration = () => host.querySelector('audio[data-story-narration-page]');
const next = () => host.querySelector('[data-story-footer] .sfb-next');
const touch = (x, y = 100, identifier = 7) => ({ clientX: x, clientY: y, identifier });
function dispatchTouch(target, type, touches, changedTouches = touches) {
  const event = new Event(type, { bubbles: true, cancelable: true });
  Object.defineProperties(event, { touches: { value: touches }, targetTouches: { value: touches }, changedTouches: { value: changedTouches } });
  target.dispatchEvent(event); return event;
}
async function swipe(target = area(), from = touch(80), to = touch(280)) {
  await act(async () => { dispatchTouch(target, 'touchstart', [from]); dispatchTouch(target, 'touchmove', [to]); dispatchTouch(target, 'touchend', [], [to]); });
}
async function tap(target, detail = 1) {
  await act(async () => target.dispatchEvent(new MouseEvent('click', { bubbles: true, cancelable: true, detail })));
}
async function render(extra = {}) {
  harness.pages = extra.pages || pages; harness.sources = extra.pageAudio || sources;
  await act(async () => root.render(<StoryFlipBook mode="quiet" immersive pages={harness.pages} pageAudio={harness.sources}
    storyId="swipe-regression" onComplete={onComplete} points={10} backHref="/library" {...extra} />));
}
async function begin() { await act(async () => host.querySelector('[data-story-start]').click()); }
async function complete() {
  await act(async () => {
    const audio = narration(); harness.ranges = [[0, 10]]; audio.currentTime = 9.7; audio.dispatchEvent(new Event('timeupdate'));
    harness.ended = true; Object.defineProperty(audio, 'paused', { configurable: true, value: true });
    audio.currentTime = 10; audio.dispatchEvent(new Event('timeupdate')); audio.dispatchEvent(new Event('ended'));
  });
}
async function ready(extra = {}) { await render(extra); await begin(); if ((extra.pageAudio || sources).length) await complete(); }

describe('horizontal touch navigation in every quiet story page', () => {
  it.each(['[data-swipe-picture]', '[data-swipe-prose]', '[data-story-image-word]', '[data-story-lift-hit]', '[data-story-scene-object]'])
    ('turns right to advance then left to return when the gesture starts on %s, without replacing the shared narration audio', async selector => {
      await ready(); const audio = narration();
      await swipe(host.querySelector(selector)); expect(page()).toBe('1'); expect(narration()).toBe(audio);
      await complete(); await swipe(host.querySelector(selector), touch(280), touch(80)); expect(page()).toBe('0');
      expect(onComplete).not.toHaveBeenCalled();
    });

  it('works for ordinary pages without image vocabulary too', async () => {
    await ready({ pages: plainPages }); await swipe(host.querySelector('[data-swipe-prose]')); expect(page()).toBe('1');
  });

  it('responds to consecutive right/right/left gestures without a timer or click-suppression cooldown', async () => {
    const threePages = [...plainPages, '<p>لَعِبَ بِالْكُرَةِ.</p>'];
    await ready({ pages: threePages, pageAudio: [] }); vi.useFakeTimers();
    await swipe(); expect(page()).toBe('1');
    await swipe(); expect(page()).toBe('2');
    await swipe(area(), touch(280), touch(80)); expect(page()).toBe('1');
    expect(onComplete).not.toHaveBeenCalled(); expect(play).not.toHaveBeenCalled();
  });

  it('keeps normal word/object taps and text replay functional', async () => {
    await ready();
    await tap(host.querySelector('[data-story-image-word]')); expect(harness.wordPlay).toHaveBeenLastCalledWith('word');
    await tap(host.querySelector('[data-story-lift-hit]')); expect(harness.wordPlay).toHaveBeenLastCalledWith('image');
    play.mockClear(); await tap(host.querySelector('[data-swipe-prose]')); expect(play).toHaveBeenCalledTimes(1);
  });

  it('suppresses the compatibility click before native word listeners and React scene handlers', async () => {
    await ready();
    await swipe(host.querySelector('[data-story-image-word]'), touch(280), touch(80)); // boundary, no remount
    await tap(host.querySelector('[data-story-image-word]')); await tap(host.querySelector('[data-story-lift-hit]'));
    expect(harness.wordPlay).not.toHaveBeenCalled(); expect(page()).toBe('0');
    await act(async () => { dispatchTouch(host.querySelector('[data-story-image-word]'), 'touchstart', [touch(260)]);
      dispatchTouch(host.querySelector('[data-story-image-word]'), 'touchend', [], [touch(260)]); });
    await tap(host.querySelector('[data-story-image-word]')); expect(harness.wordPlay).toHaveBeenCalledTimes(1);
  });

  it('preserves keyboard activation after a swipe', async () => {
    await ready(); await swipe(area(), touch(280), touch(80));
    await tap(host.querySelector('[data-story-image-word]'), 0); expect(harness.wordPlay).toHaveBeenCalledWith('word');
  });

  it('expires click suppression so a later pointer click remains usable', async () => {
    await ready(); vi.useFakeTimers(); await swipe(area(), touch(280), touch(80));
    await tap(host.querySelector('[data-story-image-word]')); expect(harness.wordPlay).not.toHaveBeenCalled();
    await act(async () => vi.advanceTimersByTime(701));
    await tap(host.querySelector('[data-story-image-word]')); expect(harness.wordPlay).toHaveBeenCalledTimes(1);
  });

  it.each(['short', 'diagonal', 'vertical-first', 'pinch', 'cancelled', 'changed-identifier'])('ignores %s gestures', async kind => {
    await ready(); const target = area();
    await act(async () => {
      dispatchTouch(target, 'touchstart', [touch(80)]);
      if (kind === 'pinch') dispatchTouch(target, 'touchstart', [touch(80), touch(50, 100, 8)], [touch(50, 100, 8)]);
      if (kind === 'vertical-first') dispatchTouch(target, 'touchmove', [touch(82, 130)]);
      if (kind === 'cancelled') dispatchTouch(target, 'touchcancel', [], [touch(130)]);
      const end = kind === 'short' ? touch(110) : kind === 'diagonal' ? touch(260, 270) : kind === 'changed-identifier' ? touch(280, 100, 9) : touch(280);
      dispatchTouch(target, 'touchmove', [end]); dispatchTouch(target, 'touchend', [], [end]);
    });
    expect(page()).toBe('0'); expect(onComplete).not.toHaveBeenCalled();
  });

  it('leaves real controls outside page gestures and click suppression', async () => {
    await ready(); await swipe(host.querySelector('[data-swipe-control]')); expect(page()).toBe('0');
    await tap(host.querySelector('[data-swipe-control]')); expect(harness.control).toHaveBeenCalledTimes(1);
  });

  it('does not mistake an otherwise allowed story-object button inside a dialog for a page gesture', async () => {
    await ready(); const nestedObject = host.querySelector('[data-swipe-dialog] [data-story-scene-object]');
    await swipe(nestedObject); expect(page()).toBe('0');
    await tap(nestedObject); expect(harness.control).toHaveBeenCalledTimes(1);
  });

  it('ignores gestures behind the start screen and while the visual scene is preparing', async () => {
    await render(); await swipe(); expect(page()).toBe('0'); expect(play).not.toHaveBeenCalled();
    await begin(); await complete();
    await act(async () => pane().setAttribute('data-story-markup-ready', 'false'));
    expect(host.querySelector('[data-story-page]').dataset.storyPageVisual).toBe('loading');
    await swipe(); expect(page()).toBe('0');
  });

  it('discards a gesture from the previous page after button navigation', async () => {
    const threePages = [...plainPages, '<p>لَعِبَ بِالْكُرَةِ.</p>'];
    await render({ pages: threePages, pageAudio: [] }); await begin();
    await act(async () => dispatchTouch(area(), 'touchstart', [touch(80)]));
    await act(async () => next().click()); expect(page()).toBe('1');
    await act(async () => { dispatchTouch(area(), 'touchmove', [touch(280)]); dispatchTouch(area(), 'touchend', [], [touch(280)]); });
    expect(page()).toBe('1'); expect(onComplete).not.toHaveBeenCalled();
  });

  it('discards an in-progress gesture when rotation changes the measured page size', async () => {
    await render({ pages: plainPages, pageAudio: [] }); await begin(); vi.useFakeTimers();
    await act(async () => dispatchTouch(area(), 'touchstart', [touch(80)]));
    const originalWidth = Object.getOwnPropertyDescriptor(window, 'innerWidth');
    try {
      Object.defineProperty(window, 'innerWidth', { configurable: true, value: window.innerWidth + 200 });
      await act(async () => { window.dispatchEvent(new Event('resize')); vi.advanceTimersByTime(150); });
      await act(async () => { dispatchTouch(area(), 'touchmove', [touch(280)]); dispatchTouch(area(), 'touchend', [], [touch(280)]); });
      expect(page()).toBe('0'); expect(onComplete).not.toHaveBeenCalled();
    } finally {
      Object.defineProperty(window, 'innerWidth', originalWidth);
    }
  });

  it('keeps a gesture locked when narration finishes between touchstart and release', async () => {
    await render(); await begin(); const target = area();
    await act(async () => dispatchTouch(target, 'touchstart', [touch(80)]));
    await complete(); expect(pane().dataset.locked).toBe('false');
    await act(async () => { dispatchTouch(target, 'touchmove', [touch(280)]); dispatchTouch(target, 'touchend', [], [touch(280)]); });
    expect(page()).toBe('0');
    play.mockClear(); await tap(host.querySelector('[data-swipe-prose]')); expect(play).not.toHaveBeenCalled();
    await swipe(); expect(page()).toBe('1');
    await swipe(); expect(page()).toBe('1'); expect(pane().dataset.locked).toBe('true');
  });

  it('uses multipart/manual-confirmation flow before changing a silent page', async () => {
    harness.parts = 2; await render({ pageAudio: [] }); await begin();
    await swipe(); expect(page()).toBe('0'); expect(pane().dataset.part).toBe('1'); expect(pane().dataset.locked).toBe('true');
    expect(next().textContent.trim()).toBe('أنهيت القراءة');
    await swipe(); expect(page()).toBe('0'); expect(pane().dataset.locked).toBe('false');
    await swipe(area(), touch(280), touch(80)); expect(page()).toBe('0'); expect(pane().dataset.part).toBe('0');
    await swipe(); expect(pane().dataset.part).toBe('1');
    await swipe(); expect(page()).toBe('1'); expect(pane().dataset.locked).toBe('true'); expect(play).not.toHaveBeenCalled();
  });

  it('does not skip an open vocabulary popup or complete the story from a swipe', async () => {
    const popup = plainPages.map(html => writeStoryLearning(html, { vocabulary: { enabled: true, word: 'كُرَةٌ', audioEnabled: false, imageEnabled: false } }));
    await ready({ pages: popup }); expect(host.querySelector('[data-story-vocabulary][open]')).not.toBeNull();
    await swipe(); expect(page()).toBe('0'); expect(host.querySelector('[data-story-vocabulary][open]')).not.toBeNull();
    await act(async () => host.querySelector('[data-story-vocabulary] .story-vocabulary-actions button:last-child').click());
    expect(page()).toBe('1'); await complete();
    await act(async () => host.querySelector('[data-story-vocabulary] .story-vocabulary-close').click());
    await swipe(); expect(page()).toBe('1'); expect(onComplete).not.toHaveBeenCalled();
  });

  it('keeps first/last bounds and never awards completion from repeated swipes', async () => {
    await ready(); await swipe(area(), touch(280), touch(80)); expect(page()).toBe('0');
    await swipe(); expect(page()).toBe('1'); await complete();
    await swipe(); await swipe(); expect(page()).toBe('1'); expect(onComplete).not.toHaveBeenCalled();
  });
});
