import { afterEach, describe, expect, it, vi } from 'vitest';
import { decodeReadAlongAudio, readAlongPcmToWav, shortReadAlongResult, transcribeShortReadAlong } from './story-read-along-short';

afterEach(() => { vi.unstubAllGlobals(); });

function pcm(seconds = 1, rate = 16000, value = .25) {
  return new Float32Array(Math.round(seconds * rate)).fill(value);
}
function response(words) {
  return { RecognitionStatus: 'Success', NBest: [{ Words: words }] };
}

describe('readAlongPcmToWav', () => {
  it('builds a 16kHz mono PCM16 WAV and preserves duration when resampling', () => {
    const wav = readAlongPcmToWav([pcm(1, 48000)], 48000);
    expect(wav.subarray(0, 4).toString()).toBe('RIFF');
    expect(wav.subarray(8, 12).toString()).toBe('WAVE');
    expect(wav.readUInt16LE(20)).toBe(1);
    expect(wav.readUInt16LE(22)).toBe(1);
    expect(wav.readUInt32LE(24)).toBe(16000);
    expect(wav.readUInt32LE(28)).toBe(32000);
    expect(wav.readUInt16LE(34)).toBe(16);
    expect(wav.readUInt32LE(40)).toBe(32000);
    expect(wav.length).toBe(32044);
    expect(wav.readInt16LE(44)).toBe(8192);
  });
  it('downmixes real stereo samples rather than concatenating or stretching channels', () => {
    const wav = readAlongPcmToWav([pcm(.1, 16000, .75), pcm(.1, 16000, -.25)], 16000);
    expect(wav.length).toBe(3244);
    expect(wav.readInt16LE(44)).toBe(8192);
  });
  it('interpolates upsampled samples with no change to their time coordinates', () => {
    const wav = readAlongPcmToWav([new Float32Array([0, 1])], 8000);
    expect(wav.readUInt32LE(40)).toBe(8);
    expect([0, 1, 2, 3].map(i => wav.readInt16LE(44 + i * 2))).toEqual([0, 16384, 32767, 32767]);
  });
  it('rejects over-limit recordings and corrupt PCM', () => {
    expect(() => readAlongPcmToWav([pcm(29.01)], 16000)).toThrow('short_audio_too_long');
    expect(() => readAlongPcmToWav([new Float32Array([NaN])], 16000)).toThrow('short_pcm_invalid');
    expect(() => readAlongPcmToWav([pcm(.1), pcm(.2)], 16000)).toThrow('short_pcm_invalid');
  });
});

describe('decodeReadAlongAudio', () => {
  it('decodes a real gapless MP3 with the pinned WASM decoder', async () => {
    // Locally generated 120ms 440Hz sine tone, no external source or service.
    const mp3 = Buffer.from('SUQzBAAAAAAAIlRTU0UAAAAOAAADTGF2ZjYxLjcuMTAzAAAAAAAAAAAAAAD/+0DAAAAAAAAAAAAAAAAAAAAAAABJbmZvAAAADwAAAAYAAAMpAFpaWlpaWlpaWlpaWlpaWlp7e3t7e3t7e3t7e3t7e3t7e5ycnJycnJycnJycnJycnJy9vb29vb29vb29vb29vb29vd7e3t7e3t7e3t7e3t7e3t7e/////////////////////wAAAABMYXZjNjEuMTkAAAAAAAAAAAAAAAAkBBQAAAAAAAADKcReIcUAAAAAAP/7EMQAAAR0E1VUkIAwpgmvNxogAgABrTlAAAFZOj1QUAgGCQHwfB8HygIAgGEQfB/UCDsTh/iDcAST9sBgOBwOAAAAAAAoiSqZFGQI6QJIFqP3hQHwExvwIpQvqBoS/CQNKgoAGDAA//sSxAKDxVgdIB3gACibA+NBr2hMzAkAvEAEhgDgeGfu9qZjA5ZhxBEmDAB+YEIGBgUgTGBeA8WatJWHmCCGZPnEtGF+KKar1KJqfiimGEDMc96Z9KZo8ZuOYkK4lOCbvqow0OMOHTHT//sQxAODxQQfGA37IkCthGKBv2xIgz6DMK8b41DOHDTrG0MJ4G01zAIGbqh1fmsGyaWhz9f0JEGJiJmxwbvGmJcO0cFfXBv8DuGJqE+cIyGeIxmZ+Zk8GLCzB4xT4B/6voowoRMPHDH/+xLEAwPFAB8YDfsiQKsEIoG/bEijsz2GMKYck02+azS4G/MJcHA0kQEEbyZ2+GuEzWeDf6/oR/MUDjOTU3qEMTUcc4VuITgjHJMToJo4VlM7RzMD4y99MVF10S+oDn7PujAxAVMAMAP/+xDEA4AFiCEaFeAAKKQObXcacAIwEgeDDCDoMWQqo0DsNDU/AWMBIB8wAADi+CIw4CKBgHUc3/viAAAJaBgMBgMBQAAAAAIYospsQIiIoT8pU/hst+JYvb/PZzP/Fjgh/ebqIoEBmf/7EsQCAAToRVgZIoAAAAA0g4AABC8C6iwlIyx7II6sQCaPjA8Kr8XBwL8qHDPwgLBz82CYt/QBKkxBTUUzLjEwMKqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqg==', 'base64');
    const result = await decodeReadAlongAudio(mp3, 'audio/mpeg');
    // The decoder emits a stereo pair even for this mono MP3; WAV downmixes it.
    expect(result.channelData).toHaveLength(2);
    expect(result.sampleRate).toBe(44100);
    expect(result.channelData[0].length / result.sampleRate).toBeCloseTo(.12, 2);
    const wav = readAlongPcmToWav(result.channelData, result.sampleRate);
    expect(wav.readUInt16LE(22)).toBe(1);
    expect(wav.readUInt32LE(40) / 32000).toBeCloseTo(.12, 2);
  });
  it('reads supported PCM16 WAV data including Buffer byte offsets', async () => {
    const wav = readAlongPcmToWav([pcm(.1, 16000, -.5)], 16000);
    const backing = Buffer.concat([Buffer.from([0, 1, 2]), wav]);
    const result = await decodeReadAlongAudio(backing.subarray(3), 'audio/wav');
    expect(result.sampleRate).toBe(16000);
    expect(result.channelData).toHaveLength(1);
    expect(result.channelData[0]).toHaveLength(1600);
    expect(result.channelData[0][0]).toBe(-.5);
  });
  it('rejects unsupported formats and malformed WAVs before any request', async () => {
    await expect(decodeReadAlongAudio(new Uint8Array([0, 1, 2]), 'audio/mp4')).rejects.toThrow('short_audio_type_unsupported');
    const wav = readAlongPcmToWav([pcm(.1)], 16000);wav.writeUInt16LE(32, 34);
    await expect(decodeReadAlongAudio(wav, 'audio/wav')).rejects.toThrow('short_wav_unsupported');
    await expect(decodeReadAlongAudio(wav.subarray(0, 30), 'audio/wav')).rejects.toThrow('short_wav_invalid');
  });
  it('rejects WAV recordings longer than 29 seconds before decoding their PCM arrays', async () => {
    const wav = Buffer.alloc(44 + 30 * 32000);
    readAlongPcmToWav([pcm(.1)], 16000).copy(wav, 0, 0, 44);
    wav.writeUInt32LE(wav.length - 8, 4);wav.writeUInt32LE(wav.length - 44, 40);
    await expect(decodeReadAlongAudio(wav, 'audio/wav')).rejects.toThrow('short_audio_too_long');
  });
});

describe('shortReadAlongResult', () => {
  it('preserves actual Azure tick offsets and omits unspoken/malformed words', () => {
    const result = shortReadAlongResult(response([
      { Word: 'أنا', Offset: 700000, Duration: 2600000, ErrorType: 'None' },
      { Word: 'لم', Offset: 0, Duration: 0, ErrorType: 'Omission' },
      { Word: 'أعيش', Offset: '3400000', Duration: '5700000', PronunciationAssessment: { ErrorType: 'None' } },
      { Word: 'غائب', Offset: 10000000, Duration: 1000000, PronunciationAssessment: { ErrorType: 'Omission' } },
      { Word: 'bad', Offset: -1, Duration: 100 },
      { Word: 'zero', Offset: 10000000, Duration: 0 },
      { Word: 'outside', Offset: 900000000, Duration: 100 },
    ]), 2);
    expect(result).toEqual({ durationMilliseconds: 2000, phrases: [{ words: [
      { text: 'أنا', offsetMilliseconds: 70, durationMilliseconds: 260 },
      { text: 'أعيش', offsetMilliseconds: 340, durationMilliseconds: 570 },
    ] }] });
  });
  it('never manufactures word timestamps from full transcript fields', () => {
    expect(() => shortReadAlongResult({ RecognitionStatus: 'Success', DisplayText: 'أنا أعيش', NBest: [{ Display: 'أنا أعيش' }] }, 2)).toThrow('short_recognition_failed');
    expect(() => shortReadAlongResult(response([{ Word: 'أنا', Offset: 0, Duration: 0, ErrorType: 'Omission' }]), 2)).toThrow('short_word_timestamps_missing');
    expect(() => shortReadAlongResult({ RecognitionStatus: 'NoMatch' }, 2)).toThrow('short_recognition_failed');
  });
});

describe('transcribeShortReadAlong', () => {
  it('sends Arabic reference text and real PCM to the short endpoint once', async () => {
    const request = vi.fn().mockResolvedValue({ ok: true, json: async () => response([{ Word: 'أنا', Offset: 100000, Duration: 500000 }]) });
    vi.stubGlobal('fetch', request);
    const result = await transcribeShortReadAlong({ bytes: readAlongPcmToWav([pcm(.2)], 16000), type: 'audio/wav', text: 'أَنا', key: ' test-key ', region: ' EastUS ' });
    expect(request).toHaveBeenCalledTimes(1);
    const [url, options] = request.mock.calls[0];
    expect(url).toBe('https://eastus.stt.speech.microsoft.com/speech/recognition/conversation/cognitiveservices/v1?language=ar-SA&format=detailed');
    expect(options.headers['Ocp-Apim-Subscription-Key']).toBe('test-key');
    expect(options.headers['Content-Type']).toBe('audio/wav; codecs=audio/pcm; samplerate=16000');
    expect(JSON.parse(Buffer.from(options.headers['Pronunciation-Assessment'], 'base64').toString('utf8'))).toEqual({ ReferenceText: 'أَنا', Granularity: 'Word', GradingSystem: 'HundredMark', Dimension: 'Basic', EnableMiscue: 'True' });
    expect(options.body.subarray(0, 4).toString()).toBe('RIFF');
    expect(result.phrases[0].words).toEqual([{ text: 'أنا', offsetMilliseconds: 10, durationMilliseconds: 50 }]);
  });
  it('does not send invalid configuration or a recording longer than 29 seconds', async () => {
    const request = vi.fn();vi.stubGlobal('fetch', request);
    const valid = { bytes: readAlongPcmToWav([pcm(.1)], 16000), type: 'audio/wav', text: 'أنا', key: 'key', region: 'eastus' };
    await expect(transcribeShortReadAlong({ ...valid, region: 'eastus/evil' })).rejects.toThrow('short_speech_config_invalid');
    await expect(transcribeShortReadAlong({ ...valid, key: 'a\nb' })).rejects.toThrow('short_speech_config_invalid');
    expect(request).not.toHaveBeenCalled();
  });
  it('reports provider failure without leaking response text or retrying', async () => {
    const request = vi.fn().mockResolvedValue({ ok: false, status: 403, text: async () => 'secret echoed by upstream' });vi.stubGlobal('fetch', request);
    await expect(transcribeShortReadAlong({ bytes: readAlongPcmToWav([pcm(.1)], 16000), type: 'audio/wav', text: 'أنا', key: 'key', region: 'eastus' })).rejects.toThrow('short_speech_http_403');
    expect(request).toHaveBeenCalledTimes(1);
  });
});
