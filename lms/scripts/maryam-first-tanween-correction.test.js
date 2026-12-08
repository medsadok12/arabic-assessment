import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';
import { buildMaryamContent, maryamAssetPaths } from './import-story-maryam-hat.mjs';
import { readStoryLearning, writeStoryLearning } from '../lib/story-learning.js';
import { correctMaryamFirstAudio, MARYAM_TANWEEN_OLD_URL } from './maryam-first-tanween-correction.mjs';

const dir = new URL('../content/stories/maryam-and-the-flying-hat/', import.meta.url);
const story = JSON.parse(readFileSync(new URL('story.json', dir), 'utf8'));
const plan = JSON.parse(readFileSync(new URL('scene-layout.json', dir), 'utf8'));
const urls = new Map(maryamAssetPaths(story, plan).map(path => [path, `https://example.test${path}`]));
const source = 'https://uqspozzkzyytwwidojxv.supabase.co/storage/v1/object/public/media/stories/audio/maryam-and-the-flying-hat/page-01-tanween-v1-0123456789abcdef.mp3';
function original() {
  return { content: buildMaryamContent(story, plan, urls), pageAudio: [MARYAM_TANWEEN_OLD_URL, ...Array.from({ length: 6 }, (_, index) => `https://example.test/page-${index + 2}.mp3`)] };
}

describe('Maryam first-page tanween recording replacement', () => {
  it('changes only page one audio, preserving exact content and every later recording', () => {
    const old = original(), before = structuredClone(old), next = correctMaryamFirstAudio(old, source);
    expect(next.content).toBe(old.content);
    expect(next.pageAudio).toEqual([source, ...old.pageAudio.slice(1)]);
    expect(old).toEqual(before);
    expect(correctMaryamFirstAudio(next, source)).toEqual(next);
  });
  it('preserves independently disabled media, arrow and motion settings in every page', () => {
    const old = original();
    old.content = old.content.split('<!-- PAGE -->').map(html => {
      const learning = readStoryLearning(html);
      learning.audioEnabled = false;
      learning.imageScene.items[0].arrowEnabled = false;
      learning.imageScene.items[1].motionEnabled = false;
      return writeStoryLearning(html, learning);
    }).join('<!-- PAGE -->');
    expect(correctMaryamFirstAudio(old, source).content).toBe(old.content);
  });
  it('refuses teacher changes, another recording origin or a different page count', () => {
    expect(() => correctMaryamFirstAudio({ ...original(), content: original().content.replace('قُبَّعَةً حَمْرَاءَ.', 'قُبَّعَةً جَمِيلَةً.') }, source)).toThrow('wording changed');
    const changed = original(); changed.pageAudio[0] = 'https://example.test/teacher.mp3';
    expect(() => correctMaryamFirstAudio(changed, source)).toThrow('teacher recording changed');
    expect(() => correctMaryamFirstAudio(original(), 'https://example.test/audio.mp3')).toThrow('Unverified');
    expect(() => correctMaryamFirstAudio({ ...original(), pageAudio: [] }, source)).toThrow('seven');
    expect(() => correctMaryamFirstAudio({ ...original(), content: original().content + '<!-- PAGE --><p>زِيادَةٌ</p>' }, source)).toThrow('seven');
  });
});
