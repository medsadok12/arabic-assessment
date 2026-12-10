import { readFileSync, existsSync } from 'node:fs';
import { createHash } from 'node:crypto';
import { describe, it, expect } from 'vitest';
import { validateSportsAudioManifestPath } from '../scripts/verify-letter-catcher-sports-audio.mjs';

const root = new URL('../', import.meta.url);
const folder = new URL('content/letter-catcher/sports-20261210/', root);
const read = name => JSON.parse(readFileSync(new URL(name, folder), 'utf8'));
const manifest = read('manifest.json');
const audio = read('audio-production.json');
const words = manifest.words;
const plain = text => text.normalize('NFC').replace(/[\u064B-\u0652\u0670\u0640]/g, '');
const approved = ['سباحة', 'شطرنج', 'غميضة', 'قفز بالحبل', 'ركوب الخيل', 'ركوب الدراجة', 'كرة القدم', 'كرة السلة', 'كرة اليد', 'الكرة الطائرة', 'تنس', 'كرة الطاولة', 'جري', 'كرة', 'حبل', 'مضرب', 'مرمى', 'صافرة', 'دمية', 'مكعبات', 'بالون', 'طائرة ورقية', 'أرجوحة', 'زحليقة'];
const correctedAudioBasenames = new Map([
  ['racket', 'racket-tanween-v3.mp3'], ['swing', 'swing-tanween-v3.mp3'],
  ['blocks', 'blocks-tanween-v3.mp3'], ['whistle', 'whistle-tanween-v3.mp3'],
]);

describe('approved Sports and Games content', () => {
  it('contains the exact approved 24 labels in one topic, without duplicating the transport noun', () => {
    expect(manifest.category).toBe('الرياضة والألعاب');
    expect(manifest.total).toBe(24);
    expect(words.map(row => plain(row.sourceText))).toEqual(approved);
    expect(new Set(words.map(row => row.id)).size).toBe(24);
    expect(words.some(row => row.word === 'دراجة')).toBe(false);
  });

  it('preserves twelve identities, including renamed activities, and retires nine without recycling IDs', () => {
    expect(words.filter(row => row.existingId)).toHaveLength(12);
    expect(words.filter(row => !row.existingId)).toHaveLength(12);
    expect(manifest.archivedIds).toHaveLength(9);
    expect(new Set(manifest.archivedIds).size).toBe(9);
    expect(manifest.archivedIds.every(id => !words.some(row => row.id === id))).toBe(true);
    expect(words.find(row => row.key === 'cycling').id).toBe('4fdee180-aeb4-4e47-be4d-c36333efd6c4');
    expect(words.find(row => row.key === 'tennis').id).toBe('5f88c319-330f-4694-a950-2c915b75cb7b');
    expect(words.find(row => row.key === 'hide-and-seek').id).toBe('1b677a04-455b-4531-a66e-57cb995876f3');
  });

  it('reconstructs every vocalized source from one missing letter and supplies exactly three distinct choices', () => {
    for (const row of words) {
      expect(row.maskedWord.match(/_/g)).toHaveLength(1);
      expect(row.maskedWord.replace('_', row.missingLetter)).toBe(row.sourceText);
      expect(row.options).toHaveLength(3);
      expect(new Set(row.options).size).toBe(3);
      expect(row.options).toContain(plain(row.missingLetter));
      expect(row.options.every(choice => plain(choice).length === 1 && choice === plain(choice))).toBe(true);
    }
  });

  it('binds every label to a fixed picture and its own unique recording from the approved voice', () => {
    expect(audio.recordings).toHaveLength(24);
    expect(new Set(audio.recordings.map(row => row.sourceSha256)).size).toBe(24);
    for (const row of words) {
      const basename = correctedAudioBasenames.get(row.key) || `${row.key}.mp3`;
      expect(row.imageUrl).toBe(`/games/letter-catcher/sports-20261210/${row.key}.webp`);
      expect(row.audioUrl).toBe(`/games/letter-catcher/sports-20261210/audio/${basename}`);
      for (const url of [row.imageUrl, row.audioUrl]) expect(existsSync(new URL(`public${url}`, root))).toBe(true);
      const record = audio.recordings.find(item => item.key === row.key);
      expect(validateSportsAudioManifestPath(record)).toBe(basename);
      expect(record.text).toBe(row.sourceText);
      expect(record.url).toBe(row.audioUrl);
      expect(record.voiceId).toBe('A9ATTqUUQ6GHu0coCz8t');
      expect(record.finalLufs).toBeGreaterThan(-24.8);
      expect(record.finalLufs).toBeLessThan(-23.2);
      expect(createHash('sha256').update(readFileSync(new URL(record.file, root))).digest('hex')).toBe(record.sha256);
    }
  });

  it.each([...correctedAudioBasenames])('rejects legacy or unapproved %s audio paths while allowing only its exact correction', (key, approvedBasename) => {
    const record = (key, basename) => ({ key,
      file: `public/games/letter-catcher/sports-20261210/audio/${basename}`,
      url: `/games/letter-catcher/sports-20261210/audio/${basename}` });
    const corrected = record(key, approvedBasename);
    expect(validateSportsAudioManifestPath(corrected)).toBe(approvedBasename);
    for (const basename of [`${key}.mp3`, `${key}-tanween-v2.mp3`, `${key}-tanween-v4.mp3`, `../${approvedBasename}`, `${approvedBasename}?version=3`]) {
      expect(() => validateSportsAudioManifestPath(record(key, basename))).toThrow('sports_audio_manifest_path');
    }
    expect(() => validateSportsAudioManifestPath({ ...corrected, url: `/games/letter-catcher/sports-20261210/audio/${key}.mp3` })).toThrow('sports_audio_manifest_path');
    expect(() => validateSportsAudioManifestPath(record('ball', 'ball-tanween-v3.mp3'))).toThrow('sports_audio_manifest_path');
    expect(() => validateSportsAudioManifestPath(record(`${key}-tanween-v3`, approvedBasename))).toThrow('sports_audio_manifest_path');
  });

  it('keeps the appropriate maqsur and construct-state endings rather than forcing dammatan everywhere', () => {
    expect(words.find(row => row.key === 'goal').sourceText).toBe('مَرْمًى');
    expect(words.find(row => row.key === 'football').sourceText).toBe('كُرَةُ الْقَدَمِ');
    expect(words.find(row => row.key === 'volleyball').sourceText).toBe('الْكُرَةُ الطَّائِرَةُ');
    expect(words.find(row => row.key === 'kite').sourceText).toBe('طَائِرَةٌ وَرَقِيَّةٌ');
  });
});
