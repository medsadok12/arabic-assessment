// The teacher's name-ending correction only. Never import an archived story.
import { createHash } from 'node:crypto';
import { htmlToText } from '../lib/html-text.js';

export const NOOR_OLD_NAME = 'نُورٌ';
export const NOOR_NAME = 'نُورُ';
export const NOOR_AUDIO_PREFIX = 'https://uqspozzkzyytwwidojxv.supabase.co/storage/v1/object/public/media/stories/audio/noor-damma-20261212/';
export const NOOR_NARRATION_TEXT = {
  name: 'نُورُ',
  'bird-1': 'هَذِهِ نُورُ.\nهَذَا عُصْفُورٌ.',
  'bird-3': 'نُورُ تَسْكُبُ الْمَاءَ في الطَّبَقِ.',
  'bird-6': 'نُورُ سَعِيدَةٌ.',
  'rabbit-1': 'هَذِهِ نُورُ.\nهَذَا صُنْدُوقٌ.',
  'rabbit-2': 'نُورُ تَفْتَحُ الصُّنْدُوقَ.',
  'rabbit-8': 'نُورُ سَعِيدَةٌ.\nالْأَرْنَبُ يَقْفِزُ!',
};
export const NOOR_STORIES = {
  'noor-and-the-bird-level-1': {
    id: 'f846e029-c0c8-42ab-b699-9601f82c1b86', key: 'bird', pages: 6, narrationPages: [1, 3, 6],
    contentMD5: 'd8a56f1ec318cb6b14892ffba6e1333a', updatedAt: '2026-12-07 13:23:08.769688+00',
    objectAudio: 'https://uqspozzkzyytwwidojxv.supabase.co/storage/v1/object/public/media/stories/noor-and-the-bird-level-1/object-audio-01-noor-2e1ad8e7bc0dd3fd.mp3',
    narrationSources: {
      1: 'https://uqspozzkzyytwwidojxv.supabase.co/storage/v1/object/public/media/stories/noor-and-the-bird-level-1/page-audio-01-33ef59e1cf86159e.mp3',
      3: 'https://uqspozzkzyytwwidojxv.supabase.co/storage/v1/object/public/media/stories/audio/f846e029-c0c8-42ab-b699-9601f82c1b86-p3-1796647041556-wrxma9.mp3',
      6: 'https://uqspozzkzyytwwidojxv.supabase.co/storage/v1/object/public/media/stories/noor-and-the-bird-level-1/page-audio-08-36c796274e8169ed.mp3',
    },
  },
  'noor-and-the-rabbit-level-1': {
    id: '82640465-8936-430a-b459-80fe0cf147cd', key: 'rabbit', pages: 8, narrationPages: [1, 2, 8],
    contentMD5: 'd0a5c8ace03c55579a30b7cc505fbb45', updatedAt: '2026-12-07 13:39:20.432752+00',
    objectAudio: '/story-scenes/noor-rabbit/all-pages/audio/noor.mp3',
    narrationSources: {
      1: 'https://uqspozzkzyytwwidojxv.supabase.co/storage/v1/object/public/media/stories/audio/noor-and-the-rabbit-level-1/page-01-36ee5af8532bdcb5.mp3',
      2: 'https://uqspozzkzyytwwidojxv.supabase.co/storage/v1/object/public/media/stories/audio/noor-and-the-rabbit-level-1/page-02-31c14a45ecabeacf.mp3',
      8: 'https://uqspozzkzyytwwidojxv.supabase.co/storage/v1/object/public/media/stories/audio/noor-and-the-rabbit-level-1/page-08-62d965c8b2126749.mp3',
    },
  },
};
const assert = (condition, message) => { if (!condition) throw Error(message); };
export const noorMD5 = value => createHash('md5').update(value).digest('hex');
const occurrences = (text, value) => text.split(value).length - 1;
const verifiedSource = source => typeof source === 'string'
  && source.startsWith(NOOR_AUDIO_PREFIX)
  && /^[a-z0-9-]+-[a-f0-9]{16}\.(?:mp3|wav)$/.test(source.slice(NOOR_AUDIO_PREFIX.length));

export function correctNoorStory(row, media, expected = null) {
  const config = NOOR_STORIES[row?.slug];
  assert(config && row.id === config.id && row.status === 'published', 'Unexpected published Noor story');
  const fingerprint = expected || { contentMD5: config.contentMD5, updatedAt: config.updatedAt };
  assert(noorMD5(row.content) === fingerprint.contentMD5 && row.updated_at === fingerprint.updatedAt, 'Teacher story changed since the reviewed snapshot');
  assert(row.audio_url === null, 'Separate story audio changed');
  assert(occurrences(row.title, NOOR_OLD_NAME) === 1, 'Noor title changed');
  const originalPages = row.content.split('<!-- PAGE -->');
  assert(originalPages.length === config.pages && row.page_audio?.length === config.pages, 'Noor page count changed');
  assert(verifiedSource(media.name), 'Unverified isolated Noor recording');
  const pageAudio = row.page_audio.slice();
  let labels = 0, body = 0;
  const pages = originalPages.map((html, index) => {
    const number = index + 1, affected = config.narrationPages.includes(number);
    const count = occurrences(html, NOOR_OLD_NAME);
    assert(count === Number(affected), 'Unexpected Noor narration occurrence');
    body += count;
    let next = html.replaceAll(NOOR_OLD_NAME, NOOR_NAME);
    let settings = 0;
    next = next.replace(/data-sp-learning="([^"]*)"/g, (attribute, encoded) => {
      settings++;
      const learning = JSON.parse(decodeURIComponent(encoded));
      const targets = learning?.imageScene?.items?.filter(item => item.id === 'noor');
      assert(targets?.length === 1, 'Missing or duplicate Noor scene target');
      assert(targets[0].word === NOOR_OLD_NAME && targets[0].audioUrl === config.objectAudio, 'Teacher Noor target changed');
      const name = encodeURIComponent(NOOR_OLD_NAME), audio = encodeURIComponent(config.objectAudio);
      assert(occurrences(encoded, name) === 1 && occurrences(encoded, audio) === 1, 'Ambiguous encoded Noor target');
      labels++;
      // Preserve the exact serialized settings, including disabled media and geometry.
      return attribute.replace(encoded, encoded.replace(name, encodeURIComponent(NOOR_NAME)).replace(audio, encodeURIComponent(media.name)));
    });
    assert(settings === 1, 'Unexpected page learning configuration');
    if (affected) {
      const key = `${config.key}-${number}`;
      assert(row.page_audio[index] === config.narrationSources[number], `Teacher narration changed ${key}`);
      assert(verifiedSource(media[key]), `Unverified Noor narration ${key}`);
      pageAudio[index] = media[key];
    }
    assert(htmlToText(next) === htmlToText(html).replaceAll(NOOR_OLD_NAME, NOOR_NAME), 'Story wording changed beyond Noor');
    return next;
  });
  assert(labels === config.pages && body === 3, 'Incomplete Noor correction');
  return {
    id: row.id, slug: row.slug, status: row.status, updated_at: row.updated_at,
    title: row.title.replace(NOOR_OLD_NAME, NOOR_NAME), content: pages.join('<!-- PAGE -->'), page_audio: pageAudio,
    audio_url: row.audio_url, before: { title: row.title, contentMD5: noorMD5(row.content), updatedAt: row.updated_at, pageAudio: row.page_audio, audioUrl: row.audio_url },
    counts: { narration: body, sceneLabels: labels, titles: 1 },
  };
}

const sqlText = value => value === null ? 'NULL' : `'${String(value).replaceAll("'", "''")}'`;
export function noorCorrectionSQL(updates) {
  assert(updates.length === 2 && new Set(updates.map(row => row.id)).size === 2
    && updates.every(row => NOOR_STORIES[row.slug]?.id === row.id), 'Both Noor stories are required atomically');
  const before = updates.map(row => `(${sqlText(row.id)}::uuid,${sqlText(row.before.updatedAt)}::timestamptz,${sqlText(row.before.title)},${sqlText(row.before.contentMD5)},${sqlText(JSON.stringify(row.before.pageAudio))}::jsonb,${sqlText(row.before.audioUrl)})`).join(',\n');
  const after = updates.map(row => `(${sqlText(row.id)}::uuid,${sqlText(row.title)},${sqlText(row.content)},${sqlText(JSON.stringify(row.page_audio))}::jsonb)`).join(',\n');
  const ids = updates.map(row => `${sqlText(row.id)}::uuid`).join(',');
  const body = `DECLARE matched integer; changed integer;\nBEGIN\nPERFORM id FROM public.stories WHERE id IN (${ids}) ORDER BY id FOR UPDATE;\nSELECT count(*) INTO matched FROM public.stories s JOIN (VALUES ${before}) AS e(id,updated_at,title,content_md5,page_audio,audio_url) ON s.id=e.id WHERE s.status='published' AND s.updated_at=e.updated_at AND s.title=e.title AND md5(s.content)=e.content_md5 AND s.page_audio=e.page_audio AND s.audio_url IS NOT DISTINCT FROM e.audio_url;\nIF matched<>2 THEN RAISE EXCEPTION 'Noor stories changed: no correction applied'; END IF;\nUPDATE public.stories s SET title=n.title,content=n.content,page_audio=n.page_audio,updated_at=now() FROM (VALUES ${after}) AS n(id,title,content,page_audio) WHERE s.id=n.id;\nGET DIAGNOSTICS changed=ROW_COUNT;\nIF changed<>2 THEN RAISE EXCEPTION 'Incomplete Noor correction'; END IF;\nEND;`;
  const delimiter = `$noor_${createHash('sha256').update(body).digest('hex').slice(0,24)}$`;
  assert(!body.includes(delimiter), 'SQL block delimiter collision');
  return `BEGIN;\nDO ${delimiter}\n${body}\n${delimiter};\nSELECT id,title,slug,status,md5(content) AS content_md5,jsonb_array_length(page_audio) AS pages,updated_at FROM public.stories WHERE id IN (${ids}) ORDER BY slug;\nCOMMIT;\n`;
}
