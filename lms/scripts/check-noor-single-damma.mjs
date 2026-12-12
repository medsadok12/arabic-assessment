// Run with node; no browser or production mutation.
import assert from 'node:assert/strict';
import { NOOR_OLD_NAME, NOOR_NAME, NOOR_STORIES, NOOR_AUDIO_PREFIX, noorMD5, correctNoorStory, noorCorrectionSQL } from './noor-single-damma-correction.mjs';
import { normalizeStoryAudioType, storyAudioPathFromUrl } from '../lib/story-audio.js';

const source = key => `${NOOR_AUDIO_PREFIX}${key}-${'a'.repeat(16)}.mp3`;
const media = Object.fromEntries(['name', 'bird-1', 'bird-3', 'bird-6', 'rabbit-1', 'rabbit-2', 'rabbit-8'].map(key => [key, source(key)]));
const readConfig = html => JSON.parse(decodeURIComponent(html.match(/data-sp-learning="([^"]*)"/)[1]));
function fixture(slug) {
  const config = NOOR_STORIES[slug];
  const pages = Array.from({ length: config.pages }, (_, index) => {
    const settings = { readingFont: 'naskh', imageEnabled: false, audioEnabled: false,
      imageScene: { backgroundEnabled: false, labelEnabled: false, motionEnabled: false, items: [
        { id: 'noor', word: NOOR_OLD_NAME, audioUrl: config.objectAudio, imageUrl: '/preserve.webp', imageEnabled: true,
          audioEnabled: false, arrowEnabled: false, motionEnabled: false, x: 12.43, y: 8.9, width: 40, height: 80, parentId: 'bench' },
        { id: 'bench', word: 'مَقْعَدٌ', audioUrl: '/keep.mp3', imageUrl: '/keep.webp', x: 33 },
      ] }, vocabulary: { enabled: false, word: 'زَهْرَةٌ', audioUrl: '/another-keep.mp3' } };
    return `<div data-sp-learning="${encodeURIComponent(JSON.stringify(settings))}" data-sp-img="/original-${index}.webp"><img src="/original-${index}.webp"><p>${config.narrationPages.includes(index + 1) ? NOOR_OLD_NAME + ' سَعِيدَةٌ.' : 'الْعُصْفُورُ يَطِيرُ!'}</p></div>`;
  });
  return { id: config.id, slug, status: 'published', updated_at: config.updatedAt,
    title: `${NOOR_OLD_NAME} وَالْعُصْفُورُ`, content: pages.join('\n<!-- PAGE -->\n'),
    page_audio: Array.from({ length: config.pages }, (_, index) => config.narrationSources[index + 1] || `/keep-page-${index + 1}.mp3`), audio_url: null };
}
const snapshots = [], updates = [];
for (const slug of Object.keys(NOOR_STORIES)) {
  const row = fixture(slug), original = structuredClone(row), config = NOOR_STORIES[slug];
  const fingerprint = { contentMD5: noorMD5(row.content), updatedAt: row.updated_at };
  const result = correctNoorStory(row, media, fingerprint);
  assert.deepEqual(row, original, 'The snapshot must not be mutated');
  assert.deepEqual(result.counts, { narration: 3, sceneLabels: config.pages, titles: 1 });
  const before = row.content.split('<!-- PAGE -->'), after = result.content.split('<!-- PAGE -->');
  assert.equal(result.title, row.title.replace(NOOR_OLD_NAME, NOOR_NAME));
  for (let i = 0; i < config.pages; i++) {
    const a = readConfig(before[i]), b = readConfig(after[i]);
    assert.equal(b.imageScene.items[0].word, NOOR_NAME);
    assert.equal(b.imageScene.items[0].audioUrl, media.name);
    b.imageScene.items[0].word = NOOR_OLD_NAME; b.imageScene.items[0].audioUrl = config.objectAudio;
    assert.deepEqual(b, a, 'All geometry, media, linkage, arrows and independent toggles survive');
    assert.equal(after[i].replace(encodeURIComponent(NOOR_NAME), encodeURIComponent(NOOR_OLD_NAME)).replace(encodeURIComponent(media.name), encodeURIComponent(config.objectAudio)).replace(NOOR_NAME, NOOR_OLD_NAME), before[i], 'No unrelated HTML reserialization');
    assert.equal(result.page_audio[i], config.narrationPages.includes(i + 1) ? media[`${config.key}-${i + 1}`] : row.page_audio[i]);
  }
  assert.throws(() => correctNoorStory({ ...row, content: row.content + '<p>teacher edit</p>' }, media, fingerprint), /Teacher story changed/);
  assert.throws(() => correctNoorStory({ ...row, updated_at: '2026-12-12T00:00:00Z' }, media, fingerprint), /Teacher story changed/);
  const changedAudio = structuredClone(row); changedAudio.page_audio[0] = '/teacher.mp3';
  assert.throws(() => correctNoorStory(changedAudio, media, fingerprint), /Teacher narration changed/);
  assert.throws(() => correctNoorStory(row, { ...media, name: 'https://example.test/name.mp3' }, fingerprint), /Unverified isolated/);
  const missing = { ...media }; delete missing[`${config.key}-${config.narrationPages[0]}`];
  assert.throws(() => correctNoorStory(row, missing, fingerprint), /Unverified Noor narration/);
  snapshots.push(row); updates.push(result);
}
const sql = noorCorrectionSQL(updates);
assert.match(sql, /^BEGIN;/);
assert.match(sql, /ORDER BY id FOR UPDATE/);
assert.match(sql, /md5\(s.content\)=e.content_md5/);
assert.match(sql, /s.page_audio=e.page_audio/);
assert.match(sql, /s.audio_url IS NOT DISTINCT FROM e.audio_url/);
assert.match(sql, /IF matched<>2 THEN RAISE EXCEPTION/);
assert.match(sql, /IF changed<>2 THEN RAISE EXCEPTION/);
assert.match(sql, /COMMIT;\n$/);
assert.throws(() => noorCorrectionSQL(updates.slice(0,1)), /Both Noor stories/);
assert.throws(() => noorCorrectionSQL([updates[0], updates[0]]), /Both Noor stories/);
process.env.NEXT_PUBLIC_SUPABASE_URL = 'https://uqspozzkzyytwwidojxv.supabase.co';
const wavSource = source('bird-1').replace(/\.mp3$/, '.wav');
const bird = snapshots[0];
assert.equal(correctNoorStory(bird, { ...media, 'bird-1': wavSource }, { contentMD5: noorMD5(bird.content), updatedAt: bird.updated_at }).page_audio[0], wavSource);
assert.equal(normalizeStoryAudioType('audio/wav', wavSource), 'audio/wav');
assert.equal(storyAudioPathFromUrl(wavSource), wavSource.split('/media/')[1]);
console.log(JSON.stringify({ noorCorrectionChecks: 'passed', stories: 2, narrativeCorrections: 6, labels: 14, titles: 2,
  unaffectedNarrationsPreserved: 8, losslessWavSupported: true, atomicCompareAndSwap: true, databaseModified: false }));
