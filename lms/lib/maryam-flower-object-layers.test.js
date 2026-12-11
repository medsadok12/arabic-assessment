import { describe, expect, it } from 'vitest';
import source from '../content/stories/maryam-and-the-flower/source-story-20261211.json';
import pages from '../content/stories/maryam-and-the-flower/image-vocabulary-20261211.json';
import { htmlToText } from './html-text.js';
import { readStoryLearning, writeStoryLearning } from './story-learning.js';
import { applyMaryamFlowerImageObjects } from './maryam-flower-object-layers.js';

describe('all six Maryam flower object pages', () => {
  it('retains every narrative word and original image while configuring every page', () => {
    const updated = applyMaryamFlowerImageObjects(source.content, pages).split('<!-- PAGE -->');
    const original = source.content.split('<!-- PAGE -->');
    expect(updated).toHaveLength(6);
    expect(updated.map(htmlToText)).toEqual(original.map(htmlToText));
    expect(updated.map(html => /<img[^>]+src="([^"]*)"/.exec(html)[1])).toEqual(pages.map(page => page.imageUrl));
    expect(updated.map(html => readStoryLearning(html).imageVocabulary.items.length)).toEqual([26,26,26,24,6,30]);
    expect(updated.every(html => html.includes('data-sp-vocabulary-accent="red"'))).toBe(true);
  });
  it('provides independent named sprites and fixed audio for every enabled target with valid parents', () => {
    for (const page of pages) {
      const config = readStoryLearning(applyMaryamFlowerImageObjects(source.content,pages).split('<!-- PAGE -->')[page.pageNumber-1]).imageVocabulary;
      expect(config).toMatchObject({enabled:true,liftEnabled:true,highlightEnabled:false,liftMotionEnabled:true,liftLabelEnabled:true,liftArrowEnabled:true,imageClickEnabled:true});
      const ids = new Set(config.items.map(item => item.id));
      expect(ids.size).toBe(config.items.length);
      for (const item of config.items) {
        const hiddenCarrier = page.pageNumber === 6 && item.id === 'left-foreground-pot';
        expect(item).toMatchObject({enabled:!hiddenCarrier,audioEnabled:true,recognitionOnly:false,liftOutlineEnabled:false});
        expect(item.word.trim()).toBeTruthy();
        expect(item.audioUrl).toMatch(/^(\/|https:\/\/)/);
        expect(item.liftImageUrl).toMatch(/\.webp$/);
        expect(item.liftParentId === '' || ids.has(item.liftParentId)).toBe(true);
      }
      expect(config.items.map(item => item.liftImageUrl).length).toBe(new Set(config.items.map(item => item.liftImageUrl)).size);
    }
    expect(pages.reduce((total,page) => total + page.imageVocabulary.items.filter(item => item.enabled).length,0)).toBe(137);
    expect(pages.flatMap(page => page.imageVocabulary.items).every(item => !item.audioUrl.endsWith('/pots.mp3'))).toBe(true);
    for (const number of [2,3,4,6]) {
      const items = pages[number-1].imageVocabulary.items;
      const pots = items.filter(item => item.word === 'أَصِيصٌ');
      expect(pots).toHaveLength(8);
      expect(pots.filter(item => item.enabled)).toHaveLength(number === 6 ? 7 : 8);
      expect(new Set(pots.map(item => item.liftImageUrl)).size).toBe(8);
    }
    expect(pages[0].imageVocabulary.items.find(item => item.id === 'drawn-trees').forms).toContain('والأشجار');
    expect(pages[5].imageVocabulary.items.find(item => item.id === 'main-stem-leaves').forms).toContain('بالنبتة');
  });
  it('refuses a changed page count, image or teacher object configuration', () => {
    expect(() => applyMaryamFlowerImageObjects(source.content, pages.slice(1))).toThrow();
    expect(() => applyMaryamFlowerImageObjects(source.content.replace(pages[0].imageUrl, '/changed.webp'), pages)).toThrow();
    const original = source.content.split('<!-- PAGE -->');
    original[0] = writeStoryLearning(original[0], {imageVocabulary:{items:[{id:'teacher',word:'كلمة'}]}});
    expect(() => applyMaryamFlowerImageObjects(original.join('<!-- PAGE -->'), pages)).toThrow('معلم');
  });
});
