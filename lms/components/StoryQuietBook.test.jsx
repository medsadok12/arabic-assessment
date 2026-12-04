// @vitest-environment jsdom
import React, { act } from 'react';
import { createRoot } from 'react-dom/client';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import StoryFlipBook from './StoryFlipBook';
import { htmlToText } from '../lib/html-text';

const pagerHarness = vi.hoisted(() => ({ instances: new Map(), partCount: 3, holdReady: false, mounts: 0,
  legacyBook: vi.fn(() => { throw new Error('The quiet reader must keep one page in every orientation'); }) }));

vi.mock('react-pageflip', () => ({ default: pagerHarness.legacyBook }));

// Geometry-based part measurement has its own real-DOM tests. Supply measured
// controllers here so the book's parts/page/audio lifecycle can be deterministic.
vi.mock('./StoryReadAlong', async () => {
  const React = await import('react');
  return { default: function MeasuredReadingPane(props) {
    const callback = React.useRef(props.onReadingPager);
    callback.current = props.onReadingPager;
    const [instance] = React.useState(() => ++pagerHarness.mounts);
    const [part, setPart] = React.useState(Math.min(pagerHarness.partCount - 1, Math.floor((props.initialReadingAnchor || 0) / 10)));
    const partRef = React.useRef(part);
    const partsRef = React.useRef(pagerHarness.partCount);
    const [controller] = React.useState(() => {
      let api;
      const publish = () => { setPart(partRef.current); callback.current?.(api); };
      api = {
        snapshot: () => ({ part: partRef.current, parts: partsRef.current, anchorWord: partRef.current * 10,
          canNext: partRef.current < partsRef.current - 1, canPrevious: partRef.current > 0 }),
        next: () => { if (partRef.current >= partsRef.current - 1) return false; partRef.current++; publish(); return true; },
        previous: () => { if (partRef.current <= 0) return false; partRef.current--; publish(); return true; },
        publish,
      };
      return api;
    });
    React.useEffect(() => {
      pagerHarness.instances.set(props.html, { controller, publish: controller.publish, instance, initialAnchor: props.initialReadingAnchor });
      if (!pagerHarness.holdReady) callback.current?.(controller);
      return () => { callback.current?.(null); pagerHarness.instances.delete(props.html); };
    }, [props.html, controller, instance]);
    return <div className={props.className} style={props.style} data-test-reading-pane data-part={part}
      data-instance={instance} data-active-word={props.activeWord} data-initial-anchor={props.initialReadingAnchor ?? ''}>
      <div className="story-page-reading" tabIndex={0}>{htmlToText(props.html)}</div>
    </div>;
  } };
});

const pages = ['<p>أَنا أَعيشُ مَعَ عائِلَتي.</p>', '<p>أَنا أُحِبُّ عائِلَتي كَثيرًا.</p>'];
const sources = ['https://example.test/original-first.mp3', 'https://example.test/original-second.mp3'];
const timings = [{ index: 0, start: .2, end: .45 }, { index: 1, start: .5, end: .9 },
  { index: 2, start: 1, end: 1.3 }, { index: 3, start: 1.5, end: 1.9 }];
let root, host, viewport, frames, frameId;

function setViewport(width, height) {
  Object.defineProperty(window, 'innerWidth', { configurable: true, value: width });
  Object.defineProperty(window, 'innerHeight', { configurable: true, value: height });
  viewport.width = width; viewport.height = height;
}

beforeEach(() => {
  globalThis.IS_REACT_ACT_ENVIRONMENT = true;
  localStorage.clear(); pagerHarness.instances.clear(); pagerHarness.partCount = 3;
  pagerHarness.holdReady = false; pagerHarness.mounts = 0; pagerHarness.legacyBook.mockClear();
  viewport = new EventTarget(); viewport.scale = 1; viewport.offsetTop = 0; viewport.offsetLeft = 0;
  Object.defineProperty(window, 'visualViewport', { configurable: true, value: viewport });
  setViewport(390, 740);
  frames = new Map(); frameId = 0;
  const raf = callback => { frames.set(++frameId, callback); return frameId; };
  vi.stubGlobal('requestAnimationFrame', raf); vi.stubGlobal('cancelAnimationFrame', id => frames.delete(id));
  window.requestAnimationFrame = raf; window.cancelAnimationFrame = id => frames.delete(id);
  vi.stubGlobal('ResizeObserver', class { observe() {} unobserve() {} disconnect() {} });
  vi.stubGlobal('fetch', vi.fn(async url => {
    const page = Number(new URL(url, 'https://example.test').searchParams.get('page'));
    return { ok: true, json: async () => ({ enabled: true, source: sources[page], text: htmlToText(pages[page]), timings }) };
  }));
  vi.spyOn(HTMLMediaElement.prototype, 'play').mockImplementation(function () {
    Object.defineProperty(this, 'paused', { configurable: true, value: false });
    this.dispatchEvent(new Event('play')); this.dispatchEvent(new Event('playing'));
    return Promise.resolve();
  });
  vi.spyOn(HTMLMediaElement.prototype, 'pause').mockImplementation(function () {
    Object.defineProperty(this, 'paused', { configurable: true, value: true });
    this.dispatchEvent(new Event('pause'));
  });
  host = document.createElement('div'); document.body.append(host); root = createRoot(host);
});

afterEach(() => {
  act(() => root.unmount()); host.remove();
  vi.restoreAllMocks(); vi.unstubAllGlobals();
  document.body.style.overflow = ''; document.documentElement.style.overflow = '';
  delete globalThis.IS_REACT_ACT_ENVIRONMENT;
});

async function render(extra = {}) {
  await act(async () => root.render(<StoryFlipBook mode="quiet" pages={pages}
    pageAudio={sources} storyId="quiet-story" points={10} backHref="/library" {...extra} />));
}
function namedButton(text) { return [...host.querySelectorAll('button')].find(button => button.textContent.includes(text)); }
function finishButton() { return [...host.querySelectorAll('button')].find(button => /أنهيت|انتهيت/.test(button.textContent)); }
function page() { return host.querySelector('[data-story-page]')?.dataset.storyPage; }
function pane() { return host.querySelector('[data-test-reading-pane]'); }
function controller(html = pages[0]) { return pagerHarness.instances.get(html)?.controller; }

describe('quiet story book lifecycle', () => {
  it('opens with one page and minimal controls, keeps options in the menu, and restores page scrolling on exit', async () => {
    document.body.style.overflow = 'auto';
    await render();
    expect(host.querySelector('[data-story-quiet]')).not.toBeNull();
    expect(host.querySelectorAll('[data-story-page]')).toHaveLength(1);
    expect(host.querySelectorAll('audio')).toHaveLength(1);
    expect(host.querySelector('.sfb-progress-dots')).toBeNull();
    // The quiet page does not need the flip engine's counter-mirror. CSS
    // selector specificity/actual paint are checked in the browser, not jsdom.
    expect(host.querySelector('.sfb-quiet-sheet').style.transform).toBe('');
    expect(document.body.style.overflow).toBe('hidden');
    const header = host.querySelector('[data-story-header]');
    const headerExit = header.querySelector('.sfb-back-link');
    if (headerExit) expect(headerExit.closest('details')).not.toBeNull();
    const menuButton = header.querySelector('summary,button');
    act(() => menuButton.click());
    const options = host.querySelector('[data-story-options]');
    expect(options).not.toBeNull();
    expect(options.querySelector('a')?.getAttribute('href')).toBe('/library');
    act(() => options.querySelector('.snb-auto').click());
    expect(localStorage.getItem('aarem-story-autoflip')).toBe('1');
    await act(async () => root.render(null));
    expect(document.body.style.overflow).toBe('auto');
  });

  it('uses reading parts before original pages and restores a page anchor when going back', async () => {
    await render();
    expect(page()).toBe('0'); expect(pane().dataset.part).toBe('0');
    act(() => namedButton('التالي').click());
    expect(page()).toBe('0'); expect(pane().dataset.part).toBe('1');
    act(() => namedButton('التالي').click());
    expect(page()).toBe('0'); expect(pane().dataset.part).toBe('2');
    act(() => namedButton('التالي').click());
    expect(page()).toBe('1'); expect(pane().dataset.part).toBe('0');
    act(() => namedButton('رجوع').click());
    expect(page()).toBe('0'); expect(pane().dataset.part).toBe('2');
    expect(pane().dataset.initialAnchor).toBe('20');
  });

  it('keeps the same page, part, audio element and playback clock when rotated', async () => {
    await render();
    act(() => namedButton('التالي').click());
    const reading = pane(), audio = host.querySelector('audio');
    await act(async () => host.querySelector('[aria-label="استمع إلى الصفحة 1"]').click());
    act(() => { audio.currentTime = .7; audio.dispatchEvent(new Event('timeupdate')); });
    await act(async () => {
      setViewport(740, 390);
      window.dispatchEvent(new Event('resize')); viewport.dispatchEvent(new Event('resize'));
      await new Promise(resolve => setTimeout(resolve, 165));
    });
    expect(page()).toBe('0'); expect(pane()).toBe(reading); expect(pane().dataset.part).toBe('1');
    expect(host.querySelector('audio')).toBe(audio); expect(audio.currentTime).toBe(.7);
    expect(audio.getAttribute('src')).toBe(sources[0]); expect(audio.paused).toBe(false);
    expect(pagerHarness.legacyBook).not.toHaveBeenCalled();
  });

  it('pauses the original recording for a manual part change without replacing it', async () => {
    await render();
    const audio = host.querySelector('audio');
    await act(async () => host.querySelector('[aria-label="استمع إلى الصفحة 1"]').click());
    act(() => { audio.currentTime = .7; audio.dispatchEvent(new Event('timeupdate')); });
    act(() => namedButton('التالي').click());
    expect(page()).toBe('0'); expect(pane().dataset.part).toBe('1');
    expect(audio.paused).toBe(true); expect(audio.currentTime).toBe(.7);
    expect(host.querySelector('audio')).toBe(audio); expect(audio.getAttribute('src')).toBe(sources[0]);
  });

  it('advances to the next original page after full narration even if that page has measured parts', async () => {
    localStorage.setItem('aarem-story-autoflip', '1');
    await render();
    const audio = host.querySelector('audio');
    await act(async () => host.querySelector('[aria-label="استمع إلى الصفحة 1"]').click());
    expect(pane().dataset.part).toBe('0');
    await act(async () => audio.dispatchEvent(new Event('ended')));
    expect(page()).toBe('1'); expect(pane().dataset.part).toBe('0');
    expect(host.querySelector('audio')).toBe(audio); expect(audio.getAttribute('src')).toBe(sources[1]);
    expect(audio.paused).toBe(false);
  });

  it('uses focused reading keys for parts and leaves inputs and menu controls alone', async () => {
    await render();
    const reading = host.querySelector('.story-page-reading');
    act(() => reading.dispatchEvent(new KeyboardEvent('keydown', { bubbles: true, key: 'ArrowDown' })));
    expect(page()).toBe('0'); expect(pane().dataset.part).toBe('1');
    act(() => reading.dispatchEvent(new KeyboardEvent('keydown', { bubbles: true, key: 'ArrowLeft' })));
    expect(page()).toBe('0'); expect(pane().dataset.part).toBe('2');
    const input = document.createElement('input'); reading.append(input);
    act(() => input.dispatchEvent(new KeyboardEvent('keydown', { bubbles: true, key: 'ArrowLeft' })));
    const menu = host.querySelector('summary');
    if (menu) act(() => menu.dispatchEvent(new KeyboardEvent('keydown', { bubbles: true, key: 'ArrowLeft' })));
    expect(page()).toBe('0'); expect(pane().dataset.part).toBe('2');
  });

  it('does not allow student completion before the pager is ready and the reading parts have been reached', async () => {
    pagerHarness.holdReady = true; pagerHarness.partCount = 5;
    const complete = vi.fn();
    await render({ pages: [pages[0]], pageAudio: [sources[0]], requireReadProgress: true, onComplete: complete });
    const premature = finishButton();
    expect(!premature || premature.disabled).toBe(true);
    expect(complete).not.toHaveBeenCalled();
    act(() => controller().publish());
    const firstPartCompletion = finishButton();
    expect(!firstPartCompletion || firstPartCompletion.disabled).toBe(true);
    for (let i = 0; i < 4; i++) act(() => namedButton('التالي').click());
    expect(pane().dataset.part).toBe('4');
    const finish = finishButton();
    expect(finish).toBeDefined(); expect(finish.disabled).toBe(false);
    act(() => finish.click());
    expect(complete).toHaveBeenCalledTimes(1);
  });

  it('never exposes point completion for a teacher or public read-only story', async () => {
    pagerHarness.partCount = 1;
    const complete = vi.fn();
    await render({ pages: [pages[0]], pageAudio: [sources[0]], isTeacher: true, onComplete: complete });
    expect(finishButton()).toBeUndefined();
    expect(namedButton('التالي')?.disabled).toBe(true);
    expect(complete).not.toHaveBeenCalled();
  });
});
