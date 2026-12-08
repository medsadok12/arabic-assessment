import { describe, expect, it } from 'vitest';
import { readFileSync } from 'node:fs';
import { buildMaryamContent, maryamAssetPaths, validateMaryamPlan } from './import-story-maryam-hat.mjs';
import { correctMaryamDogIsolation, MARYAM_DOG_ISOLATION_PAGES } from './maryam-dog-isolation-correction.mjs';
import { readStoryLearning } from '../lib/story-learning.js';
import { storySceneLinkedItems } from '../lib/story-scene.js';
import { htmlToText } from '../lib/html-text.js';

const directory = new URL('../content/stories/maryam-and-the-flying-hat/', import.meta.url);
const story = JSON.parse(readFileSync(new URL('story.json', directory), 'utf8'));
const plan = JSON.parse(readFileSync(new URL('scene-layout.json', directory), 'utf8'));
const urls = new Map(maryamAssetPaths(story, plan).map(path => [path, `https://media.example.test${path}`]));
const rawLearning = html => JSON.parse(decodeURIComponent(/\bdata-sp-learning="([^"]*)"/.exec(html)[1]));
const outsideLearning = html => html.replace(/\bdata-sp-learning="[^"]*"/, 'data-sp-learning="preserved"');
const withRawLearning = (html, learning) => html.replace(/\bdata-sp-learning="[^"]*"/,
  `data-sp-learning="${encodeURIComponent(JSON.stringify(learning))}"`);
function legacyContent() {
  return buildMaryamContent(story, plan, urls).split('<!-- PAGE -->').map((html, index) => {
    if (!MARYAM_DOG_ISOLATION_PAGES.includes(index + 1)) return html;
    const learning = rawLearning(html);
    delete learning.imageScene.items.find(item => item.id === 'dog').includeChildrenInSelection;
    return withRawLearning(html, learning);
  }).join('<!-- PAGE -->');
}

describe('dog naming cards in Maryam story', () => {
  it('changes only the three dog selection flags, preserving raw settings, media, text and girl isolation', () => {
    const before = legacyContent().split('<!-- PAGE -->');
    for (const page of MARYAM_DOG_ISOLATION_PAGES) {
      const learning = rawLearning(before[page - 1]);
      learning.audioEnabled = false;
      learning.futureTeacherSetting = { keep: ['unchanged', 1] };
      const dog = learning.imageScene.items.find(item => item.id === 'dog');
      dog.audioUrl = 'https://media.example.test/teacher-dog.mp3';
      dog.labelEnabled = false;
      dog.futureItemSetting = true;
      before[page - 1] = withRawLearning(before[page - 1], learning);
    }
    const result = correctMaryamDogIsolation(before.join('<!-- PAGE -->'));
    const after = result.split('<!-- PAGE -->');
    for (let index = 0; index < 7; index++) {
      expect(htmlToText(after[index])).toBe(htmlToText(before[index]));
      if (!MARYAM_DOG_ISOLATION_PAGES.includes(index + 1)) expect(after[index]).toBe(before[index]);
      else {
        expect(outsideLearning(after[index])).toBe(outsideLearning(before[index]));
        const previous = rawLearning(before[index]), next = rawLearning(after[index]);
        expect(next.imageScene.items.find(item => item.id === 'dog').includeChildrenInSelection).toBe(false);
        delete next.imageScene.items.find(item => item.id === 'dog').includeChildrenInSelection;
        expect(next).toEqual(previous);
      }
      expect(readStoryLearning(after[index]).imageScene.items.find(item => item.id === 'maryam').includeChildrenInSelection).toBe(false);
    }
    expect(correctMaryamDogIsolation(result)).toBe(result);
  });
  it('keeps complete source carrier groups while each dog naming picture selects only itself', () => {
    const corrected = correctMaryamDogIsolation(legacyContent()).split('<!-- PAGE -->');
    for (const page of MARYAM_DOG_ISOLATION_PAGES) {
      const items = readStoryLearning(corrected[page - 1]).imageScene.items;
      const dog = items.find(item => item.id === 'dog');
      const source = storySceneLinkedItems(items, dog.id);
      expect(dog.includeChildrenInSelection).toBe(false);
      expect(source.map(item => item.id)).toEqual(page === 6 ? ['dog'] : ['dog', 'hat']);
      expect(source.filter(item => item.id === dog.id).map(item => item.id)).toEqual(['dog']);
      expect(storySceneLinkedItems(items, 'hat').map(item => item.id)).toEqual(['hat']);
      expect(items.find(item => item.id === 'hat').parentId).toBe(page === 6 ? 'maryam' : 'dog');
      expect(plan.pages[page - 1].config.items.find(item => item.id === 'dog').includeChildrenInSelection).toBe(false);
    }
    const changed = structuredClone(plan);
    changed.pages[3].config.items.find(item => item.id === 'dog').includeChildrenInSelection = true;
    expect(() => validateMaryamPlan(story, changed)).toThrow('dog alone');
  });
  it('rejects unexpected page structure, missing targets or changed carrier links', () => {
    expect(() => correctMaryamDogIsolation(legacyContent() + '<!-- PAGE --><p>extra</p>')).toThrow('seven');
    const pages = legacyContent().split('<!-- PAGE -->'), learning = rawLearning(pages[3]);
    learning.imageScene.items.find(item => item.id === 'hat').parentId = 'maryam';
    pages[3] = withRawLearning(pages[3], learning);
    expect(() => correctMaryamDogIsolation(pages.join('<!-- PAGE -->'))).toThrow('carrier changed');
    learning.imageScene.items = learning.imageScene.items.filter(item => item.id !== 'dog');
    pages[3] = withRawLearning(pages[3], learning);
    expect(() => correctMaryamDogIsolation(pages.join('<!-- PAGE -->'))).toThrow('unique dog or hat');
  });
});
