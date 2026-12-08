// Dog naming only; the scene, carrier links and existing girl isolation survive.
import { readStoryLearning } from '../lib/story-learning.js';
import { htmlToText } from '../lib/html-text.js';

export const MARYAM_DOG_ISOLATION_SLUG = 'maryam-and-the-flying-hat';
export const MARYAM_DOG_ISOLATION_PAGES = [4, 5, 6];
const assert = (condition, message) => { if (!condition) throw Error(message); };
const same = (a, b) => JSON.stringify(a) === JSON.stringify(b);

export function correctMaryamDogIsolation(content) {
  const pages = String(content).split('<!-- PAGE -->');
  assert(pages.length === 7, 'Expected seven Maryam pages');
  return pages.map((html, index) => {
    const page = index + 1;
    if (!MARYAM_DOG_ISOLATION_PAGES.includes(page)) return html;
    const marker = /\bdata-sp-learning\s*=\s*"([^"]*)"/i.exec(html);
    assert(marker, `Missing dog scene on page ${page}`);
    const learning = JSON.parse(decodeURIComponent(marker[1]));
    const items = learning?.imageScene?.items;
    assert(Array.isArray(items), `Missing dog items on page ${page}`);
    const dog = items.find(item => item.id === 'dog');
    const hat = items.find(item => item.id === 'hat');
    assert(dog && hat && items.filter(item => item.id === 'dog').length === 1
      && items.filter(item => item.id === 'hat').length === 1, `Missing unique dog or hat on page ${page}`);
    assert(hat.parentId === (page === 6 ? 'maryam' : 'dog'), `Dog hat carrier changed on page ${page}`);
    if (dog.includeChildrenInSelection === false) return html;
    const original = structuredClone(learning);
    const hadFlag = Object.hasOwn(dog, 'includeChildrenInSelection');
    const oldFlag = dog.includeChildrenInSelection;
    dog.includeChildrenInSelection = false;
    // Keep unknown saved teacher fields instead of rewriting normalized settings.
    const encoded = encodeURIComponent(JSON.stringify(learning)).replace(/'/g, '%27');
    const start = marker.index + marker[0].indexOf(marker[1]);
    const corrected = html.slice(0, start) + encoded + html.slice(start + marker[1].length);
    const restored = structuredClone(learning);
    const restoredDog = restored.imageScene.items.find(item => item.id === 'dog');
    if (hadFlag) restoredDog.includeChildrenInSelection = oldFlag;
    else delete restoredDog.includeChildrenInSelection;
    assert(same(restored, original), 'Dog isolation changed another scene setting');
    assert(htmlToText(corrected) === htmlToText(html), 'Dog isolation changed narration');
    assert(readStoryLearning(corrected).imageScene.items.find(item => item.id === 'dog').includeChildrenInSelection === false,
      'Dog isolation was not retained');
    return corrected;
  }).join('<!-- PAGE -->');
}
