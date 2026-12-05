// @vitest-environment jsdom
import React, { act } from 'react';
import { createRoot } from 'react-dom/client';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { useStoryWordAudio } from './use-story-word-audio';

const ball = { id: 'ball', audioUrl: '/ball.mp3', audioEnabled: true };
const cat = { id: 'cat', audioUrl: '/cat.mp3', audioEnabled: true };
const deferred = () => {
  let resolve, reject;
  const promise = new Promise((yes, no) => { resolve = yes; reject = no; });
  return { promise, resolve, reject };
};
let host, root, api, sounds, nextPlay, beforePlay, resolver;

function Harness(props) {
  api = useStoryWordAudio(props);
  return <output data-failed={api.failed} data-playing={api.playingId ?? ''} />;
}
async function render(props = {}) {
  await act(async () => root.render(<Harness onBeforePlay={beforePlay} resolveAudioSource={resolver} {...props} />));
}
async function play(item = ball) {
  let result;
  await act(async () => { result = await api.play(item); });
  return result;
}
function pendingPlay(item) {
  let result;
  act(() => { result = api.play(item); });
  return result;
}

beforeEach(() => {
  globalThis.IS_REACT_ACT_ENVIRONMENT = true;
  sounds = []; nextPlay = [];
  beforePlay = vi.fn(); resolver = vi.fn(source => source);
  class TestAudio {
    constructor() {
      this.src = ''; this.readyState = 0; this.error = null; this.ended = false;
      this.paused = true; this.time = 0;
      this.pause = vi.fn(() => { this.paused = true; });
      this.load = vi.fn(() => { this.time = 0; this.readyState = 0; this.error = null; this.ended = false; });
      this.removeAttribute = vi.fn(name => { if (name === 'src') this.src = ''; });
      this.play = vi.fn(() => {
        this.paused = false;
        const response = nextPlay.shift();
        if (response instanceof Error) throw response;
        return response ?? Promise.resolve();
      });
      sounds.push(this);
    }
    set currentTime(value) {
      if (!this.readyState) throw new Error('iOS metadata is not loaded');
      this.time = value;
    }
    get currentTime() { return this.time; }
    end() { this.ended = true; this.paused = true; this.onended?.(new Event('ended')); }
    fail() { this.error = { code: 4 }; this.onerror?.(new Event('error')); }
  }
  vi.stubGlobal('Audio', TestAudio);
  vi.stubGlobal('speechSynthesis', { speak: vi.fn() });
  host = document.createElement('div'); document.body.append(host); root = createRoot(host);
});
afterEach(() => {
  act(() => root.unmount()); host.remove(); vi.unstubAllGlobals();
  delete globalThis.IS_REACT_ACT_ENVIRONMENT;
});

describe('click-only story word recordings', () => {
  it('does not create audio or play automatically, including after enabling', async () => {
    await render({ enabled: false }); await render();
    expect(sounds).toHaveLength(0); expect(beforePlay).not.toHaveBeenCalled();
    expect(api.failed).toBe(false); expect(api.playingId).toBeNull();
  });

  it('pauses narration first and invokes play synchronously in the click with the resolved source', async () => {
    resolver.mockReturnValue('blob:prepared-ball');
    await render();
    beforePlay.mockImplementation(() => expect(sounds).toHaveLength(0));
    let result;
    act(() => {
      result = api.play(ball);
      expect(beforePlay).toHaveBeenCalledTimes(1);
      expect(resolver).toHaveBeenCalledWith('/ball.mp3');
      expect(sounds[0].src).toBe('blob:prepared-ball');
      expect(sounds[0].play).toHaveBeenCalledTimes(1);
    });
    await act(async () => expect(await result).toBe(true));
    expect(api.playingId).toBe('ball'); expect(api.failed).toBe(false);
  });

  it('restarts repeated words from zero without seeking before iOS metadata and reuses one Audio', async () => {
    await render(); await play();
    sounds[0].readyState = 1; sounds[0].currentTime = 0.6;
    await play(); await play();
    expect(sounds).toHaveLength(1); expect(sounds[0].play).toHaveBeenCalledTimes(3);
    expect(sounds[0].pause).toHaveBeenCalledTimes(2);
    expect(sounds[0].currentTime).toBe(0); expect(api.failed).toBe(false);
  });

  it.each(['old-first', 'new-first'])('keeps the latest word when play resolves out of order: %s', async order => {
    const old = deferred(), latest = deferred(); nextPlay.push(old.promise, latest.promise);
    await render(); const first = pendingPlay(ball), second = pendingPlay(cat);
    expect(sounds).toHaveLength(1); expect(sounds[0].src).toBe('/cat.mp3');
    const pauses = sounds[0].pause.mock.calls.length;
    await act(async () => {
      if (order === 'old-first') { old.resolve(); await first; latest.resolve(); await second; }
      else { latest.resolve(); await second; old.resolve(); await first; }
    });
    expect(api.playingId).toBe('cat'); expect(api.failed).toBe(false);
    expect(sounds[0].pause).toHaveBeenCalledTimes(pauses); expect(sounds[0].paused).toBe(false);
  });

  it.each(['AbortError', 'NotAllowedError'])('ignores an older rejected request: %s', async name => {
    const old = deferred(); nextPlay.push(old.promise);
    await render(); const first = pendingPlay(ball); await play(cat);
    await act(async () => { old.reject(new DOMException('old request', name)); expect(await first).toBe(false); });
    expect(api.playingId).toBe('cat'); expect(api.failed).toBe(false); expect(sounds[0].paused).toBe(false);
  });

  it.each([
    { enabled: false, item: ball },
    { item: { ...ball, audioEnabled: false } },
    { item: { ...ball, audioUrl: '' } },
  ])('honours global and item controls without creating fallback audio: %j', async ({ item, ...props }) => {
    await render(props); expect(await play(item)).toBe(false);
    expect(sounds).toHaveLength(0); expect(beforePlay).not.toHaveBeenCalled();
    expect(speechSynthesis.speak).not.toHaveBeenCalled(); expect(api.failed).toBe(false);
  });

  it('stops an active recording even when the next clicked item has no enabled sound', async () => {
    await render(); await play(); await play({ ...cat, audioEnabled: false });
    expect(sounds[0].paused).toBe(true); expect(sounds[0].src).toBe('');
    expect(sounds[0].play).toHaveBeenCalledTimes(1); expect(api.playingId).toBeNull();
  });

  it('stops and releases pending playback on disable, ignores late completion, and never resumes automatically', async () => {
    const pending = deferred(); nextPlay.push(pending.promise);
    await render(); const result = pendingPlay(ball);
    await render({ enabled: false });
    expect(sounds[0].src).toBe(''); expect(sounds[0].paused).toBe(true);
    sounds[0].paused = false; // Simulate a delayed browser completion after pause.
    await act(async () => { pending.resolve(); expect(await result).toBe(false); });
    expect(sounds[0].paused).toBe(true); expect(api.failed).toBe(false); expect(api.playingId).toBeNull();
    await render(); expect(sounds[0].play).toHaveBeenCalledTimes(1);
    await play(cat); expect(sounds).toHaveLength(1); expect(api.playingId).toBe('cat');
  });

  it('stops immediately and invalidates callbacks and play promises when unmounted', async () => {
    const pending = deferred(); nextPlay.push(pending.promise);
    await render(); const result = pendingPlay(ball); const sound = sounds[0];
    await act(async () => root.render(null));
    expect(sound.paused).toBe(true); expect(sound.src).toBe('');
    expect(sound.onended).toBeNull(); expect(sound.onerror).toBeNull();
    sound.paused = false; pending.resolve(); expect(await result).toBe(false); expect(sound.paused).toBe(true);
  });

  it('explicit stop invalidates a pending rejection without showing failure', async () => {
    const pending = deferred(); nextPlay.push(pending.promise);
    await render(); const result = pendingPlay(ball); act(() => api.stop());
    await act(async () => { pending.reject(new DOMException('stopped', 'AbortError')); await result; });
    expect(api.failed).toBe(false); expect(api.playingId).toBeNull(); expect(sounds[0].paused).toBe(true);
  });

  it.each(['AbortError', 'NotAllowedError'])('reports a current play rejection and allows a later retry: %s', async name => {
    const pending = deferred(); nextPlay.push(pending.promise);
    await render(); const result = pendingPlay(ball);
    await act(async () => { pending.reject(new DOMException('current failure', name)); expect(await result).toBe(false); });
    expect(api.failed).toBe(true); expect(api.playingId).toBeNull(); expect(sounds[0].paused).toBe(true);
    expect(speechSynthesis.speak).not.toHaveBeenCalled();
    await play(); expect(api.failed).toBe(false); expect(api.playingId).toBe('ball');
  });

  it('handles real media errors and natural completion, while ignoring old and queued events', async () => {
    await render(); await play(); const oldEnd = sounds[0].onended, oldError = sounds[0].onerror;
    await play(cat);
    act(() => { oldEnd(); oldError(); sounds[0].onended(); sounds[0].onerror(); });
    expect(api.playingId).toBe('cat'); expect(api.failed).toBe(false);
    act(() => sounds[0].fail()); expect(api.failed).toBe(true); expect(api.playingId).toBeNull();
    await play(cat); act(() => sounds[0].end());
    expect(api.playingId).toBeNull(); expect(api.failed).toBe(false);
  });

  it('reports synchronous play errors without throwing from the click', async () => {
    nextPlay.push(new Error('unsupported format'));
    await render(); expect(await play()).toBe(false); expect(api.failed).toBe(true);
  });

  it('does not fall back to the saved URL when its resolver cannot provide a source', async () => {
    resolver.mockReturnValue(''); await render(); expect(await play()).toBe(false);
    expect(sounds).toHaveLength(0); expect(api.failed).toBe(true);
  });

  it('uses current callbacks after rerender, without replaying the current word', async () => {
    await render(); await play(); const replacement = vi.fn();
    await render({ onBeforePlay: replacement, resolveAudioSource: source => `blob:${source}` });
    expect(sounds[0].play).toHaveBeenCalledTimes(1);
    await play(cat); expect(replacement).toHaveBeenCalledTimes(1); expect(sounds[0].src).toBe('blob:/cat.mp3');
  });
});
