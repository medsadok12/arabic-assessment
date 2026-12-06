import {describe,it,expect} from 'vitest';
import {applyStoryScenePlan} from './story-scene-plan';
import scenePlan from '../content/stories/noor-and-the-rabbit-level-1/scene-pages.json';
import {existsSync} from 'node:fs';
import {resolve} from 'node:path';

const settings={readingFont:'naskh',imageEnabled:true,audioEnabled:true,vocabulary:{enabled:true,word:'أَرْنَبٌ',audioUrl:'/original-word.mp3'},futureTeacherSetting:{keep:true}};
const page=index=>`\n<div data-sp-learning="${encodeURIComponent(JSON.stringify(settings))}" data-sp-img="/original-${index}.webp"><img src="/original-${index}.webp"><p>نص الصفحة ${index}</p></div>\n`;
const story={id:'noor',slug:'noor-rabbit',content:Array.from({length:8},(_,index)=>page(index+1)).join('<!-- PAGE -->'),page_audio:Array.from({length:8},(_,index)=>`/narration-${index}.mp3`),status:'published'};
const plan={storyId:'noor',slug:'noor-rabbit',pages:Array.from({length:8},(_,index)=>({number:index+1,config:{enabled:true,backgroundColor:'#fcebcf',items:[{id:`rabbit-${index}`,word:'أَرْنَبٌ',imageUrl:`/object-${index}.webp`,audioUrl:'/rabbit.mp3'}]}}))};
const withoutSettings=html=>html.replace(/data-sp-learning="[^"]*"/g,'');
describe('تطبيق مشاهد القصة كاملة دون تعديل النصوص والتسجيلات',()=>{
 it('تضم الخطة المنشورة جميع عناصر الصفحات الثماني بصورها وأصواتها',()=>{
   const expected=[['noor','box','lid'],['noor','box','lid'],['noor','box','lid','rabbit'],['noor','box','lid','rabbit','plate'],['noor','box','lid','rabbit','carrot'],['noor','box','lid','rabbit','carrot'],['noor','box','lid','rabbit'],['noor','box','lid','rabbit']];
   expect(scenePlan.pages).toHaveLength(8);
   expect(scenePlan.pages.reduce((sum,page)=>sum+page.config.items.length,0)).toBe(33);
   scenePlan.pages.forEach((page,index)=>{
     expect(page.number).toBe(index+1);expect(page.config.enabled).toBe(true);
     expect(page.config.backgroundUrl||'').toBe('');
     expect(page.config.items.map(item=>item.id).sort()).toEqual([...expected[index]].sort());
     page.config.items.forEach(item=>{
       expect(item.word).toBeTruthy();expect(item.audioUrl).toBeTruthy();
       expect(existsSync(resolve(process.cwd(),'public'+item.imageUrl))).toBe(true);
       if(item.audioUrl.startsWith('/'))expect(existsSync(resolve(process.cwd(),'public'+item.audioUrl))).toBe(true);
       expect(item.x+item.width).toBeLessThanOrEqual(100.001);
       expect(item.y+item.height).toBeLessThanOrEqual(100.001);
     });
   });
 });
 it('يغطي الصفحات الثماني ويحفظ إعدادات الإدارة والمحتوى الأصلي',()=>{
   const original=JSON.stringify(story),result=applyStoryScenePlan(story,plan);
   expect(withoutSettings(result.content)).toBe(withoutSettings(story.content));
   expect(result.page_audio).toEqual(story.page_audio);expect(JSON.stringify(story)).toBe(original);
   result.content.split('<!-- PAGE -->').forEach((html,index)=>{
     const saved=JSON.parse(decodeURIComponent(/data-sp-learning="([^"]*)"/.exec(html)[1]));
     expect(saved.futureTeacherSetting).toEqual({keep:true});
     expect(saved.vocabulary).toEqual(settings.vocabulary);
     expect(saved.imageScene.enabled).toBe(true);expect(saved.imageScene.items[0].imageUrl).toBe(`/object-${index}.webp`);
   });
 });
 it('يرفض تحديث قصة أخرى أو خطة جزئية أو عناصر بلا صور وأصوات',()=>{
   expect(()=>applyStoryScenePlan({...story,id:'other'},plan)).toThrow();
   expect(()=>applyStoryScenePlan(story,{...plan,pages:plan.pages.slice(0,1)})).toThrow(/every/);
   expect(()=>applyStoryScenePlan(story,{...plan,pages:plan.pages.map((p,index)=>({...p,number:index===7?1:p.number}))})).toThrow(/repeated/);
   expect(()=>applyStoryScenePlan(story,{...plan,pages:plan.pages.map((p,index)=>index? p:{...p,config:{enabled:true,items:[{id:'bad',word:'أرنب',imageUrl:'/a.webp'}]}})})).toThrow(/Incomplete/);
 });
});
