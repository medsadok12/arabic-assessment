// Final-page wording only; all scene settings and six earlier pages stay intact.
import { htmlToText } from '../lib/html-text.js';
import { readStoryLearning } from '../lib/story-learning.js';
export const MARYAM_FINAL_SLUG='maryam-and-the-flying-hat';
export const MARYAM_FINAL_OLD_TEXT='تَلْبَسُ مَرْيَمُ الْقُبَّعَةَ، وَتَمْسِكُهَا بِيدِهَا.';
export const MARYAM_FINAL_TEXT='تَضَعُ مَرْيَمُ الْقُبَّعَةَ، وَتُمْسِكُهَا بِيدِهَا.';
export const MARYAM_FINAL_AUDIO='/story-audio/maryam-hat/page-07-tumsiquha-v4.mp3';
const assert=(condition,message)=>{if(!condition)throw Error(message);};
export function correctMaryamFinalText(content) {
  const pages=String(content).split('<!-- PAGE -->');
  assert(pages.length===7,'Expected seven Maryam pages');
  const old=pages[6],text=htmlToText(old);
  if(text===MARYAM_FINAL_TEXT)return content;
  assert(text===MARYAM_FINAL_OLD_TEXT,'Live final-page wording changed');
  assert(old.split(MARYAM_FINAL_OLD_TEXT).length===2,'Final-page formatting needs review');
  const fixed=old.replace(MARYAM_FINAL_OLD_TEXT,MARYAM_FINAL_TEXT);
  assert(htmlToText(fixed)===MARYAM_FINAL_TEXT,'Incorrect final-page wording');
  assert(JSON.stringify(readStoryLearning(fixed))===JSON.stringify(readStoryLearning(old)),'Final correction changed a scene setting');
  pages[6]=fixed;
  return pages.join('<!-- PAGE -->');
}
