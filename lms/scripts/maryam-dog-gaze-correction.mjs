// Page-four pose only. Keeps page five's look toward Maryam as a later event.
import { readStoryLearning, writeStoryLearning } from '../lib/story-learning.js';
import { htmlToText } from '../lib/html-text.js';
import { readAlongWords } from '../lib/story-read-along.js';

export const MARYAM_GAZE_SLUG='maryam-and-the-flying-hat';
export const MARYAM_GAZE_DOG='/story-scenes/maryam-hat/dog-page04-blink-v3.webp';
export const MARYAM_GAZE_FALLBACK='/story-scenes/maryam-hat/page-04-gaze-v3.webp';
export const MARYAM_GAZE_ASSETS=[MARYAM_GAZE_DOG,MARYAM_GAZE_FALLBACK];
const assert=(condition,message)=>{if(!condition)throw Error(message);};
const same=(a,b)=>JSON.stringify(a)===JSON.stringify(b);
const acceptedDogs=new Set(['dog-seated.webp','dog-seated-c2f06c3003b2ec7a.webp',
  'dog-page04-blink-v3.webp','dog-page04-blink-v3-f977a07b8b99dee3.webp']);

export function correctMaryamDogGaze(content,story,plan,urls) {
  assert(story.slug===MARYAM_GAZE_SLUG && plan.slug===MARYAM_GAZE_SLUG,'Unexpected gaze story');
  assert(story.pages?.length===7 && plan.pages?.length===7,'Expected seven reviewed pages');
  assert(story.pages[3].image===MARYAM_GAZE_FALLBACK,'Unexpected page-four fallback');
  const reviewedDog=plan.pages[3].config.items.find(item=>item.id==='dog');
  assert(reviewedDog?.imageUrl===MARYAM_GAZE_DOG,'Unexpected page-four dog pose');
  assert(MARYAM_GAZE_ASSETS.every(path=>typeof urls.get(path)==='string' && /^https:\/\//.test(urls.get(path))),'Missing verified gaze media');
  const pages=String(content).split('<!-- PAGE -->');
  assert(pages.length===7,'Live story must still have seven pages');
  const html=pages[3],learning=readStoryLearning(html),before=structuredClone(learning);
  const dog=learning.imageScene.items.find(item=>item.id==='dog');
  assert(dog,'Missing page-four dog target');
  let sourceName;
  try {sourceName=new URL(dog.imageUrl,'https://local.test').pathname.split('/').pop();} catch {}
  assert(acceptedDogs.has(sourceName),'Live page-four dog artwork changed');
  const originalImage=dog.imageUrl;
  dog.imageUrl=urls.get(MARYAM_GAZE_DOG);
  const oldFallback=/\bdata-sp-img="([^"]+)"/.exec(html)?.[1];
  assert(oldFallback && /<img\b/.test(html),'Missing page-four fallback');
  const result=writeStoryLearning(html,learning).split(oldFallback).join(urls.get(MARYAM_GAZE_FALLBACK));
  assert(htmlToText(result)===htmlToText(html),'Gaze correction changed narration text');
  assert(same(readAlongWords(htmlToText(result)),readAlongWords(htmlToText(html))),'Gaze correction changed word indices');
  const restored=readStoryLearning(result);
  restored.imageScene.items.find(item=>item.id==='dog').imageUrl=originalImage;
  assert(same(restored,before),'Gaze correction changed another setting');
  pages[3]=result;
  return pages.join('<!-- PAGE -->');
}
