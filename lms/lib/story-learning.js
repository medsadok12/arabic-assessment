// إعدادات مستقلة لكل صفحة، محفوظة مع HTML الصفحة لتتحرك معها عند إعادة الترتيب.
// لا تُضاف كلمة البطاقة إلى النص المقروء أو توقيتاته.
import { normalizeStoryScene } from './story-scene.js';
import { normalizeStoryHitRegions } from './story-lift-hit.js';
export const STORY_LEARNING_ATTR = 'data-sp-learning';
export const MAX_STORY_IMAGE_VOCABULARY_ITEMS = 40;

function mediaUrl(value) {
  const url = typeof value === 'string' ? value.trim().slice(0, 2048) : '';
  if (url.startsWith('/') && !url.startsWith('//') && !url.includes('\\')) return url;
  try { return new URL(url).protocol === 'https:' ? url : ''; } catch { return ''; }
}

export const DEFAULT_STORY_VOCABULARY_HAND = '/story-vocabulary/hand-point-down.webp';

function percent(value, fallback, minimum = 0, maximum = 100) {
  const number = (typeof value === 'number' || (typeof value === 'string' && value.trim())) ? Number(value) : NaN;
  return Number.isFinite(number) ? Math.max(minimum, Math.min(maximum, number)) : fallback;
}

function optionalPercent(value) {
  const number = (typeof value === 'number' || (typeof value === 'string' && value.trim())) ? Number(value) : NaN;
  return Number.isFinite(number) && number >= 0 && number <= 100 ? number : null;
}

function outlineColor(value) {
  const color = typeof value === 'string' ? value.trim() : '';
  return /^#[0-9a-f]{6}$/i.test(color) ? color.toUpperCase() : '#2F8B57';
}

export function normalizeStoryImageVocabulary(value) {
  const source = value && typeof value === 'object' && !Array.isArray(value) ? value : {};
  const ids = new Set();
  const items = (Array.isArray(source.items) ? source.items : []).slice(0, MAX_STORY_IMAGE_VOCABULARY_ITEMS).map((entry, index) => {
    const item = entry && typeof entry === 'object' && !Array.isArray(entry) ? entry : {};
    const proposed = typeof item.id === 'string' ? item.id.replace(/[^a-z0-9_-]/gi, '').slice(0, 80) : '';
    let id = proposed || `image-word-${index + 1}`;
    let duplicate = 0;
    while (ids.has(id)) id = `${proposed.slice(0, 65) || 'image-word'}-${index + 1}-${++duplicate}`;
    ids.add(id);
    const forms = (Array.isArray(item.forms) ? item.forms : typeof item.forms === 'string' ? item.forms.split(/[,،\n]+/) : [])
      .filter(form => typeof form === 'string').map(form => form.trim().slice(0, 120)).filter(Boolean);
    const width = percent(item.width, 16, 1), height = percent(item.height, 20, 1);
    const x = Math.max(width / 2, Math.min(100 - width / 2, percent(item.x, 50)));
    const y = Math.max(height / 2, Math.min(100 - height / 2, percent(item.y, 50)));
    return {
      id, enabled: item.enabled !== false,
      word: typeof item.word === 'string' ? item.word.slice(0, 120) : '',
      forms: [...new Set(forms)].slice(0, 12),
      audioUrl: mediaUrl(item.audioUrl), audioEnabled: item.audioEnabled !== false,
      highlightEnabled: item.highlightEnabled !== false,
      liftImageUrl: mediaUrl(item.liftImageUrl), liftEnabled: item.liftEnabled !== false,
      liftFitToTarget: item.liftFitToTarget === true,
      liftOriginX: percent(item.liftOriginX, x),
      liftOriginY: percent(item.liftOriginY, Math.min(100, y + height / 2)),
      liftParentId: typeof item.liftParentId === 'string' ? item.liftParentId.replace(/[^a-z0-9_-]/gi, '').slice(0, 80) : '',
      liftZ: percent(item.liftZ, index),
      liftScale: percent(item.liftScale, 1.1, 1.02, 1.15),
      liftOutlineEnabled: item.liftOutlineEnabled === true,
      liftOutlineColor: outlineColor(item.liftOutlineColor),
      liftArrowAnchorX: optionalPercent(item.liftArrowAnchorX),
      liftArrowAnchorY: optionalPercent(item.liftArrowAnchorY),
      hitRegions: normalizeStoryHitRegions(item.hitRegions),
      hitRegionsEnabled: item.hitRegionsEnabled !== false,
      hitPriority: percent(item.hitPriority, 0, -1000, 1000),
      recognitionOnly: item.recognitionOnly === true,
      x, y,
      width, height,
    };
  });
  const byId = new Map(items.map(item => [item.id, item]));
  for (const item of items) {
    if (item.liftParentId === item.id || !byId.has(item.liftParentId)) item.liftParentId = '';
  }
  // لا يُسمح لحلقة ارتباط أن تحرّك العناصر بعضها ببعض إلى ما لا نهاية.
  const cyclic = new Set();
  for (const item of items) {
    const path = [], positions = new Map();
    let id = item.id;
    while (id && byId.has(id)) {
      if (positions.has(id)) {
        path.slice(positions.get(id)).forEach(member => cyclic.add(member));
        break;
      }
      positions.set(id, path.length); path.push(id);
      id = byId.get(id).liftParentId;
    }
  }
  for (const item of items) if (cyclic.has(item.id)) item.liftParentId = '';
  return {
    enabled: source.enabled === true,
    handEnabled: source.handEnabled !== false,
    handImageUrl: typeof source.handImageUrl === 'string' ? mediaUrl(source.handImageUrl) : DEFAULT_STORY_VOCABULARY_HAND,
    highlightEnabled: source.highlightEnabled !== false,
    audioEnabled: source.audioEnabled !== false,
    liftEnabled: source.liftEnabled === true,
    liftMotionEnabled: source.liftMotionEnabled !== false,
    liftLabelEnabled: source.liftLabelEnabled !== false,
    liftArrowEnabled: source.liftArrowEnabled !== false,
    imageClickEnabled: source.imageClickEnabled !== false,
    liftSceneUrl: mediaUrl(source.liftSceneUrl),
    liftForegroundUrl: mediaUrl(source.liftForegroundUrl),
    liftForegroundEnabled: source.liftForegroundEnabled !== false,
    liftForegroundZ: percent(source.liftForegroundZ, 90),
    items,
  };
}

export function normalizeStoryLearning(value) {
  const source = value && typeof value === 'object' ? value : {};
  const word = source.vocabulary && typeof source.vocabulary === 'object' ? source.vocabulary : {};
  return {
    readingFont: source.readingFont === 'cairo' ? 'cairo' : 'naskh',
    imageEnabled: source.imageEnabled !== false,
    audioEnabled: source.audioEnabled !== false,
    imageScene: normalizeStoryScene(source.imageScene),
    imageVocabulary: normalizeStoryImageVocabulary(source.imageVocabulary),
    vocabulary: {
      enabled: word.enabled === true,
      word: typeof word.word === 'string' ? word.word.slice(0, 120) : '',
      imageUrl: mediaUrl(word.imageUrl), imageEnabled: word.imageEnabled !== false,
      audioUrl: mediaUrl(word.audioUrl), audioEnabled: word.audioEnabled !== false,
    },
  };
}

export function storyReadingStyle(html) {
  return readStoryLearning(html).readingFont === 'naskh'
    ? { fontFamily:"var(--font-naskh), 'Noto Naskh Arabic', serif", fontWeight:700 }
    : {};
}

export function readStoryLearning(html) {
  const encoded = /\bdata-sp-learning\s*=\s*"([^"]*)"/i.exec(String(html || ''))?.[1];
  if (!encoded || encoded.length > 750_000) return normalizeStoryLearning();
  try { return normalizeStoryLearning(JSON.parse(decodeURIComponent(encoded))); }
  catch { return normalizeStoryLearning(); }
}

export function writeStoryLearning(html, value) {
  const clean = String(html || '').replace(/\sdata-sp-learning\s*=\s*"[^"]*"/gi, '');
  const encoded = encodeURIComponent(JSON.stringify(normalizeStoryLearning(value))).replace(/'/g, '%27');
  return clean.replace(/<([a-z][\w-]*)\b/i, `$& ${STORY_LEARNING_ATTR}="${encoded}"`);
}

export function hasStoryVocabulary(config) {
  const word = normalizeStoryLearning(config).vocabulary;
  return word.enabled && !!word.word.trim();
}

export function hasStoryImageVocabulary(config) {
  const learning = normalizeStoryLearning(config);
  return learning.imageEnabled && learning.imageVocabulary.enabled
    && learning.imageVocabulary.items.some(item => item.enabled && item.word.trim());
}

// إخفاء الصورة في نسخة العرض فقط؛ تبقى الروابط محفوظة في المحرر وفي بيانات الصفحة.
export function readableStoryPage(html) {
  if (readStoryLearning(html).imageEnabled) return html;
  return String(html || '')
    .replace(/<img\b[^>]*>/gi, '')
    .replace(/\bdata-sp-img\s*=\s*"[^"]*"/gi, 'data-sp-img=""')
    .replace(/background-image\s*:\s*url\([^)]*\)\s*;?/gi, '');
}
