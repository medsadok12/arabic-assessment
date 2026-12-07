import {describe,it,expect} from 'vitest';
import {readStoryLearning} from './story-learning.js';
import {loadBirdStorySource} from './story-bird-source.js';
import {BIRD_STORY_ID,BIRD_STORY_SLUG,birdMediaEntries,birdMediaPublicUrl,birdPublicMediaUrls,birdNativePayload,validateBirdStorySource} from './story-bird-import.js';

const image='data:image/webp;base64,'+Buffer.from('approved transparent webp bytes').toString('base64');
const audio='data:audio/mpeg;base64,'+Buffer.from('approved recorded audio bytes').toString('base64');
const counts=[3,3,4,6,7,7,5,7];
function fixture(){
  return {id:BIRD_STORY_SLUG,title:'نُورٌ وَالْعُصْفُورُ',assets:{sprite:{src:image,width:100,height:100,contentBox:[0,0,100,100]}},pages:counts.map((count,index)=>({number:index+1,lines:[`نص الصفحة ${index+1}.`],text:`نص الصفحة ${index+1}.`,image,image_alt:'نور والعصفور',audio,word:{text:'عُصْفُورٌ',image,audio},imageScene:{enabled:true,items:Array.from({length:count},(_,i)=>({id:`object-${i}`,asset:'sprite',word:'عُصْفُورٌ',audio,x:i*10,y:10,width:10,height:10,zIndex:i,...(i===count-1?{parentId:'object-0'}:{})}))}}))};
}
describe('استيراد نور والعصفور دون تغيير المحتوى المعتمد',()=>{
  it('يحمل المصدر المعتمد كاملًا مع تسجيلات الصفحات الثماني وعناصرها الـ42',async()=>{
    const source=await loadBirdStorySource();
    const urls=birdPublicMediaUrls(source),payload=birdNativePayload(source,urls),pages=payload.content.split('<!-- PAGE -->');
    expect(source.pages).toHaveLength(8);expect(source.pages.reduce((total,page)=>total+page.imageScene.items.length,0)).toBe(42);
    expect(payload.content).not.toContain('data:');expect(payload.page_audio.every(url=>url.endsWith('.mp3'))).toBe(true);
    expect(source.pages[2].text).toBe('هَذَا مَاءٌ.');expect(source.pages[5].text).toBe('الْعُصْفُورُ يَشْرَبُ الْمَاءَ.');
    source.pages.forEach((page,index)=>{
      const native=readStoryLearning(pages[index]);
      expect(native.imageScene.items.map(item=>item.id)).toEqual(page.imageScene.items.map(item=>item.id));
      expect(native.imageScene.backgroundColor).toBe('#FFF0DB');
      expect(native.imageScene.backgroundEnabled).toBe(false);
      page.imageScene.items.forEach((item,i)=>{
        expect(native.imageScene.items[i].parentId).toBe(item.parentId||'');
        expect(native.imageScene.items[i].word).toBe(item.word);
        expect(native.imageScene.items[i].x).toBeCloseTo(item.x,5);
      });
    });
  });
  it('ينشئ ثماني صفحات أصلية و42 عنصرًا ويحفظ روابط التسجيلات وروابط الأبناء',()=>{
    const story=fixture(),before=JSON.stringify(story),urls=birdPublicMediaUrls(story),result=birdNativePayload(story,urls);
    expect(result.id).toBe(BIRD_STORY_ID);expect(result.slug).toBe(BIRD_STORY_SLUG);
    expect(result.status).toBe('draft');expect(result.is_published).toBe(false);
    expect(JSON.stringify(story)).toBe(before);expect(result.page_audio).toHaveLength(8);
    const pages=result.content.split('<!-- PAGE -->');expect(pages).toHaveLength(8);
    pages.forEach((html,index)=>{
      expect(html).toContain(`<p>نص الصفحة ${index+1}.</p>`);
      const settings=readStoryLearning(html);expect(settings.readingFont).toBe('naskh');
      expect(settings.imageScene.backgroundEnabled).toBe(false);
      expect(settings.vocabulary.word).toBe('عُصْفُورٌ');expect(settings.vocabulary.audioUrl).toMatch(/\.mp3$/);
      expect(settings.imageScene.items).toHaveLength(counts[index]);
      expect(settings.imageScene.items.at(-1).parentId).toBe('object-0');
      expect(settings.imageScene.items.every(item=>item.audioUrl&&item.imageUrl)).toBe(true);
    });
  });
  it('يرفع الوسائط المتكررة مرة واحدة بعناوين ثابتة من محتواها',()=>{
    const entries=birdMediaEntries(fixture());expect(entries).toHaveLength(2);
    expect(entries.find(entry=>entry.contentType==='audio/mpeg').keys.length).toBeGreaterThan(40);
    const urls=birdPublicMediaUrls(fixture());expect(urls.get('scene/01')).toBe(urls.get('word-image/08'));
    expect(entries.map(entry=>birdMediaPublicUrl(entry))).toEqual(birdMediaEntries(fixture()).map(entry=>birdMediaPublicUrl(entry)));
  });
  it('يرفض المصدر الجزئي والوسائط الناقصة والتحويل غير المكتمل والنشر الآلي',()=>{
    const story=fixture();
    expect(()=>validateBirdStorySource({...story,pages:story.pages.slice(0,7)})).toThrow(/eight/);
    const missing=structuredClone(story);missing.pages[2].word.audio='';expect(()=>birdMediaEntries(missing)).toThrow(/Missing/);
    const untrimmed=structuredClone(story);untrimmed.assets.sprite.contentBox=[1,1,99,99];expect(()=>birdMediaEntries(untrimmed)).toThrow(/Crop/);
    const flipped=structuredClone(story);flipped.pages[7].imageScene.items[0].flip=true;expect(()=>birdMediaEntries(flipped)).toThrow(/Mirror/);
    expect(()=>birdNativePayload(story,birdPublicMediaUrls(story),{status:'published'})).toThrow(/drafts only/);
    expect(()=>birdNativePayload(story,{})).toThrow(/Missing uploaded/);
  });
});
