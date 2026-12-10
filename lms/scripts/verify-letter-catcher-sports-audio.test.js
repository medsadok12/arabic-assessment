import { describe, expect, it } from 'vitest';
import { sportsAudioLexicalProof, verifySportsAudioWords } from './verify-letter-catcher-sports-audio.mjs';

const recognition = text => ({ RecognitionStatus: 'Success', NBest: [{ Lexical: text, Confidence: .95 }] });

describe('Independent sports recording identity', () => {
  it('accepts fully recognized compounds while ignoring only punctuation and vocalization', () => {
    expect(sportsAudioLexicalProof('قَفْزٌ بِالْحَبْلِ', recognition('قفز بالحبل.'))).toEqual({ text: 'قفز بالحبل', confidence: .95 });
  });
  it.each([['مَرْمًى', 'مرما'], ['كُرَةُ الطَّاوِلَةِ', 'كره الطاولة']])('allows the exact observed ASR spelling pair %s → %s and preserves its text', (expected, actual) => {
    expect(sportsAudioLexicalProof(expected, recognition(actual))).toEqual({ text: actual, confidence: .95, orthographicEquivalent: true });
  });
  it('does not extend spelling allowances to repeated labels, partial compounds, extra speech or other nouns', () => {
    for (const actual of ['مرما مرما', 'المرما', 'مرما جديد', 'مرمي', 'رما']) {
      expect(() => sportsAudioLexicalProof('مرمى', recognition(actual))).toThrow('sports_audio_lexical_mismatch');
    }
    for (const actual of ['كره', 'كرة', 'كره القدم', 'كره الطاولة كره الطاولة', 'هذه كره الطاولة', 'كرت الطاولة', 'كره الطاوله']) {
      expect(() => sportsAudioLexicalProof('كرة الطاولة', recognition(actual))).toThrow('sports_audio_lexical_mismatch');
    }
    expect(() => sportsAudioLexicalProof('كرة', recognition('كره'))).toThrow('sports_audio_lexical_mismatch');
    expect(() => sportsAudioLexicalProof('كرة القدم', recognition('كره القدم'))).toThrow('sports_audio_lexical_mismatch');
  });
  it('rejects omitted compound words, wrong tools, repeated nouns and extra speech', () => {
    for (const actual of ['كرة', 'كرة القدم كرة القدم', 'هذه كرة القدم', 'كرة اليد']) {
      expect(() => sportsAudioLexicalProof('كرة القدم', recognition(actual))).toThrow('sports_audio_lexical_mismatch');
    }
    expect(() => sportsAudioLexicalProof('قفز بالحبل', recognition('قفز حبل'))).toThrow('sports_audio_lexical_mismatch');
  });
  it('does not use a reference or display text as proof', () => {
    expect(() => sportsAudioLexicalProof('مرمى', { RecognitionStatus: 'NoMatch', NBest: [{ Lexical: 'مرمى' }] })).toThrow('sports_audio_recognition_unavailable');
    expect(() => sportsAudioLexicalProof('مرمى', { RecognitionStatus: 'Success', DisplayText: 'مرمى' })).toThrow('sports_audio_recognition_unavailable');
  });
  it('checks the remaining recordings after a mismatch and never sends expected text', async () => {
    const logs = [], requests = [];
    const replies = ['كرة السلة', 'ركوب الدراجة'];
    await expect(verifySportsAudioWords([{ key: 'football', text: 'كرة القدم', wav: new Uint8Array([1]) }, { key: 'cycling', text: 'ركوب الدراجة', wav: new Uint8Array([2]) }], {
      key: 'test-only', region: 'eastus', log: entry => logs.push(JSON.parse(entry)),
      request: async (url, options) => { requests.push({ url, options }); return { ok: true, status: 200, json: async () => recognition(replies.shift()) }; },
    })).rejects.toThrow('sports_audio_lexical_checks_failed_football');
    expect(logs.map(row => row.text)).toEqual(['كرة السلة', 'ركوب الدراجة']);
    expect(requests).toHaveLength(2);
    for (const { url, options } of requests) {
      expect(url).not.toContain('text=');
      expect(options.headers).not.toHaveProperty('Pronunciation-Assessment');
      expect(options.body).toBeInstanceOf(Uint8Array);
    }
  });
  it('honors one transient rate-limit retry without changing the expected phrase', async () => {
    const waits = []; let calls = 0;
    await verifySportsAudioWords([{ key: 'goal', text: 'مرمى', wav: new Uint8Array([1]) }], {
      key: 'test-only', region: 'eastus', log: () => {}, wait: async delay => waits.push(delay),
      request: async () => ++calls === 1
        ? { ok: false, status: 429, headers: { get: () => '2' } }
        : { ok: true, status: 200, json: async () => recognition('مرمى') },
    });
    expect(calls).toBe(2); expect(waits).toEqual([2000]);
  });
  it('logs a permitted spelling alternate explicitly without changing the recognized words', async () => {
    const logs = [];
    await verifySportsAudioWords([{ key: 'goal', text: 'مرمى', wav: new Uint8Array([1]) }], {
      key: 'test-only', region: 'eastus', log: entry => logs.push(JSON.parse(entry)),
      request: async () => ({ ok: true, status: 200, json: async () => recognition('مرما') }),
    });
    expect(logs).toEqual([{ key: 'goal', text: 'مرما', confidence: .95, orthographicEquivalent: true }]);
  });
});
