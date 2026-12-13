// @vitest-environment jsdom
import React, { act } from 'react';
import { createRoot } from 'react-dom/client';
import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import BaaWriting from './BaaWriting';

let root, mount, onComplete;
const find = label => mount.querySelector(`[aria-label="${label}"]`);
const press = node => act(() => node.dispatchEvent(new MouseEvent('click', { bubbles: true })));
const key = node => act(() => node.dispatchEvent(new KeyboardEvent('keydown', { key: 'Enter', bubbles: true })));

function render(mode, props) {
  act(() => root.render(<BaaWriting mode={mode} onComplete={onComplete} {...props}/>));
}
// Wide viewport: 320x280 artwork centered in a 500x280 rectangle.
function pointer(type, x, y, id = 1) {
  const svg = mount.querySelector('svg');
  svg.getBoundingClientRect = () => ({ width: 500, height: 280, left: 20, top: 12 });
  const event = new MouseEvent('pointer' + type, { clientX: x + 110, clientY: y + 12, button: 0, bubbles: true });
  Object.defineProperty(event, 'pointerId', { value: id });
  act(() => svg.dispatchEvent(event));
}
beforeEach(() => {
  vi.stubGlobal('IS_REACT_ACT_ENVIRONMENT', true);
  mount = document.body.appendChild(document.createElement('div'));
  root = createRoot(mount);
  onComplete = vi.fn();
});
afterEach(() => {
  act(() => root.unmount());
  mount.remove();
  vi.useRealTimers();
  vi.unstubAllGlobals();
});

it('plays the demonstration once, allows replay and cancels a pending callback on step changes', () => {
  vi.useFakeTimers();
  render('demo');
  act(() => vi.advanceTimersByTime(2000));
  expect(onComplete).not.toHaveBeenCalled();
  act(() => vi.advanceTimersByTime(500));
  press(find('شاهد كتابة الباء مجددًا'));
  act(() => vi.advanceTimersByTime(2500));
  expect(onComplete).toHaveBeenCalledTimes(1);
  render('dot');
  render('demo');
  render('paint');
  act(() => vi.advanceTimersByTime(2500));
  expect(onComplete).toHaveBeenCalledTimes(1);
});

it('fills both the body and dot, preserving two separately chosen colours', () => {
  render('paint');
  expect(find('لوّن نقطة الباء')).toBeNull();
  press(find('أخضر'));
  key(find('لوّن جسم الباء'));
  press(find('أزرق'));
  expect(onComplete).not.toHaveBeenCalled();
  press(find('لوّن نقطة الباء'));
  expect(onComplete).toHaveBeenCalledTimes(1);
  expect([...mount.querySelectorAll('svg[aria-label="باء"] path')].map(el => el.getAttribute('fill')))
    .toEqual(['#027659', '#1b61b9']);
});

it('requires a dot below the letter and ignores disabled taps', () => {
  render('dot', { disabled: true });
  press(find('تحت الحرف'));
  render('dot');
  key(find('فوق الحرف'));
  expect(onComplete).not.toHaveBeenCalled();
  key(find('تحت الحرف'));
  expect(onComplete).toHaveBeenCalledTimes(1);
});

it('rejects reversed or skipped strokes, then accepts the curved trace and a separate dot', () => {
  render('trace');
  const doneBody = () => find('ضع النقطة أسفل الحرف');
  pointer('down', 46, 85);
  pointer('move', 248, 37);
  pointer('up', 248, 37);
  pointer('down', 248, 37);
  pointer('move', 46, 85);
  pointer('up', 46, 85);
  expect(doneBody()).toBeNull();
  pointer('down', 252, 55);
  [[265, 78], [272, 109], [254, 125], [230, 140], [200, 152], [180, 158]].forEach(([x, y]) => pointer('move', x, y));
  pointer('cancel', 180, 158);
  pointer('down', 159, 159);
  [[125, 163], [94, 163], [68, 154], [52, 135], [44, 109], [44, 82]].forEach(([x, y]) => pointer('move', x, y));
  pointer('up', 44, 82);
  expect(doneBody()).not.toBeNull();
  expect(onComplete).not.toHaveBeenCalled();
  press(doneBody().querySelector('circle'));
  expect(onComplete).toHaveBeenCalledTimes(1);
});

it('resets the path for a new guided or dotted attempt', () => {
  render('trace', { guided: true });
  const svg = mount.querySelector('svg');
  for (let i = 0; i < 18; i++) key(svg);
  expect(find('ضع النقطة أسفل الحرف')).not.toBeNull();
  render('trace', { guided: false });
  expect(find('ضع النقطة أسفل الحرف')).toBeNull();
  expect(onComplete).not.toHaveBeenCalled();
});

it('requires an explicit self-comparison after drawing and supports erasing', () => {
  render('write');
  const compare = find('قارن رسمك بالمثال');
  expect(compare.disabled).toBe(true);
  pointer('down', 210, 55); pointer('move', 160, 150); pointer('up', 160, 150);
  expect(compare.disabled).toBe(false);
  press(find('امسح وحاول مجددًا'));
  expect(compare.disabled).toBe(true);
  pointer('down', 145, 180); pointer('up', 145, 180);
  expect(onComplete).not.toHaveBeenCalled();
  press(compare);
  expect(onComplete).toHaveBeenCalledTimes(1);
});

it('lets a keyboard user sketch a line and a separate dot with a lifted pen', () => {
  render('write');
  const svg = mount.querySelector('svg');
  for (const key of [' ', 'ArrowDown', 'ArrowLeft', ' ', 'ArrowDown', ' ', ' ']) {
    act(() => svg.dispatchEvent(new KeyboardEvent('keydown', { key, bubbles: true })));
  }
  expect(svg.querySelectorAll('[stroke-linejoin="round"]').length).toBe(2);
  press(find('قارن رسمك بالمثال'));
  expect(onComplete).toHaveBeenCalledTimes(1);
});
