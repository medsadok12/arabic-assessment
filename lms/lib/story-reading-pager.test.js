// @vitest-environment jsdom
import React, { act } from 'react';
import { createRoot } from 'react-dom/client';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { createStoryReadingPager, readingColumnForOffset } from './story-reading-pager';
import StoryReadAlong from '../components/StoryReadAlong';

let observers, frames, frameId;
beforeEach(() => {
  observers = []; frames = new Map(); frameId = 0;
  vi.spyOn(window, 'requestAnimationFrame').mockImplementation(callback => { frames.set(++frameId, callback); return frameId; });
  vi.spyOn(window, 'cancelAnimationFrame').mockImplementation(id => frames.delete(id));
  window.ResizeObserver = class {
    constructor(callback) { this.callback = callback; this.observe = vi.fn(); this.disconnect = vi.fn(); observers.push(this); }
  };
});
afterEach(() => { vi.restoreAllMocks(); document.body.replaceChildren(); delete window.ResizeObserver; delete globalThis.IS_REACT_ACT_ENVIRONMENT; });
function flush() { const pending = [...frames.values()]; frames.clear(); pending.forEach(callback => callback()); }
function fixture({ width = 232, height = 220, positions = [0, 0, 1, 1, 2], kind = 'mixed' } = {}) {
  const root = document.createElement('div');
  root.innerHTML = `<div class="story-page-frame" data-story-content-kind="${kind}"><div class="story-page-reading" style="padding:10px 16px"><p>${positions.map((_, i) => `<span class="story-read-word" data-story-word="${i}">كَلِمَةُ${i}</span> `).join('')}</p></div></div>`;
  document.body.append(root);
  const pane = root.querySelector('.story-page-reading');
  const layout = { width, height, positions };
  Object.defineProperties(pane, { clientWidth: { configurable: true, get: () => layout.width }, clientHeight: { configurable: true, get: () => layout.height } });
  [...root.querySelectorAll('[data-story-word]')].forEach((word, i) => {
    Object.defineProperties(word, {
      offsetParent: { configurable: true, get: () => root.querySelector('.story-reading-columns') },
      offsetWidth: { configurable: true, value: 50 },
      offsetLeft: { configurable: true, get: () => { const w = layout.width - 32; return w - 50 - layout.positions[i] * (w + 32); } },
    });
  });
  return { root, pane, layout };
}

describe('quiet story reading columns', () => {
  it('maps RTL word positions and rejects invalid dimensions', () => {
    expect(readingColumnForOffset(150, 50, 200)).toBe(0);
    expect(readingColumnForOffset(-82, 50, 200)).toBe(1);
    expect(readingColumnForOffset(-314, 50, 200)).toBe(2);
    expect(readingColumnForOffset(0, 50, 0)).toBe(null);
    expect(readingColumnForOffset(NaN, 50, 200)).toBe(null);
  });
  it('moves through text parts using existing words without changing text or native scroll positions', () => {
    const { root, pane } = fixture();
    const text = root.textContent;
    root.scrollTop = 7; pane.scrollTop = 4;
    const changes = [];
    const pager = createStoryReadingPager(root, { onChange: value => changes.push(value?.snapshot()) });
    expect(pager.snapshot()).toEqual({ part: 0, parts: 3, anchorWord: 0, canNext: true, canPrevious: false });
    expect(pager.previous()).toBe(false);
    expect(pager.next()).toBe(true);
    expect(pager.snapshot().anchorWord).toBe(2);
    expect(root.querySelector('.story-reading-columns').style.getPropertyValue('--story-reading-column-shift')).toBe('232px');
    expect(pager.next()).toBe(true); expect(pager.next()).toBe(false);
    expect(pager.revealWord(1)).toBe(true);
    expect(pager.snapshot()).toEqual({ part: 0, parts: 3, anchorWord: 1, canNext: true, canPrevious: false });
    expect(root.textContent).toBe(text);
    expect(root.scrollTop).toBe(7); expect(pane.scrollTop).toBe(4);
    pager.destroy();
    expect(root.querySelector('.story-reading-columns')).toBe(null);
    expect(root.textContent).toBe(text); expect(changes.at(-1)).toBe(undefined);
  });
  it('preserves the exact spoken word through resize and emits changed metadata', () => {
    const { root, layout } = fixture();
    const changes = vi.fn();
    const pager = createStoryReadingPager(root, { initialAnchor: 4, onChange: changes });
    expect(pager.snapshot().part).toBe(2);
    layout.width = 396; layout.positions = [0, 0, 0, 0, 1];
    observers[0].callback(); flush();
    expect(pager.snapshot()).toEqual({ part: 1, parts: 2, anchorWord: 4, canNext: false, canPrevious: true });
    expect(changes).toHaveBeenLastCalledWith(pager);
    pager.destroy();
  });
  it('centers each visible part without changing its column, reading anchor or text', () => {
    const { root, pane } = fixture({ positions: [0, 0, 1, 1] });
    pane.style.setProperty('--story-reading-center', '1');
    [...root.querySelectorAll('[data-story-word]')].forEach((word, index) => {
      Object.defineProperties(word, {
        offsetTop: { configurable: true, value: [0, 60, 0, 140][index] },
        offsetHeight: { configurable: true, value: 40 },
      });
    });
    const originalText = root.textContent;
    const pager = createStoryReadingPager(root);
    const columns = root.querySelector('.story-reading-columns');
    expect(columns.style.getPropertyValue('--story-reading-column-height')).toBe('200px');
    expect(columns.style.getPropertyValue('--story-reading-text-offset')).toBe('50px');
    expect(pager.snapshot()).toEqual({ part: 0, parts: 2, anchorWord: 0, canNext: true, canPrevious: false });
    pager.revealWord(3);
    expect(columns.style.getPropertyValue('--story-reading-text-offset')).toBe('10px');
    expect(columns.style.getPropertyValue('--story-reading-column-shift')).toBe('232px');
    expect(pager.snapshot().anchorWord).toBe(3);
    expect(root.textContent).toBe(originalText);
    pager.destroy();
  });
  it('recalculates centering after resize and removes it when portrait layout disables centering', () => {
    const { root, pane, layout } = fixture({ positions: [0] });
    pane.style.setProperty('--story-reading-center', '1');
    const word = root.querySelector('[data-story-word]');
    Object.defineProperties(word, {
      offsetTop: { configurable: true, value: 0 },
      offsetHeight: { configurable: true, value: 40 },
    });
    const pager = createStoryReadingPager(root);
    const columns = root.querySelector('.story-reading-columns');
    expect(columns.style.getPropertyValue('--story-reading-text-offset')).toBe('80px');
    layout.height = 320;
    observers[0].callback(); flush();
    expect(columns.style.getPropertyValue('--story-reading-text-offset')).toBe('130px');
    pane.style.removeProperty('--story-reading-center');
    window.dispatchEvent(new Event('resize')); flush();
    expect(columns.style.getPropertyValue('--story-reading-text-offset')).toBe('0px');
    expect(pager.snapshot().parts).toBe(1);
    pager.destroy();
  });
  it('does not report nonempty text ready before it has a valid measured area', () => {
    const { root, layout } = fixture({ width: 0, height: 0 });
    const changed = vi.fn(); const pager = createStoryReadingPager(root, { onChange: changed });
    expect(changed).not.toHaveBeenCalled();
    expect(root.innerHTML).not.toContain('NaN'); expect(root.innerHTML).not.toContain('Infinity');
    layout.width = 232; layout.height = 220;
    observers[0].callback(); flush();
    expect(changed).toHaveBeenCalledWith(pager);
    expect(pager.snapshot().parts).toBe(3);
    pager.destroy();
  });
  it('reports hidden image-only and empty sources as one complete part without waiting for text geometry', () => {
    for (const kind of ['image-only', 'empty']) {
      const { root, pane } = fixture({ width: 0, height: 0, positions: [], kind }); pane.hidden = true;
      const changed = vi.fn(); const pager = createStoryReadingPager(root, { onChange: changed });
      expect(changed).toHaveBeenCalledWith(pager);
      expect(pager.snapshot()).toEqual({ part: 0, parts: 1, anchorWord: 0, canNext: false, canPrevious: false });
      pager.destroy();
    }
  });
  it('treats a single word as a single part and cleans observers and pending work exactly once', () => {
    const { root } = fixture({ positions: [0] }); const changed = vi.fn();
    const pager = createStoryReadingPager(root, { onChange: changed });
    expect(pager.snapshot().parts).toBe(1); expect(pager.next()).toBe(false);
    observers[0].callback(); expect(frames.size).toBe(1);
    pager.destroy(); pager.destroy();
    expect(observers[0].disconnect).toHaveBeenCalledTimes(1); expect(frames.size).toBe(0);
    expect(changed).toHaveBeenLastCalledWith(null);
    expect(pager.next()).toBe(false); expect(pager.revealWord(0)).toBe(false);
  });
  it('prevents vertical wheel movement only in the reading pane while preserving zoom and editing controls', () => {
    const { root, pane } = fixture(); const pager = createStoryReadingPager(root);
    const wheel = new WheelEvent('wheel', { deltaY: 20, cancelable: true, bubbles: true }); pane.dispatchEvent(wheel); expect(wheel.defaultPrevented).toBe(true);
    const zoom = new WheelEvent('wheel', { deltaY: 20, ctrlKey: true, cancelable: true }); pane.dispatchEvent(zoom); expect(zoom.defaultPrevented).toBe(false);
    const input = document.createElement('textarea'); pane.append(input);
    const edit = new WheelEvent('wheel', { deltaY: 20, cancelable: true, bubbles: true }); input.dispatchEvent(edit); expect(edit.defaultPrevented).toBe(false);
    pager.destroy();
  });
  it('retains original word indices even when speech highlighting is disabled and unregisters on unmount', async () => {
    globalThis.IS_REACT_ACT_ENVIRONMENT = true;
    const host = document.createElement('div'); document.body.append(host); const react = createRoot(host); const callback = vi.fn();
    await act(async () => react.render(React.createElement(StoryReadAlong, { html: '<p>أَنا أَعيشُ مَعَ عائِلَتي.</p>', balanced: true, paged: true, onReadingPager: callback })));
    expect([...host.querySelectorAll('[data-story-word]')].map(word => word.dataset.storyWord)).toEqual(['0', '1', '2', '3']);
    expect(host.querySelector('.story-reading-columns')).not.toBe(null);
    expect(host.querySelector('.story-read-current')).toBe(null);
    expect(callback).not.toHaveBeenCalled();
    await act(async () => react.unmount());
    expect(callback).toHaveBeenLastCalledWith(null);
  });
});
