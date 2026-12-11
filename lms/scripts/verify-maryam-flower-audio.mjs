// Offline by default. Only --production sends the exact recordings to the
// existing reference-free recognizer. Lexical identity cannot prove tanween.
import { readFile, readdir, realpath, writeFile } from 'node:fs/promises';
import { createHash } from 'node:crypto';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { relative, resolve } from 'node:path';
import { decodeReadAlongAudio, readAlongPcmToWav } from '../lib/story-read-along-short.js';

const root = fileURLToPath(new URL('../', import.meta.url));
const audioDirectory = resolve(root, 'public/story-vocabulary/maryam-flower-20261211/audio');
const publicPrefix = '/story-vocabulary/maryam-flower-20261211/audio/';
const reportPath = resolve(audioDirectory, '../audio-lexical-qa.json');
const sourceHash = '41b0d8d841b516555bafadc9ce673e33e600ae9d61d7993d4392a05d51a1a2cd';
const potHash = 'a0f1afe5936964c8e4afc58670bcab4188643f8be1e6fab6cd75f44e70a90ff0';
export const MARYAM_FLOWER_AUDIO_WORDS = Object.freeze({
  seed: 'بذرة', plant: 'نبتة', trees: 'أشجار', fence: 'سياج',
  'watering-can': 'مرشة', pencil: 'قلم', pencils: 'أقلام', cup: 'كوب',
  books: 'كتب', toys: 'ألعاب', bed: 'سرير', pillow: 'وسادة', blanket: 'بطانية',
  curtain: 'ستارة', pictures: 'صور', basket: 'سلة', paper: 'ورقة',
  stones: 'حجارة', shelves: 'رفوف', pots: 'أصص', pot: 'أصيص',
});
const assert = (condition, code) => { if (!condition) throw new Error(code); };
const sha256 = bytes => createHash('sha256').update(bytes).digest('hex');

export function normalizeMaryamFlowerAudioNoun(value) {
  return String(value ?? '').normalize('NFC').replace(/\p{M}|\u0640/gu, '')
    .replace(/\p{P}/gu, ' ').trim().replace(/\s+/gu, ' ');
}

export function maryamFlowerAudioLexicalProof(expected, result) {
  const noun = normalizeMaryamFlowerAudioNoun(expected);
  const best = result?.NBest?.[0];
  assert(result?.RecognitionStatus === 'Success' && typeof best?.Lexical === 'string', 'maryam_flower_audio_recognition_unavailable');
  const recognized = normalizeMaryamFlowerAudioNoun(best.Lexical);
  // Preserve every literal Arabic letter: no nun/suffix removal, letter
  // folding, partial matching, or singular/plural equivalence is permitted.
  assert(/^\p{Script=Arabic}+$/u.test(noun) && noun === recognized, 'maryam_flower_audio_lexical_mismatch');
  return { noun: recognized, confidence: Number.isFinite(best.Confidence) ? best.Confidence : null };
}

export function maryamFlowerAudioManifestRecords(manifest) {
  const segmentation = manifest?.segmentation;
  assert(manifest?.sourceAudioHash === sourceHash && segmentation?.source?.sha256 === sourceHash
    && segmentation.source.sha256After === sourceHash, 'maryam_flower_audio_source_hash');
  assert(Array.isArray(manifest.source) && manifest.source.length === 20
    && Array.isArray(segmentation.segments) && segmentation.segments.length === 20
    && segmentation.sourceWordCount === 20 && segmentation.outputWordCount === 20, 'maryam_flower_audio_manifest_count');
  const keys = Object.keys(MARYAM_FLOWER_AUDIO_WORDS);
  const seen = new Set();
  const records = segmentation.segments.map((record, index) => {
    assert(record.id === keys[index] && record.index === index + 1 && !seen.has(record.id), 'maryam_flower_audio_manifest_key');
    assert(record.file === `${record.id}.mp3`, 'maryam_flower_audio_manifest_path');
    assert(normalizeMaryamFlowerAudioNoun(record.arabic) === MARYAM_FLOWER_AUDIO_WORDS[record.id]
      && manifest.source[index]?.[0] === record.id
      && normalizeMaryamFlowerAudioNoun(manifest.source[index]?.[1]) === MARYAM_FLOWER_AUDIO_WORDS[record.id], 'maryam_flower_audio_manifest_word');
    assert(/^[a-f0-9]{64}$/.test(record.sha256 || ''), 'maryam_flower_audio_manifest_hash');
    assert(Number.isFinite(record.qa?.decodedDurationSeconds) && record.qa.decodedDurationSeconds > 0,
      'maryam_flower_audio_manifest_duration');
    seen.add(record.id);
    return { key: record.id, text: MARYAM_FLOWER_AUDIO_WORDS[record.id], file: record.file,
      sha256: record.sha256, expectedDurationSeconds: record.qa.decodedDurationSeconds };
  });
  const pot = segmentation.separatePot;
  assert(pot?.file === 'pot.mp3' && pot.sha256 === potHash && pot.sha256After === potHash,
    'maryam_flower_audio_singular_pot');
  records.push({ key: 'pot', text: MARYAM_FLOWER_AUDIO_WORDS.pot, file: pot.file, sha256: pot.sha256 });
  assert(new Set(records.map(record => record.sha256)).size === 21, 'maryam_flower_audio_duplicate_waveform');
  return records;
}

// The injected dependencies are only for offline fixtures. Defaults always
// load the reviewed manifest and the bounded, exact public asset filenames.
export async function validateMaryamFlowerAudioAssets({ manifest, loadAsset, listAudioFiles, decode = decodeReadAlongAudio } = {}) {
  manifest ??= JSON.parse(await readFile(new URL('../content/stories/maryam-and-the-flower/audio-production-20261211.json', import.meta.url), 'utf8'));
  const records = maryamFlowerAudioManifestRecords(manifest);
  const names = await (listAudioFiles ? listAudioFiles() : readdir(audioDirectory));
  const expectedNames = records.map(record => record.file).sort();
  assert(Array.isArray(names) && names.length === 21 && [...names].sort().every((name, index) => name === expectedNames[index]),
    'maryam_flower_audio_asset_count');
  const actualDirectory = loadAsset ? null : await realpath(audioDirectory);
  const files = [];
  for (const record of records) {
    let bytes;
    if (loadAsset) bytes = await loadAsset(record.file);
    else {
      const path = await realpath(resolve(audioDirectory, record.file));
      assert(relative(actualDirectory, path) === record.file, 'maryam_flower_audio_asset_path');
      bytes = await readFile(path);
    }
    assert(bytes instanceof Uint8Array && bytes.length > 2000 && bytes.length < 1024 * 1024
      && sha256(bytes) === record.sha256, 'maryam_flower_audio_asset_hash');
    const decoded = await decode(bytes, 'audio/mpeg');
    const durationSeconds = decoded.channelData[0].length / decoded.sampleRate;
    assert(Number.isFinite(durationSeconds) && durationSeconds >= .4 && durationSeconds <= 4,
      'maryam_flower_audio_asset_duration');
    // Decoder implementations may differ by less than one MP3 frame; compare
    // the measured duration as well as the exact compressed-file hash.
    assert(record.expectedDurationSeconds === undefined
      || Math.abs(durationSeconds - record.expectedDurationSeconds) <= .05, 'maryam_flower_audio_duration_mismatch');
    files.push({ ...record, url: `${publicPrefix}${record.file}`, durationSeconds,
      wav: readAlongPcmToWav(decoded.channelData, decoded.sampleRate) });
  }
  return files;
}

export async function verifyMaryamFlowerAudioWords(files, { key, region, request = fetch, log = console.log,
  wait = ms => new Promise(resolve => setTimeout(resolve, ms)),
  saveReport = report => writeFile(reportPath, `${JSON.stringify(report, null, 2)}\n`),
  now = () => new Date().toISOString() }) {
  const results = [];
  for (const file of files) {
    let best, errorCode = null, matched = false;
    try {
      let response;
      for (let attempt = 0; attempt < 2; attempt += 1) {
        response = await request(`https://${region}.stt.speech.microsoft.com/speech/recognition/conversation/cognitiveservices/v1?language=ar-SA&format=detailed`, {
          method: 'POST', headers: { 'Ocp-Apim-Subscription-Key': key, 'Content-Type': 'audio/wav; codecs=audio/pcm; samplerate=16000', Accept: 'application/json' },
          body: file.wav, signal: AbortSignal.timeout(25000),
        });
        if (attempt || ![429, 503].includes(response.status)) break;
        const retrySeconds = Number(response.headers?.get('retry-after'));
        await wait(Number.isFinite(retrySeconds) && retrySeconds > 0 ? Math.min(retrySeconds * 1000, 60000) : 3000);
      }
      assert(response.ok, 'maryam_flower_audio_speech_http_failed');
      const result = await response.json();
      best = result?.NBest?.[0];
      maryamFlowerAudioLexicalProof(file.text, result);
      matched = true;
    } catch (error) {
      errorCode = ['maryam_flower_audio_lexical_mismatch', 'maryam_flower_audio_recognition_unavailable',
        'maryam_flower_audio_speech_http_failed'].includes(error?.message) ? error.message : 'maryam_flower_audio_request_failed';
    }
    // No provider bodies, exception details, headers, or credentials persist.
    const row = { key: file.key, file: file.file, url: file.url, expected: file.text,
      recognized: normalizeMaryamFlowerAudioNoun(best?.Lexical).slice(0, 160),
      confidence: Number.isFinite(best?.Confidence) ? best.Confidence : null,
      matched, sha256: file.sha256, durationSeconds: file.durationSeconds,
      ...(errorCode ? { errorCode } : {}) };
    results.push(row);
    log(JSON.stringify(row));
  }
  const failedKeys = results.filter(result => !result.matched).map(result => result.key);
  const report = { schemaVersion: 1, generatedAt: now(), provider: 'Azure Speech', language: 'ar-SA',
    sourceAudioHash: sourceHash, referenceTextUsed: false, recognitionHintsUsed: false,
    tanweenVerifiedByAsr: false, phonemesVerifiedByAsr: false,
    summary: { recordings: results.length, matched: results.length - failedKeys.length,
      failed: failedKeys.length, passed: !failedKeys.length }, results };
  // Persist every result before raising a failure so incorrect nouns remain
  // reviewable and never disappear into a failed build log.
  await saveReport(report);
  assert(!failedKeys.length, `maryam_flower_audio_lexical_checks_failed_${failedKeys.join('_')}`);
  return report;
}

export async function verifyMaryamFlowerAudio({ production = false } = {}) {
  const files = await validateMaryamFlowerAudioAssets();
  if (!production) {
    console.log(JSON.stringify({ maryamFlowerAudio: 'local-assets-validated', recordings: files.length, independentAsr: false }));
    return files;
  }
  // Provider configuration is consumed only by the explicit production path.
  const key = process.env.AZURE_SPEECH_KEY?.trim();
  const region = (process.env.AZURE_SPEECH_REGION || 'eastus').trim().toLowerCase();
  assert(key && !/[\r\n]/u.test(key) && /^[a-z0-9]+$/u.test(region), 'maryam_flower_audio_speech_not_configured');
  const report = await verifyMaryamFlowerAudioWords(files, { key, region });
  console.log(JSON.stringify({ maryamFlowerAudio: 'independent-lexical-check-passed', recordings: files.length,
    referenceTextUsed: false, tanweenVerifiedByAsr: false }));
  return report;
}

if (process.argv[1] && import.meta.url === pathToFileURL(resolve(process.argv[1])).href) {
  await verifyMaryamFlowerAudio({ production: process.argv.includes('--production') });
}
