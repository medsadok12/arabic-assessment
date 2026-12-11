import { describe, expect, it } from 'vitest';
import { htmlToText } from './html-text';
import { MAX_STORY_IMAGE_VOCABULARY_ITEMS, hasStoryImageVocabulary, hasStoryVocabulary, normalizeStoryImageVocabulary, normalizeStoryLearning, readableStoryPage, readStoryLearning, writeStoryLearning } from './story-learning';

const image='https://example.test/carrot.webp', audio='https://example.test/carrot.mp3';
const html='<div data-sp-layout="img-top" data-sp-img="https://example.test/page.webp"><img src="https://example.test/page.webp"><div class="sp-text"><p>هَذِهِ جَزَرَةٌ.</p></div></div>';
const settings={readingFont:'naskh',imageEnabled:false,audioEnabled:false,vocabulary:{enabled:true,word:'جَزَرَةٌ',imageUrl:image,imageEnabled:false,audioUrl:audio,audioEnabled:false}};
describe('story page learning metadata',()=>{
  it('preserves accurate semantic regions, holes and independent disabled controls through story saves',()=>{
    const regions=[{points:[[0,60],[100,55],[100,100],[0,100]],holes:[[[40,65],[50,65],[50,90],[40,90]]]}];
    const imageVocabulary={enabled:true,liftEnabled:true,liftSceneUrl:'/clean.webp',items:[
      {id:'grass',word:'عُشْبٌ',audioUrl:'/grass.mp3',liftImageUrl:'/grass-tuft.webp',hitRegions:regions,
        hitRegionsEnabled:false,recognitionOnly:true,hitPriority:0,liftOutlineEnabled:false,enabled:false,audioEnabled:false,liftFitToTarget:true},
    ]};
    const normalized=normalizeStoryImageVocabulary(imageVocabulary);
    const restored=readStoryLearning(writeStoryLearning(html,{imageVocabulary})).imageVocabulary;
    expect(restored).toEqual(normalized);
    expect(restored.items[0]).toMatchObject({hitRegions:regions,hitRegionsEnabled:false,recognitionOnly:true,
      hitPriority:0,liftImageUrl:'/grass-tuft.webp',audioUrl:'/grass.mp3',enabled:false,audioEnabled:false,liftFitToTarget:true});
    expect(normalizeStoryImageVocabulary({...restored,items:restored.items.map(item=>({...item,hitRegionsEnabled:true}))}).items[0].hitRegions).toEqual(regions);
    expect(normalizeStoryImageVocabulary({items:[{id:'legacy'}]}).items[0]).toMatchObject({hitRegions:[],hitRegionsEnabled:true,recognitionOnly:false,hitPriority:0});
  });
  it('uses Naskh by default and preserves an explicit teacher font choice',()=>{
    expect(normalizeStoryLearning().readingFont).toBe('naskh');
    expect(readStoryLearning('<p>نُورٌ.</p>').readingFont).toBe('naskh');
    expect(readStoryLearning(writeStoryLearning(html,{readingFont:'cairo'})).readingFont).toBe('cairo');
  });
  it('round-trips disabled assets without deleting them or adding words to narration',()=>{
    const saved=writeStoryLearning(html,settings);
    expect(readStoryLearning(saved)).toEqual(normalizeStoryLearning(settings));
    expect(htmlToText(saved)).toBe(htmlToText(html));
    expect(hasStoryVocabulary(readStoryLearning(saved))).toBe(true);
    expect(saved).not.toContain('data:');
  });
  it('hides only the reading illustration and retains the original saved HTML',()=>{
    const saved=writeStoryLearning(html,settings), reading=readableStoryPage(saved);
    expect(reading).not.toContain('<img');
    expect(saved).toContain('<img');
    expect(readStoryLearning(reading).vocabulary.imageUrl).toBe(image);
    expect(htmlToText(reading)).toBe(htmlToText(saved));
  });
  it('keeps the word and recordings attached to their page when reordered',()=>{
    const first=writeStoryLearning(html,settings);
    const second=writeStoryLearning('<div><p>أَرْنَبٌ</p></div>',{vocabulary:{enabled:true,word:'أَرْنَبٌ',audioUrl:'https://example.test/rabbit.mp3'}});
    const reordered=[second,first];
    expect(readStoryLearning(reordered[0]).vocabulary.word).toBe('أَرْنَبٌ');
    expect(readStoryLearning(reordered[1]).vocabulary.audioUrl).toBe(audio);
  });
  it('rejects executable media URLs and tolerates old or malformed pages',()=>{
    expect(normalizeStoryLearning({vocabulary:{imageUrl:'javascript:alert(1)',audioUrl:'data:audio/mpeg;base64,x'}}).vocabulary).toMatchObject({imageUrl:'',audioUrl:''});
    expect(hasStoryVocabulary(readStoryLearning('<p>نص قديم</p>'))).toBe(false);
    expect(readStoryLearning('<div data-sp-learning="%broken">')).toMatchObject({imageEnabled:true,audioEnabled:true});
  });
  it('keeps image-word media and positions when every optional effect is disabled',()=>{
    const imageVocabulary={enabled:false,handEnabled:false,handImageUrl:'/hands/chosen.webp',highlightEnabled:false,audioEnabled:false,
      items:[{id:'ball',enabled:false,word:'كُرَةٌ',forms:['الكرة','كرته'],audioUrl:'https://example.test/ball.mp3',audioEnabled:false,highlightEnabled:false,x:70.5,y:78.5,width:11,height:15}]};
    const saved=writeStoryLearning(html,{...settings,imageVocabulary});
    expect(readStoryLearning(saved).imageVocabulary).toEqual(normalizeStoryImageVocabulary(imageVocabulary));
    expect(htmlToText(saved)).toBe(htmlToText(html));
    expect(hasStoryImageVocabulary(readStoryLearning(saved))).toBe(false);
    const enabled={...readStoryLearning(saved),imageEnabled:true,imageVocabulary:{...imageVocabulary,enabled:true,items:[{...imageVocabulary.items[0],enabled:true}]}};
    expect(hasStoryImageVocabulary(enabled)).toBe(true);
  });
  it('normalizes safe bounded image-word configuration and unique ids without looping',()=>{
    const imageWords=normalizeStoryImageVocabulary({enabled:true,handImageUrl:'javascript:alert(1)',items:[
      {id:'same-3-1'}, {id:'same'}, {id:'same',word:'كُرَةٌ',forms:[' الكرة ','الكرة','كرته',null],audioUrl:'data:audio/wav;base64,x',width:24,height:200,x:-100,y:Infinity},
    ]});
    expect(new Set(imageWords.items.map(item=>item.id)).size).toBe(3);
    expect(imageWords.handImageUrl).toBe('');
    expect(imageWords.items[2]).toMatchObject({forms:['الكرة','كرته'],audioUrl:'',x:12,y:50,width:24,height:100});
    expect(normalizeStoryLearning().imageVocabulary).toMatchObject({enabled:false,handEnabled:true,handImageUrl:'/story-vocabulary/hand-point-down.webp'});
  });
  it('accepts 40 image objects and caps a 41st object at the shared limit',()=>{
    const items=Array.from({length:41},(_,index)=>({id:`object-${index}`,word:'عُنْصُرٌ'}));
    expect(MAX_STORY_IMAGE_VOCABULARY_ITEMS).toBe(40);
    expect(normalizeStoryImageVocabulary({items:items.slice(0,40)}).items.map(item=>item.id)).toEqual(items.slice(0,40).map(item=>item.id));
    expect(normalizeStoryImageVocabulary({items}).items.map(item=>item.id)).toEqual(items.slice(0,40).map(item=>item.id));
  });
  it('round-trips all 24 independent layers and their media, parents and controls',()=>{
    const imageVocabulary={enabled:true,liftEnabled:true,liftSceneUrl:'/layers/background.webp',items:Array.from({length:24},(_,index)=>({
      id:`layer-${index}`,word:'عُنْصُرٌ',forms:[`عنصر${index}`],audioUrl:`/voices/layer-${index}.mp3`,
      liftImageUrl:`/layers/layer-${index}.webp`,liftParentId:index ? 'layer-0' : '',liftZ:index,
      enabled:index!==21,audioEnabled:index!==22,liftEnabled:index!==23,liftFitToTarget:true,
      x:30,y:40,width:12,height:18,liftOriginX:30,liftOriginY:49,
    }))};
    const saved=writeStoryLearning(html,{imageVocabulary});
    const restored=readStoryLearning(saved).imageVocabulary;
    expect(restored.items).toHaveLength(24);
    expect(restored).toEqual(normalizeStoryImageVocabulary(imageVocabulary));
    expect(restored.items[23]).toMatchObject({id:'layer-23',liftParentId:'layer-0',liftEnabled:false,
      liftFitToTarget:true,liftImageUrl:'/layers/layer-23.webp',audioUrl:'/voices/layer-23.mp3'});
    expect(saved.replace(/\sdata-sp-learning\s*=\s*"[^"]*"/gi,'')).toBe(html);
  });
  it('round-trips a larger configured page without dropping its learning settings',()=>{
    const forms=Array.from({length:12},(_,index)=>`كلمة${index}${'ع'.repeat(65)}`);
    const imageVocabulary={enabled:true,items:Array.from({length:20},(_,index)=>({id:`word-${index}`,word:'كلمة',forms,audioUrl:`https://example.test/${index}.mp3`}))};
    const saved=writeStoryLearning(html,{imageVocabulary});
    expect(/data-sp-learning="([^"]*)"/.exec(saved)[1].length).toBeGreaterThan(30_000);
    expect(readStoryLearning(saved).imageVocabulary).toEqual(normalizeStoryImageVocabulary(imageVocabulary));
  });
  it('round-trips disabled isolated-object effects and assets without changing story content',()=>{
    const imageVocabulary={enabled:false,liftEnabled:false,liftMotionEnabled:false,liftLabelEnabled:false,imageClickEnabled:false,
      liftSceneUrl:'/scene/clean.webp',items:[{id:'cat',word:'قِطَّةٌ',forms:['القطة'],enabled:false,liftEnabled:false,
        liftImageUrl:'https://example.test/cat-only.webp',liftOriginX:72.5,liftOriginY:86,x:72.5,y:70,width:30,height:32,audioUrl:'/voices/cat.mp3'}]};
    const saved=writeStoryLearning(html,{imageVocabulary});
    expect(readStoryLearning(saved).imageVocabulary).toEqual(normalizeStoryImageVocabulary(imageVocabulary));
    expect(htmlToText(saved)).toBe(htmlToText(html));
    expect(readStoryLearning(saved).imageVocabulary.items[0]).toMatchObject({liftImageUrl:'https://example.test/cat-only.webp',liftEnabled:false,liftOriginX:72.5,liftOriginY:86});
  });
  it('defaults legacy pages to their original presentation and bounds lift origins and media',()=>{
    const config=normalizeStoryImageVocabulary({liftSceneUrl:'javascript:alert(1)',items:[
      {id:'cat',word:'قِطَّةٌ',x:72,y:70,width:30,height:32,liftImageUrl:'data:image/png;base64,x'},
      {id:'ball',word:'كُرَةٌ',x:50,y:80,width:10,height:15,liftImageUrl:'/ball-only.webp',liftOriginX:-8,liftOriginY:900},
    ]});
    expect(config).toMatchObject({liftEnabled:false,liftMotionEnabled:true,liftLabelEnabled:true,imageClickEnabled:true,liftSceneUrl:''});
    expect(config.items[0]).toMatchObject({liftImageUrl:'',liftEnabled:true,liftOriginX:72,liftOriginY:86});
    expect(config.items[1]).toMatchObject({liftImageUrl:'/ball-only.webp',liftOriginX:0,liftOriginY:100});
  });
  it('preserves both independently edited scene formats in the same page metadata',()=>{
    const learning=normalizeStoryLearning({
      imageVocabulary:{enabled:true,liftEnabled:true,liftSceneUrl:'/sami-clean.webp',items:[
        {id:'ball',word:'كُرَةٌ',liftImageUrl:'/sami-ball.webp',audioUrl:'/sami-ball.mp3',liftOriginX:54,liftOriginY:87},
      ]},
      imageScene:{enabled:true,backgroundUrl:'/noor-clean.webp',items:[
        {id:'rabbit',word:'أَرْنَبٌ',imageUrl:'/noor-rabbit.webp',audioUrl:'/noor-rabbit.mp3',x:51,y:37,width:35,height:35},
      ]},
    });
    const saved=writeStoryLearning(html,learning);
    const restored=readStoryLearning(saved);
    expect(restored.imageVocabulary).toEqual(learning.imageVocabulary);
    expect(restored.imageScene).toEqual(learning.imageScene);
    expect(htmlToText(saved)).toBe(htmlToText(html));
  });
  it('preserves composite parents, layer order and individual scale through disabled story saves',()=>{
    const imageVocabulary=normalizeStoryImageVocabulary({enabled:false,liftEnabled:false,liftMotionEnabled:false,
      liftSceneUrl:'/scene-clean.webp',items:[
        {id:'cat-leg',word:'رِجْلٌ',enabled:false,liftEnabled:false,liftParentId:'cat',liftZ:4,liftScale:1.075,
          liftImageUrl:'/leg.webp',audioUrl:'/leg.mp3'},
        {id:'cat',word:'قِطَّةٌ',enabled:false,liftEnabled:false,liftZ:3,liftScale:1.05,liftImageUrl:'/cat.webp'},
      ]});
    const saved=writeStoryLearning(html,{imageVocabulary});
    expect(readStoryLearning(saved).imageVocabulary).toEqual(imageVocabulary);
    expect(readStoryLearning(saved).imageVocabulary.items[0]).toMatchObject({liftParentId:'cat',liftZ:4,liftScale:1.075,liftImageUrl:'/leg.webp',audioUrl:'/leg.mp3'});
    expect(htmlToText(saved)).toBe(htmlToText(html));
    expect(normalizeStoryImageVocabulary({...imageVocabulary,enabled:true,liftEnabled:true}).items).toEqual(imageVocabulary.items);
  });
  it('bounds scale and order and rejects unknown, self and cyclic composite parents without losing images',()=>{
    const config=normalizeStoryImageVocabulary({items:[
      {id:'root',word:'أُمٌّ',liftParentId:'root',liftZ:-2,liftScale:0,liftImageUrl:'/root.webp'},
      {id:'child',word:'مَاءٌ',liftParentId:' root!? ',liftZ:800,liftScale:4,liftImageUrl:'/child.webp'},
      {id:'unknown',liftParentId:'missing',liftScale:' ',liftZ:NaN},
      {id:'cycle-a',liftParentId:'cycle-b',liftImageUrl:'/a.webp'},
      {id:'cycle-b',liftParentId:'cycle-a',liftImageUrl:'/b.webp'},
      {id:'leaf',liftParentId:'cycle-a',liftImageUrl:'/leaf.webp'},
    ]});
    expect(config.items[0]).toMatchObject({liftParentId:'',liftZ:0,liftScale:1.02,liftImageUrl:'/root.webp'});
    expect(config.items[1]).toMatchObject({liftParentId:'root',liftZ:100,liftScale:1.15,liftImageUrl:'/child.webp'});
    expect(config.items[2]).toMatchObject({liftParentId:'',liftZ:2,liftScale:1.1});
    expect(config.items.slice(3,5).map(item=>item.liftParentId)).toEqual(['','']);
    expect(config.items[5]).toMatchObject({liftParentId:'cycle-a',liftImageUrl:'/leaf.webp'});
    expect(normalizeStoryImageVocabulary(config)).toEqual(config);
  });
  it('retains a disabled fixed foreground and its layer through save and rejects unsafe foreground media',()=>{
    const imageVocabulary=normalizeStoryImageVocabulary({enabled:true,liftEnabled:true,liftSceneUrl:'/clean.webp',
      liftForegroundUrl:'/fixed-boy.webp',liftForegroundEnabled:false,liftForegroundZ:87,
      items:[{id:'house',word:'بَيْتٌ',liftImageUrl:'/house.webp',liftZ:1,liftScale:1.025}]});
    const saved=writeStoryLearning(html,{imageVocabulary});
    expect(readStoryLearning(saved).imageVocabulary).toEqual(imageVocabulary);
    expect(htmlToText(saved)).toBe(htmlToText(html));
    expect(normalizeStoryImageVocabulary({liftForegroundUrl:'javascript:alert(1)',liftForegroundZ:400})).toMatchObject({liftForegroundUrl:'',liftForegroundEnabled:true,liftForegroundZ:100});
    expect(normalizeStoryImageVocabulary()).toMatchObject({liftForegroundUrl:'',liftForegroundEnabled:true,liftForegroundZ:90});
  });
  it('keeps the word arrow independent from its label while preserving all configured media',()=>{
    const imageVocabulary=normalizeStoryImageVocabulary({enabled:true,liftEnabled:true,liftLabelEnabled:false,liftArrowEnabled:false,
      liftSceneUrl:'/clean.webp',liftForegroundUrl:'/fixed.webp',items:[
        {id:'ball',word:'كُرَةٌ',forms:['الكرة'],audioUrl:'/ball.mp3',liftImageUrl:'/ball.webp',liftZ:3,liftScale:1.1},
      ]});
    const saved=writeStoryLearning(html,{imageVocabulary});
    expect(readStoryLearning(saved).imageVocabulary).toEqual(imageVocabulary);
    expect(htmlToText(saved)).toBe(htmlToText(html));
    expect(normalizeStoryImageVocabulary({...imageVocabulary,liftArrowEnabled:true})).toEqual({...imageVocabulary,liftArrowEnabled:true});
    expect(normalizeStoryImageVocabulary({...imageVocabulary,liftLabelEnabled:true})).toEqual({...imageVocabulary,liftLabelEnabled:true});
    expect(normalizeStoryImageVocabulary().liftArrowEnabled).toBe(true);
  });
  it('keeps whole-object outlines off by default and normalizes only safe colors and optional anchors',()=>{
    const config=normalizeStoryImageVocabulary({items:[
      {id:'tree',liftOutlineEnabled:true,liftOutlineColor:' #2f8b57 ',liftArrowAnchorX:'74.96547',liftArrowAnchorY:7.41252},
      {id:'house',liftOutlineColor:'var(--unsafe)',liftArrowAnchorX:-1,liftArrowAnchorY:101},
      {id:'ball',liftArrowAnchorX:' ',liftArrowAnchorY:Infinity},
      {id:'edge',liftArrowAnchorX:0,liftArrowAnchorY:100},
    ]});
    expect(config.items[0]).toMatchObject({liftOutlineEnabled:true,liftOutlineColor:'#2F8B57',liftArrowAnchorX:74.96547,liftArrowAnchorY:7.41252});
    expect(config.items[1]).toMatchObject({liftOutlineEnabled:false,liftOutlineColor:'#2F8B57',liftArrowAnchorX:null,liftArrowAnchorY:null});
    expect(config.items[2]).toMatchObject({liftOutlineEnabled:false,liftArrowAnchorX:null,liftArrowAnchorY:null});
    expect(config.items[3]).toMatchObject({liftOutlineEnabled:false,liftArrowAnchorX:0,liftArrowAnchorY:100});
  });
  it('round-trips a disabled contour with color and arrow anchors without replacing its images or voice',()=>{
    const imageVocabulary=normalizeStoryImageVocabulary({enabled:false,liftEnabled:false,liftSceneUrl:'/clean.webp',items:[
      {id:'house',word:'بَيْتٌ',audioUrl:'/house.mp3',liftImageUrl:'/house.webp',liftOutlineEnabled:false,
        liftOutlineColor:'#397DA8',liftArrowAnchorX:23.65331,liftArrowAnchorY:16.52855},
      {id:'ball',word:'كُرَةٌ',audioUrl:'/ball.mp3',liftImageUrl:'/ball.webp'},
    ]});
    const saved=writeStoryLearning(html,{imageVocabulary});
    expect(readStoryLearning(saved).imageVocabulary).toEqual(imageVocabulary);
    expect(htmlToText(saved)).toBe(htmlToText(html));
    expect(normalizeStoryImageVocabulary({...imageVocabulary,enabled:true}).items[0]).toEqual(imageVocabulary.items[0]);
    expect(imageVocabulary.items[1].liftOutlineEnabled).toBe(false);
  });
});
