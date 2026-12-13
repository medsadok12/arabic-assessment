// Split only the original reviewed narration, in its observed sentence pause.
// No resampling, fades, silence removal, replacement voice or generated speech.
import { createHash } from 'node:crypto';
import { decodeReadAlongAudio } from '../lib/story-read-along-short.js';

export const ZAQZOUQ_RETURN_SOURCE_SHA256 = '9411dfd61b517dfcc81de4eaf6c5d773201bc2b2cde589ac8fe6fd5c5c6d26d1';
export const ZAQZOUQ_RETURN_CUT_SECONDS = 5.38;
export const ZAQZOUQ_RETURN_CUT_FRAME = 237258;
const sha256 = bytes => createHash('sha256').update(bytes).digest('hex');
const assert = (condition, message) => { if (!condition) throw Error(message); };

function pcm16Wave(pcm, sampleRate, channels) {
  assert(pcm.length % (channels * 2) === 0, 'Incomplete PCM frame');
  const wave = Buffer.alloc(44 + pcm.length);
  wave.write('RIFF', 0); wave.writeUInt32LE(wave.length - 8, 4); wave.write('WAVE', 8);
  wave.write('fmt ', 12); wave.writeUInt32LE(16, 16); wave.writeUInt16LE(1, 20);
  wave.writeUInt16LE(channels, 22); wave.writeUInt32LE(sampleRate, 24);
  wave.writeUInt32LE(sampleRate * channels * 2, 28); wave.writeUInt16LE(channels * 2, 32);
  wave.writeUInt16LE(16, 34); wave.write('data', 36); wave.writeUInt32LE(pcm.length, 40);
  pcm.copy(wave, 44);
  return wave;
}

export async function deriveZaqzouqReturnAudio(input) {
  const bytes = Buffer.from(input);
  assert(sha256(bytes) === ZAQZOUQ_RETURN_SOURCE_SHA256, 'Original Zaqzouq narration changed');
  const decoded = await decodeReadAlongAudio(bytes, 'audio/mpeg');
  const { sampleRate, channelData } = decoded;
  // mpg123-decoder duplicates a mono source into two identical channels.
  assert(sampleRate === 44100 && (channelData.length === 1 || (channelData.length === 2
    && channelData[0].every((sample, i) => sample === channelData[1][i]))), 'Unexpected narration sample format');
  const frames = channelData[0].length;
  assert(frames > ZAQZOUQ_RETURN_CUT_FRAME && frames < sampleRate * 29, 'Unexpected narration duration');
  const pcm = Buffer.alloc(frames * 2);
  let peak = 0, clippedSamples = 0;
  for (let i = 0; i < frames; i++) {
    const value = channelData[0][i];
    assert(Number.isFinite(value), 'Invalid source sample');
    peak = Math.max(peak, Math.abs(value));
    if (Math.abs(value) >= 1) clippedSamples++;
    const bounded = Math.max(-1, Math.min(1, value));
    pcm.writeInt16LE(Math.round(bounded * (bounded < 0 ? 32768 : 32767)), i * 2);
  }
  assert(clippedSamples === 0, 'Source narration has clipping requiring review');
  const left = pcm.subarray(0, ZAQZOUQ_RETURN_CUT_FRAME * 2);
  const right = pcm.subarray(ZAQZOUQ_RETURN_CUT_FRAME * 2);
  assert(Buffer.concat([left, right]).equals(pcm), 'Split lost or duplicated source frames');
  const source = pcm16Wave(pcm, sampleRate, 1);
  const parts = [pcm16Wave(left, sampleRate, 1), pcm16Wave(right, sampleRate, 1)];
  return { source, parts, sampleRate, channelCount: 1, decodedChannelCount: channelData.length, frames,
    cutFrame: ZAQZOUQ_RETURN_CUT_FRAME, cutSeconds: ZAQZOUQ_RETURN_CUT_SECONDS,
    sourcePCM16Sha256: sha256(pcm), sourceWavSha256: sha256(source),
    partPCM16Sha256: [sha256(left), sha256(right)],
    partWavSha256: parts.map(sha256),
    partFrames: [left.length / 2, right.length / 2], peak, clippedSamples,
    concatenatedPCMExactlyOriginal: true };
}
