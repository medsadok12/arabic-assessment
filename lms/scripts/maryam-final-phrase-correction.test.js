import {describe,it,expect} from 'vitest';
import {readFileSync} from 'node:fs';
import {buildMaryamContent,maryamAssetPaths} from './import-story-maryam-hat.mjs';
import {readStoryLearning,writeStoryLearning} from '../lib/story-learning.js';
import {correctMaryamFinalText,MARYAM_FINAL_TEXT,MARYAM_FINAL_OLD_TEXT} from './maryam-final-phrase-correction.mjs';
const dir=new URL('../content/stories/maryam-and-the-flying-hat/',import.meta.url);
const story=JSON.parse(readFileSync(new URL('story.json',dir),'utf8'));
const plan=JSON.parse(readFileSync(new URL('scene-layout.json',dir),'utf8'));
const urls=new Map(maryamAssetPaths(story,plan).map(path=>[path,`https://example.test${path}`]));
function original(){return buildMaryamContent(story,plan,urls).replace(MARYAM_FINAL_TEXT,MARYAM_FINAL_OLD_TEXT);}
describe('Maryam final wording correction',()=>{
  it('changes only the final sentence and preserves all prior scene/thanks bytes',()=>{
    const old=original(),next=correctMaryamFinalText(old);
    expect(next.split('<!-- PAGE -->').slice(0,6)).toEqual(old.split('<!-- PAGE -->').slice(0,6));
    expect(next.split('<!-- PAGE -->')[6]).toBe(old.split('<!-- PAGE -->')[6].replace(MARYAM_FINAL_OLD_TEXT,MARYAM_FINAL_TEXT));
    expect(correctMaryamFinalText(next)).toBe(next);
  });
  it('preserves independently disabled media, arrow and motion settings',()=>{
    const pages=original().split('<!-- PAGE -->'),learning=readStoryLearning(pages[6]);
    learning.audioEnabled=false;learning.imageScene.items[1].arrowEnabled=false;learning.imageScene.items[1].motionEnabled=false;
    pages[6]=writeStoryLearning(pages[6],learning);
    const next=correctMaryamFinalText(pages.join('<!-- PAGE -->')).split('<!-- PAGE -->')[6];
    expect(readStoryLearning(next)).toEqual(learning);
  });
  it('refuses changed teacher wording or a different page count',()=>{
    expect(()=>correctMaryamFinalText(original().replace(MARYAM_FINAL_OLD_TEXT,'تَضَعُ الْقُبَّعَةَ.'))).toThrow('wording changed');
    expect(()=>correctMaryamFinalText(original()+'<!-- PAGE --><p>زِيادَةٌ</p>')).toThrow('seven');
  });
});
