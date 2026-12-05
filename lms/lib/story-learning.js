// إعدادات مستقلة لكل صفحة، محفوظة مع HTML الصفحة لتتحرك معها عند إعادة الترتيب.
// لا تُضاف كلمة البطاقة إلى النص المقروء أو توقيتاته.
export const STORY_LEARNING_ATTR = 'data-sp-learning';

function mediaUrl(value) {
  const url = typeof value === 'string' ? value.trim().slice(0, 2048) : '';
  if (url.startsWith('/') && !url.startsWith('//') && !url.includes('\\')) return url;
  try { return new URL(url).protocol === 'https:' ? url : ''; } catch { return ''; }
}

export function normalizeStoryLearning(value) {
  const source = value && typeof value === 'object' ? value : {};
  const word = source.vocabulary && typeof source.vocabulary === 'object' ? source.vocabulary : {};
  return {
    readingFont: source.readingFont === 'naskh' ? 'naskh' : 'cairo',
    imageEnabled: source.imageEnabled !== false,
    audioEnabled: source.audioEnabled !== false,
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
  if (!encoded || encoded.length > 30_000) return normalizeStoryLearning();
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

// إخفاء الصورة في نسخة العرض فقط؛ تبقى الروابط محفوظة في المحرر وفي بيانات الصفحة.
export function readableStoryPage(html) {
  if (readStoryLearning(html).imageEnabled) return html;
  return String(html || '')
    .replace(/<img\b[^>]*>/gi, '')
    .replace(/\bdata-sp-img\s*=\s*"[^"]*"/gi, 'data-sp-img=""')
    .replace(/background-image\s*:\s*url\([^)]*\)\s*;?/gi, '');
}
