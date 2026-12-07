import { describe, it, expect } from 'vitest';
import { readFileSync, existsSync } from 'node:fs';
import { normalizeStoryImageVocabulary } from './story-learning';
import { createStoryRegionAlphaMask, pickStoryVocabularyTarget } from './story-lift-hit';

const content = new URL('../content/stories/where-is-the-red-ball/',import.meta.url);
const reviewed = JSON.parse(readFileSync(new URL('visible-object-touch.json',content),'utf8'));
const manifest = JSON.parse(readFileSync(new URL('image-vocabulary.json',content),'utf8'));
const rect = {left:0,top:0,width:1448,height:1086};

describe('reviewed visible-object targets on every Sami page',()=>{
  it('keeps the ten distinct page maps and each visible object with its recording',()=>{
    expect(manifest.map(page=>page.pageNumber)).toEqual([1,2,3,4,5,6,7,8,9,10]);
    for(const page of manifest){
      const items=normalizeStoryImageVocabulary({enabled:true,items:page.items}).items;
      for(const id of ['grass','tree','house','door','window','shrub','sami','plant','chair','vase']){
        const item=items.find(item=>item.id===id);
        expect(item,`${page.pageNumber}/${id}`).toBeTruthy();
        expect(item.enabled).toBe(true);
        expect(item.audioUrl).toBeTruthy();
        if(item.audioUrl.startsWith('/'))expect(existsSync(new URL(`../public${item.audioUrl}`,import.meta.url))).toBe(true);
      }
    }
  });
  it('retains the exact full-tree sprite masks on pages 3, 4 and 6',()=>{
    for(const n of [3,4,6]){
      const tree=manifest[n-1].items.find(item=>item.id==='tree');
      expect(tree.hitRegionsEnabled).toBe(false);
      expect(tree.liftImageUrl).toBeTruthy();
      expect(tree.recognitionOnly).toBe(true);
      expect(tree.liftOutlineEnabled).toBe(true);
    }
  });
  for(const page of reviewed.pages)it(`page ${page.pageNumber}: distant grass, whole tree and foreground shape samples select the intended object`,()=>{
    const config=normalizeStoryImageVocabulary({enabled:true,items:manifest[page.pageNumber-1].items});
    const targets=config.items.filter(item=>item.hitRegions.length).map(item=>({
      id:item.id,enabled:item.enabled,hitPriority:item.hitPriority,
      mask:createStoryRegionAlphaMask(item.hitRegions,1448,1086),rect,
    }));
    for(const item of page.items){
      if(item.id==='tree' && [3,4,6].includes(page.pageNumber))continue;
      const points=item.qaPoints || page.qaPoints?.[item.id] || [];
      expect(points.length,`${item.id} needs a reviewed visible point`).toBeGreaterThan(0);
      for(const [x,y] of points)expect(pickStoryVocabularyTarget([],targets,x/100*rect.width,y/100*rect.height),
        `${page.pageNumber}/${item.id} at ${x},${y}`).toBe(item.id);
    }
  });
});
