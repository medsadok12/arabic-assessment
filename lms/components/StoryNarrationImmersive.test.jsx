// @vitest-environment jsdom
import React, { act, useState } from 'react';
import { createRoot } from 'react-dom/client';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { useStoryNarration } from './StoryNarration';

const readAlong = vi.hoisted(() => ({ timings: [] }));
vi.mock('../lib/use-story-read-along', () => ({
  useStoryReadAlong: () => ({ timingsFor: page => readAlong.timings[page] || [], enabledFor: () => false }),
}));

const sources = ['https://example.test/original-first.mp3', 'https://example.test/original-second.mp3'];
let root, host, latest, play, pause;

function Harness({ allowAutoAdvance, onAdvance = () => {} }) {
  const [current, setCurrent] = useState(0);
  latest = useStoryNarration({ pageAudio: sources, visiblePages: [current], hasNext: current === 0,
    onAdvance, allowAutoAdvance });
  return <>
    {latest.audioElement}
    <button onClick={() => latest.start(current)}>start</button>
    <button onClick={() => { latest.start(1, true); setCurrent(1); }}>next</button>
    <button onClick={latest.pause}>pause</button>
    <button onClick={latest.stop}>stop</button>
  </>;
}

beforeEach(() => {
  globalThis.IS_REACT_ACT_ENVIRONMENT = true;
  localStorage.clear(); latest = null;
  readAlong.timings = [];
  vi.stubGlobal('requestAnimationFrame', () => 1);
  vi.stubGlobal('cancelAnimationFrame', () => {});
  play = vi.spyOn(HTMLMediaElement.prototype, 'play').mockImplementation(function () {
    Object.defineProperty(this, 'paused', { configurable: true, value: false });
    this.dispatchEvent(new Event('play')); this.dispatchEvent(new Event('playing'));
    return Promise.resolve();
  });
  pause = vi.spyOn(HTMLMediaElement.prototype, 'pause').mockImplementation(function () {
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

const button = name => [...host.querySelectorAll('button')].find(element => element.textContent === name);
const render = async props => act(async () => root.render(<Harness {...props} />));

describe('narration with minimal immersive controls', () => {
  it('starts the original recording synchronously during the tap and retains one audio element for the next page', async () => {
    await render({ allowAutoAdvance: false });
    const audio = host.querySelector('audio');
    act(() => {
      button('start').click();
      expect(play).toHaveBeenCalledTimes(1);
      expect(audio.getAttribute('src')).toBe(sources[0]);
    });
    await act(async () => {});
    act(() => button('next').click());
    expect(play).toHaveBeenCalledTimes(2);
    expect(host.querySelector('audio')).toBe(audio);
    expect(host.querySelectorAll('audio')).toHaveLength(1);
    expect(audio.getAttribute('src')).toBe(sources[1]);
    expect(audio.paused).toBe(false);
    expect(latest.stateOf(1).playing).toBe(true);
    // Updating visiblePages after start(target) must not stop that new recording.
    expect(pause).not.toHaveBeenCalled();
  });

  it('pauses a pending play without discarding its source, page or playback clock, then can resume', async () => {
    let rejectPlay;
    play.mockImplementationOnce(function () {
      return new Promise((resolve, reject) => { rejectPlay = reject; });
    });
    await render({ allowAutoAdvance: false });
    const audio = host.querySelector('audio');
    act(() => button('start').click());
    expect(latest.stateOf(0).waiting).toBe(true);
    audio.currentTime = 4.25;
    act(() => button('pause').click());
    expect(latest.stateOf(0).waiting).toBe(false);
    expect(latest.stateOf(0).playing).toBe(false);
    await act(async () => rejectPlay(new Error('The old play was canceled')));
    expect(latest.stateOf(0).failed).toBe(false);
    expect(audio.getAttribute('src')).toBe(sources[0]);
    expect(audio.currentTime).toBe(4.25);
    act(() => button('start').click());
    expect(audio.currentTime).toBe(4.25);
    expect(latest.stateOf(0).playing).toBe(true);
    act(() => button('stop').click());
    expect(audio.paused).toBe(true);
    expect(latest.stateOf(0).playing).toBe(false);
  });

  it('keeps a saved automatic-flip preference while suppressing advance for immersive manual reading', async () => {
    localStorage.setItem('aarem-story-autoflip', '1');
    const onAdvance = vi.fn();
    await render({ allowAutoAdvance: false, onAdvance });
    act(() => button('start').click());
    act(() => host.querySelector('audio').dispatchEvent(new Event('ended')));
    expect(onAdvance).not.toHaveBeenCalled();
    expect(latest.stateOf(0).ended).toBe(true);
    expect(latest.autoFlip).toBe(true);
    expect(localStorage.getItem('aarem-story-autoflip')).toBe('1');
  });

  it('seeks within the same original recording to a real part anchor before playing, and rejects missing word timings', async () => {
    readAlong.timings[0] = [{ index: 0, start: .2, end: .4 }, { index: 3, start: 5.5, end: 5.9 }];
    await render({ allowAutoAdvance: false });
    const audio = host.querySelector('audio');
    act(() => button('start').click());
    act(() => button('pause').click());
    const positions = [];
    play.mockImplementation(function () {
      positions.push({ src: this.getAttribute('src'), time: this.currentTime });
      return Promise.resolve();
    });
    act(() => expect(latest.startAtWord(0, 2)).toBe(true));
    expect(positions).toEqual([{ src: sources[0], time: 5.5 }]);
    expect(host.querySelector('audio')).toBe(audio);
    expect(host.querySelectorAll('audio')).toHaveLength(1);
    expect(audio.currentTime).toBe(5.5);
    act(() => expect(latest.startAtWord(0, 7)).toBe(false));
    act(() => expect(latest.startAtWord(1, 0)).toBe(false));
    expect(positions).toHaveLength(1);
    expect(audio.getAttribute('src')).toBe(sources[0]);
    expect(audio.currentTime).toBe(5.5);
  });

  it('preserves the legacy automatic-advance behavior when the new option is omitted', async () => {
    localStorage.setItem('aarem-story-autoflip', '1');
    const onAdvance = vi.fn();
    await render({ onAdvance });
    act(() => button('start').click());
    act(() => host.querySelector('audio').dispatchEvent(new Event('ended')));
    expect(onAdvance).toHaveBeenCalledTimes(1);
    expect(latest.autoFlip).toBe(true);
  });
});
