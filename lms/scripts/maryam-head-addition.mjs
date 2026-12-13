// The requested phrase on page 7 only; never imports an archived story.
import { createHash } from 'node:crypto';
import { htmlToText } from '../lib/html-text.js';

export const MARYAM_HEAD_ID = '2cf6de8c-e7f2-4ef0-aaa4-103df25b2b4e';
export const MARYAM_HEAD_SLUG = 'maryam-and-the-flying-hat';
export const MARYAM_HEAD_OLD_TEXT = 'تَضَعُ مَرْيَمُ الْقُبَّعَةَ، وَتُمْسِكُهَا بِيدِهَا.';
export const MARYAM_HEAD_TEXT = 'تَضَعُ مَرْيَمُ الْقُبَّعَةَ فَوْقَ رَأْسِهَا، وَتُمْسِكُهَا بِيدِهَا.';
export const MARYAM_HEAD_AUDIO = '/story-audio/maryam-head-20261213/page-07-head-v1.mp3';
export const MARYAM_HEAD_AUDIO_PREFIX = 'https://uqspozzkzyytwwidojxv.supabase.co/storage/v1/object/public/media/stories/audio/maryam-head-20261213/';
export const maryamHeadMD5 = value => createHash('md5').update(value).digest('hex');
const assert = (condition, message) => { if (!condition) throw Error(message); };

export function addMaryamHeadPhrase(row, source) {
  assert(row?.id === MARYAM_HEAD_ID && row.slug === MARYAM_HEAD_SLUG && row.status === 'published', 'Unexpected published Maryam story');
  assert(maryamHeadMD5(row.content) === '39852217335d6a7eeff67759643b3554'
    && row.updated_at === '2026-12-08 09:52:01.5393+00', 'Teacher story changed since the reviewed snapshot');
  assert(row.audio_url === null, 'Separate story audio changed');
  const pages = row.content.split('<!-- PAGE -->');
  assert(pages.length === 7 && row.page_audio?.length === 7, 'Expected seven Maryam pages and narrations');
  assert(row.page_audio[6] === 'https://uqspozzkzyytwwidojxv.supabase.co/storage/v1/object/public/media/stories/audio/maryam-and-the-flying-hat/page-07-tumsiquha-v4-0b2e790cc53bb4ff.mp3', 'Teacher page-7 recording changed');
  assert(htmlToText(pages[6]) === MARYAM_HEAD_OLD_TEXT && pages[6].split(MARYAM_HEAD_OLD_TEXT).length === 2, 'Page-7 text or formatting changed');
  assert(typeof source === 'string' && source.startsWith(MARYAM_HEAD_AUDIO_PREFIX)
    && /^page-07-head-v1-[a-f0-9]{16}\.mp3$/.test(source.slice(MARYAM_HEAD_AUDIO_PREFIX.length)), 'Unverified page-7 narration URL');
  // Literal replacement preserves every encoded scene setting and all other HTML.
  pages[6] = pages[6].replace(MARYAM_HEAD_OLD_TEXT, MARYAM_HEAD_TEXT);
  assert(htmlToText(pages[6]) === MARYAM_HEAD_TEXT, 'Incorrect page-7 phrase insertion');
  const pageAudio = [...row.page_audio];
  pageAudio[6] = source;
  return {
    id: row.id, slug: row.slug, title: row.title, status: row.status,
    content: pages.join('<!-- PAGE -->'), page_audio: pageAudio, audio_url: row.audio_url,
    before: { title: row.title, updatedAt: row.updated_at, contentMD5: maryamHeadMD5(row.content), pageAudio: row.page_audio, audioUrl: row.audio_url },
  };
}

const sqlText = value => value === null ? 'NULL' : `'${String(value).replaceAll("'", "''")}'`;
export function maryamHeadSQL(update) {
  assert(update.id === MARYAM_HEAD_ID && update.slug === MARYAM_HEAD_SLUG, 'Unexpected Maryam update');
  const before = update.before;
  const body = `DECLARE matched integer; changed integer;\nBEGIN\nPERFORM id FROM public.stories WHERE id=${sqlText(update.id)}::uuid FOR UPDATE;\nSELECT count(*) INTO matched FROM public.stories WHERE id=${sqlText(update.id)}::uuid AND slug=${sqlText(update.slug)} AND status='published' AND updated_at=${sqlText(before.updatedAt)}::timestamptz AND title=${sqlText(before.title)} AND md5(content)=${sqlText(before.contentMD5)} AND page_audio=${sqlText(JSON.stringify(before.pageAudio))}::jsonb AND audio_url IS NOT DISTINCT FROM ${sqlText(before.audioUrl)};\nIF matched<>1 THEN RAISE EXCEPTION 'Maryam story changed: no correction applied'; END IF;\nUPDATE public.stories SET content=${sqlText(update.content)},page_audio=${sqlText(JSON.stringify(update.page_audio))}::jsonb,updated_at=now() WHERE id=${sqlText(update.id)}::uuid;\nGET DIAGNOSTICS changed=ROW_COUNT;\nIF changed<>1 THEN RAISE EXCEPTION 'Incomplete Maryam phrase addition'; END IF;\nEND;`;
  const delimiter = `$maryam_${createHash('sha256').update(body).digest('hex').slice(0,24)}$`;
  assert(!body.includes(delimiter), 'SQL block delimiter collision');
  return `BEGIN;\nDO ${delimiter}\n${body}\n${delimiter};\nSELECT id,title,slug,status,md5(content) AS content_md5,jsonb_array_length(page_audio) AS pages,updated_at FROM public.stories WHERE id=${sqlText(update.id)}::uuid;\nCOMMIT;\n`;
}
