// @vitest-environment jsdom
import { afterEach, describe, expect, it, vi } from 'vitest';
import { createStoryLiftAlphaMask, pickStoryLiftTarget, storyLiftAlphaHit, storyLiftMotionItem } from './story-lift-hit';

const rect=(left=0,top=0,width=100,height=100)=>({left,top,width,height});
const solid={width:2,height:2,alpha:new Uint8Array([255,255,255,255])};
afterEach(()=>vi.restoreAllMocks());

describe('لمس الصورة الشفافة نفسها',()=>{
  it('يتجاهل الفراغات وضجيج الشفافية ويرفض المساحة خارج العنصر',()=>{
    const mask={width:2,height:2,alpha:new Uint8Array([0,1,32,255])};
    expect(storyLiftAlphaHit(mask,rect(),25,25)).toBe(false);
    expect(storyLiftAlphaHit(mask,rect(),75,25)).toBe(false);
    expect(storyLiftAlphaHit(mask,rect(),25,75)).toBe(false);
    expect(storyLiftAlphaHit(mask,rect(),75,75)).toBe(true);
    expect(storyLiftAlphaHit(mask,rect(),100,75)).toBe(false);
    expect(storyLiftAlphaHit(mask,rect(),75,-1)).toBe(false);
  });
  it('يختار أعلى عنصر مرسوم، ويتيح ما خلف فراغه فقط',()=>{
    const upper={width:2,height:2,alpha:new Uint8Array([0,0,0,255])};
    const candidates=[{id:'house',mask:solid,rect:rect()},{id:'cat',mask:upper,rect:rect()}];
    expect(pickStoryLiftTarget(candidates,75,75)).toBe('cat');
    expect(pickStoryLiftTarget(candidates,25,25)).toBe('house');
    expect(pickStoryLiftTarget([{...candidates[0],enabled:false},candidates[1]],25,25)).toBe(null);
    expect(pickStoryLiftTarget([candidates[0],{...candidates[1],enabled:false}],75,75)).toBe(null);
  });
  it('يتبع مستطيل الصورة المكبّرة الحالي عند لمس طرف جديد',()=>{
    const edge={width:4,height:1,alpha:new Uint8Array([0,0,0,255])};
    expect(storyLiftAlphaHit(edge,rect(),105,50)).toBe(false);
    expect(storyLiftAlphaHit(edge,rect(-10,-10,120,120),105,50)).toBe(true);
  });
  it('يستخرج قناعًا محدود الحجم ويحرّر مخزن الرسم حتى عند فشله',()=>{
    const image=document.createElement('img');
    Object.defineProperties(image,{complete:{value:true},naturalWidth:{value:2000},naturalHeight:{value:1000}});
    let canvas;
    const draw=vi.fn();
    vi.spyOn(HTMLCanvasElement.prototype,'getContext').mockImplementation(function(){canvas=this;return {
      drawImage:draw,getImageData:(_x,_y,width,height)=>{
        const data=new Uint8ClampedArray(width*height*4);data[3]=255;return {data};
      },
    };});
    const mask=createStoryLiftAlphaMask(image);
    expect(mask.width).toBe(512);expect(mask.height).toBe(256);
    expect(mask.alpha.length).toBe(512*256);expect(mask.alpha[0]).toBe(255);
    expect(draw).toHaveBeenCalledWith(image,0,0,512,256);
    expect(canvas.width).toBe(0);expect(canvas.height).toBe(0);
    HTMLCanvasElement.prototype.getContext.mockImplementation(function(){canvas=this;return {drawImage:()=>{throw new Error('blocked');}};});
    expect(()=>createStoryLiftAlphaMask(image)).toThrow('blocked');
    expect(canvas.width).toBe(0);expect(canvas.height).toBe(0);
  });
  it('لا يستبدل قناعًا متعذرًا بهدف مستطيل',()=>{
    const image=document.createElement('img');
    Object.defineProperties(image,{complete:{value:true},naturalWidth:{value:100},naturalHeight:{value:100}});
    vi.spyOn(HTMLCanvasElement.prototype,'getContext').mockReturnValue(null);
    expect(()=>createStoryLiftAlphaMask(image)).toThrow();
    expect(pickStoryLiftTarget([{id:'cat',mask:null,rect:rect()}],50,50)).toBe(null);
  });
});

describe('أجزاء العنصر المترابطة',()=>{
  const cat={id:'cat',liftScale:1.08},leg={id:'leg',liftParentId:'cat',liftEnabled:false},toe={id:'toe',liftParentId:'leg'},ball={id:'ball'};
  const sprites=[cat,leg,toe,ball];
  it('يكبّر الجسم مع أجزائه دون تحريك الكرة، حتى إذا عُطّل اختيار الجزء',()=>{
    expect(storyLiftMotionItem(cat,'cat',sprites)).toBe(cat);
    expect(storyLiftMotionItem(leg,'cat',sprites)).toBe(cat);
    expect(storyLiftMotionItem(toe,'cat',sprites)).toBe(cat);
    expect(storyLiftMotionItem(ball,'cat',sprites)).toBe(null);
    expect(storyLiftMotionItem(leg,'leg',sprites)).toBe(null);
  });
  it('يتحمل روابط مفقودة أو دورية دون تحريك أصل غير مختار',()=>{
    const cyclic=[{id:'a',liftParentId:'b'},{id:'b',liftParentId:'a'},ball];
    expect(storyLiftMotionItem(cyclic[0],'ball',cyclic)).toBe(null);
    expect(storyLiftMotionItem({id:'orphan',liftParentId:'missing'},'cat',sprites)).toBe(null);
    const movableLeg={...leg,liftEnabled:true};
    expect(storyLiftMotionItem(movableLeg,'leg',[cat,movableLeg,ball])).toBe(movableLeg);
    expect(storyLiftMotionItem(cat,'leg',[cat,movableLeg,ball])).toBe(null);
  });
});
