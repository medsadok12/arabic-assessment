// @vitest-environment jsdom
import React, { act } from 'react';
import { createRoot } from 'react-dom/client';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import StoryFlipBook from './StoryFlipBook';
import StoryReadAlong from './StoryReadAlong';

let root, host, frames, nextFrame;
const html = '<p>أَنا أَعيشُ مَعَ عائِلَتي.</p>';
const source = 'https://example.test/original-story.mp3';
const timings = [
  { index: 0, start: 0.2, end: 0.45 }, { index: 1, start: 0.5, end: 0.9 },
  { index: 2, start: 1, end: 1.3 }, { index: 3, start: 1.5, end: 1.9 },
];

beforeEach(() => {
  globalThis.IS_REACT_ACT_ENVIRONMENT = true;
  localStorage.clear(); frames = new Map(); nextFrame = 0;
  const raf = callback => { frames.set(++nextFrame, callback); return nextFrame; };
  const caf = id => frames.delete(id);
  vi.stubGlobal('requestAnimationFrame', raf); vi.stubGlobal('cancelAnimationFrame', caf);
  window.requestAnimationFrame = raf; window.cancelAnimationFrame = caf;
  vi.stubGlobal('fetch', vi.fn(async () => ({ ok: true, json: async () => ({
    enabled: true, source, text: 'أَنا أَعيشُ مَعَ عائِلَتي.', timings,
  }) })));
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

describe('read-along inside the actual flipbook engine', () => {
  it('restores the same spoken word after the renderer resets descendant classes', async () => {
    const render = marker => root.render(<StoryReadAlong html={html} enabled activeWord={1} data-render-marker={marker} />);
    await act(async () => render('before'));
    const target = host.querySelector('[data-story-word="1"]');
    expect(target.classList.contains('story-read-current')).toBe(true);
    target.classList.remove('story-read-current');
    expect(host.querySelectorAll('.story-read-current')).toHaveLength(0);
    await act(async () => render('after'));
    expect(host.querySelector('[data-story-word="1"]')).toBe(target);
    expect(target.classList.contains('story-read-current')).toBe(true);
    expect(host.querySelectorAll('.story-read-current')).toHaveLength(1);
    expect(host.querySelector('[data-story-applied-word]').dataset.storyAppliedWord).toBe('1');
  });

  it('updates the displayed page while retaining the same shared audio and page nodes', async () => {
    await act(async () => root.render(<StoryFlipBook mode="spread" pages={[html, '<p>النهاية.</p>']}
      pageAudio={[source, null]} storyId="original-story" isTeacher />));
    expect(host.querySelectorAll('[data-story-word]')).toHaveLength(4);
    const audio = host.querySelector('audio');
    const page = host.querySelector('[data-story-word="0"]').closest('.stf__item');
    await act(async () => host.querySelector('.snb').click());
    act(() => { audio.currentTime = 0.7; audio.dispatchEvent(new Event('timeupdate')); });
    expect(host.querySelector('[data-story-word="1"]')?.classList.contains('story-read-current')).toBe(true);
    act(() => { audio.currentTime = 0.8; audio.dispatchEvent(new Event('timeupdate')); });
    expect(host.querySelector('[data-story-word="1"]')?.classList.contains('story-read-current')).toBe(true);
    act(() => { audio.currentTime = 1.2; audio.dispatchEvent(new Event('timeupdate')); });
    expect(host.querySelectorAll('.story-read-current')).toHaveLength(1);
    expect(host.querySelector('.story-read-current')?.textContent).toBe('مَعَ');
    expect(host.querySelector('audio')).toBe(audio);
    expect(host.querySelector('[data-story-word="0"]').closest('.stf__item')).toBe(page);
  });
});
