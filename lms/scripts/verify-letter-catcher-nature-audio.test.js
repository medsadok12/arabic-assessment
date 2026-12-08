import { describe, expect, it } from 'vitest';
import { natureAudioLexicalProof, verifyNatureAudioWords } from './verify-letter-catcher-nature-audio.mjs';

const recognized = lexical => ({ RecognitionStatus: 'Success', NBest: [{ Lexical: lexical, Confidence: .97 }] });

describe('Nature replacement recording identity', () => {
  it('accepts the same Arabic noun with punctuation and diacritics', () => {
    expect(natureAudioLexicalProof('شَجَرَةٌ', recognized('شجرة.'))).toEqual({ noun: 'شجرة', confidence: .97 });
  });
  it('rejects another noun even when recognition succeeds', () => {
    expect(() => natureAudioLexicalProof('نَهْرٌ', recognized('بحر'))).toThrow('nature_audio_lexical_mismatch');
  });
  it('rejects repetitions and extra words instead of accepting a matching substring', () => {
    for (const actual of ['نهر نهر', 'هذا نهر', 'نهر،نهر']) {
      expect(() => natureAudioLexicalProof('نهر', recognized(actual))).toThrow('nature_audio_lexical_mismatch');
    }
  });
  it('requires independent successful lexical recognition', () => {
    expect(() => natureAudioLexicalProof('حَجَرٌ', { RecognitionStatus: 'NoMatch', NBest: [{ Lexical: 'حجر' }] })).toThrow('nature_audio_recognition_unavailable');
    expect(() => natureAudioLexicalProof('حَجَرٌ', { RecognitionStatus: 'Success', DisplayText: 'حجر' })).toThrow('nature_audio_recognition_unavailable');
  });
  it('checks the remaining recordings after a mismatch and fails the whole batch', async () => {
    const replies = [recognized('شلالون'), recognized('نهر')], requests = [], logs = [];
    const files = [{ key: 'waterfall', word: 'شلال', wav: new Uint8Array([1]) }, { key: 'river', word: 'نهر', wav: new Uint8Array([2]) }];
    await expect(verifyNatureAudioWords(files, {
      key: 'test-only', region: 'eastus', log: value => logs.push(JSON.parse(value)),
      request: async (url, options) => {
        requests.push(options);
        return { ok: true, json: async () => replies.shift() };
      },
    })).rejects.toThrow('nature_audio_lexical_checks_failed_waterfall');
    expect(logs).toEqual([{ key: 'waterfall', noun: 'شلالون', confidence: .97 }, { key: 'river', noun: 'نهر', confidence: .97 }]);
    expect(requests).toHaveLength(2);
    expect(requests.every(options => !Object.hasOwn(options.headers, 'Pronunciation-Assessment'))).toBe(true);
  });
});
