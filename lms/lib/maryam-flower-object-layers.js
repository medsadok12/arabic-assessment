import { readStoryLearning, writeStoryLearning } from './story-learning.js';

const withoutSettings = html => String(html).replace(/\sdata-sp-learning\s*=\s*"[^"]*"/gi, '')
  .replace(/\sdata-sp-vocabulary-accent="red"/gi, '');

// Complete first-time object configuration. Persistence is guarded separately by the live row version.
export function applyMaryamFlowerImageObjects(content, pages) {
  const originals = String(content).split('<!-- PAGE -->');
  if (originals.length !== 6 || pages.length !== originals.length) throw new Error('تغير عدد صفحات مريم والزهرة');
  return originals.map((html, index) => {
    const page = pages[index];
    const configuredImage = /\bdata-sp-img="([^"]*)"/i.exec(html)?.[1];
    const displayedImage = /<img\b[^>]*\bsrc="([^"]*)"/i.exec(html)?.[1];
    if (page.pageNumber !== index + 1 || configuredImage !== page.imageUrl || displayedImage !== page.imageUrl) {
      throw new Error('تغيرت صورة الصفحة الأصلية');
    }
    const previous = readStoryLearning(html);
    if (previous.imageVocabulary.enabled || previous.imageVocabulary.items.length) throw new Error('توجد إعدادات معلم؛ راجعها قبل الاستبدال');
    const next = writeStoryLearning(html, { ...previous, readingFont: 'naskh', imageVocabulary: page.imageVocabulary })
      .replace(/<([a-z][\w-]*)\b/i, '$& data-sp-vocabulary-accent="red"');
    if (withoutSettings(next) !== withoutSettings(html)) throw new Error('تغير متن القصة أو رسمها الأصلي');
    const restored = readStoryLearning(next).imageVocabulary;
    if (restored.items.length !== page.imageVocabulary.items.length) throw new Error('لم تحفظ عناصر الصفحة كاملة');
    if (restored.items.some(item => !item.enabled || !item.word || !item.audioUrl || !item.liftImageUrl || item.recognitionOnly)) {
      throw new Error('عنصر دون صورة مستقلة أو اسم أو تسجيل');
    }
    return next;
  }).join('<!-- PAGE -->');
}
