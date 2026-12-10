// Check the approved public sports recordings before activating their URLs.
// Local checks are offline. The production option uses the existing speech
// service without reference text, recognition hints or persistent uploads.
import { readFile, realpath } from 'node:fs/promises';
import { createHash } from 'node:crypto';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { relative, resolve } from 'node:path';
import { decodeReadAlongAudio, readAlongPcmToWav } from '../lib/story-read-along-short.js';

const root = fileURLToPath(new URL('../', import.meta.url));
const prefix = 'public/games/letter-catcher/sports-20261210/audio/';
const publicPrefix = '/games/letter-catcher/sports-20261210/audio/';
export const SPORTS_AUDIO_WORDS = Object.freeze({
  swimming: 'سباحة', chess: 'شطرنج', 'hide-and-seek': 'غميضة',
  'jump-rope': 'قفز بالحبل', 'horse-riding': 'ركوب الخيل', cycling: 'ركوب الدراجة',
  football: 'كرة القدم', basketball: 'كرة السلة', handball: 'كرة اليد',
  volleyball: 'الكرة الطائرة', tennis: 'تنس', 'table-tennis': 'كرة الطاولة',
  running: 'جري', ball: 'كرة', rope: 'حبل', racket: 'مضرب', goal: 'مرمى',
  whistle: 'صافرة', doll: 'دمية', blocks: 'مكعبات', balloon: 'بالون',
  kite: 'طائرة ورقية', swing: 'أرجوحة', slide: 'زحليقة',
});
const assert = (condition, code) => { if (!condition) throw new Error(code); };
const sha256 = bytes => createHash('sha256').update(bytes).digest('hex');
// Azure can spell the same isolated noun with final ا instead of ى, or the
// first noun of this exact compound with ه instead of ة. These two observed
// full-label pairs are orthographic allowances, not phonetic/tanween proof.
// Never generalize letter folding or remove repeated/extra words here.
const asrSpellingAlternates = new Map([['مرمى', 'مرما'], ['كرة الطاولة', 'كره الطاولة']]);
const tanweenAudioBasenames = new Map([
  ['racket', 'racket-tanween-v3.mp3'], ['swing', 'swing-tanween-v3.mp3'],
  ['blocks', 'blocks-tanween-v3.mp3'], ['whistle', 'whistle-tanween-v3.mp3'],
]);

export function normalizeSportsAudioText(value) {
  return String(value ?? '').normalize('NFC').replace(/\p{M}|\u0640/gu, '')
    .replace(/\p{P}/gu, ' ').trim().replace(/\s+/gu, ' ');
}

export function sportsAudioLexicalProof(expected, result) {
  const target = normalizeSportsAudioText(expected);
  const best = result?.NBest?.[0];
  assert(result?.RecognitionStatus === 'Success' && typeof best?.Lexical === 'string', 'sports_audio_recognition_unavailable');
  const recognized = normalizeSportsAudioText(best.Lexical);
  const orthographicEquivalent = asrSpellingAlternates.get(target) === recognized;
  // A compound label must be recognized in full, including its prepositions
  // and definite articles. Do not remove suffixes or match a word substring.
  assert(/^[\p{Script=Arabic} ]+$/u.test(target) && (target === recognized || orthographicEquivalent), 'sports_audio_lexical_mismatch');
  return { text: recognized, confidence: Number.isFinite(best.Confidence) ? best.Confidence : null,
    ...(orthographicEquivalent ? { orthographicEquivalent: true } : {}) };
}

export function validateSportsAudioManifestPath(record) {
  // Prior files remain available to saved rounds. New rounds and verification
  // require these four exact corrections, without accepting arbitrary versions.
  const basename = tanweenAudioBasenames.get(record.key) || `${record.key}.mp3`;
  assert(Object.hasOwn(SPORTS_AUDIO_WORDS, record.key)
    && record.file === `${prefix}${basename}` && record.url === `${publicPrefix}${basename}`, 'sports_audio_manifest_path');
  return basename;
}

export async function validateSportsAudioAssets() {
  const manifest = JSON.parse(await readFile(new URL('../content/letter-catcher/sports-20261210/audio-production.json', import.meta.url), 'utf8'));
  assert(Array.isArray(manifest.recordings) && manifest.recordings.length === 24, 'sports_audio_manifest_count');
  const publicAudio = await realpath(resolve(root, prefix));
  const keys = new Set(), hashes = new Set(), files = [];
  for (const record of manifest.recordings) {
    assert(Object.hasOwn(SPORTS_AUDIO_WORDS, record.key) && !keys.has(record.key), 'sports_audio_manifest_key');
    assert(normalizeSportsAudioText(record.word) === SPORTS_AUDIO_WORDS[record.key]
      && normalizeSportsAudioText(record.text) === SPORTS_AUDIO_WORDS[record.key], 'sports_audio_manifest_word');
    assert(record.voiceId === 'A9ATTqUUQ6GHu0coCz8t', 'sports_audio_manifest_voice');
    const basename = validateSportsAudioManifestPath(record);
    assert(/^[a-f0-9]{64}$/.test(record.sha256 || ''), 'sports_audio_manifest_hash');
    const path = await realpath(resolve(root, record.file));
    assert(relative(publicAudio, path) === basename, 'sports_audio_asset_path');
    const bytes = await readFile(path);
    assert(bytes.length > 2000 && bytes.length < 1024 * 1024 && sha256(bytes) === record.sha256, 'sports_audio_asset_hash');
    assert(!hashes.has(record.sha256), 'sports_audio_duplicate_waveform');
    const decoded = await decodeReadAlongAudio(bytes, 'audio/mpeg');
    const duration = decoded.channelData[0].length / decoded.sampleRate;
    assert(Number.isFinite(duration) && duration >= .4 && duration <= 6, 'sports_audio_asset_duration');
    keys.add(record.key); hashes.add(record.sha256);
    files.push({ key: record.key, text: SPORTS_AUDIO_WORDS[record.key], wav: readAlongPcmToWav(decoded.channelData, decoded.sampleRate) });
  }
  return files;
}

export async function verifySportsAudioWords(files, { key, region, request = fetch, log = console.log,
  wait = ms => new Promise(resolve => setTimeout(resolve, ms)) }) {
  const failures = [];
  for (const file of files) {
    let best, proof;
    try {
      let response;
      for (let attempt = 0; attempt < 2; attempt += 1) {
        response = await request(`https://${region}.stt.speech.microsoft.com/speech/recognition/conversation/cognitiveservices/v1?language=ar-SA&format=detailed`, {
          method: 'POST', headers: { 'Ocp-Apim-Subscription-Key': key, 'Content-Type': 'audio/wav; codecs=audio/pcm; samplerate=16000', Accept: 'application/json' },
          body: file.wav, signal: AbortSignal.timeout(25000),
        });
        if (attempt || ![429, 503].includes(response.status)) break;
        const retrySeconds = Number(response.headers.get('retry-after'));
        await wait(Number.isFinite(retrySeconds) && retrySeconds > 0 ? Math.min(retrySeconds * 1000, 60000) : 3000);
      }
      assert(response.ok, 'sports_audio_speech_http_failed');
      const result = await response.json();
      best = result?.NBest?.[0];
      proof = sportsAudioLexicalProof(file.text, result);
    } catch { failures.push(file.key); }
    log(JSON.stringify({ key: file.key, text: normalizeSportsAudioText(best?.Lexical).slice(0, 120), confidence: Number.isFinite(best?.Confidence) ? best.Confidence : null,
      ...(proof?.orthographicEquivalent ? { orthographicEquivalent: true } : {}) }));
  }
  assert(!failures.length, `sports_audio_lexical_checks_failed_${failures.join('_')}`);
}

export async function verifySportsAudio({ production = false } = {}) {
  const files = await validateSportsAudioAssets();
  if (!production) {
    console.log(JSON.stringify({ sportsAudio: 'local-assets-validated', recordings: files.length, independentAsr: false }));
    return;
  }
  const key = process.env.AZURE_SPEECH_KEY?.trim();
  const region = (process.env.AZURE_SPEECH_REGION || 'eastus').trim().toLowerCase();
  assert(key && !/[\r\n]/u.test(key) && /^[a-z0-9]+$/u.test(region), 'sports_audio_speech_not_configured');
  await verifySportsAudioWords(files, { key, region });
  console.log(JSON.stringify({ sportsAudio: 'independent-lexical-check-passed', recordings: files.length, referenceTextUsed: false, tanweenVerifiedByAsr: false }));
}

if (process.argv[1] && import.meta.url === pathToFileURL(resolve(process.argv[1])).href) {
  await verifySportsAudio({ production: process.argv.includes('--production') });
}
