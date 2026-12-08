// Subsequent patch to the approved ten-page story. Does not contact any service.
import { readFile, writeFile, mkdir, copyFile } from 'node:fs/promises';
import { createHash } from 'node:crypto';
import { htmlToText } from '../lib/html-text.js';
import { alignReadAlongWords, readAlongWords } from '../lib/story-read-along.js';

const [inputPath, sourceDirectory, outputPath] = process.argv.slice(2);
if (!outputPath) throw Error('Expected the original story JSON, reviewed split assets directory, and output JSON');
const story = JSON.parse(await readFile(inputPath, 'utf8'));
const ID = '2eddc112-d20f-4182-95cb-7eaecd719860';
const base = 'https://uqspozzkzyytwwidojxv.supabase.co/storage/v1/object/public/media/';
const assetBase = '/story-vocabulary/sami-cat-split-20261208/';
const paragraphs = [
  'اقْتَرَبَ سَامِي، فَرَأَى قِطَّةً صَغِيرَةً تَرْكُضُ خَلْفَ الْكُرَةِ.',
  'ضَحِكَ وَقَالَ: «آه! أَنْتِ الَّتِي أَخَذْتِ كُرَتِي!»',
];
const assert = (condition, message) => { if (!condition) throw Error(message); };
const hash = (bytes, algorithm = 'sha256') => createHash(algorithm).update(bytes).digest('hex');
const pages = story.content.split('<!-- PAGE -->');
assert(story.id === ID && story.slug === 'where-is-the-red-ball' && pages.length === 10 && story.page_audio.length === 10,
  'Expected the approved ten-page Sami story; do not apply this patch twice');
const original = pages[7];
assert(JSON.stringify(readAlongWords(htmlToText(original)).map(word => word.text)) ===
  JSON.stringify(readAlongWords(paragraphs.join(' ')).map(word => word.text)), 'Unexpected original page text');
for (const paragraph of paragraphs) assert(original.includes('>' + paragraph + '</p>'), 'Paragraph markup changed');
const sourceUrl = story.page_audio[7];
assert(sourceUrl.endsWith('/2eddc112-d20f-4182-95cb-7eaecd719860-p6-1796455844300-8wcr5v.wav'), 'Original narration was replaced');
const config = JSON.parse(decodeURIComponent(original.match(/data-sp-learning="([^"]*)"/)[1]));
const metadata = JSON.parse(await readFile(sourceDirectory + '/sprite-metadata.json', 'utf8'));
const sourceTranscription = JSON.parse(await readFile(sourceDirectory + '/source-scribe-timings.json', 'utf8'));
const observedWords = sourceTranscription.segments.flatMap(segment => segment.words).filter(word => word.text.trim());
assert(observedWords.length === 15 && observedWords[7].end_time < 4.8 && observedWords[8].start_time > 4.8, 'Invalid observed sentence boundary');
const destination = new URL('../content/stories/where-is-the-red-ball/cat-split-20261208/', import.meta.url);
await mkdir(destination, { recursive: true });
const resultPages = [], media = [];
for (const [index, name] of ['chase', 'dialogue'].entries()) {
  const learning = structuredClone(config);
  let html = original.replace(new RegExp('<p[^>]*>' + paragraphs[1-index].replace(/[.*+?^${}()|[\]\\]/g, '\\$&') + '</p>'), '');
  const previousImage = original.match(/data-sp-img="([^"]*)"/)[1];
  const imageUrl = index ? assetBase + 'dialogue-scene.webp' : previousImage;
  if (index) {
    for (const [id, file] of [['sami', 'laughing-boy'], ['cat', 'listening-cat']]) {
      const item = learning.imageVocabulary.items.find(value => value.id === id);
      const { x, y, width, height } = metadata[file];
      assert(item && metadata[file].transparentPixels > 1_000_000, 'Missing independent transparent actor');
      Object.assign(item, { liftImageUrl: assetBase + file + '.webp', liftFitToTarget: false,
        x, y, width, height, liftOriginX: x, liftOriginY: y + height/2 });
    }
    html = html.replaceAll(previousImage, imageUrl).replace(/alt="[^"]*"/, 'alt="سامي يضحك ويخاطب القطة الصغيرة، وهي تنظر إليه بجانب الكرة الحمراء."');
  }
  html = html.replace(/data-sp-learning="[^"]*"/, 'data-sp-learning="' + encodeURIComponent(JSON.stringify(learning)) + '"');
  assert(htmlToText(html) === paragraphs[index], 'Each new page must contain exactly one original sentence');
  const bytes = await readFile(sourceDirectory + '/' + name + '.wav');
  assert(bytes.toString('ascii',0,4) === 'RIFF' && bytes.length > 300_000, 'Missing reviewed PCM split');
  const audioPath = `stories/audio/${ID}-cat-${name}-${hash(bytes).slice(0,16)}.wav`;
  const audioUrl = base + audioPath;
  const words = observedWords.slice(index ? 8 : 0, index ? 15 : 8);
  const origin = index ? 4.8 : 0;
  const timingWords = words.map(word => ({ text: word.text,
    offsetMilliseconds: Math.round((word.start_time-origin)*1000),
    durationMilliseconds: Math.round((word.end_time-word.start_time)*1000) }));
  const timings = alignReadAlongWords(html, { phrases: [{ words: timingWords }] });
  const expectedWords = readAlongWords(htmlToText(html));
  assert(timings.length === expectedWords.length && timings.every((word,i) => word.index === i), 'Actual word alignment must cover every word');
  const cacheKey = hash(JSON.stringify([audioUrl, expectedWords.map(word => word.text)]));
  const timingPath = `stories/read-along/timings/v1/${cacheKey}.json`;
  const timingBytes = Buffer.from(JSON.stringify({ timings }));
  await writeFile(new URL(name + '.wav', destination), bytes);
  await writeFile(new URL(name + '-timings.json', destination), timingBytes);
  media.push({ pageNumber: 8 + index, paragraph: paragraphs[index], imageUrl, audioUrl,
    audio: { file: name+'.wav', path: audioPath, contentType:'audio/wav', sha256:hash(bytes), bytes:bytes.length },
    alignment: { file:name+'-timings.json', path:timingPath, contentType:'application/json', sha256:hash(timingBytes), words:timings.length },
  });
  resultPages.push(html);
}
const updatedPages = [...pages.slice(0,7), ...resultPages, ...pages.slice(8)];
const page_audio = [...story.page_audio.slice(0,7), ...media.map(item => item.audioUrl), ...story.page_audio.slice(8)];
const content = updatedPages.join('<!-- PAGE -->');
assert(JSON.stringify(readAlongWords(htmlToText(resultPages.join(' '))).map(word => word.text)) ===
  JSON.stringify(readAlongWords(htmlToText(original)).map(word => word.text)), 'Original words must be preserved');
for (let index=0;index<10;index++) {
  if (index===7) continue;
  const next = index < 7 ? index : index+1;
  assert(updatedPages[next] === pages[index] && page_audio[next] === story.page_audio[index], 'Another story page changed');
}
const manifest = updatedPages.map((html, index) => {
  const { items, ...lift } = JSON.parse(decodeURIComponent(html.match(/data-sp-learning="([^"]*)"/)[1])).imageVocabulary;
  return { pageNumber:index+1, imageUrl:html.match(/data-sp-img="([^"]*)"/)[1], items, lift };
});
await writeFile(new URL('../content/stories/where-is-the-red-ball/image-vocabulary.json',import.meta.url), JSON.stringify(manifest,null,2)+'\n');
const sourceBytes = await readFile(sourceDirectory+'/source-reading.wav');
await copyFile(sourceDirectory+'/source-scribe-timings.json',new URL('source-word-timestamps.json',destination));
const provenance = { date:'2026-12-08', storyId:ID, slug:story.slug, previousPages:10, pages:11,
  source:{ audioUrl:sourceUrl, sha256:hash(sourceBytes), sampleRate:44100, frames:413162, splitFrame:211680,
    splitSeconds:4.8, silentBoundary:[4.539274,4.908594], exactPcmPartition:true,
    transcription:'ElevenLabs Scribe, actual original waveform word boundaries', timestamps:'source-word-timestamps.json' },
  assets:media, independentObjects:manifest.reduce((total,page)=>total+page.items.filter(item=>item.enabled).length,0),
  previousContentMd5:hash(story.content,'md5'), contentMd5:hash(content,'md5') };
await writeFile(new URL('manifest.json',destination),JSON.stringify(provenance,null,2)+'\n');
await writeFile(outputPath,JSON.stringify({...story,content,page_audio,content_md5:provenance.contentMd5,previousHash:provenance.previousContentMd5},null,2)+'\n');
console.log(JSON.stringify({pages:11,splitPages:media.map(({pageNumber,alignment})=>({pageNumber,words:alignment.words})),
  independentObjects:provenance.independentObjects,originalOtherPagesUnchanged:9,contentMd5:provenance.contentMd5}));
