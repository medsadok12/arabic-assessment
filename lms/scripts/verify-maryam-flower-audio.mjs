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
const variantSourceHash = '65f898129395023c121c52eb70d7bf8f65c594e40686bfb94c7ad261c8e08fdb';
const approvedProofPath = new URL('../content/stories/maryam-and-the-flower/audio-approved-lexical-proofs-20261211.json', import.meta.url);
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
  const replacements = manifest.replacements ?? [];
  assert(Array.isArray(replacements) && replacements.length <= 1, 'maryam_flower_audio_replacements');
  for (const replacement of replacements) {
    assert(replacement.key === 'pots' && replacement.file === 'pots-v2.mp3'
      && normalizeMaryamFlowerAudioNoun(replacement.word) === MARYAM_FLOWER_AUDIO_WORDS.pots
      && /^[a-f0-9]{64}$/.test(replacement.sha256 || '')
      && Number.isFinite(replacement.decodedDurationSeconds) && replacement.decodedDurationSeconds >= .4
      && replacement.decodedDurationSeconds <= 4, 'maryam_flower_audio_replacement_record');
    const source = replacement.source;
    assert(source?.file === 'batch-variant-a.mp3' && source.sha256 === variantSourceHash
      && Number.isFinite(source.startSeconds) && Number.isFinite(source.endSeconds)
      && source.startSeconds >= 0 && source.endSeconds > source.startSeconds
      && Math.abs(source.endSeconds - source.startSeconds - replacement.decodedDurationSeconds) <= .05,
    'maryam_flower_audio_replacement_source');
    records[records.findIndex(record => record.key === replacement.key)] = {
      key: replacement.key, text: MARYAM_FLOWER_AUDIO_WORDS.pots, file: replacement.file,
      sha256: replacement.sha256, expectedDurationSeconds: replacement.decodedDurationSeconds,
      replacementSource: { ...source },
    };
  }
  assert(new Set(records.map(record => record.sha256)).size === 21, 'maryam_flower_audio_duplicate_waveform');
  const excludedKeys = manifest.excludedKeys ?? [];
  assert(Array.isArray(excludedKeys) && (excludedKeys.length === 0
    || (excludedKeys.length === 1 && excludedKeys[0] === 'pots')), 'maryam_flower_audio_excluded_keys');
  assert(!excludedKeys.length || !replacements.length, 'maryam_flower_audio_excluded_replacement');
  return records.filter(record => !excludedKeys.includes(record.key));
}

export function validateMaryamFlowerApprovedProofs(document, files) {
  assert(document?.schemaVersion === 1 && Array.isArray(document.proofs), 'maryam_flower_audio_approved_proofs_schema');
  const proofs = new Map();
  for (const proof of document.proofs) {
    const file = files.find(record => record.key === proof?.key);
    assert(file && !proofs.has(proof.key) && proof.sha256 === file.sha256
      && /^[a-f0-9]{64}$/.test(proof.sha256 || ''), 'maryam_flower_audio_approved_proof_binding');
    assert(normalizeMaryamFlowerAudioNoun(proof.expected) === file.text
      && normalizeMaryamFlowerAudioNoun(proof.recognized) === file.text,
    'maryam_flower_audio_approved_proof_lexical_mismatch');
    assert(typeof proof.provider === 'string' && proof.provider.length > 0 && proof.provider.length <= 100
      && typeof proof.date === 'string' && Number.isFinite(Date.parse(proof.date))
      && typeof proof.sourceUri === 'string' && /^(https?:\/\/|\/|file:)/u.test(proof.sourceUri)
      && !/[\r\n]/u.test(proof.sourceUri), 'maryam_flower_audio_approved_proof_provenance');
    proofs.set(proof.key, { key: proof.key, expected: file.text, recognized: file.text,
      sha256: proof.sha256, provider: proof.provider, date: proof.date, sourceUri: proof.sourceUri,
      confidence: Number.isFinite(proof.confidence) ? proof.confidence : null });
  }
  return proofs;
}

async function readApprovedProofs() {
  try { return JSON.parse(await readFile(approvedProofPath, 'utf8')); }
  catch (error) { if (error.code === 'ENOENT') return null; throw error; }
}

// The injected dependencies are only for offline fixtures. Defaults always
// load the reviewed manifest and the bounded, exact public asset filenames.
export async function validateMaryamFlowerAudioAssets({ manifest, loadAsset, listAudioFiles, decode = decodeReadAlongAudio, approvedProofs } = {}) {
  manifest ??= JSON.parse(await readFile(new URL('../content/stories/maryam-and-the-flower/audio-production-20261211.json', import.meta.url), 'utf8'));
  const records = maryamFlowerAudioManifestRecords(manifest);
  const retired = manifest.segmentation.segments.filter(record => !records.some(active => active.file === record.file))
    .map(record => ({ key: record.id, text: MARYAM_FLOWER_AUDIO_WORDS[record.id], file: record.file,
      sha256: record.sha256, expectedDurationSeconds: record.qa.decodedDurationSeconds, retired: true }));
  const allRecords = [...records, ...retired];
  const names = await (listAudioFiles ? listAudioFiles() : readdir(audioDirectory));
  const expectedNames = allRecords.map(record => record.file).sort();
  assert(Array.isArray(names) && names.length === expectedNames.length && [...names].sort().every((name, index) => name === expectedNames[index]),
    'maryam_flower_audio_asset_count');
  const actualDirectory = loadAsset ? null : await realpath(audioDirectory);
  const files = [];
  for (const record of allRecords) {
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
    if (!record.retired) files.push({ ...record, url: `${publicPrefix}${record.file}`, durationSeconds,
      wav: readAlongPcmToWav(decoded.channelData, decoded.sampleRate) });
  }
  if (approvedProofs === undefined && !loadAsset) approvedProofs = await readApprovedProofs();
  if (approvedProofs) {
    const proofs = validateMaryamFlowerApprovedProofs(approvedProofs, files);
    for (const file of files) if (proofs.has(file.key)) file.approvedProof = proofs.get(file.key);
  }
  return files;
}

export async function verifyMaryamFlowerAudioWords(files, { key, region, request = fetch, log = console.log,
  wait = ms => new Promise(resolve => setTimeout(resolve, ms)),
  saveReport = report => writeFile(reportPath, `${JSON.stringify(report, null, 2)}\n`),
  now = () => new Date().toISOString() }) {
  const cached = validateMaryamFlowerApprovedProofs({ schemaVersion: 1,
    proofs: files.flatMap(file => file.approvedProof ? [file.approvedProof] : []) }, files);
  const results = [];
  for (const file of files) {
    const approved = cached.get(file.key);
    let best, errorCode = null, matched = false;
    if (approved) { best = { Lexical: approved.recognized, Confidence: approved.confidence }; matched = true; }
    else {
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
    }
    // No provider bodies, exception details, headers, or credentials persist.
    const row = { key: file.key, file: file.file, url: file.url, expected: file.text,
      recognized: normalizeMaryamFlowerAudioNoun(best?.Lexical).slice(0, 160),
      confidence: Number.isFinite(best?.Confidence) ? best.Confidence : null,
      matched, sha256: file.sha256, durationSeconds: file.durationSeconds,
      proofSource: approved ? { type: 'approved-cached', provider: approved.provider, date: approved.date, sourceUri: approved.sourceUri }
        : { type: 'reference-free-asr', provider: 'Azure Speech' },
      ...(file.replacementSource ? { replacementSource: file.replacementSource } : {}),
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
  // A fully cached production check uses neither credentials nor requests.
  let key, region;
  if (files.some(file => !file.approvedProof)) {
    key = process.env.AZURE_SPEECH_KEY?.trim();
    region = (process.env.AZURE_SPEECH_REGION || 'eastus').trim().toLowerCase();
    assert(key && !/[\r\n]/u.test(key) && /^[a-z0-9]+$/u.test(region), 'maryam_flower_audio_speech_not_configured');
  }
  const report = await verifyMaryamFlowerAudioWords(files, { key, region });
  console.log(JSON.stringify({ maryamFlowerAudio: 'independent-lexical-check-passed', recordings: files.length,
    referenceTextUsed: false, tanweenVerifiedByAsr: false }));
  return report;
}

if (process.argv[1] && import.meta.url === pathToFileURL(resolve(process.argv[1])).href) {
  await verifyMaryamFlowerAudio({ production: process.argv.includes('--production') });
}
