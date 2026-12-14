// One-off repair of one stored alignment. No transcription or story writes.
import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { createClient } from '@supabase/supabase-js';
import { htmlToText } from '../lib/html-text.js';
import { splitStoryPages, STORY_AUDIO_BUCKET } from '../lib/story-audio.js';
import { readAlongActiveWord, readAlongWords } from '../lib/story-read-along.js';

const sha = bytes => createHash('sha256').update(bytes).digest('hex');
const base = 'https://uqspozzkzyytwwidojxv.supabase.co';
const id = '2eddc112-d20f-4182-95cb-7eaecd719860';
const recording = 'stories/audio/new-p1-1796629041016-xkwuel.wav';
const source = base + '/storage/v1/object/public/media/' + recording;
const text = 'رَكَلَها بِقَدَمِهِ، ثُمَّ رَكَضَ خَلْفَها وَهُوَ يَضْحَكُ.';
const tokens = html => readAlongWords(htmlToText(html)).map(w => w.text);
const key = sha(JSON.stringify([source, tokens(text)]));
assert.equal(key, '12a04f37c347f5dd7189bdd2cc616fac6c7218af9b04bde8ae45d521c3e28b55');
const path = 'stories/read-along/timings/v1/' + key + '.json';
const before = [
  { index: 0, start: 0.24, end: 0.88 }, { index: 1, start: 0.88, end: 1.68 },
  { index: 2, start: 2, end: 2.32 }, { index: 4, start: 2.72, end: 3.44 },
  { index: 5, start: 3.44, end: 3.92 }, { index: 6, start: 3.92, end: 4.64 },
];
// On the original 44.1 kHz WAV, /r/ closure follows the final vowel of
// ثُمَّ at ~2.365 s. Frication at the onset of خَلْفَها begins at ~2.745 s.
const timings = [
  before[0], before[1], { ...before[2], end: 2.365 },
  { index: 3, start: 2.365, end: 2.745 }, { ...before[3], start: 2.745 },
  before[4], before[5],
];
const bytes = Buffer.from(JSON.stringify({ timings }));
assert.equal(sha(JSON.stringify({ timings: before })), 'b2886dd8db283df146d71016d24782093959b7c1670f69ef8253fe40f4a1578b');
assert.equal(timings.length, tokens(text).length);
timings.forEach(({index,start,end}, i) => {
  assert(index === i && end > start && start >= (timings[i-1]?.end ?? 0));
  assert.equal(readAlongActiveWord(timings, start), i);
  assert.equal(readAlongActiveWord(timings, end - 0.001), i);
});

async function publish() {
  assert.equal(process.env.VERCEL_ENV, 'production');
  assert.equal(process.env.NEXT_PUBLIC_SUPABASE_URL?.replace(/\/+$/, ''), base);
  const admin = createClient(base, process.env.SUPABASE_SERVICE_ROLE_KEY, {
    auth: { persistSession: false, autoRefreshToken: false },
  });
  const bucket = admin.storage.from(STORY_AUDIO_BUCKET);
  async function read(file) {
    const {data, error} = await bucket.download(file, {}, {cache: 'no-store'});
    assert(!error && data, 'Could not verify Sami media');
    return Buffer.from(await data.arrayBuffer());
  }
  const {data, error} = await admin.from('stories').select('page_audio,content').eq('id', id).single();
  assert(!error && data, 'Sami story not found');
  assert.equal(data.page_audio[1], source);
  assert.deepEqual(tokens(splitStoryPages(data.content)[1]), tokens(text));
  assert.equal(sha(await read(recording)), '3bddb74ff4fe4b3600246c75230dc2638fe924f1f18612900a163b731bf3c616');
  const current = await read(path);
  if (current.equals(bytes)) return 'already correct';
  assert.equal(sha(current), sha(JSON.stringify({ timings: before })), 'Skipped changed timestamps');
  const saved = await bucket.update(path, bytes, { contentType: 'application/json', cacheControl: '0' });
  assert(!saved.error, 'Sami timing update failed');
  // Use the authenticated reader path, never a public edge-cache response.
  for (const delay of [0, 750, 2500, 5000]) {
    if (delay) await new Promise(resolve => setTimeout(resolve, delay));
    if ((await read(path)).equals(bytes)) return 'verified';
  }
  throw Error('Could not verify updated Sami timings');
}
const status = process.argv.includes('--publish') ? await publish() : 'validated';
console.log(JSON.stringify({samiPage2:status, words:timings.length, sha256:sha(bytes), storyRowsModified:false}));
