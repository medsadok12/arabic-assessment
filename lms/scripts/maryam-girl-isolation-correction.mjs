// Naming-card selection only; original scene pixels, narration and teacher settings survive.
import { readStoryLearning } from '../lib/story-learning.js';
import { htmlToText } from '../lib/html-text.js';

export const MARYAM_GIRL_SLUG = 'maryam-and-the-flying-hat';
export const MARYAM_GIRL_PAGES = [1, 2, 3, 4, 5, 6, 7];
const MARYAM_HAT_PAGES = [1, 6, 7];
const assert = (condition, message) => { if (!condition) throw Error(message); };
const same = (a, b) => JSON.stringify(a) === JSON.stringify(b);

export function correctMaryamGirlIsolation(content) {
  const pages = String(content).split('<!-- PAGE -->');
  assert(pages.length === 7, 'Expected seven Maryam pages');
  return pages.map((html, index) => {
    const page = index + 1;
    const marker = /\bdata-sp-learning\s*=\s*"([^"]*)"/i.exec(html);
    assert(marker, `Missing Maryam scene on page ${page}`);
    const learning = JSON.parse(decodeURIComponent(marker[1]));
    const items = learning?.imageScene?.items;
    assert(Array.isArray(items), `Missing Maryam items on page ${page}`);
    const hat = items.find(item => item.id === 'hat');
    const maryam = items.find(item => item.id === 'maryam');
    assert(hat && maryam && items.filter(item => item.id === 'hat').length === 1
      && items.filter(item => item.id === 'maryam').length === 1, `Missing unique Maryam or hat on page ${page}`);
    const expectedParent = MARYAM_HAT_PAGES.includes(page) ? 'maryam' : [4, 5].includes(page) ? 'dog' : '';
    assert(hat.parentId === expectedParent || (expectedParent === 'maryam' && hat.parentId === ''),
      `Maryam hat carrier changed on page ${page}`);
    if (maryam.includeChildrenInSelection === false && hat.parentId === expectedParent) return html;
    const original = structuredClone(learning);
    const hadSelectionFlag = Object.hasOwn(maryam, 'includeChildrenInSelection');
    const oldSelectionFlag = maryam.includeChildrenInSelection;
    const oldParent = hat.parentId;
    maryam.includeChildrenInSelection = false;
    hat.parentId = expectedParent;
    // Preserve unrecognized/new teacher fields too, without a normalizing write.
    const encoded = encodeURIComponent(JSON.stringify(learning)).replace(/'/g, '%27');
    const start = marker.index + marker[0].indexOf(marker[1]);
    const corrected = html.slice(0, start) + encoded + html.slice(start + marker[1].length);
    const restored = structuredClone(learning);
    const restoredMaryam = restored.imageScene.items.find(item => item.id === 'maryam');
    if (hadSelectionFlag) restoredMaryam.includeChildrenInSelection = oldSelectionFlag;
    else delete restoredMaryam.includeChildrenInSelection;
    restored.imageScene.items.find(item => item.id === 'hat').parentId = oldParent;
    assert(same(restored, original), 'Girl isolation changed another scene setting');
    assert(htmlToText(corrected) === htmlToText(html), 'Girl isolation changed narration');
    const after = readStoryLearning(corrected).imageScene.items;
    assert(after.find(item => item.id === 'maryam').includeChildrenInSelection === false
      && after.find(item => item.id === 'hat').parentId === expectedParent, 'Girl isolation was not retained');
    return corrected;
  }).join('<!-- PAGE -->');
}
