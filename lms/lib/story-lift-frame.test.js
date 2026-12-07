import { describe, expect, it } from 'vitest';
import { storyLiftSpriteFrame, storyLiftFrameOrigin } from './story-lift-frame';
import { storyLiftAlphaBounds } from './story-vocabulary-callout';

function mask() {
  const alpha=new Uint8Array(100*100);
  for(let y=30;y<70;y++)for(let x=40;x<60;x++)alpha[y*100+x]=255;
  return {width:100,height:100,alpha};
}
describe('placing independent story cutouts',()=>{
  it('keeps existing full-canvas sprites unchanged by default',()=>{
    expect(storyLiftSpriteFrame({x:10,y:20,width:8,height:16},mask())).toEqual({left:0,top:0,width:100,height:100});
  });
  it('preserves the silhouette ratio and anchors the feet to the requested scene box',()=>{
    const item={liftFitToTarget:true,x:20,y:50,width:10,height:30};
    const frame=storyLiftSpriteFrame(item,mask());
    const bounds=storyLiftAlphaBounds(mask(),frame);
    expect(frame.width).toBe(frame.height);
    expect(bounds.left).toBeCloseTo(15);
    expect(bounds.width).toBeCloseTo(10);
    expect(bounds.height).toBeCloseTo(20);
    expect(bounds.bottom).toBeCloseTo(65);
  });
  it('uses the same scene pivot for a fitted child and its carrier',()=>{
    const frame=storyLiftSpriteFrame({liftFitToTarget:true,x:20,y:50,width:10,height:30},mask());
    const [x,y]=storyLiftFrameOrigin(frame,28,64).split(' ').map(parseFloat);
    expect(frame.left+frame.width*x/100).toBeCloseTo(28);
    expect(frame.top+frame.height*y/100).toBeCloseTo(64);
  });
  it('leaves an empty or invalid cutout safely in its original frame',()=>{
    expect(storyLiftSpriteFrame({liftFitToTarget:true,x:20,y:30,width:10,height:10},null)).toEqual({left:0,top:0,width:100,height:100});
    expect(storyLiftSpriteFrame({liftFitToTarget:true,x:NaN,y:30,width:10,height:10},mask())).toEqual({left:0,top:0,width:100,height:100});
  });
});
