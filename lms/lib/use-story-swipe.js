'use client';
import { useEffect, useRef } from 'react';

const CONTROLS = 'button,a,input,select,textarea,summary,[contenteditable="true"]';
const STORY_TARGETS = '[data-story-image-word],[data-story-lift-hit],[data-story-scene-object]';

// Capture above the word/image handlers: a drag may start on the object itself,
// but its compatibility click must never pronounce an object or replay prose.
export function useStorySwipe({ enabled, resetKey, onSwipe }) {
  const gesture = useRef(null);
  const suppressClickUntil = useRef(0);
  useEffect(() => { gesture.current = null; }, [resetKey]);

  return {
    'data-story-swipe':enabled ? 'ready' : 'locked',
    onTouchStartCapture(event) {
      suppressClickUntil.current = 0;
      gesture.current = null;
      if (event.touches.length !== 1) return;
      if (event.target.closest?.('[role="dialog"]')) return;
      const control = event.target.closest?.(CONTROLS);
      if (control && !control.matches(STORY_TARGETS)) return;
      const touch = event.touches[0];
      gesture.current = { id:touch.identifier, x:touch.clientX, y:touch.clientY,
        allowed:enabled, resetKey };
    },
    onTouchMoveCapture(event) {
      const start = gesture.current;
      if (!start) return;
      const touch = Array.from(event.touches).find(item => item.identifier === start.id);
      if (event.touches.length !== 1 || !touch) { gesture.current = null; return; }
      const dx = Math.abs(touch.clientX - start.x), dy = Math.abs(touch.clientY - start.y);
      // Once the user starts scrolling vertically, a later sideways motion
      // cannot reinterpret the same gesture as turning a story page.
      if (dy > 12 && dy > dx * 1.25) gesture.current = null;
    },
    onTouchEndCapture(event) {
      const start = gesture.current;
      gesture.current = null;
      if (!start || event.touches.length || event.changedTouches.length !== 1) return;
      const touch = event.changedTouches[0];
      if (touch.identifier !== start.id) return;
      const dx = touch.clientX - start.x, dy = touch.clientY - start.y;
      if (Math.abs(dx) < 48 || Math.abs(dx) <= Math.abs(dy) * 1.25) return;
      // Suppress a drag's click even when narration/loading blocked the turn.
      // A subsequent real tap resets this guard; keyboard clicks stay usable.
      suppressClickUntil.current = Date.now() + 700;
      // Arabic pages turn forward with a rightward finger swipe.
      if (start.allowed && enabled && start.resetKey === resetKey) onSwipe(dx > 0 ? 'next' : 'prev');
    },
    onTouchCancelCapture() { gesture.current = null; },
    onClickCapture(event) {
      if (event.detail !== 0 && Date.now() < suppressClickUntil.current) {
        event.preventDefault();
        event.stopPropagation();
      }
    },
  };
}
