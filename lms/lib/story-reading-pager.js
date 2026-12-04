/* A display pager for one original story page. Text and audio word indices stay
   in one DOM tree; CSS columns fragment that tree without rewriting the story. */

const COLUMN_GAP = 32;
const WORD_SELECTOR = '.story-read-word[data-story-word]';
const NON_TEXT_MEDIA = 'video,audio,iframe,svg,canvas,table';

const numeric = value => Number.isFinite(value) ? value : null;
const validAnchor = value => Number.isInteger(value) && value >= 0;
const padding = (style, side) => Math.max(0, parseFloat(style?.[side]) || 0);

/** The first RTL column ends at width; following columns overflow to its left. */
export function readingColumnForOffset(offsetLeft, offsetWidth, width, gap = COLUMN_GAP) {
  if (![offsetLeft, offsetWidth, width, gap].every(Number.isFinite)
    || width < 1 || offsetWidth <= 0 || gap < 0) return null;
  const distance = width - (offsetLeft + offsetWidth);
  return Math.max(0, Math.floor((distance + .5) / (width + gap)));
}

function offsetWithin(element, columns, property = 'offsetLeft') {
  let offset = 0, current = element, steps = 0;
  while (current && current !== columns && steps++ < 100) {
    if (numeric(current[property]) === null) return null;
    offset += current[property];
    current = current.offsetParent;
  }
  // In a hidden page (and DOM-only tests) offsetParent can be null. The reading
  // pane is measured separately, so zero-sized hidden pages never get paged.
  return current === columns || element.offsetParent === null ? offset : null;
}

function interactiveTarget(target) {
  return !!target?.closest?.('input,textarea,select,[contenteditable="true"]');
}

export function createStoryReadingPager(root, { initialAnchor = 0, onChange } = {}) {
  const pane = root?.querySelector?.('.story-page-reading');
  if (!pane) return null;
  const document = pane.ownerDocument, view = document.defaultView;
  const columns = document.createElement('div');
  columns.className = 'story-reading-columns';
  columns.setAttribute('dir', 'rtl');
  columns.append(...pane.childNodes);
  pane.append(columns);

  let destroyed = false, scheduled = null, scheduledKind = null, published = null;
  let part = 0, parts = 1, anchorWord = 0, width = 0, height = 0, centerText = false;
  let wordColumns = new Map(), orderedWords = [];
  let partBounds = new Map();
  let pendingAnchor = validAnchor(initialAnchor) ? initialAnchor : 0;
  const previousAttributes = ['data-reading-part', 'data-reading-parts', 'data-reading-anchor']
    .map(name => [name, pane.getAttribute(name)]);

  function snapshot() {
    return { part, parts, anchorWord, canNext: part + 1 < parts, canPrevious: part > 0 };
  }

  function publish() {
    if (destroyed) return;
    const value = snapshot(), key = JSON.stringify(value);
    pane.dataset.readingPart = String(part);
    pane.dataset.readingParts = String(parts);
    pane.dataset.readingAnchor = String(anchorWord);
    if (key !== published) {
      published = key;
      if (typeof onChange === 'function') onChange(controller);
    }
  }

  function paint() {
    const shift = width > 0 ? part * (width + COLUMN_GAP) : 0;
    columns.style.setProperty('--story-reading-column-shift', `${shift}px`);
    const bounds = partBounds.get(part);
    // Translate the already-fragmented flow, rather than adding padding that
    // would change which words fit each column. Offset geometry is unaffected
    // by either transform, including the active spoken word's scale.
    const offset = centerText && bounds && bounds.top >= 0 && bounds.bottom <= height
      ? Math.max(0, (height - (bounds.bottom - bounds.top)) / 2 - bounds.top) : 0;
    columns.style.setProperty('--story-reading-text-offset', `${offset}px`);
  }

  function firstWordInPart(nextPart) {
    return orderedWords.find(index => wordColumns.get(index) === nextPart)
      ?? orderedWords.find(index => wordColumns.get(index) > nextPart)
      ?? orderedWords.at(-1) ?? 0;
  }

  function moveTo(nextPart) {
    if (destroyed || nextPart < 0 || nextPart >= parts || nextPart === part) return false;
    part = nextPart;
    anchorWord = firstWordInPart(part);
    pendingAnchor = anchorWord;
    paint(); publish();
    return true;
  }

  function revealWord(index) {
    if (destroyed || !validAnchor(index) || !wordColumns.has(index)) return false;
    anchorWord = index;
    pendingAnchor = index;
    part = wordColumns.get(index);
    paint(); publish();
    return true;
  }

  function recompute() {
    if (destroyed) return;
    const kind = root.querySelector('.story-page-frame')?.dataset.storyContentKind;
    if (kind === 'image-only' || kind === 'empty') {
      part = 0; parts = 1; anchorWord = 0;
      partBounds = new Map();
      paint(); publish();
      return;
    }
    const style = view?.getComputedStyle(pane);
    const availableWidth = pane.clientWidth - padding(style, 'paddingLeft') - padding(style, 'paddingRight');
    const availableHeight = pane.clientHeight - padding(style, 'paddingTop') - padding(style, 'paddingBottom');
    if (!Number.isFinite(availableWidth) || !Number.isFinite(availableHeight)
      || availableWidth < 1 || availableHeight < 1 || pane.hidden) {
      return;
    }
    width = availableWidth;
    height = availableHeight;
    centerText = parseFloat(style?.getPropertyValue('--story-reading-center')) === 1;
    columns.style.setProperty('--story-reading-column-width', `${width}px`);
    columns.style.setProperty('--story-reading-column-height', `${availableHeight}px`);
    // Reading offsetLeft is unaffected by the transform used to reveal a part.
    const nextColumns = new Map();
    const nextBounds = new Map();
    const measureBounds = (element, column) => {
      const top = offsetWithin(element, columns, 'offsetTop');
      const elementHeight = element.offsetHeight;
      if (top === null || !Number.isFinite(elementHeight) || elementHeight <= 0) return;
      const previous = nextBounds.get(column);
      nextBounds.set(column, {
        top: Math.min(previous?.top ?? top, top),
        bottom: Math.max(previous?.bottom ?? (top + elementHeight), top + elementHeight),
      });
    };
    let lastColumn = 0;
    for (const word of columns.querySelectorAll(WORD_SELECTOR)) {
      const index = Number(word.dataset.storyWord);
      const left = offsetWithin(word, columns);
      if (!validAnchor(index) || left === null) continue;
      const column = readingColumnForOffset(left, word.offsetWidth, width);
      if (column === null) continue;
      nextColumns.set(index, column);
      measureBounds(word, column);
      lastColumn = Math.max(lastColumn, column);
    }
    // Original non-picture media is retained in the text flow. It can occupy a
    // column even when it has no speech words of its own.
    for (const media of columns.querySelectorAll(NON_TEXT_MEDIA)) {
      const left = offsetWithin(media, columns);
      const column = left === null ? null : readingColumnForOffset(left, media.offsetWidth, width);
      if (column !== null) { lastColumn = Math.max(lastColumn, column); measureBounds(media, column); }
    }
    wordColumns = nextColumns;
    partBounds = nextBounds;
    orderedWords = [...wordColumns.keys()].sort((a, b) => a - b);
    parts = lastColumn + 1;
    const preserved = wordColumns.has(pendingAnchor) ? pendingAnchor
      : orderedWords.find(index => index >= pendingAnchor) ?? orderedWords.at(-1);
    anchorWord = preserved ?? 0;
    part = preserved === undefined ? Math.min(part, parts - 1) : wordColumns.get(preserved);
    pendingAnchor = anchorWord;
    paint(); publish();
  }

  const schedule = () => {
    if (destroyed || scheduled !== null) return;
    if (view?.requestAnimationFrame) {
      scheduledKind = 'frame';
      scheduled = view.requestAnimationFrame(() => { scheduled = null; recompute(); });
    } else {
      scheduledKind = 'timer';
      scheduled = view.setTimeout(() => { scheduled = null; recompute(); }, 0);
    }
  };
  let touch = null;
  const touchStart = event => {
    touch = event.touches?.length === 1 && !interactiveTarget(event.target)
      ? { x: event.touches[0].clientX, y: event.touches[0].clientY } : null;
  };
  const touchMove = event => {
    if (!touch || event.touches?.length !== 1 || !event.cancelable) return;
    const point = event.touches[0];
    if (Math.abs(point.clientY - touch.y) > Math.abs(point.clientX - touch.x)) event.preventDefault();
  };
  const wheel = event => {
    if (!event.ctrlKey && event.deltaY && event.cancelable && !interactiveTarget(event.target)) event.preventDefault();
  };
  pane.addEventListener('touchstart', touchStart, { passive: true });
  pane.addEventListener('touchmove', touchMove, { passive: false });
  pane.addEventListener('wheel', wheel, { passive: false });

  const observer = typeof view?.ResizeObserver === 'function' ? new view.ResizeObserver(schedule) : null;
  observer?.observe(pane);
  view?.addEventListener('resize', schedule);
  const fonts = document.fonts;
  fonts?.addEventListener?.('loadingdone', schedule);
  fonts?.ready?.then?.(() => { if (!destroyed) schedule(); });

  function destroy() {
    if (destroyed) return;
    destroyed = true;
    observer?.disconnect();
    view?.removeEventListener('resize', schedule);
    fonts?.removeEventListener?.('loadingdone', schedule);
    pane.removeEventListener('touchstart', touchStart);
    pane.removeEventListener('touchmove', touchMove);
    pane.removeEventListener('wheel', wheel);
    if (scheduled !== null) {
      if (scheduledKind === 'frame') view?.cancelAnimationFrame?.(scheduled);
      else view?.clearTimeout(scheduled);
      scheduled = null;
    }
    if (columns.parentNode === pane) {
      columns.replaceWith(...columns.childNodes);
    }
    for (const [name, value] of previousAttributes) {
      if (value === null) pane.removeAttribute(name);
      else pane.setAttribute(name, value);
    }
    if (typeof onChange === 'function') onChange(null);
  }

  const controller = {
    next: () => moveTo(part + 1),
    previous: () => moveTo(part - 1),
    revealWord, snapshot, recompute, destroy,
  };
  recompute();
  return controller;
}

export const STORY_READING_PAGER_CSS = `
  .story-balanced-content.story-reading-paged .story-page-reading {
    overflow:hidden!important; overscroll-behavior:none; touch-action:pan-x pinch-zoom;
    scroll-behavior:auto!important; }
  .story-balanced-content.story-reading-paged .story-page-reading > .story-reading-columns {
    position:relative!important; display:block!important; direction:rtl; writing-mode:horizontal-tb;
    width:var(--story-reading-column-width,100%)!important;
    height:var(--story-reading-column-height,100%)!important; min-height:0!important;
    max-height:none!important; max-width:none!important; padding:0!important; margin:0!important;
    column-count:1; column-width:auto; column-fill:auto; column-gap:32px;
    overflow:visible!important; transform:translate(var(--story-reading-column-shift,0px),var(--story-reading-text-offset,0px))!important;
    transform-origin:top right; transition:none; }
  .story-balanced-content.story-reading-paged .story-reading-columns .story-read-word {
    break-inside:avoid-column; page-break-inside:avoid; -webkit-column-break-inside:avoid; }
  .story-balanced-content.story-reading-paged .story-reading-columns :where(p,div,li,blockquote) {
    orphans:1; widows:1; }
  .story-balanced-content.story-reading-paged .story-reading-columns :where(video,iframe,svg,canvas,table) {
    max-height:100%; break-inside:avoid-column; }
`;
