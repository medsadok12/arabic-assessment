import { describe, expect, it } from 'vitest';
import { readFileSync } from 'node:fs';
import { buildMaryamContent, maryamAssetPaths } from './import-story-maryam-hat.mjs';
import { correctMaryamDogGaze, MARYAM_GAZE_ASSETS, MARYAM_GAZE_DOG, MARYAM_GAZE_FALLBACK } from './maryam-dog-gaze-correction.mjs';
import { readStoryLearning, writeStoryLearning } from '../lib/story-learning.js';
import { htmlToText } from '../lib/html-text.js';
import { readAlongWords } from '../lib/story-read-along.js';
const directory=new URL('../content/stories/maryam-and-the-flying-hat/',import.meta.url);
const story=JSON.parse(readFileSync(new URL('story.json',directory),'utf8'));
const plan=JSON.parse(readFileSync(new URL('scene-layout.json',directory),'utf8'));
story.pages[3].image=MARYAM_GAZE_FALLBACK;
plan.pages[3].config.items.find(item=>item.id==='dog').imageUrl=MARYAM_GAZE_DOG;
const urls=new Map(MARYAM_GAZE_ASSETS.map(path=>[path,`https://media.example.test/reviewed${path}`]));
function source() {
  const previousStory=structuredClone(story),previousPlan=structuredClone(plan);
  previousStory.pages[3].image='/story-scenes/maryam-hat/page-04-fit-v2.webp';
  previousPlan.pages[3].config.items.find(item=>item.id==='dog').imageUrl='/story-scenes/maryam-hat/dog-seated.webp';
  const previousUrls=new Map(maryamAssetPaths(previousStory,previousPlan).map(path=>[path,`https://media.example.test/original${path}`]));
  return buildMaryamContent(previousStory,previousPlan,previousUrls);
}
describe('Maryam page-four dog gaze correction',()=>{
  it('changes the page-four dog and fallback only, preserving page five and all narration indices',()=>{
    const content=source(),before=content.split('<!-- PAGE -->'),after=correctMaryamDogGaze(content,story,plan,urls).split('<!-- PAGE -->');
    expect(after).toHaveLength(7);
    for(let index=0;index<7;index++) {
      expect(htmlToText(after[index])).toBe(htmlToText(before[index]));
      expect(readAlongWords(htmlToText(after[index]))).toEqual(readAlongWords(htmlToText(before[index])));
      if(index!==3)expect(after[index]).toBe(before[index]);
    }
    const oldLearning=readStoryLearning(before[3]),nextLearning=readStoryLearning(after[3]);
    const oldDog=oldLearning.imageScene.items.find(item=>item.id==='dog');
    const nextDog=nextLearning.imageScene.items.find(item=>item.id==='dog');
    expect(nextDog.imageUrl).toBe(urls.get(MARYAM_GAZE_DOG));
    nextDog.imageUrl=oldDog.imageUrl;expect(nextLearning).toEqual(oldLearning);
    expect(after[3]).toContain(`data-sp-img="${urls.get(MARYAM_GAZE_FALLBACK)}"`);
    expect(after[3]).toContain(`<img src="${urls.get(MARYAM_GAZE_FALLBACK)}"`);
  });
  it('keeps customized geometry, teacher recordings, labels and all disabled switches',()=>{
    const pages=source().split('<!-- PAGE -->'),learning=readStoryLearning(pages[3]);
    learning.audioEnabled=false;learning.imageEnabled=false;learning.imageScene.motionEnabled=false;
    const dog=learning.imageScene.items.find(item=>item.id==='dog');
    Object.assign(dog,{x:57,y:42,width:35,height:50,zIndex:17,enabled:false,imageEnabled:false,audioEnabled:false,motionEnabled:false,labelEnabled:false,arrowEnabled:false,audioUrl:'https://media.example.test/teacher-dog.mp3',word:'كَلْبي'});
    pages[3]=writeStoryLearning(pages[3],learning);
    const after=readStoryLearning(correctMaryamDogGaze(pages.join('<!-- PAGE -->'),story,plan,urls).split('<!-- PAGE -->')[3]);
    after.imageScene.items.find(item=>item.id==='dog').imageUrl=dog.imageUrl;
    expect(after).toEqual(learning);
  });
  it('rejects replaced art, missing dog and changed page structure',()=>{
    expect(()=>correctMaryamDogGaze(source()+'<!-- PAGE -->x',story,plan,urls)).toThrow('seven pages');
    const pages=source().split('<!-- PAGE -->'),learning=readStoryLearning(pages[3]);
    learning.imageScene.items.find(item=>item.id==='dog').imageUrl='https://media.example.test/teacher-dog.webp';
    pages[3]=writeStoryLearning(pages[3],learning);
    expect(()=>correctMaryamDogGaze(pages.join('<!-- PAGE -->'),story,plan,urls)).toThrow('artwork changed');
    learning.imageScene.items=learning.imageScene.items.filter(item=>item.id!=='dog');pages[3]=writeStoryLearning(pages[3],learning);
    expect(()=>correctMaryamDogGaze(pages.join('<!-- PAGE -->'),story,plan,urls)).toThrow('Missing page-four dog');
  });
});
