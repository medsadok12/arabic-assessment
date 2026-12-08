import { describe, expect, it } from 'vitest';
import { readFileSync } from 'node:fs';
import { APPROVED_TEXT, validateMaryamPlan, buildMaryamContent, maryamAssetPaths, completeMaryamTimings } from './import-story-maryam-hat.mjs';
import { readStoryLearning } from '../lib/story-learning';
import { htmlToText } from '../lib/html-text';

const directory=new URL('../content/stories/maryam-and-the-flying-hat/',import.meta.url);
const story=JSON.parse(readFileSync(new URL('story.json',directory),'utf8'));
const plan=JSON.parse(readFileSync(new URL('scene-layout.json',directory),'utf8'));

describe('Maryam story creation contract',()=>{
  it('keeps the approved seven-page wording and only the spoken thanks assigned to the girl',()=>{
    expect(validateMaryamPlan(story,plan)).toBe(true);
    expect(story.pages.map(page=>page.paragraphs)).toEqual(APPROVED_TEXT);
    const changed=structuredClone(story);changed.pages[5].paragraphs[1]='شُكْرًا يا كَلْبُ!';
    expect(()=>validateMaryamPlan(changed,plan)).toThrow('approved story text changed');
  });
  it('rejects disconnected carrier links and automatic naming cards',()=>{
    const broken=structuredClone(plan);broken.pages[3].config.items.find(item=>item.id==='hat').parentId='maryam';
    expect(()=>validateMaryamPlan(story,broken)).toThrow('current carrier');
    const cards=structuredClone(story);cards.pages[0].vocabulary.enabled=true;
    expect(()=>validateMaryamPlan(cards,plan)).toThrow('click-only');
  });
  it('writes all seven page scenes using the shared saved editor format without adding words to narration',()=>{
    const urls=new Map(maryamAssetPaths(story,plan).map(path=>[path,`https://example.test${path}`]));
    const pages=buildMaryamContent(story,plan,urls).split('<!-- PAGE -->');
    expect(pages).toHaveLength(7);
    for(let index=0;index<7;index++){
      const config=readStoryLearning(pages[index]);
      expect(config.readingFont).toBe('naskh');
      expect(config.vocabulary.enabled).toBe(false);
      expect(config.imageScene.backgroundEnabled).toBe(false);
      expect(config.imageScene.arrowEnabled).toBe(true);
      expect(config.imageScene.items.map(item=>item.id)).toEqual(plan.pages[index].config.items.map(item=>item.id));
      expect(htmlToText(pages[index])).toBe(story.pages[index].paragraphs.join('\n'));
    }
  });
  it('requires the final female word timing rather than accepting partial 80 percent alignment',()=>{
    const complete=Array.from({length:5},(_,index)=>({index,start:index*.4,end:index*.4+.25}));
    expect(completeMaryamTimings(complete,5,2.2)).toBe(true);
    expect(completeMaryamTimings(complete.slice(0,4),5,2.2)).toBe(false);
    expect(completeMaryamTimings([...complete.slice(0,4),{index:4,start:2,end:3}],5,2.2)).toBe(false);
    expect(completeMaryamTimings([...complete.slice(0,4),{index:3,start:1.6,end:1.8}],5,2.2)).toBe(false);
  });
});
