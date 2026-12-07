import { storyLiftAlphaBounds } from './story-vocabulary-callout.js';

// Fit the painted cutout to its saved scene box, keeping its aspect and feet anchored.
// Legacy full-canvas sprites keep their original placement unless explicitly enabled.
export function storyLiftSpriteFrame(item, mask) {
  const full = { left:0, top:0, width:100, height:100 };
  if (!item?.liftFitToTarget) return full;
  const { x, y, width, height } = item;
  if (![x,y,width,height].every(Number.isFinite) || width <= 0 || height <= 0) return full;
  const source = storyLiftAlphaBounds(mask, full);
  if (!source) return full;
  const scale = Math.min(width / source.width, height / source.height);
  if (!(scale > 0 && Number.isFinite(scale))) return full;
  return {
    left:x - (source.left + source.width/2) * scale,
    top:y + height/2 - source.bottom * scale,
    width:100 * scale, height:100 * scale,
  };
}

export function storyLiftFrameOrigin(frame, x, y) {
  return `${(x-frame.left)/frame.width*100}% ${(y-frame.top)/frame.height*100}%`;
}
