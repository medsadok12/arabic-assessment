// @vitest-environment jsdom
import React, { act } from 'react';
import { createRoot } from 'react-dom/client';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import StoryReader from './StoryReader';

const state = vi.hoisted(() => ({ setReady: null, height: 300, contentHeight: 1000, resize: [], complete: vi.fn() }));
vi.mock('next/link', () => ({ default: ({ href, children, ...props }) => <a href={href} {...props}>{children}</a> }));
vi.mock('../../../../lib/child-fetch', () => ({ childFetch: state.complete }));
vi.mock('../../../../components/StoryFlipBook', () => ({ default: () => <div data-testid="multi-book" /> }));
vi.mock('../../../../components/StoryNarration', () => ({
  useStoryNarration: () => ({ audioElement: null, hasAudio: false, stateOf: () => ({ readAlong: false, activeWord: -1 }), toggle: vi.fn() }),
  PageListenButton: () => <button type="button">استمع</button>,
}));
// Model the renderer's asynchronous transition from safe SSR text to its
// measured reading area. The completion guard must wait for that transition.
vi.mock('../../../../components/StoryReadAlong', async () => {
  const React = await import('react');
  return { default: function PreparedPage({ balanced, html }) {
    const [ready, setReady] = React.useState(false);
    state.setReady = setReady;
    return ready
      ? <div data-balanced={String(balanced)}><div className="story-page-frame" data-story-layout-ready="true"><div className="story-page-reading">{html}</div></div></div>
      : <p data-fallback>النص الاحتياطي قبل تجهيز الصورة</p>;
  } };
});

let host, root;
const story = { id: 'single-story', title: 'قصة قصيرة', content: '<p>أَنا أُحِبُّ الْقِراءَةَ.</p>', page_audio: [], points: 10, level: 1, length: 'قصيرة' };
const render = props => act(async () => root.render(<StoryReader story={story} alreadyRead={false} isTeacher={false} {...props} />));
const prepare = () => act(async () => { state.setReady(true); });
const completionButton = () => host.querySelector('.sr-end-btn');

beforeEach(() => {
  globalThis.IS_REACT_ACT_ENVIRONMENT = true;
  state.height = 300; state.contentHeight = 1000; state.resize = []; state.complete.mockReset();
  vi.spyOn(Element.prototype, 'clientHeight', 'get').mockImplementation(function () { return this.classList?.contains('story-page-reading') ? state.height : 480; });
  vi.spyOn(Element.prototype, 'scrollHeight', 'get').mockImplementation(function () { return this.classList?.contains('story-page-reading') ? state.contentHeight : 480; });
  vi.stubGlobal('ResizeObserver', class {
    constructor(callback) { state.resize.push(callback); }
    observe() {} unobserve() {} disconnect() {}
  });
  host = document.createElement('div'); document.body.append(host); root = createRoot(host);
});
afterEach(() => {
  act(() => root.unmount()); host.remove();
  vi.restoreAllMocks(); vi.unstubAllGlobals();
  delete globalThis.IS_REACT_ACT_ENVIRONMENT;
});

describe('balanced single-page stories', () => {
  it('waits for the prepared reading area and keeps the original 80% reading gate', async () => {
    await render();
    expect(host.querySelector('[data-fallback]')).not.toBeNull();
    expect(completionButton().disabled).toBe(true);
    await prepare();
    expect(host.querySelector('[data-balanced="true"]')).not.toBeNull();
    expect(completionButton().disabled).toBe(true);
    const reading = host.querySelector('.story-page-reading');
    act(() => { reading.scrollTop = 490; reading.dispatchEvent(new Event('scroll')); });
    expect(completionButton().disabled).toBe(true);
    act(() => { reading.scrollTop = 560; reading.dispatchEvent(new Event('scroll')); });
    expect(completionButton().disabled).toBe(false);
    expect(state.complete).not.toHaveBeenCalled();
  });

  it('permits a fully visible short paragraph only after final layout is ready', async () => {
    state.contentHeight = 200;
    await render();
    expect(completionButton().disabled).toBe(true);
    await prepare();
    expect(completionButton().disabled).toBe(false);
  });

  it('rechecks the real reading area when the available space changes', async () => {
    await render(); await prepare();
    expect(completionButton().disabled).toBe(true);
    state.height = 1100;
    act(() => state.resize.forEach(callback => callback()));
    expect(completionButton().disabled).toBe(false);
  });

  it('waits for the replacement content instead of reusing a previous ready layout', async () => {
    state.contentHeight = 200;
    await render(); await prepare();
    expect(completionButton().disabled).toBe(false);
    await render({ story: { ...story, content: '<p>مُحْتَوًى جَديدٌ أَطْوَلُ.</p>' } });
    expect(host.querySelector('[data-fallback]')).not.toBeNull();
    expect(completionButton().disabled).toBe(true);
  });

  it('keeps shared stories read-only', async () => {
    await render({ isPublic: true }); await prepare();
    expect(completionButton()).toBeNull();
    expect(state.complete).not.toHaveBeenCalled();
    expect(host.querySelector('.sr-single-top a').getAttribute('href')).toBe('/');
  });
});
