// Validate the reviewed public recordings before activating their database URLs.
// The optional production check recognizes the exact waveform without sending
// expected words or pronunciation-assessment hints. It never writes to storage.
import { wordsRequiringRecognition } from './approved-word-checks.mjs';
import { requestWordCheck } from './request-word-check.mjs';
import { readFile, realpath } from 'node:fs/promises';
import { createHash } from 'node:crypto';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { relative, resolve } from 'node:path';
import { decodeReadAlongAudio, readAlongPcmToWav } from '../lib/story-read-along-short.js';

const root = fileURLToPath(new URL('../', import.meta.url));
const prefix = 'public/games/letter-catcher/nature-correction-20261208/audio/';
const expected = Object.freeze({
  desert: 'صحراء', sea: 'بحر', lake: 'بحيرة', waterfall: 'شلال',
  river: 'نهر', tree: 'شجرة', stone: 'حجر',
});
const assert = (condition, code) => { if (!condition) throw new Error(code); };
const sha256 = bytes => createHash('sha256').update(bytes).digest('hex');

export function normalizeNatureAudioNoun(value) {
  return String(value ?? '').normalize('NFC').replace(/\p{M}|\u0640/gu, '')
    .replace(/\p{P}/gu, ' ').trim().replace(/\s+/gu, ' ');
}

function acceptsNatureWord(noun, recognized) {
  return /^\p{Script=Arabic}+$/u.test(noun) && noun === recognized;
}

export function natureAudioLexicalProof(word, result) {
  const noun = normalizeNatureAudioNoun(word);
  const best = result?.NBest?.[0];
  const recognized = normalizeNatureAudioNoun(best?.Lexical);
  assert(result?.RecognitionStatus === 'Success' && typeof best?.Lexical === 'string', 'nature_audio_recognition_unavailable');
  assert(acceptsNatureWord(noun, recognized), 'nature_audio_lexical_mismatch');
  return { noun: recognized, confidence: Number.isFinite(best.Confidence) ? best.Confidence : null };
}

export async function validateNatureAudioAssets() {
  const manifest = JSON.parse(await readFile(new URL('../content/letter-catcher/nature-correction-20261208/audio-production.json', import.meta.url), 'utf8'));
  assert(Array.isArray(manifest.recordings) && manifest.recordings.length === 7, 'nature_audio_manifest_count');
  const publicAudio = await realpath(resolve(root, prefix));
  const keys = new Set(), hashes = new Set(), files = [];
  for (const record of manifest.recordings) {
    assert(Object.hasOwn(expected, record.key) && !keys.has(record.key), 'nature_audio_manifest_key');
    assert(normalizeNatureAudioNoun(record.word) === expected[record.key], 'nature_audio_manifest_word');
    const basename = record.key === 'waterfall' ? 'waterfall-neutral-v3.mp3' : `${record.key}.mp3`;
    assert(typeof record.file === 'string' && record.file === `${prefix}${basename}`, 'nature_audio_manifest_path');
    assert(record.url === `/games/letter-catcher/nature-correction-20261208/audio/${basename}`, 'nature_audio_manifest_url');
    assert(/^[a-f0-9]{64}$/.test(record.sha256 || ''), 'nature_audio_manifest_hash');
    const path = await realpath(resolve(root, record.file));
    assert(relative(publicAudio, path) === basename, 'nature_audio_asset_path');
    const bytes = await readFile(path);
    assert(bytes.length > 2000 && bytes.length < 1024 * 1024 && sha256(bytes) === record.sha256, 'nature_audio_asset_hash');
    assert(!hashes.has(record.sha256), 'nature_audio_duplicate_waveform');
    const decoded = await decodeReadAlongAudio(bytes, 'audio/mpeg');
    const duration = decoded.channelData[0].length / decoded.sampleRate;
    assert(Number.isFinite(duration) && duration >= 0.4 && duration <= 2.5, 'nature_audio_asset_duration');
    const wav = readAlongPcmToWav(decoded.channelData, decoded.sampleRate);
    keys.add(record.key); hashes.add(record.sha256);
    files.push({ key: record.key, sha256: record.sha256, word: expected[record.key], wav });
  }
  return files;
}

export async function verifyNatureAudio({ production = false } = {}) {
  const files = await validateNatureAudioAssets();
  // A normal local invocation is deliberately offline, even if shell variables
  // happen to contain provider credentials. Only the production build opts in.
  if (!production) {
    console.log(JSON.stringify({ natureAudio: 'local-assets-validated', recordings: files.length, independentAsr: false }));
    return;
  }
  const pending = await wordsRequiringRecognition(files, acceptsNatureWord);
  if (pending.length) {
    const key = process.env.AZURE_SPEECH_KEY?.trim();
    const region = (process.env.AZURE_SPEECH_REGION || 'eastus').trim().toLowerCase();
    assert(key && !/[\r\n]/u.test(key) && /^[a-z0-9]+$/u.test(region), 'nature_audio_speech_not_configured');
    await verifyNatureAudioWords(pending, { key, region });
  }
  // Lexical identity does not establish an Arabic case ending or tanween.
  console.log(JSON.stringify({ natureAudio: 'independent-lexical-check-passed', recordings: files.length, approvedChecks: files.length - pending.length, liveChecks: pending.length, referenceTextUsed: false, tanweenVerifiedByAsr: false }));
}

export async function verifyNatureAudioWords(files, { key, region, request = fetch, log = console.log, wait }) {
  const failures = [];
  for (const file of files) {
    let best;
    try {
      const result = await requestWordCheck(file.wav, { key, region, request, wait });
      best = result?.NBest?.[0];
      natureAudioLexicalProof(file.word, result);
    } catch {
      failures.push(file.key);
    }
    // Preserve every observed result, including a mismatch, then inspect the
    // remaining files. No expected suffix or extra word is removed to pass QA.
    // Log only the asset key, vocabulary and confidence; never provider details.
    log(JSON.stringify({ key: file.key, noun: normalizeNatureAudioNoun(best?.Lexical).slice(0, 120), confidence: Number.isFinite(best?.Confidence) ? best.Confidence : null }));
  }
  assert(!failures.length, `nature_audio_lexical_checks_failed_${failures.join('_')}`);
}

if (process.argv[1] && import.meta.url === pathToFileURL(resolve(process.argv[1])).href) {
  await verifyNatureAudio({ production: process.argv.includes('--production') });
}
