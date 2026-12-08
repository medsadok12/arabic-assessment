import { describe, expect, it } from 'vitest';
import { readFileSync } from 'node:fs';
import { buildMaryamContent, maryamAssetPaths } from './import-story-maryam-hat.mjs';
import { correctMaryamGirlIsolation } from './maryam-girl-isolation-correction.mjs';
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
function legacyContent(detached = false) {
  return buildMaryamContent(story, plan, urls).split('<!-- PAGE -->').map((html, index) => {
    const learning = rawLearning(html);
    for (const item of learning.imageScene.items) delete item.includeChildrenInSelection;
    if (detached && [0, 5, 6].includes(index)) learning.imageScene.items.find(item => item.id === 'hat').parentId = '';
    return withRawLearning(html, learning);
  }).join('<!-- PAGE -->');
}

function assertCarrierGroups(content) {
  content.split('<!-- PAGE -->').forEach((html, index) => {
    const items = readStoryLearning(html).imageScene.items;
    const maryam = items.find(item => item.id === 'maryam');
    expect(maryam.includeChildrenInSelection).toBe(false);
    // Source groups remain complete for hiding/return, independently of the naming-card contents.
    expect(storySceneLinkedItems(items, 'maryam').map(item => item.id))
      .toEqual([0, 5, 6].includes(index) ? ['maryam', 'hat'] : ['maryam']);
    expect(storySceneLinkedItems(items, 'hat').map(item => item.id)).toEqual(['hat']);
    if ([3, 4].includes(index)) expect(storySceneLinkedItems(items, 'dog').map(item => item.id)).toEqual(['dog', 'hat']);
  });
}

describe('Maryam naming-card isolation without a floating source hat', () => {
  it('sets only Maryam selection flags, preserving all HTML, media, order and raw teacher settings', () => {
    const before = legacyContent().split('<!-- PAGE -->');
    for (let index = 0; index < 7; index++) {
      const learning = rawLearning(before[index]);
      learning.audioEnabled = false;
      learning.imageScene.motionEnabled = false;
      learning.imageScene.items.find(item => item.id === 'maryam').labelEnabled = false;
      learning.imageScene.items.find(item => item.id === 'hat').audioUrl = 'https://media.example.test/teacher-hat.mp3';
      learning.futureTeacherSetting = { keep: 'unchanged' };
      learning.imageScene.items.find(item => item.id === 'hat').futureItemSetting = ['preserve', 1];
      before[index] = withRawLearning(before[index], learning);
    }
    const corrected = correctMaryamGirlIsolation(before.join('<!-- PAGE -->'));
    const after = corrected.split('<!-- PAGE -->');
    for (let index = 0; index < 7; index++) {
      expect(htmlToText(after[index])).toBe(htmlToText(before[index]));
      expect(outsideLearning(after[index])).toBe(outsideLearning(before[index]));
      const previous = rawLearning(before[index]), next = rawLearning(after[index]);
      expect(next.imageScene.items.find(item => item.id === 'maryam').includeChildrenInSelection).toBe(false);
      delete next.imageScene.items.find(item => item.id === 'maryam').includeChildrenInSelection;
      expect(next).toEqual(previous);
    }
    expect(correctMaryamGirlIsolation(corrected)).toBe(corrected);
    assertCarrierGroups(corrected);
  });
  it('restores the transitional detached hats while preserving complete source groups on all seven pages', () => {
    const old = legacyContent(true).split('<!-- PAGE -->');
    const corrected = correctMaryamGirlIsolation(old.join('<!-- PAGE -->'));
    corrected.split('<!-- PAGE -->').forEach((html, index) => {
      const before = rawLearning(old[index]), next = rawLearning(html);
      delete next.imageScene.items.find(item => item.id === 'maryam').includeChildrenInSelection;
      if ([0, 5, 6].includes(index)) next.imageScene.items.find(item => item.id === 'hat').parentId = '';
      expect(next).toEqual(before);
      expect(outsideLearning(html)).toBe(outsideLearning(old[index]));
    });
    assertCarrierGroups(corrected);
    assertCarrierGroups(buildMaryamContent(story, plan, urls));
  });
  it('rejects changed page structure, missing targets and unexpected hat carriers without normalizing them away', () => {
    expect(() => correctMaryamGirlIsolation(legacyContent() + '<!-- PAGE --><p>extra</p>')).toThrow('seven');
    const pages = legacyContent().split('<!-- PAGE -->'), learning = rawLearning(pages[0]);
    learning.imageScene.items.find(item => item.id === 'hat').parentId = 'dog';
    pages[0] = withRawLearning(pages[0], learning);
    expect(() => correctMaryamGirlIsolation(pages.join('<!-- PAGE -->'))).toThrow('carrier changed');
    learning.imageScene.items = learning.imageScene.items.filter(item => item.id !== 'maryam');
    pages[0] = withRawLearning(pages[0], learning);
    expect(() => correctMaryamGirlIsolation(pages.join('<!-- PAGE -->'))).toThrow('unique Maryam or hat');
    const fourth = legacyContent().split('<!-- PAGE -->'), dogScene = rawLearning(fourth[3]);
    dogScene.imageScene.items.find(item => item.id === 'hat').parentId = '';
    fourth[3] = withRawLearning(fourth[3], dogScene);
    expect(() => correctMaryamGirlIsolation(fourth.join('<!-- PAGE -->'))).toThrow('carrier changed');
  });
});
