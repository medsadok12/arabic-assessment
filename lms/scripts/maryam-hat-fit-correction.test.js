import { describe, expect, it } from 'vitest';
import { readFileSync } from 'node:fs';
import { buildMaryamContent, maryamAssetPaths } from './import-story-maryam-hat.mjs';
import { correctMaryamHatFit, maryamFitAssetPaths } from './maryam-hat-fit-correction.mjs';
import { readStoryLearning, writeStoryLearning } from '../lib/story-learning.js';
import { htmlToText } from '../lib/html-text.js';
import { readAlongWords } from '../lib/story-read-along.js';
const directory=new URL('../content/stories/maryam-and-the-flying-hat/',import.meta.url);
const story=JSON.parse(readFileSync(new URL('story.json',directory),'utf8'));
const plan=JSON.parse(readFileSync(new URL('scene-layout.json',directory),'utf8'));
// Frozen head-fit-v2 fixture: the later page-four blink is a separate release.
story.pages[3].image='/story-scenes/maryam-hat/page-04-fit-v2.webp';
plan.pages[3].config.items.find(item=>item.id==='dog').imageUrl='/story-scenes/maryam-hat/dog-seated.webp';
const urls=new Map(maryamFitAssetPaths(story,plan).map(path=>[path,`https://media.example.test/reviewed${path}`]));
function source() {
  const oldStory=structuredClone(story),oldPlan=structuredClone(plan);
  for(const number of [1,4,5,7]) {
    oldStory.pages[number-1].image=`/story-scenes/maryam-hat/page-${String(number).padStart(2,'0')}.webp`;
    const hat=oldPlan.pages[number-1].config.items.find(item=>item.id==='hat');
    Object.assign(hat,{imageUrl:'/story-scenes/maryam-hat/hat-upright.webp',x:36,y:4.2,width:26,height:19,foreground:[]});
  }
  const oldUrls=new Map(maryamAssetPaths(oldStory,oldPlan).map(path=>[path,`https://media.example.test/original${path}`]));
  return buildMaryamContent(oldStory,oldPlan,oldUrls);
}
describe('Maryam hat visual correction preservation',()=>{
  it('changes only the four worn-hat pages and keeps every spoken word/index',()=>{
    const original=source(),before=original.split('<!-- PAGE -->'),after=correctMaryamHatFit(original,story,plan,urls).split('<!-- PAGE -->');
    expect(after).toHaveLength(7);
    for(let i=0;i<7;i++) {
      expect(htmlToText(after[i])).toBe(htmlToText(before[i]));
      expect(readAlongWords(htmlToText(after[i]))).toEqual(readAlongWords(htmlToText(before[i])));
      if([1,2,5].includes(i))expect(after[i]).toBe(before[i]);
      else expect(readStoryLearning(after[i]).imageScene.items.find(item=>item.id==='hat').imageUrl).toMatch(/reviewed/);
    }
  });
  it('preserves teacher disable switches, recordings, labels, carriers and other objects',()=>{
    const pages=source().split('<!-- PAGE -->'),learning=readStoryLearning(pages[0]);
    learning.readingFont='cairo';learning.imageEnabled=false;learning.audioEnabled=false;
    learning.imageScene.backgroundColor='#BBAA99';learning.imageScene.motionEnabled=false;
    const hat=learning.imageScene.items.find(item=>item.id==='hat');
    Object.assign(hat,{enabled:false,audioEnabled:false,motionEnabled:false,labelEnabled:false,arrowEnabled:false,audioUrl:'https://media.example.test/teacher-hat.mp3',word:'قُبَّعَتي'});
    pages[0]=writeStoryLearning(pages[0],learning);
    const after=readStoryLearning(correctMaryamHatFit(pages.join('<!-- PAGE -->'),story,plan,urls).split('<!-- PAGE -->')[0]);
    expect(after.readingFont).toBe('cairo');expect(after.imageEnabled).toBe(false);expect(after.audioEnabled).toBe(false);
    expect(after.imageScene.backgroundColor).toBe('#BBAA99');expect(after.imageScene.motionEnabled).toBe(false);
    const nextHat=after.imageScene.items.find(item=>item.id==='hat');
    for(const key of ['enabled','audioEnabled','motionEnabled','labelEnabled','arrowEnabled','audioUrl','word','parentId']) expect(nextHat[key]).toEqual(hat[key]);
    expect(after.vocabulary).toEqual(learning.vocabulary);expect(after.imageVocabulary).toEqual(learning.imageVocabulary);
  });
  it('refuses stale carrier art, missing targets and changed page structure',()=>{
    expect(()=>correctMaryamHatFit(source()+'<!-- PAGE -->x',story,plan,urls)).toThrow('seven pages');
    const pages=source().split('<!-- PAGE -->'),learning=readStoryLearning(pages[3]);
    learning.imageScene.items.find(item=>item.id==='dog').imageUrl='https://media.example.test/teacher-replacement.webp';
    pages[3]=writeStoryLearning(pages[3],learning);
    expect(()=>correctMaryamHatFit(pages.join('<!-- PAGE -->'),story,plan,urls)).toThrow('carrier artwork changed');
    learning.imageScene.items=learning.imageScene.items.filter(item=>item.id!=='hat');pages[3]=writeStoryLearning(pages[3],learning);
    expect(()=>correctMaryamHatFit(pages.join('<!-- PAGE -->'),story,plan,urls)).toThrow('carrier changed');
  });
});
