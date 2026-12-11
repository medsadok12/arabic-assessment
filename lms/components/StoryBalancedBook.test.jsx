// @vitest-environment jsdom
import React, { act } from 'react';
import { createRoot } from 'react-dom/client';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import StoryFlipBook from './StoryFlipBook';
import { htmlToText } from '../lib/html-text';

// Keep the real book, sanitized content and narration. Replace only the page
// turning mechanism: jsdom does not have the geometry/animation frames it needs.
vi.mock('react-pageflip', async () => {
  const React = await import('react');
  return { default: React.forwardRef(function TestPageEngine(props, ref) {
    const [index, setIndex] = React.useState(props.startPage || 0);
    const current = React.useRef(index);
    React.useEffect(() => {
      current.current = props.startPage || 0;
      setIndex(current.current);
    }, [props.startPage]);
    React.useImperativeHandle(ref, () => ({ pageFlip: () => {
      const turn = direction => {
        const step = props.usePortrait ? 1 : 2;
        current.current = Math.max(0, Math.min(React.Children.count(props.children) - 1, current.current + direction * step));
        setIndex(current.current);
        props.onFlip?.({ data: current.current });
        props.onChangeState?.({ data: 'read' });
      };
      return { flipNext: () => turn(1), flipPrev: () => turn(-1), getCurrentPageIndex: () => current.current };
    } }));
    return <div data-test-page-engine data-engine-page={index} data-engine-height={props.height}
      data-engine-min-height={props.minHeight} data-engine-max-height={props.maxHeight}
      data-engine-start={props.startPage}>{props.children}</div>;
  }) };
});

const source = 'https://example.test/original-recording.mp3';
const image = 'https://example.test/original-illustration.webp';
const pages = [
  `<div data-sp-layout="img-top" style="height:100%;display:flex;flex-direction:column"><img src="${image}" alt="الصورة الأصلية" style="width:100%;max-height:46%;object-fit:cover"><div class="sp-text"><p>أَنا أَعيشُ مَعَ عائِلَتي.</p></div></div>`,
  '<p>أَنا أُحِبُّ عائِلَتي كَثيرًا.</p>',
];
const timings = [{ index: 0, start: .2, end: .45 }, { index: 1, start: .5, end: .9 },
  { index: 2, start: 1, end: 1.3 }, { index: 3, start: 1.5, end: 1.9 }];
let root, host, viewport, resizeObservers, frames, frameId;

function size(width, height) {
  Object.defineProperty(window, 'innerWidth', { configurable: true, value: width });
  Object.defineProperty(window, 'innerHeight', { configurable: true, value: height });
  viewport.width = width; viewport.height = height;
}

beforeEach(() => {
  globalThis.IS_REACT_ACT_ENVIRONMENT = true;
  viewport = new EventTarget();
  viewport.offsetTop = 0; viewport.offsetLeft = 0; viewport.scale = 1;
  Object.defineProperty(window, 'visualViewport', { configurable: true, value: viewport });
  size(320, 640);
  localStorage.clear(); resizeObservers = []; frames = new Map(); frameId = 0;
  const raf = callback => { frames.set(++frameId, callback); return frameId; };
  const caf = id => frames.delete(id);
  vi.stubGlobal('requestAnimationFrame', raf); vi.stubGlobal('cancelAnimationFrame', caf);
  window.requestAnimationFrame = raf; window.cancelAnimationFrame = caf;
  vi.stubGlobal('ResizeObserver', class {
    constructor(callback) { this.callback = callback; this.targets = new Set(); resizeObservers.push(this); }
    observe(target) { this.targets.add(target); }
    unobserve(target) { this.targets.delete(target); }
    disconnect() { this.targets.clear(); }
  });
  vi.stubGlobal('fetch', vi.fn(async url => {
    const page = Number(new URL(url, 'https://example.test').searchParams.get('page'));
    return { ok: true, json: async () => ({ enabled: true, source, text: htmlToText(pages[page] || pages[0]), timings }) };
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
  delete globalThis.IS_REACT_ACT_ENVIRONMENT;
});

async function render(extra = {}) {
  await act(async () => root.render(<StoryFlipBook mode="fullscreen" pages={pages}
    pageAudio={[source, source]} storyId="balanced-story" points={10} {...extra} />));
}

function button(text) { return [...host.querySelectorAll('button')].find(b => b.textContent.includes(text)); }
function engine() { return host.querySelector('[data-test-page-engine]'); }
function touch(target, type, x, y) {
  const event = new Event(type, { bubbles: true, cancelable: true });
  const finger = { identifier:1, clientX:x, clientY:y };
  Object.defineProperties(event, {
    touches:{ value:type === 'touchend' ? [] : [finger] },
    changedTouches:{ value:[finger] },
  });
  target.dispatchEvent(event);
  return event;
}

describe('balanced story book integration', () => {
  it('reserves separate header, page and footer regions on a narrow phone', async () => {
    await render();
    const header = host.querySelector('[data-story-header]');
    const area = host.querySelector('[data-story-page-area]');
    const footer = host.querySelector('[data-story-footer]');
    expect(header).not.toBeNull(); expect(area).not.toBeNull(); expect(footer).not.toBeNull();
    expect(area.contains(header)).toBe(false); expect(area.contains(footer)).toBe(false);
    expect(header.compareDocumentPosition(area) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
    expect(area.compareDocumentPosition(footer) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
    expect(header.querySelector('a')?.textContent).toContain('المكتبة');
    expect(header.querySelector('.snb-auto')).not.toBeNull();
    expect(host.querySelectorAll('audio')).toHaveLength(1);
    expect(Number(engine().dataset.engineHeight)).toBeGreaterThan(0);
    expect(Number(engine().dataset.engineHeight)).toBeLessThan(640 - 100);
  });

  it('keeps a usable page inside a short landscape viewport', async () => {
    size(640, 320);
    await render();
    const height = Number(engine().dataset.engineHeight);
    expect(height).toBeGreaterThan(0);
    expect(height).toBeLessThan(320 - 100);
    expect(Number(engine().dataset.engineMinHeight)).toBeLessThanOrEqual(height);
    expect(Number(engine().dataset.engineMaxHeight)).toBeGreaterThanOrEqual(height);
  });

  it('accounts for browser chrome and retains the selected page through a viewport resize', async () => {
    viewport.height = 550;
    await render();
    expect(Number(engine().dataset.engineHeight)).toBeLessThan(550 - 100);
    const audio = host.querySelector('audio');
    act(() => button('التالي').click());
    expect(engine().dataset.enginePage).toBe('1');
    await act(async () => {
      size(640, 320);
      window.dispatchEvent(new Event('resize'));
      await new Promise(resolve => setTimeout(resolve, 165));
    });
    expect(engine().dataset.enginePage).toBe('1');
    expect(engine().dataset.engineStart).toBe('1');
    expect(Number(engine().dataset.engineHeight)).toBeLessThan(320 - 100);
    expect(host.querySelector('audio')).toBe(audio);
  });

  it('does not turn pages when the child taps, scrolls vertically or uses arrows in the reading region', async () => {
    await render();
    const reading = host.querySelector('.story-page-reading');
    expect(reading).not.toBeNull();
    act(() => reading.dispatchEvent(new MouseEvent('click', { bubbles: true, clientX: 2 })));
    act(() => { touch(reading, 'touchstart', 290, 150); touch(reading, 'touchend', 285, 310); });
    act(() => reading.dispatchEvent(new KeyboardEvent('keydown', { bubbles: true, key: 'ArrowDown' })));
    expect(engine().dataset.enginePage).toBe('0');
    expect(button('رجوع').disabled).toBe(true);
  });

  it('uses only a deliberate horizontal swipe to turn a page outside the reading region', async () => {
    await render({pageAudio:[]});
    const area = host.querySelector('.sfb-page-area-inner');
    act(() => { touch(area, 'touchstart', 290, 100); touch(area, 'touchend', 230, 300); });
    expect(engine().dataset.enginePage).toBe('0');
    act(() => { touch(area, 'touchstart', 290, 100); touch(area, 'touchend', 40, 106); });
    expect(engine().dataset.enginePage).toBe('1');
  });

  it('also turns from a deliberate swipe over the reading text', async () => {
    await render({pageAudio:[]});
    const reading = host.querySelector('.story-page-reading');
    act(() => { touch(reading, 'touchstart', 290, 150); touch(reading, 'touchend', 20, 154); });
    expect(engine().dataset.enginePage).toBe('1');
  });

  it('retains the original audio and word indices, then stops the old page on navigation', async () => {
    await render();
    const audio = host.querySelector('audio');
    const original = host.querySelector(`img[src="${image}"]`);
    expect(original?.getAttribute('alt')).toBe('الصورة الأصلية');
    const listen = host.querySelector('[aria-label="استمع إلى الصفحة 1"]');
    await act(async () => listen.click());
    act(() => { audio.currentTime = .7; audio.dispatchEvent(new Event('timeupdate')); });
    expect(host.querySelectorAll('.story-read-current')).toHaveLength(1);
    expect(host.querySelector('.story-read-current')?.textContent).toBe('أَعيشُ');
    expect(audio.getAttribute('src')).toBe(source);
    act(() => button('التالي').click());
    expect(engine().dataset.enginePage).toBe('1');
    expect(audio.paused).toBe(true);
    expect(host.querySelectorAll('audio')).toHaveLength(1);
    expect(host.querySelector('audio')).toBe(audio);
    expect(host.querySelectorAll('.story-read-current')).toHaveLength(0);
  });

  it('keeps completion behind the final page and respects read-only stories', async () => {
    const complete = vi.fn();
    await render({ onComplete: complete });
    expect(button('انتهيت')).toBeUndefined();
    act(() => button('التالي').click());
    act(() => button('انتهيت').click());
    expect(complete).toHaveBeenCalledTimes(1);
    await render({ isTeacher: true, onComplete: complete });
    expect(button('انتهيت')).toBeUndefined();
    expect(button('التالي').disabled).toBe(true);
  });

  it('preserves two-page desktop navigation and exposes completion on the final spread', async () => {
    size(1024, 900);
    const complete = vi.fn();
    await render({ mode: 'spread', pages: [...pages, ...pages], pageAudio: [source, source, source, source], onComplete: complete });
    expect(host.querySelectorAll('audio')).toHaveLength(1);
    expect(button('انتهيت')).toBeUndefined();
    expect(Number(engine().dataset.engineHeight)).toBeGreaterThan(0);
    act(() => button('التالي').click());
    expect(engine().dataset.enginePage).toBe('2');
    act(() => button('انتهيت').click());
    expect(complete).toHaveBeenCalledTimes(1);
    expect(host.textContent).not.toMatch(/[\u0660-\u0669\u06f0-\u06f9]/);
  });
});
