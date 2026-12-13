// Verifies the completed media and emits guarded SQL. This never writes the DB.
import { readFile, mkdir, writeFile } from 'node:fs/promises';
import { createHash } from 'node:crypto';
import { resolve } from 'node:path';
import { readAlongWords } from '../lib/story-read-along.js';
import { MARYAM_HEAD_TEXT, MARYAM_HEAD_AUDIO_PREFIX, addMaryamHeadPhrase, maryamHeadSQL, maryamHeadMD5 } from './maryam-head-addition.mjs';
const assert = (condition,message) => { if (!condition) throw Error(message); };
const hash = bytes => createHash('sha256').update(bytes).digest('hex');
const argument = name => {
  const index = process.argv.indexOf(name);
  assert(index >= 0 && process.argv[index+1] && !process.argv[index+1].startsWith('--'), `Missing ${name}`);
  return process.argv[index+1];
};
const snapshot = argument('--before'), markerUrl = argument('--marker'), output = resolve(argument('--out'));
const approvedBytes = await readFile(new URL('../content/stories/maryam-head-20261213/media-manifest.json', import.meta.url));
const approved = JSON.parse(approvedBytes);
const expectedMarker = `https://uqspozzkzyytwwidojxv.supabase.co/storage/v1/object/public/media/stories/imports/maryam-head-20261213-media-${hash(approvedBytes).slice(0,16)}.json`;
assert(markerUrl === expectedMarker && approved.review?.readyForPublication === true, 'Media marker differs from the approved manifest');
const fetchBytes = async url => {
  const response = await fetch(url, { cache: 'no-store', redirect: 'error', signal: AbortSignal.timeout(20000) });
  assert(response.ok, `Reviewed media fetch failed (${response.status})`);
  return Buffer.from(await response.arrayBuffer());
};
const marker = JSON.parse((await fetchBytes(markerUrl)).toString('utf8'));
assert(marker.complete === true && marker.version === 'maryam-head-20261213' && marker.page === 7
  && marker.text === MARYAM_HEAD_TEXT && marker.storyRowsModified === false
  && JSON.stringify(marker.voice) === JSON.stringify(approved.voice)
  && JSON.stringify(marker.review) === JSON.stringify(approved.review), 'Maryam media preparation incomplete');
const audio = marker.audio;
assert(audio?.sha256 === approved.sha256 && /^[a-f0-9]{64}$/.test(audio.sha256)
  && audio.source === `${MARYAM_HEAD_AUDIO_PREFIX}page-07-head-v1-${audio.sha256.slice(0,16)}.mp3`, 'Unexpected reviewed narration');
const bytes = await fetchBytes(audio.source);
assert(bytes.length === audio.bytes && hash(bytes) === approved.sha256, 'Published audio differs from reviewed bytes');
const words = readAlongWords(MARYAM_HEAD_TEXT);
const expectedCache = `https://uqspozzkzyytwwidojxv.supabase.co/storage/v1/object/public/media/stories/read-along/timings/v1/${hash(JSON.stringify([audio.source,words.map(word => word.text)]))}.json`;
assert(marker.alignment?.cache === expectedCache, 'Word timing key does not match the page source and text');
const cached = JSON.parse((await fetchBytes(expectedCache)).toString('utf8'));
assert(JSON.stringify(cached.timings) === JSON.stringify(marker.alignment.timings) && cached.timings?.length === 7
  && cached.timings.every((word,index) => word.index === index && Number.isFinite(word.start) && Number.isFinite(word.end)
    && word.start >= 0 && word.end > word.start && word.end <= audio.seconds + .15
    && (!index || word.start >= cached.timings[index-1].start)), 'Actual page-7 word timings incomplete');
const rows = JSON.parse(await readFile(snapshot,'utf8'));
assert(rows.length === 1, 'Expected one reviewed Maryam story');
const update = addMaryamHeadPhrase(rows[0],audio.source);
await mkdir(output, { recursive: true });
await writeFile(resolve(output,'patch.sql'),maryamHeadSQL(update));
await writeFile(resolve(output,'prepared-updates.json'),JSON.stringify([update],null,2));
await writeFile(resolve(output,'media-verification.json'),JSON.stringify({ marker:markerUrl, audio:marker.audio, alignment:marker.alignment, review:marker.review, databaseModified:false },null,2));
console.log(JSON.stringify({ maryamHeadPublicationPlan:'verified-and-prepared', id:update.id, page:7,
  beforeContentMD5:update.before.contentMD5, afterContentMD5:maryamHeadMD5(update.content), words:7, databaseModified:false }));
