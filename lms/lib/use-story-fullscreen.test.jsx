// @vitest-environment jsdom
import React, { act } from 'react';
import { createRoot } from 'react-dom/client';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { useStoryFullscreen } from './use-story-fullscreen';

let host, root, api, active, enter, leave;
const property = (object, name, value) => Object.defineProperty(object, name, { configurable: true, value });
function Harness({ enabled = true }) {
  api = useStoryFullscreen({ enabled });
  return <output data-supported={api.supported} data-fullscreen={api.fullscreen}>{api.error}</output>;
}
const render = async props => { await act(async () => root.render(<Harness {...props} />)); };
function entered(element = document.documentElement, event = 'fullscreenchange') {
  active = element;
  document.dispatchEvent(new Event(event));
}

beforeEach(() => {
  globalThis.IS_REACT_ACT_ENVIRONMENT = true;
  active = null;
  Object.defineProperty(document, 'fullscreenElement', { configurable: true, get: () => active });
  property(document, 'fullscreenEnabled', true);
  enter = vi.fn(() => Promise.resolve());
  leave = vi.fn(() => { entered(null); return Promise.resolve(); });
  property(document.documentElement, 'requestFullscreen', enter);
  property(document, 'exitFullscreen', leave);
  host = document.createElement('div'); document.body.append(host); root = createRoot(host);
});
afterEach(() => {
  act(() => root.unmount()); host.remove();
  for (const key of ['fullscreenElement', 'fullscreenEnabled', 'exitFullscreen', 'webkitFullscreenElement', 'webkitFullscreenEnabled', 'webkitExitFullscreen']) delete document[key];
  for (const key of ['requestFullscreen', 'webkitRequestFullscreen']) delete document.documentElement[key];
  vi.restoreAllMocks();
  delete globalThis.IS_REACT_ACT_ENVIRONMENT;
});

describe('story native fullscreen', () => {
  it('requests navigationUI hide inside the click and waits for actual native entry', async () => {
    let resolve;
    enter.mockImplementation(() => new Promise(done => { resolve = done; }));
    await render();
    let result;
    act(() => {
      result = api.request();
      expect(enter).toHaveBeenCalledWith({ navigationUI: 'hide' });
      expect(api.request()).toBe(result); // A double tap shares the pending request.
      expect(enter).toHaveBeenCalledTimes(1);
      expect(api.fullscreen).toBe(false);
    });
    expect(api.supported).toBe(true);
    await act(async () => { entered(); resolve(); expect(await result).toBe(true); });
    expect(api.fullscreen).toBe(true);
    act(() => entered(null));
    expect(api.fullscreen).toBe(false);
    expect(enter).toHaveBeenCalledTimes(1); // Esc never forces reentry.
  });

  it('does not report success for a rejected or unfulfilled native request', async () => {
    await render();
    enter.mockRejectedValueOnce(new Error('denied'));
    await act(async () => expect(await api.request()).toBe(false));
    expect(api.fullscreen).toBe(false); expect(api.error).toContain('تعذّر');
    await act(async () => expect(await api.request()).toBe(false));
    expect(api.fullscreen).toBe(false); expect(api.error).toContain('تعذّر');
  });

  it('handles unsupported and disabled fullscreen without throwing or calling a native API', async () => {
    property(document, 'fullscreenEnabled', false);
    await render();
    await act(async () => expect(await api.request()).toBe(false));
    expect(api.supported).toBe(false); expect(enter).not.toHaveBeenCalled();
    property(document, 'fullscreenEnabled', true);
    await render({ enabled: false });
    await act(async () => expect(await api.request()).toBe(false));
    expect(api.supported).toBe(false); expect(enter).not.toHaveBeenCalled();
  });

  it('exits its own native fullscreen, but preserves fullscreen owned before mounting', async () => {
    enter.mockImplementation(() => { entered(); return Promise.resolve(); });
    await render();
    await act(async () => expect(await api.request()).toBe(true));
    await act(async () => api.exit());
    expect(leave).toHaveBeenCalledTimes(1); expect(api.fullscreen).toBe(false);
    await act(async () => api.request());
    await act(async () => root.render(null));
    expect(leave).toHaveBeenCalledTimes(2);
    active = document.documentElement;
    await render();
    await act(async () => expect(await api.request()).toBe(true));
    await act(async () => root.render(null));
    expect(leave).toHaveBeenCalledTimes(2);
  });

  it('undoes native entry that finishes after the reader unmounts', async () => {
    let resolve;
    enter.mockImplementation(() => new Promise(done => { resolve = done; }));
    await render();
    let pending;
    act(() => { pending = api.request(); });
    await act(async () => root.render(null));
    expect(leave).not.toHaveBeenCalled();
    active = document.documentElement;
    resolve();
    expect(await pending).toBe(false);
    expect(leave).toHaveBeenCalledTimes(1); expect(active).toBeNull();
  });

  it('supports the prefixed native API without passing unsupported options', async () => {
    delete document.documentElement.requestFullscreen;
    property(document, 'webkitFullscreenEnabled', true);
    const prefixed = vi.fn(() => { entered(document.documentElement, 'webkitfullscreenchange'); });
    property(document.documentElement, 'webkitRequestFullscreen', prefixed);
    await render();
    await act(async () => expect(await api.request()).toBe(true));
    expect(prefixed).toHaveBeenCalledWith(); expect(api.fullscreen).toBe(true);
  });
});
