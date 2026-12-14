import { describe, it, expect } from 'vitest';
import { readFileSync, existsSync } from 'node:fs';
import { normalizeStoryImageVocabulary } from './story-learning';
import { createStoryRegionAlphaMask, pickStoryVocabularyTarget } from './story-lift-hit';

const content = new URL('../content/stories/where-is-the-red-ball/',import.meta.url);
const reviewed = JSON.parse(readFileSync(new URL('visible-object-touch.json',content),'utf8'));
const manifest = JSON.parse(readFileSync(new URL('image-vocabulary.json',content),'utf8'));
const rect = {left:0,top:0,width:1448,height:1086};

describe('reviewed visible-object targets on every Sami page',()=>{
  it('keeps all thirteen page maps and each active cutout with its recording',()=>{
    expect(manifest.map(page=>page.pageNumber)).toEqual([1,2,3,4,5,6,7,8,9,10,11,12,13]);
    for(const page of manifest){
      const items=normalizeStoryImageVocabulary({enabled:true,items:page.items}).items;
      const active=items.filter(item=>item.enabled);
      expect(active.map(item=>item.id)).toEqual(expect.arrayContaining(['grass','tree','house','door','window','shrub','sami','plant','chair','vase']));
      for(const item of active){
        expect(item).toMatchObject({liftEnabled:true,hitRegionsEnabled:false,recognitionOnly:false,audioEnabled:true});
        expect(item.liftImageUrl).toBeTruthy();
        expect(item.audioUrl).toBeTruthy();
        if(item.audioUrl.startsWith('/'))expect(existsSync(new URL(`../public${item.audioUrl}`,import.meta.url))).toBe(true);
      }
    }
  });
  it('retains the exact full-tree sprite masks on pages 3, 4 and 6',()=>{
    for(const n of [3,4,6]){
      const tree=manifest[n-1].items.find(item=>item.id==='tree');
      expect(tree.hitRegionsEnabled).toBe(false);
      expect(tree.liftImageUrl).toBe(`/story-vocabulary/sami-page-${n===6?'04':'02'}/tree-only.webp`);
      expect(tree.liftOutlineEnabled).toBe(false);
    }
  });
  it('changes the listener in each window scene while preserving the garden and spoken labels',()=>{
    const [question,reply]=manifest.slice(-2);
    expect(reply.lift).toEqual(question.lift);
    for(const [page,id] of [[question,'sami'],[reply,'mother']]){
      expect(page.imageUrl).toBe(`/story-vocabulary/sami-window-20261214/scene-${page.pageNumber}.webp`);
      expect(page.items.filter(item=>item.enabled)).toHaveLength(16);
      expect(page.items.find(item=>item.id===id).liftImageUrl).toBe(`/story-vocabulary/sami-window-20261214/${id}-listening.webp`);
    }
    for(const item of question.items){
      const other=reply.items.find(candidate=>candidate.id===item.id);
      if(['sami','mother'].includes(item.id)){
        expect(other.liftImageUrl).not.toBe(item.liftImageUrl);
        expect(other).toMatchObject({word:item.word,forms:item.forms,audioUrl:item.audioUrl});
      }else expect(other).toEqual(item);
    }
  });
});

describe('original ten-page polygon fixture before the sprite and page splits',()=>{
  for(const page of reviewed.pages)it(`page ${page.pageNumber}: distant grass, whole tree and foreground shape samples select the intended object`,()=>{
    const config=normalizeStoryImageVocabulary({enabled:true,items:page.items});
    const targets=config.items.filter(item=>item.hitRegions.length).map(item=>({
      id:item.id,enabled:item.enabled,hitPriority:item.hitPriority,
      mask:createStoryRegionAlphaMask(item.hitRegions,1448,1086),rect,
    }));
    for(const item of page.items){
      const points=item.qaPoints || page.qaPoints?.[item.id] || [];
      expect(points.length,`${item.id} needs a reviewed visible point`).toBeGreaterThan(0);
      for(const [x,y] of points)expect(pickStoryVocabularyTarget([],targets,x/100*rect.width,y/100*rect.height),
        `${page.pageNumber}/${item.id} at ${x},${y}`).toBe(item.id);
    }
  });
});
