// A visual-only correction. Narration, word indices and teacher toggles survive.
import { readStoryLearning, writeStoryLearning } from '../lib/story-learning.js';
import { htmlToText } from '../lib/html-text.js';
import { readAlongWords } from '../lib/story-read-along.js';

export const MARYAM_FIT_SLUG = 'maryam-and-the-flying-hat';
export const MARYAM_FIT_PAGES = [1,4,5,7];
const assert = (condition,message) => { if (!condition) throw Error(message); };
const same = (a,b) => JSON.stringify(a) === JSON.stringify(b);
const hatFields = ['x','y','width','height','zIndex','foreground','foregroundZ'];
const carriers = {1:['maryam','girl-01','9720979cf1a05446'],4:['dog','dog-seated','c2f06c3003b2ec7a'],5:['dog','dog-seated','c2f06c3003b2ec7a'],7:['maryam','girl-07','61069d6758f54340']};

export function maryamFitAssetPaths(story,plan) {
  assert(story.slug === MARYAM_FIT_SLUG && plan.slug === MARYAM_FIT_SLUG,'Unexpected fitted story');
  assert(story.pages?.length === 7 && plan.pages?.length === 7,'Expected seven reviewed pages');
  const assets = new Set();
  for (const number of MARYAM_FIT_PAGES) {
    const image=story.pages[number-1].image;
    assert(image === `/story-scenes/maryam-hat/page-${String(number).padStart(2,'0')}-fit-v2.webp`,'Unexpected fitted fallback');
    const hat=plan.pages[number-1].config.items.find(item=>item.id==='hat');
    const expected=`/story-scenes/maryam-hat/${[1,7].includes(number)?'hat-maryam-worn-v2':'dog-hat-worn-v2'}.webp`;
    assert(hat?.imageUrl === expected && hat.parentId === carriers[number][0],'Unexpected fitted hat or carrier');
    assets.add(image);assets.add(hat.imageUrl);
  }
  assert(assets.size === 6,'Expected two fitted hats and four fallbacks');
  return [...assets].sort();
}

export function correctMaryamHatFit(content,story,plan,urls) {
  const assets=maryamFitAssetPaths(story,plan);
  assert(assets.every(path=>typeof urls.get(path)==='string' && /^https:\/\//.test(urls.get(path))),'Missing verified fitted media');
  const pages=String(content).split('<!-- PAGE -->');
  assert(pages.length===7,'Live story must still have seven pages');
  const corrected=pages.map((html,index)=>{
    const number=index+1;
    if (!MARYAM_FIT_PAGES.includes(number)) return html;
    const learning=readStoryLearning(html),reviewed=plan.pages[index].config;
    const hat=learning.imageScene.items.find(item=>item.id==='hat');
    const [carrierId,name,sha]=carriers[number];
    const carrier=learning.imageScene.items.find(item=>item.id===carrierId);
    assert(hat && carrier && hat.parentId===carrierId,`Live carrier changed on page ${number}`);
    let mediaName;
    try {mediaName=new URL(carrier.imageUrl,'https://local.test').pathname.split('/').pop();} catch {}
    assert([`${name}.webp`,`${name}-${sha}.webp`].includes(mediaName),`Live carrier artwork changed on page ${number}`);
    const wanted=reviewed.items.find(item=>item.id==='hat');
    const original=structuredClone(learning);
    hat.imageUrl=urls.get(wanted.imageUrl);
    for (const field of hatFields) hat[field]=structuredClone(wanted[field]);
    if ([1,7].includes(number)) {
      const hands=reviewed.items.find(item=>item.id==='maryam');
      carrier.foreground=structuredClone(hands.foreground);carrier.foregroundZ=hands.foregroundZ;
    }
    // The public fallback uses precisely the same independent layers.
    const oldImage=/\bdata-sp-img="([^"]+)"/.exec(html)?.[1];
    assert(oldImage && /<img\b/.test(html),`Missing live fallback on page ${number}`);
    const image=urls.get(story.pages[index].image);
    const result=writeStoryLearning(html,learning).split(oldImage).join(image);
    assert(htmlToText(result)===htmlToText(html),'Visual correction changed narration text');
    assert(same(readAlongWords(htmlToText(result)),readAlongWords(htmlToText(html))),'Visual correction changed word indices');
    const after=readStoryLearning(result);
    // Compare everything after reversing only the explicitly allowed fields.
    const restored=structuredClone(after);
    for (const item of restored.imageScene.items) {
      const prior=original.imageScene.items.find(old=>old.id===item.id);
      if (item.id==='hat') for (const field of ['imageUrl',...hatFields]) item[field]=structuredClone(prior[field]);
      if (item.id===carrierId && [1,7].includes(number)) for (const field of ['foreground','foregroundZ']) item[field]=structuredClone(prior[field]);
    }
    assert(same(restored,original),'Visual correction changed another setting');
    return result;
  });
  return corrected.join('<!-- PAGE -->');
}
