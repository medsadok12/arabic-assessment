import {describe,it,expect} from 'vitest';
import {normalizeStoryScene,storySceneItems,storySceneItemRect,storyScenePointInside,storySceneUrl} from './story-scene';
import {readStoryLearning,writeStoryLearning} from './story-learning';
import {htmlToText} from './html-text';

describe('المشهد القابل لفصل عناصره',()=>{
  it('يحفظ جميع الوسائط والمواضع عند التعطيل وإعادة ترتيب الصفحات',()=>{
    const scene=normalizeStoryScene({enabled:false,backgroundEnabled:false,backgroundUrl:'/base.webp',motionEnabled:false,audioEnabled:false,labelEnabled:false,
      items:[{id:'rabbit',enabled:false,imageEnabled:false,audioEnabled:false,motionEnabled:false,labelEnabled:false,word:'أَرْنَبٌ',imageUrl:'/rabbit.webp',audioUrl:'/rabbit.mp3',x:51,y:37,width:35,height:35,foreground:[[0,30],[100,20],[100,100]]}]});
    const html='<div><img src="/original.webp"><p>أَرْنَبٌ في الصُّنْدُوقِ.</p></div>';
    const saved=writeStoryLearning(html,{imageScene:scene});
    expect(readStoryLearning(saved).imageScene).toEqual(scene);
    expect(htmlToText(saved)).toBe(htmlToText(html));
    expect(saved).toContain('src="/original.webp"');
    expect(storySceneItems(scene)).toEqual([]);
    expect([writeStoryLearning('<p>صفحة أخرى</p>',{}),saved].map(readStoryLearning)[1].imageScene.items[0].audioUrl).toBe('/rabbit.mp3');
  });
  it('يرفض المصادر التنفيذية ويضبط المواضع والأجزاء الأمامية دون فقد القيم السليمة',()=>{
    expect(storySceneUrl('javascript:alert(1)')).toBe('');expect(storySceneUrl('//outside.test/a')).toBe('');
    const scene=normalizeStoryScene({enabled:true,items:[{id:'same',word:'صندوق',width:44,height:44,x:90,y:-5,imageUrl:'/box.webp'},
      {id:'same',word:'أرنب',imageUrl:'data:image/png,x',foreground:[[0,20],[100,20],[100,100]]}]});
    expect(new Set(scene.items.map(item=>item.id)).size).toBe(2);
    expect(scene.items[0]).toMatchObject({x:56,y:0,width:44,height:44});
    expect(storySceneItems(scene)).toHaveLength(1);
    expect(normalizeStoryScene({items:Array.from({length:30},()=>({}))}).items).toHaveLength(20);
  });
  it('يراعي الفراغ حول الصورة وحدود وجه الصندوق الأمامي عند إصابة العنصر',()=>{
    const rect=storySceneItemRect({left:100,top:50,width:400,height:400},{x:44,y:50,width:44,height:44});
    expect(rect).toEqual({left:276,top:250,width:176,height:176});
    const front=[[0,30],[71,32],[100,18],[100,100],[0,100]];
    expect(storyScenePointInside(front,50,50)).toBe(true);
    expect(storyScenePointInside(front,50,10)).toBe(false);
  });
});
