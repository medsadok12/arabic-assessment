// @vitest-environment jsdom
import React, { act } from 'react';
import { createRoot } from 'react-dom/client';
import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import useLearningAudio from './use-learning-audio';

let root, api, audios, nextPlayError;
class ControlledAudio {
  constructor(src) { this.src = src; this.paused = true; this.ended = false; audios.push(this); }
  play = vi.fn(async () => {
    const error = nextPlayError; nextPlayError = null;
    if (error) throw error;
    this.paused = false; this.onplaying?.();
  });
  pause = vi.fn(() => { this.paused = true; this.onpause?.(); });
  removeAttribute = vi.fn(name => { if (name === 'src') this.src = ''; });
  load = vi.fn();
  endedEvent() { this.ended = true; this.paused = true; this.onended?.(); }
  errorEvent() { this.onerror?.(new Event('error')); }
}
function Harness() { api = useLearningAudio(); return <span>{api.status}</span>; }
async function play(url = '/word.mp3', completed = vi.fn()) {
  await act(async () => { await api.play(url, completed); });
  return { audio: audios.at(-1), completed };
}
beforeEach(async () => {
  vi.stubGlobal('React', React); vi.stubGlobal('IS_REACT_ACT_ENVIRONMENT', true);
  audios = []; nextPlayError = null; vi.stubGlobal('Audio', ControlledAudio);
  document.body.innerHTML = '<div id="host"></div>'; root = createRoot(document.getElementById('host'));
  vi.spyOn(document, 'hidden', 'get').mockReturnValue(false);
  await act(async () => root.render(<Harness/>));
});
afterEach(async () => {
  if (root) await act(async () => root.unmount());
  vi.restoreAllMocks(); vi.unstubAllGlobals();
});

it('does not complete on pause; replay must finish naturally and completes only once', async () => {
  const first = await play();
  expect(api.playing).toBe(true);
  await act(async () => first.audio.pause());
  expect(api.playing).toBe(false);
  expect(first.completed).not.toHaveBeenCalled();
  await act(async () => first.audio.endedEvent());
  expect(first.completed).not.toHaveBeenCalled();

  const replay = await play('/word.mp3', first.completed);
  expect(first.audio.pause).toHaveBeenCalled();
  await act(async () => replay.audio.endedEvent());
  expect(api.status).toBe('ended');
  expect(first.completed).toHaveBeenCalledTimes(1);
  await act(async () => replay.audio.endedEvent());
  expect(first.completed).toHaveBeenCalledTimes(1);
});

it('makes a failed recording retryable without treating a later end event as success', async () => {
  const first = await play();
  await act(async () => first.audio.errorEvent());
  expect(api.status).toBe('error');
  expect(api.playing).toBe(false);
  expect(first.audio.pause).toHaveBeenCalled();
  await act(async () => first.audio.endedEvent());
  expect(first.completed).not.toHaveBeenCalled();
  const retry = await play('/word.mp3', first.completed);
  await act(async () => retry.audio.endedEvent());
  expect(first.completed).toHaveBeenCalledTimes(1);
});

it('keeps an autoplay rejection incomplete and permits a fresh user-triggered replay', async () => {
  nextPlayError = Object.assign(new Error('Autoplay denied'), { name: 'NotAllowedError' });
  const denied = await play();
  expect(api.status).toBe('blocked');
  expect(api.playing).toBe(false);
  await act(async () => denied.audio.endedEvent());
  expect(denied.completed).not.toHaveBeenCalled();
  const retry = await play('/word.mp3', denied.completed);
  await act(async () => retry.audio.endedEvent());
  expect(denied.completed).toHaveBeenCalledTimes(1);
});

it('cancels the old voice on replacement, visibility loss and unmount', async () => {
  const first = await play('/first.mp3');
  const lateFirst = first.audio.onended;
  const second = await play('/second.mp3');
  expect(first.audio.pause).toHaveBeenCalled();
  expect(first.audio.src).toBe('');
  await act(async () => lateFirst?.());
  expect(first.completed).not.toHaveBeenCalled();

  const lateSecond = second.audio.onended;
  vi.spyOn(document, 'hidden', 'get').mockReturnValue(true);
  await act(async () => document.dispatchEvent(new Event('visibilitychange')));
  expect(second.audio.pause).toHaveBeenCalled();
  expect(api.playing).toBe(false);
  await act(async () => lateSecond?.());
  expect(second.completed).not.toHaveBeenCalled();

  vi.spyOn(document, 'hidden', 'get').mockReturnValue(false);
  const last = await play('/last.mp3');
  const lateLast = last.audio.onended;
  await act(async () => root.unmount()); root = null;
  expect(last.audio.pause).toHaveBeenCalled();
  expect(last.audio.src).toBe('');
  lateLast?.();
  expect(last.completed).not.toHaveBeenCalled();
});

