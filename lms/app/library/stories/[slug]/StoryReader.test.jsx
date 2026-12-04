// @vitest-environment jsdom
import React, { act } from 'react';
import { createRoot } from 'react-dom/client';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import StoryReader from './StoryReader';

const state = vi.hoisted(() => ({ props: null, mounts: 0, unmounts: 0, complete: vi.fn(), parentNarration: vi.fn() }));
vi.mock('../../../../lib/child-fetch', () => ({ childFetch: state.complete }));
vi.mock('../../../../components/StoryNarration', () => ({
  useStoryNarration: state.parentNarration,
  PageListenButton: () => null,
}));
vi.mock('../../../../components/StoryFlipBook', async () => {
  const React = await import('react');
  return { default: function QuietBook(props) {
    const [page, setPage] = React.useState(0);
    state.props = props;
    React.useEffect(() => { state.mounts++; return () => { state.unmounts++; }; }, []);
    return <div data-quiet-shell={props.mode}>
      {props.pageAudio.some(Boolean) && <audio data-original-audio src={props.pageAudio[page] || undefined} />}
      <span data-current-page>{page}</span>
      <a href={props.backHref}>{props.backLabel}</a>
      <button type="button" data-next onClick={() => setPage(value => Math.min(props.pages.length - 1, value + 1))}>التالي</button>
      <button type="button" data-complete disabled={props.loading || props.read || props.isTeacher} onClick={props.onComplete}>إنهاء</button>
    </div>;
  } };
});

let host, root;
const firstHtml = '<p>أَنا أُحِبُّ الْقِراءَةَ.</p>';
const secondHtml = '<p>أَقْرَأُ قِصَّةً جَميلَةً.</p>';
const firstAudio = 'https://example.test/original-page-one.mp3';
const secondAudio = 'https://example.test/original-page-two.mp3';
const single = { id: 'single-story', title: 'قصة قصيرة', content: firstHtml, page_audio: [firstAudio], points: 10 };
const multi = { ...single, id: 'multi-story', content: `${firstHtml}\n<!-- PAGE -->\n${secondHtml}`, page_audio: [firstAudio, secondAudio] };
const render = props => act(async () => root.render(<StoryReader story={single} alreadyRead={false} isTeacher={false} {...props} />));

beforeEach(() => {
  globalThis.IS_REACT_ACT_ENVIRONMENT = true;
  state.props = null; state.mounts = 0; state.unmounts = 0;
  state.complete.mockReset(); state.parentNarration.mockReset();
  vi.useFakeTimers({ toFake: ['setTimeout', 'clearTimeout'] });
  host = document.createElement('div'); document.body.append(host); root = createRoot(host);
});
afterEach(() => {
  act(() => root.unmount()); host.remove();
  vi.clearAllTimers(); vi.useRealTimers(); vi.restoreAllMocks();
  delete globalThis.IS_REACT_ACT_ENVIRONMENT;
});

describe('quiet story reader', () => {
  it.each([
    ['single unread story', single, false, false, false, true],
    ['multiple pages', multi, false, false, false, false],
    ['already read story', single, true, false, false, false],
    ['teacher preview', single, false, true, false, false],
    ['public share', single, false, false, true, false],
  ])('uses the same quiet shell for %s', async (_name, story, alreadyRead, isTeacher, isPublic, requireReadProgress) => {
    await render({ story, alreadyRead, isTeacher, isPublic, shareToken: isPublic ? 'public-token' : undefined });
    expect(host.querySelectorAll('[data-quiet-shell="quiet"]')).toHaveLength(1);
    expect(state.props.requireReadProgress).toBe(requireReadProgress);
    expect(state.props.isTeacher).toBe(isTeacher || isPublic);
    expect(state.props.title).toBe(story.title);
    expect(state.props.immersive).toBe(true);
    expect(state.props.storyId).toBe(story.id);
    expect(state.props.shareToken).toBe(isPublic ? 'public-token' : undefined);
    expect(state.props.pageAudio).toEqual(story.page_audio);
    expect(host.querySelectorAll('audio')).toHaveLength(1);
    expect(state.parentNarration).not.toHaveBeenCalled();
    expect(host.querySelector('.sr-header')).toBeNull();
    expect(state.props.backHref).toBe(isPublic ? '/' : '/library');
  });

  it('preserves its page, audio node and shell when the phone rotates', async () => {
    Object.defineProperty(window, 'innerWidth', { configurable: true, value: 390 });
    Object.defineProperty(window, 'innerHeight', { configurable: true, value: 844 });
    await render({ story: multi });
    const shell = host.querySelector('[data-quiet-shell]');
    const audio = host.querySelector('audio');
    const pages = state.props.pages;
    const pageAudio = state.props.pageAudio;
    expect(pages).toEqual([firstHtml, secondHtml]);
    act(() => host.querySelector('[data-next]').click());
    expect(host.querySelector('[data-current-page]').textContent).toBe('1');
    Object.defineProperty(window, 'innerWidth', { configurable: true, value: 844 });
    Object.defineProperty(window, 'innerHeight', { configurable: true, value: 390 });
    act(() => window.dispatchEvent(new Event('resize')));
    await render({ story: multi });
    expect(host.querySelector('[data-quiet-shell]')).toBe(shell);
    expect(host.querySelector('audio')).toBe(audio);
    expect(host.querySelector('[data-current-page]').textContent).toBe('1');
    expect(state.props.pages).toBe(pages);
    expect(state.props.pageAudio).toBe(pageAudio);
    expect(state.props.mode).toBe('quiet');
    expect(state.mounts).toBe(1);
    expect(state.unmounts).toBe(0);
  });

  it('keeps the existing student completion endpoint and earned celebration', async () => {
    state.complete.mockResolvedValue({ json: async () => ({ success: true, earned: 12 }) });
    await render();
    await act(async () => { await state.props.onComplete(); });
    expect(state.complete).toHaveBeenCalledExactlyOnceWith('/api/stories/single-story/complete', { method: 'POST' });
    expect(state.props.read).toBe(true);
    expect(state.props.loading).toBe(false);
    expect(host.textContent).toContain('+12 نقطة');
    await act(async () => { await state.props.onComplete(); });
    expect(state.complete).toHaveBeenCalledTimes(1);
  });

  it.each([{ isPublic: true }, { isTeacher: true }])('never credits reading-only stories: %o', async props => {
    await render(props);
    await act(async () => { await state.props.onComplete(); });
    expect(state.complete).not.toHaveBeenCalled();
    expect(host.textContent).not.toContain('أحسنت! أنهيت القصة');
  });

  it('preserves skipped completion without replaying the reward celebration', async () => {
    state.complete.mockResolvedValue({ json: async () => ({ skipped: true }) });
    await render();
    await act(async () => { await state.props.onComplete(); });
    expect(state.props.read).toBe(true);
    expect(host.textContent).not.toContain('أحسنت! أنهيت القصة');
  });
});
