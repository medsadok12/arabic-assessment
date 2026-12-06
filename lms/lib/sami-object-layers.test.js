import { describe, expect, it } from 'vitest';
import { readStoryLearning, writeStoryLearning } from './story-learning';
import { applySamiImageObjectPages } from './sami-object-layers';

const original='<div><img src="/original-scene.webp"><p>وَضَعَ الْكُرَةَ.</p></div>';
const story=writeStoryLearning(original,{imageScene:{enabled:false},imageVocabulary:{enabled:true,
  items:[{id:'ball',word:'كُرَةٌ',forms:['الكرة'],audioUrl:'/teacher-recording.mp3',audioEnabled:false,x:50,y:70,width:12,height:16}]}});
const targets=[{pageNumber:1,imageUrl:'/original-scene.webp',lift:{liftEnabled:true,liftSceneUrl:'/clean.webp'},
  items:[{id:'ball',liftImageUrl:'/ball-only.webp',liftZ:2,liftScale:1.1,liftOriginX:50,liftOriginY:78}]}];
describe('تجهيز جميع مشاهد سامي دون استبدال عمل المعلم',()=>{
  it('يحفظ النص والصورة الأصلية والصوت وأشكال الكلمة ويحذف التأطير من العرض',()=>{
    const next=applySamiImageObjectPages(story,targets),config=readStoryLearning(next).imageVocabulary;
    expect(next.replace(/\sdata-sp-learning="[^"]*"/g,'')).toBe(original);
    expect(config.items[0]).toMatchObject({audioUrl:'/teacher-recording.mp3',audioEnabled:false,forms:['الكرة'],liftImageUrl:'/ball-only.webp',highlightEnabled:false});
    expect(config).toMatchObject({enabled:true,liftEnabled:true,liftSceneUrl:'/clean.webp',highlightEnabled:false});
  });
  it('يرفض المشهد المختلف أو المفردات المعدلة بدل إسقاطها بصمت',()=>{
    expect(()=>applySamiImageObjectPages(story,[{...targets[0],imageUrl:'/different.webp'}])).toThrow('صورة');
    expect(()=>applySamiImageObjectPages(story,[{...targets[0],items:[]}])).toThrow('مفردات');
    expect(()=>applySamiImageObjectPages(story,[{...targets[0],items:[{id:'ball'}]}])).toThrow('صورة مستقلة');
  });
  it('يبقي الوصف السياقي المخزن معطلًا دون ربط الحديقة برقعة عشب',()=>{
    const next=applySamiImageObjectPages(story,[{...targets[0],items:[{id:'ball',enabled:false}]}]);
    expect(readStoryLearning(next).imageVocabulary).toMatchObject({enabled:false,items:[{id:'ball',enabled:false,audioUrl:'/teacher-recording.mp3'}]});
  });
  it('ينقل حدود الرسم ونهاية السهم إلى المعاينة دون استبدال كلمة المعلم أو تسجيله',()=>{
    const next=applySamiImageObjectPages(story,[{...targets[0],items:[{...targets[0].items[0],
      liftOutlineEnabled:true,liftOutlineColor:'#397DA8',liftArrowAnchorX:23.65331,liftArrowAnchorY:16.52855}]}]);
    expect(readStoryLearning(next).imageVocabulary.items[0]).toMatchObject({liftOutlineEnabled:true,liftOutlineColor:'#397DA8',
      liftArrowAnchorX:23.65331,liftArrowAnchorY:16.52855,audioUrl:'/teacher-recording.mp3',audioEnabled:false,forms:['الكرة'],liftImageUrl:'/ball-only.webp'});
    expect(next.replace(/\sdata-sp-learning="[^"]*"/g,'')).toBe(original);
  });
});
