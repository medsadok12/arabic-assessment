import { describe, expect, it } from 'vitest';
import { natureAudioLexicalProof } from './verify-letter-catcher-nature-audio.mjs';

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
});
