/* Display-only normalization for the approved story layout. The caller supplies
   DOMPurify-sanitized DOM; this never changes stored story HTML or media URLs. */

const LAYOUT_PROPERTIES = [
  'height', 'min-height', 'max-height', 'width', 'min-width', 'max-width',
  'position', 'inset', 'top', 'right', 'bottom', 'left', 'float', 'clear',
  'overflow', 'overflow-x', 'overflow-y', 'flex', 'flex-basis', 'flex-grow',
  'flex-shrink', 'flex-direction', 'flex-wrap', 'grid-template-columns',
  'grid-template-rows', 'grid-auto-flow', 'grid-column', 'grid-row', 'gap',
  'align-items', 'align-content', 'align-self', 'justify-content', 'justify-items',
  'padding', 'padding-top', 'padding-right', 'padding-bottom', 'padding-left',
  'margin', 'margin-top', 'margin-right', 'margin-bottom', 'margin-left',
  'transform', 'translate', 'scale', 'z-index', 'aspect-ratio',
];
const PRESERVE_GEOMETRY = 'img,picture,source,video,audio,iframe,svg,canvas,table,thead,tbody,tfoot,tr,th,td,input,select,textarea,button';
const READING_BLOCK = /^(?:P|DIV|SECTION|ARTICLE|MAIN|ASIDE|HEADER|FOOTER|FIGURE|FIGCAPTION|H[1-6]|LI|BLOCKQUOTE|UL|OL)$/;

// A comma at the end of an authored paragraph/line already has a break. Only
// add a landscape hint when the same inline flow continues after the comma.
function hasFollowingInlineText(node, root) {
  const inspect = candidate => {
    if (candidate.nodeType === 3) return candidate.nodeValue.trim() ? 1 : 0;
    if (candidate.nodeType !== 1) return 0;
    if (/^(?:BR|HR)$/.test(candidate.tagName) || READING_BLOCK.test(candidate.tagName)) return -1;
    if (candidate.matches('.story-read-word[data-story-word]')) return candidate.textContent.trim() ? 1 : 0;
    if (candidate.matches(PRESERVE_GEOMETRY)) return 0;
    for (const child of candidate.childNodes) {
      const result = inspect(child);
      if (result) return result;
    }
    return 0;
  };
  for (let current = node; current && current !== root; current = current.parentNode) {
    for (let next = current.nextSibling; next; next = next.nextSibling) {
      const result = inspect(next);
      if (result) return result > 0;
    }
    if (current.parentElement !== root && READING_BLOCK.test(current.parentElement?.tagName)) return false;
  }
  return false;
}

function addPhoneLandscapeBreaks(reading) {
  const document = reading.ownerDocument;
  const createBreak = () => {
    const br = document.createElement('br');
    br.className = 'story-phone-landscape-break';
    br.setAttribute('aria-hidden', 'true');
    return br;
  };
  // Keep the timed word itself intact (including any colored/bold children).
  // A break inside its inline-block would split/highlight the word incorrectly.
  for (const word of reading.querySelectorAll('.story-read-word[data-story-word]')) {
    if (/،\s*$/.test(word.textContent) && hasFollowingInlineText(word, reading)) word.after(createBreak());
  }
  // Silent previews need the same layout even when there are no timed spans.
  const walker = document.createTreeWalker(reading, 4 /* SHOW_TEXT */);
  const nodes = [];
  for (let node = walker.nextNode(); node; node = walker.nextNode()) {
    if (node.nodeValue.includes('،') && !node.parentElement.closest(`.story-read-word,${PRESERVE_GEOMETRY},script,style`)) nodes.push(node);
  }
  for (const node of nodes) {
    const value = node.nodeValue, fragment = document.createDocumentFragment();
    let start = 0;
    for (let index = value.indexOf('،'); index >= 0; index = value.indexOf('،', index + 1)) {
      fragment.append(document.createTextNode(value.slice(start, index + 1)));
      if (value.slice(index + 1).trim() || hasFollowingInlineText(node, reading)) fragment.append(createBreak());
      start = index + 1;
    }
    fragment.append(document.createTextNode(value.slice(start)));
    node.replaceWith(fragment);
  }
}

function safeIllustrationSource(value) {
  if (typeof value !== 'string' || !value.trim()) return null;
  const source = value.trim();
  // A new <img> may only reproduce the editor's existing picture reference.
  // In particular, never promote arbitrary data attributes into executable URLs.
  if (/^data:image\/(?:png|jpe?g|webp|gif|avif);base64,[a-z0-9+/=\s]+$/i.test(source)) return source;
  try {
    const url = new URL(source, 'https://www.aarem.net/');
    return ['https:', 'http:', 'blob:'].includes(url.protocol) ? source : null;
  } catch { return null; }
}

function clearContainerGeometry(element) {
  if (element.matches(PRESERVE_GEOMETRY)) return;
  const style = element.style;
  for (const property of LAYOUT_PROPERTIES) style.removeProperty(property);
  if (/^(?:inline-)?(?:flex|grid)$/.test(style.display)) style.removeProperty('display');
  // Keep emphasis, colors, alignment, language, links, marks and semantic tags.
}

function illustrationNode(img, root) {
  const picture = img.closest('picture');
  let node = picture && root.contains(picture) && !picture.textContent.trim() ? picture : img;
  const link = node.closest('a');
  if (link && root.contains(link) && !link.textContent.trim() && link.querySelectorAll('img').length === 1) node = link;
  return node;
}

function hiddenIllustration(img, root) {
  for (let node = img; node && node !== root; node = node.parentElement) {
    if (node.hidden || node.style.display === 'none' || node.style.visibility === 'hidden') return true;
  }
  return false;
}

function clearIllustrationGeometry(node) {
  for (const element of [node, ...node.querySelectorAll('*')]) {
    for (const property of [...LAYOUT_PROPERTIES, 'display', 'object-fit', 'object-position', 'clip', 'clip-path']) element.style.removeProperty(property);
  }
}

export function prepareBalancedStoryLayout(root) {
  const document = root.ownerDocument;
  // The editor's background layout has no <img>. Reproduce its validated image
  // as an ordinary illustration so the full scene can be seen above the text.
  for (const background of root.querySelectorAll('[data-sp-layout="img-bg"]')) {
    const source = safeIllustrationSource(background.getAttribute('data-sp-img'));
    if (source && ![...background.querySelectorAll('img')].some(img => img.getAttribute('src') === source)) {
      const img = document.createElement('img');
      img.setAttribute('src', source);
      img.setAttribute('alt', '');
      background.prepend(img);
    }
    for (const decoration of [...background.querySelectorAll('div')]) {
      if (!decoration.textContent.trim() && !decoration.children.length && decoration.style.backgroundImage) decoration.remove();
    }
    background.style.removeProperty('background-image');
  }

  const pictures = [...new Set([...root.querySelectorAll('img')].filter(img => !hiddenIllustration(img, root)).map(img => illustrationNode(img, root)))];
  const oldImageContainers = new Set();
  for (const picture of pictures) {
    for (let parent = picture.parentElement; parent && parent !== root; parent = parent.parentElement) oldImageContainers.add(parent);
  }
  const illustrations = document.createElement('div');
  illustrations.className = 'story-page-illustrations';
  illustrations.setAttribute('role', 'group');
  illustrations.setAttribute('aria-label', 'صور الصفحة');
  illustrations.style.setProperty('--story-picture-columns', String(Math.min(pictures.length || 1, 2)));
  for (const picture of pictures) {
    clearIllustrationGeometry(picture);
    illustrations.append(picture);
  }
  for (const container of oldImageContainers) {
    if (!container.textContent.trim() && !container.querySelector('br,hr,img,video,audio,iframe,svg,canvas,table,input,select,textarea,button')) {
      container.dataset.storyEmptyImageWrapper = 'true';
    }
  }

  for (const element of root.querySelectorAll('*')) clearContainerGeometry(element);
  const reading = document.createElement('div');
  reading.className = 'story-page-reading';
  reading.setAttribute('role', 'region');
  reading.setAttribute('aria-label', 'نص الصفحة');
  reading.setAttribute('tabindex', '0');
  reading.append(...root.childNodes);
  addPhoneLandscapeBreaks(reading);

  const frame = document.createElement('div');
  frame.className = 'story-page-frame';
  frame.dataset.storyLayoutReady = 'true';
  const hasReading = !!reading.textContent.trim() || !!reading.querySelector('video,audio,iframe,svg,canvas,table,input,select,textarea,button');
  const kind = pictures.length ? (hasReading ? 'mixed' : 'image-only') : (hasReading ? 'text-only' : 'empty');
  frame.dataset.storyContentKind = kind;
  if (pictures.length) frame.append(illustrations);
  reading.hidden = !hasReading;
  frame.append(reading);
  root.replaceChildren(frame);
  return { kind, imageCount: pictures.length, reading };
}

/** Scroll only the active page's text pane; never move the document/book. */
export function scrollBalancedActiveWord(root, word) {
  if (!root?.isConnected || !word || !root.contains(word) || !root.getClientRects().length) return false;
  const reading = word.closest('.story-page-reading');
  if (!reading || !root.contains(reading) || reading.hidden || reading.scrollHeight <= reading.clientHeight) return false;
  const view = root.ownerDocument.defaultView;
  if (view?.getComputedStyle(root).visibility === 'hidden' || root.closest('[hidden],[aria-hidden="true"]')) return false;
  const bounds = reading.getBoundingClientRect(), target = word.getBoundingClientRect();
  if (bounds.height <= 0 || target.height <= 0 || target.width <= 0) return false;
  const margin = Math.min(20, bounds.height / 4);
  const delta = target.top < bounds.top + margin ? target.top - bounds.top - margin
    : target.bottom > bounds.bottom - margin ? target.bottom - bounds.bottom + margin : 0;
  if (!delta) return false;
  reading.scrollTop = Math.max(0, Math.min(reading.scrollHeight - reading.clientHeight, reading.scrollTop + delta));
  return true;
}

export const BALANCED_STORY_CSS = `
  .story-balanced-content { height:100%; min-height:0; min-width:0; overflow:visible;
    font-family:var(--font-cairo),var(--font-tajawal),sans-serif; }
  .story-balanced-content .story-page-frame { display:grid; height:100%; min-height:0; min-width:0;
    grid-template-rows:minmax(0,40%) minmax(0,1fr); gap:12px; }
  .story-balanced-content .story-page-frame[data-story-content-kind="image-only"],
  .story-balanced-content .story-page-frame[data-story-content-kind="text-only"],
  .story-balanced-content .story-page-frame[data-story-content-kind="empty"] { grid-template-rows:minmax(0,1fr); gap:0; }
  .story-balanced-content .story-page-illustrations { display:grid; min-width:0; min-height:0;
    grid-template-columns:repeat(var(--story-picture-columns,1),minmax(0,1fr)); grid-auto-rows:minmax(0,1fr); gap:8px; }
  .story-balanced-content .story-page-illustrations > * { min-width:0!important; min-height:0!important; width:100%!important; height:100%!important; margin:0!important; display:block; }
  .story-balanced-content .story-page-illustrations img { display:block!important; position:static!important;
    width:100%!important; height:100%!important; min-width:0!important; min-height:0!important;
    max-width:100%!important; max-height:100%!important; object-fit:contain!important;
    object-position:center!important; margin:0!important; border-radius:12px; }
  .story-balanced-content .story-page-reading { min-width:0; min-height:0; padding:8px max(16px,.65em) 18px;
    overflow-y:auto; overflow-x:hidden; overscroll-behavior:contain; scrollbar-width:thin;
    font-size:var(--story-reading-size,1.55rem); line-height:1.95; direction:rtl; text-align:right;
    scroll-padding-block:20px; -webkit-overflow-scrolling:touch; }
  .story-balanced-content .story-page-reading[hidden] { display:none!important; }
  .story-balanced-content .story-phone-landscape-break { display:none; }
  .story-balanced-content .story-page-reading [data-story-empty-image-wrapper],
  .story-balanced-content .story-page-reading p:empty { display:none!important; }
  .story-balanced-content .story-page-reading :where(div,section,article,main,aside,header,footer,figure) {
    height:auto!important; min-height:0!important; max-height:none!important; width:auto!important;
    max-width:100%!important; overflow:visible!important; position:static!important; }
  .story-balanced-content .story-page-reading * { font-family:inherit!important; font-size:inherit!important; line-height:inherit!important; }
  .story-balanced-content .story-page-reading :where(p,h1,h2,h3,h4,h5,h6,blockquote,ul,ol) { margin-top:0; margin-bottom:.65em; }
  .story-balanced-content .story-page-reading :where(p,h1,h2,h3,h4,h5,h6,blockquote):last-child { margin-bottom:0; }
  .story-balanced-content .story-page-reading :where(video,iframe,svg,canvas,table) { max-width:100%; }
  .story-balanced-content .story-page-reading:focus-visible { outline:2px solid #b89a56; outline-offset:-2px; }
  @media(max-width:360px) { .story-balanced-content .story-page-reading { font-size:var(--story-reading-size-small,1.4rem); } }
`;
