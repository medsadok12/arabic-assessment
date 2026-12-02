import { describe, expect, it } from 'vitest';
import { htmlToText } from './html-text';
import { alignReadAlongWords, normalizeReadAlongWord, readAlongActiveWord, readAlongWords } from './story-read-along';

const recognized = (items) => ({ phrases: [{ words: items.map(([text, start, duration]) => ({ text, offsetMilliseconds: start, durationMilliseconds: duration })) }] });

describe('readAlongWords', () => {
  it('preserves Arabic display, punctuation and UTF-16 offsets while ignoring standalone decoration', () => {
    const text = '👋 أَنا،\n«أَعيشُ» ... 5';
    expect(readAlongWords(text)).toEqual([
      { index: 0, text: 'أَنا،', start: 3, end: 8 },
      { index: 1, text: '«أَعيشُ»', start: 9, end: 17 },
      { index: 2, text: '5', start: 22, end: 23 },
    ]);
  });
  it('shares one canonical word across inline formatting and separates blocks and BR', () => {
    const html = '<p>أَنا أَع<em>يشُ</em> مع</p><p>عائِلَتي<br>الصَّغيرة.</p><img alt="not spoken"><script>hidden</script>';
    expect(readAlongWords(htmlToText(html)).map(word => word.text)).toEqual(['أَنا', 'أَعيشُ', 'مع', 'عائِلَتي', 'الصَّغيرة.']);
  });
  it('normalizes only matching text, never the displayed spelling', () => {
    expect(normalizeReadAlongWord('«إِلَىٰ»')).toBe('الي');
    expect(normalizeReadAlongWord('أَصْدِقائِي،')).toBe('اصدقائي');
    expect(normalizeReadAlongWord('٢٣')).toBe('23');
    expect(normalizeReadAlongWord('«…»')).toBe('');
  });
});

describe('alignReadAlongWords', () => {
  it('uses actual word start/end times with Arabic vowel and punctuation differences', () => {
    const html = '<p>أَنا أَعيشُ مَعَ عائِلَتي.</p>';
    const result = alignReadAlongWords(html, recognized([['أنا', 250, 180], ['أعيش', 520, 600], ['مع', 1500, 250], ['عائلتي،', 2100, 700]]));
    expect(result).toEqual([
      { index: 0, start: .25, end: .43 }, { index: 1, start: .52, end: 1.12 },
      { index: 2, start: 1.5, end: 1.75 }, { index: 3, start: 2.1, end: 2.8 },
    ]);
  });
  it('keeps repeated words at their own spoken position and ignores an extra intro', () => {
    const html = '<p>أنا أحب أمي. أنا أحب أبي.</p>';
    const result = alignReadAlongWords(html, recognized([['اسمع', 0, 200], ['أنا', 500, 100], ['أحب', 650, 200], ['أمي', 1000, 300], ['أنا', 1900, 100], ['أحب', 2200, 200], ['أبي', 2600, 300]]));
    expect(result.map(word => [word.index, word.start])).toEqual([[0, .5], [1, .65], [2, 1], [3, 1.9], [4, 2.2], [5, 2.6]]);
  });
  it('merges recognizer fragments using their measured boundaries, without dividing durations', () => {
    expect(alignReadAlongWords('<p>وَعائِلَتي سَعيدةٌ.</p>', recognized([['و', 100, 80], ['عائلتي', 180, 420], ['سعيدة', 900, 400]]))).toEqual([
      { index: 0, start: .1, end: .6 }, { index: 1, start: .9, end: 1.3 },
    ]);
  });
  it('does not fabricate individual times for words merged by the recognizer', () => {
    expect(alignReadAlongWords('<p>في البلد الجميل</p>', recognized([['فيالبلد', 100, 800], ['الجميل', 1100, 500]]))).toEqual([]);
  });
  it('rejects unrelated speech and edited source with low coverage', () => {
    const audio = recognized([['أنا', 0, 200], ['أحب', 350, 200], ['أمي', 700, 300]]);
    expect(alignReadAlongWords('<p>أنا أحب أمي.</p>', audio)).toHaveLength(3);
    expect(alignReadAlongWords('<p>هذا باب المدرسة.</p>', audio)).toEqual([]);
    expect(alignReadAlongWords('<p>أنا أحب أمي وأبي وأختي كثيرًا اليوم.</p>', audio)).toEqual([]);
  });
  it('can omit one unreliable word at sufficient coverage, retaining original display indexes', () => {
    const result = alignReadAlongWords('أنا أحب لون البيت الجميل', recognized([['أنا', 0, 200], ['أحب', 300, 200], ['لحن', 600, 200], ['البيت', 900, 200], ['الجميل', 1200, 200]]));
    expect(result.map(word => word.index)).toEqual([0, 1, 3, 4]);
  });
  it.each([
    { text: 'أنا', offsetMilliseconds: -1, durationMilliseconds: 100 },
    { text: 'أنا', offsetMilliseconds: 0, durationMilliseconds: -1 },
    { text: 'أنا', offsetMilliseconds: NaN, durationMilliseconds: 100 },
    { text: 'أنا', offsetMilliseconds: 0, durationMilliseconds: Infinity },
    { text: 'أنا', offsetMilliseconds: 1e308, durationMilliseconds: 1e308 },
    { text: 'أنا', offsetMilliseconds: '0', durationMilliseconds: 100 },
  ])('rejects invalid timing metadata %#', word => {
    expect(alignReadAlongWords('أنا', { phrases: [{ words: [word] }] })).toEqual([]);
  });
  it('rejects reversed recognition clocks and missing word-level data', () => {
    expect(alignReadAlongWords('أنا أحب', recognized([['أنا', 500, 100], ['أحب', 100, 100]]))).toEqual([]);
    expect(alignReadAlongWords('أنا', { phrases: [{ text: 'أنا' }] })).toEqual([]);
    expect(alignReadAlongWords('أنا', null)).toEqual([]);
  });
});

describe('readAlongActiveWord', () => {
  const timings = [{ index: 0, start: .2, end: .4 }, { index: 1, start: .7, end: 1.1 }, { index: 2, start: 2, end: 2.5 }];
  it('leaves leading silence normal, holds through pauses and advances at the next actual start', () => {
    expect(readAlongActiveWord(timings, .1)).toBe(-1);
    expect(readAlongActiveWord(timings, .2)).toBe(0);
    expect(readAlongActiveWord(timings, .65)).toBe(0);
    expect(readAlongActiveWord(timings, .7)).toBe(1);
    expect(readAlongActiveWord(timings, 1.9)).toBe(1);
    expect(readAlongActiveWord(timings, 2.7)).toBe(-1);
  });
  it('supports seeking backwards and avoids holding a highlight across omitted source words', () => {
    expect(readAlongActiveWord(timings, 2.2)).toBe(2);
    expect(readAlongActiveWord(timings, .3)).toBe(0);
    expect(readAlongActiveWord([{ index: 0, start: 0, end: .3 }, { index: 2, start: 1, end: 1.3 }], .8)).toBe(-1);
  });
  it('fails closed for malformed or stale timing input', () => {
    expect(readAlongActiveWord([], 1)).toBe(-1);
    expect(readAlongActiveWord(timings, NaN)).toBe(-1);
    expect(readAlongActiveWord([{ index: 0, start: 1, end: 0 }], 1)).toBe(-1);
    expect(readAlongActiveWord([{ index: 0, start: 0, end: 1 }, { index: 0, start: 1, end: 2 }], 1)).toBe(-1);
  });
});
