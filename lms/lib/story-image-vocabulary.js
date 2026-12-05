// الكلمات والتوقيتات الأصلية تبقى كما هي؛ هذا تطابق للعرض فقط.
export function imageVocabularyWord(value) {
  return String(value || '').normalize('NFC')
    .replace(/[\u0610-\u061a\u064b-\u065f\u0670\u06d6-\u06ed\u0640]/g, '')
    .replace(/[^\p{L}\p{N}]/gu, '');
}

export function imageVocabularyItems(config) {
  if (!config?.enabled) return [];
  return (Array.isArray(config.items) ? config.items : [])
    .filter(item => item?.enabled !== false && item.id && String(item.word || '').trim());
}

export function decorateStoryImageVocabulary(root, config) {
  const items = imageVocabularyItems(config);
  if (!items.length) return 0;
  const lookup = new Map();
  for (const item of items) {
    const forms = item.forms?.length ? item.forms : [item.word];
    for (const form of forms) {
      const key = imageVocabularyWord(form);
      if (key && !lookup.has(key)) lookup.set(key, item);
    }
  }
  let count = 0;
  for (const word of root.querySelectorAll('.story-read-word[data-story-word]')) {
    if (word.closest('a,button,input,select,textarea') || word.querySelector('img,video,audio,svg,canvas')) continue;
    const item = lookup.get(imageVocabularyWord(word.textContent));
    if (!item) continue;
    const button = root.ownerDocument.createElement('button');
    for (const attribute of word.attributes) button.setAttribute(attribute.name, attribute.value);
    button.type = 'button';
    button.classList.add('story-image-word');
    button.dataset.storyImageWord = item.id;
    button.setAttribute('aria-pressed', 'false');
    button.setAttribute('aria-label', `${item.word}، إظهارها في الصورة وسماع اسمها`);
    button.append(...word.childNodes);
    word.replaceWith(button);
    count += 1;
  }
  return count;
}

export function containedStoryImageRect(box, naturalWidth, naturalHeight) {
  if (!(box?.width > 0 && box?.height > 0 && naturalWidth > 0 && naturalHeight > 0)) return null;
  const scale = Math.min(box.width / naturalWidth, box.height / naturalHeight);
  const width = naturalWidth * scale, height = naturalHeight * scale;
  return { left: box.left + (box.width - width) / 2, top: box.top + (box.height - height) / 2, width, height };
}

export function storyImageTargetRect(box, naturalWidth, naturalHeight, item) {
  const picture = containedStoryImageRect(box, naturalWidth, naturalHeight);
  if (!picture) return null;
  return {
    left: picture.left + picture.width * item.x / 100,
    top: picture.top + picture.height * item.y / 100,
    width: picture.width * item.width / 100,
    height: picture.height * item.height / 100,
  };
}

export function storyVocabularyWordVisible(word, root) {
  if (!word?.isConnected || !root?.isConnected || root.closest('[hidden],[aria-hidden="true"]')) return false;
  const view = root.ownerDocument.defaultView;
  if (view?.getComputedStyle(word).visibility === 'hidden' || view?.getComputedStyle(root).visibility === 'hidden') return false;
  if (word.closest('[hidden],[aria-hidden="true"]')) return false;
  const box = word.getBoundingClientRect();
  if (!(box.width > 0 && box.height > 0)) return false;
  const pane = word.closest('.story-page-reading') || root;
  const clip = pane.getBoundingClientRect();
  if (!(clip.width > 0 && clip.height > 0)) return false;
  const width = Math.max(0, Math.min(box.right, clip.right) - Math.max(box.left, clip.left));
  const height = Math.max(0, Math.min(box.bottom, clip.bottom) - Math.max(box.top, clip.top));
  return width * height >= box.width * box.height * .6;
}
