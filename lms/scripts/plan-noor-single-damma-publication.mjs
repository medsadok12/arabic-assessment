// Fetch and verify the completed immutable media marker, then emit a reviewable
// compare-and-swap SQL plan. This command never writes to the database.
import { readFile, mkdir, writeFile } from 'node:fs/promises';
import { createHash } from 'node:crypto';
import { resolve } from 'node:path';
import { readAlongWords } from '../lib/story-read-along.js';
import { NOOR_AUDIO_PREFIX, NOOR_NARRATION_TEXT, correctNoorStory, noorCorrectionSQL, noorMD5 } from './noor-single-damma-correction.mjs';

const assert = (condition, message) => { if (!condition) throw Error(message); };
const hash = bytes => createHash('sha256').update(bytes).digest('hex');
const argument = name => {
  const index = process.argv.indexOf(name);
  assert(index >= 0 && process.argv[index + 1] && !process.argv[index + 1].startsWith('--'), `Missing ${name}`);
  return process.argv[index + 1];
};
const snapshot = argument('--before'), markerUrl = argument('--marker'), output = resolve(argument('--out'));
assert(/^https:\/\/uqspozzkzyytwwidojxv\.supabase\.co\/storage\/v1\/object\/public\/media\/stories\/imports\/noor-damma-20261212-media-[a-f0-9]{16}\.json$/.test(markerUrl), 'Unexpected completed media marker');
const approvedBytes = await readFile(new URL('../content/stories/noor-damma-20261212/media-manifest.json', import.meta.url));
const approved = JSON.parse(approvedBytes);
assert(markerUrl.endsWith(`noor-damma-20261212-media-${hash(approvedBytes).slice(0,16)}.json`), 'Media marker differs from the locally approved manifest');
assert(approved.review?.readyForPublication === true && approved.entries?.length === 7
  && new Set(approved.entries.map(entry => entry.key)).size === 7, 'Local Noor media approval is incomplete');
const approvedEntries = new Map(approved.entries.map(entry => [entry.key, entry]));
const fetchBytes = async url => {
  const response = await fetch(url, { cache: 'no-store', redirect: 'error', signal: AbortSignal.timeout(20000) });
  assert(response.ok, `Reviewed media fetch failed (${response.status})`);
  return Buffer.from(await response.arrayBuffer());
};
const marker = JSON.parse((await fetchBytes(markerUrl)).toString('utf8'));
assert(marker.complete === true && marker.version === 'noor-damma-20261212'
  && marker.storyRowsModified === false && marker.voice?.provider === 'ElevenLabs'
  && marker.voice?.voiceId === 'A9ATTqUUQ6GHu0coCz8t' && marker.review?.readyForPublication === true,
'Noor media has not completed review and preparation');
assert(marker.entries?.length === 7 && new Set(marker.entries.map(entry => entry.key)).size === 7, 'Expected seven reviewed Noor files');
const media = {}, checks = [];
for (const entry of marker.entries) {
  const selected = approvedEntries.get(entry.key);
  assert(selected && entry.sha256 === selected.sha256 && entry.text === selected.text, 'Media marker does not contain the locally selected recording');
  assert(entry.text === NOOR_NARRATION_TEXT[entry.key] && /^[a-f0-9]{64}$/.test(entry.sha256), 'Unexpected reviewed recording text or hash');
  assert(typeof entry.source === 'string' && entry.source.startsWith(NOOR_AUDIO_PREFIX)
    && /^[a-z0-9-]+-[a-f0-9]{16}\.(?:mp3|wav)$/.test(entry.source.slice(NOOR_AUDIO_PREFIX.length))
    && entry.source.includes(`-${entry.sha256.slice(0,16)}.`), 'Unversioned reviewed audio');
  const bytes = await fetchBytes(entry.source);
  assert(bytes.length === entry.bytes && hash(bytes) === entry.sha256, 'Published audio changed since review');
  let alignedWords = 0;
  if (entry.key !== 'name') {
    const words = readAlongWords(entry.text);
    const cacheKey = hash(JSON.stringify([entry.source, words.map(word => word.text)]));
    const expectedCache = `https://uqspozzkzyytwwidojxv.supabase.co/storage/v1/object/public/media/stories/read-along/timings/v1/${cacheKey}.json`;
    assert(entry.alignment?.cache === expectedCache, 'Read-along cache does not match corrected source and text');
    const cached = JSON.parse((await fetchBytes(expectedCache)).toString('utf8'));
    assert(JSON.stringify(cached.timings) === JSON.stringify(entry.alignment.timings)
      && cached.timings?.length === words.length
      && cached.timings.every((word, index) => word.index === index && Number.isFinite(word.start) && Number.isFinite(word.end)
        && word.start >= 0 && word.end > word.start && word.end <= entry.seconds + .15
        && (!index || word.start >= cached.timings[index - 1].start)), 'Actual corrected read-along timings incomplete');
    alignedWords = cached.timings.length;
  }
  media[entry.key] = entry.source;
  checks.push({ key: entry.key, sha256: entry.sha256, bytes: bytes.length, alignedWords });
}
const rows = JSON.parse(await readFile(snapshot, 'utf8'));
const updates = rows.map(row => correctNoorStory(row, media));
const sql = noorCorrectionSQL(updates);
await mkdir(output, { recursive: true });
await writeFile(resolve(output, 'patch.sql'), sql);
await writeFile(resolve(output, 'prepared-updates.json'), JSON.stringify(updates, null, 2));
await writeFile(resolve(output, 'media-verification.json'), JSON.stringify({ marker: markerUrl, review: marker.review, checks, databaseModified: false }, null, 2));
console.log(JSON.stringify({ noorPublicationPlan: 'verified-and-prepared', rows: updates.map(row => ({ id: row.id, slug: row.slug, title: row.title,
  expectedBeforeContentMD5: row.before.contentMD5, expectedAfterContentMD5: noorMD5(row.content), counts: row.counts })),
  files: { sql: resolve(output, 'patch.sql'), updates: resolve(output, 'prepared-updates.json'), verification: resolve(output, 'media-verification.json') }, databaseModified: false }));
