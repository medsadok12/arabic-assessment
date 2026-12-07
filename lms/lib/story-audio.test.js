import { describe, it, expect, beforeAll } from 'vitest';
import {
  normalizeStoryAudioType, storyAudioPathFromUrl, storyAudioPublicUrl,
  splitStoryPages, normalizePageAudio, setPageAudioAt, pageAudioError,
} from './story-audio.js';

const SUPA = 'https://proj.supabase.co';

beforeAll(() => {
  process.env.NEXT_PUBLIC_SUPABASE_URL = SUPA;
});

describe('normalizeStoryAudioType', () => {
  it('يحذف معاملات الترميز من نوع التسجيل', () => {
    expect(normalizeStoryAudioType('audio/webm;codecs=opus')).toBe('audio/webm');
    expect(normalizeStoryAudioType('audio/mp4;codecs=mp4a.40.2')).toBe('audio/mp4');
  });

  it('يستنتج النوع من الامتداد حين يكون نوع الملف فارغاً', () => {
    expect(normalizeStoryAudioType('', 'قراءة.m4a')).toBe('audio/mp4');
    expect(normalizeStoryAudioType(undefined, 'story.MP3')).toBe('audio/mpeg');
  });

  it('يرفض الملفات غير الصوتية', () => {
    expect(normalizeStoryAudioType('image/png', 'x.png')).toBeNull();
    expect(normalizeStoryAudioType('text/html', 'x.html')).toBeNull();
  });
});

describe('storyAudioPathFromUrl', () => {
  it('يقبل رابطاً عاماً داخل مجلد صوت القصص ويُرجع مساره', () => {
    const url = storyAudioPublicUrl('stories/audio/abc-1.mp3');
    expect(url).toBe(`${SUPA}/storage/v1/object/public/media/stories/audio/abc-1.mp3`);
    expect(storyAudioPathFromUrl(url)).toBe('stories/audio/abc-1.mp3');
  });

  it('يرفض روابط خارج مجلد صوت القصص أو من نطاق آخر', () => {
    expect(storyAudioPathFromUrl(`${SUPA}/storage/v1/object/public/media/promo.mp4`)).toBeNull();
    expect(storyAudioPathFromUrl(`${SUPA}/storage/v1/object/public/media/stories/audio/../../promo.mp4`)).toBeNull();
    expect(storyAudioPathFromUrl('https://evil.example.com/stories/audio/x.mp3')).toBeNull();
    expect(storyAudioPathFromUrl(null)).toBeNull();
  });

  it('يقبل تسجيلات صفحات نور والعصفور الثماني في المجلد الأصلي للاستيراد والحفظ', () => {
    const paths = Array.from({ length: 8 }, (_, i) =>
      `stories/noor-and-the-bird-level-1/page-audio-0${i + 1}-0123456789abcdef.mp3`);
    const urls = paths.map(storyAudioPublicUrl);
    expect(urls.map(storyAudioPathFromUrl)).toEqual(paths);
    expect(storyAudioPathFromUrl(`${urls[0]}?v=2`)).toBe(paths[0]);
    expect(pageAudioError(urls)).toBeNull();
  });

  it('لا يوسع استثناء الاستيراد إلى مصادر أجنبية أو كلمات أو صور أو مسارات مشوهة', () => {
    const directory = 'stories/noor-and-the-bird-level-1/';
    const names = [
      'word-audio-01-0123456789abcdef.mp3', 'object-audio-01-bird-0123456789abcdef.mp3',
      'scene-01-0123456789abcdef.webp', 'page-audio-00-0123456789abcdef.mp3',
      'page-audio-09-0123456789abcdef.mp3', 'page-audio-1-0123456789abcdef.mp3',
      'page-audio-01-short.mp3', 'page-audio-01-0123456789abcdef.webp',
      '../audio/x.mp3', '%2e%2e/audio/x.mp3', '%252e%252e%252faudio/x.mp3',
      'page-audio-01-0123456789abcdef.mp3/extra',
    ];
    const urls = names.map(name => storyAudioPublicUrl(directory + name));
    urls.push(storyAudioPublicUrl('stories/another-story/page-audio-01-0123456789abcdef.mp3'));
    urls.push(`https://evil.example.com/storage/v1/object/public/media/${directory}page-audio-01-0123456789abcdef.mp3`);
    urls.push(`${SUPA}/storage/v1/object/public/another-bucket/${directory}page-audio-01-0123456789abcdef.mp3`);
    urls.forEach(url => expect(storyAudioPathFromUrl(url)).toBeNull());
    expect(pageAudioError([urls[0]])).toBe('رابط صوت غير صالح');
  });
});

describe('splitStoryPages', () => {
  it('يقسّم على فاصل الصفحات ويتجاهل الصفحات الفارغة — نفس فهرسة القارئ', () => {
    const content = '<p>أ</p>\n<!-- PAGE -->\n  \n<!-- PAGE -->\n<p>ب</p>';
    expect(splitStoryPages(content)).toEqual(['<p>أ</p>', '<p>ب</p>']);
    expect(splitStoryPages('')).toEqual([]);
    expect(splitStoryPages(null)).toEqual([]);
  });
});

describe('normalizePageAudio', () => {
  it('يضبط المصفوفة على عدد الصفحات بالضبط مع null للصفحات بلا صوت', () => {
    expect(normalizePageAudio(['a', '', null], 4)).toEqual(['a', null, null, null]);
    expect(normalizePageAudio(['a', 'b', 'c'], 2)).toEqual(['a', 'b']);
    expect(normalizePageAudio(null, 2)).toEqual([null, null]);
    expect(normalizePageAudio([{ x: 1 }, 5], 2)).toEqual([null, null]);
  });
});

describe('setPageAudioAt', () => {
  it('يضع صوت صفحة واحدة ويُبقي أصوات بقية الصفحات كما هي', () => {
    expect(setPageAudioAt(['a', null, 'c'], 3, 1, 'b')).toEqual(['a', 'b', 'c']);
    expect(setPageAudioAt([], 6, 0, 'p1')).toEqual(['p1', null, null, null, null, null]);
    expect(setPageAudioAt(['a', 'b'], 2, 0, 'new')).toEqual(['new', 'b']);
  });

  it('لا يغيّر المصفوفة الأصلية', () => {
    const list = ['a', null];
    setPageAudioAt(list, 2, 1, 'b');
    expect(list).toEqual(['a', null]);
  });

  it('يرفض صفحة خارج القصة المحفوظة', () => {
    expect(setPageAudioAt(['a'], 2, 2, 'x')).toBeNull();
    expect(setPageAudioAt(['a'], 2, -1, 'x')).toBeNull();
    expect(setPageAudioAt(['a'], 2, 1.5, 'x')).toBeNull();
    expect(setPageAudioAt(['a'], 2, '1', 'x')).toBeNull();
    expect(setPageAudioAt([], 0, 0, 'x')).toBeNull();
  });
});
