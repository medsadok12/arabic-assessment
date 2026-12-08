// Replace the first narration only. Story content and six later recordings survive.
import { htmlToText } from '../lib/html-text.js';

export const MARYAM_TANWEEN_SLUG = 'maryam-and-the-flying-hat';
export const MARYAM_TANWEEN_TEXT = 'تَضَعُ مَرْيَمُ قُبَّعَةً حَمْرَاءَ.';
// Speech-only spelling makes /tan/ explicit without changing the pupil's text.
export const MARYAM_TANWEEN_GENERATION_TEXT = 'تَضَعُ مَرْيَمُ قُبَّعَتَنْ حَمْرَاءَ.';
export const MARYAM_TANWEEN_AUDIO = '/story-audio/maryam-hat/page-01-tanween-v1.mp3';
export const MARYAM_TANWEEN_OLD_URL = 'https://uqspozzkzyytwwidojxv.supabase.co/storage/v1/object/public/media/stories/audio/maryam-and-the-flying-hat/page-01-240627d15a2f120e.mp3';
const assert = (condition, message) => { if (!condition) throw Error(message); };

export function correctMaryamFirstAudio({ content, pageAudio }, source) {
  const pages = String(content).split('<!-- PAGE -->');
  assert(pages.length === 7 && Array.isArray(pageAudio) && pageAudio.length === 7, 'Expected seven Maryam pages and recordings');
  assert(htmlToText(pages[0]) === MARYAM_TANWEEN_TEXT, 'First-page wording changed');
  assert(/^https:\/\/uqspozzkzyytwwidojxv\.supabase\.co\/storage\/v1\/object\/public\/media\/stories\/audio\/maryam-and-the-flying-hat\/page-01-tanween-v1-[a-f0-9]{16}\.mp3$/.test(source), 'Unverified first-page recording URL');
  assert(pageAudio[0] === MARYAM_TANWEEN_OLD_URL || pageAudio[0] === source, 'First-page teacher recording changed');
  return { content, pageAudio: [source, ...pageAudio.slice(1)] };
}
