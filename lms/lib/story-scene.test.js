import {describe,it,expect} from 'vitest';
import {normalizeStoryScene,storySceneItems,storySceneLinkedItems,storySceneBounds,storySceneItemRect,storyScenePointInside,storySceneUrl,storySceneContainedRect,storySceneMaskContains,storyScenePick,storySceneArrowAnchor} from './story-scene';
import {readStoryLearning,writeStoryLearning} from './story-learning';
import {htmlToText} from './html-text';

describe('المشهد القابل لفصل عناصره',()=>{
  it('يبدأ بأجزاء شفافة على الأبيض ويحفظ اختيار الإدارة الصريح للخلفية',()=>{
    expect(normalizeStoryScene()).toMatchObject({backgroundEnabled:false,backgroundColor:'#FFFFFF'});
    const configured={backgroundEnabled:true,backgroundColor:'#fff2d6',backgroundUrl:'/teacher-background.webp'};
    expect(normalizeStoryScene(configured)).toMatchObject(configured);
    const disabled=normalizeStoryScene({...configured,backgroundEnabled:false});
    expect(readStoryLearning(writeStoryLearning('<p>نُورٌ.</p>',{imageScene:disabled})).imageScene).toMatchObject({...configured,backgroundEnabled:false});
  });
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
  it('لا يحوّل الفراغ الشفاف أو مساحة contain إلى مستطيل قابل للنقر',()=>{
    const frame={left:10,top:20,width:200,height:200};
    const mask={width:2,height:1,pixels:new Uint8ClampedArray([255,255,255,255,255,255,255,0])};
    expect(storySceneContainedRect(frame,2,1)).toEqual({left:10,top:70,width:200,height:100});
    expect(storySceneMaskContains(frame,mask,60,30)).toBe(false);
    expect(storySceneMaskContains(frame,mask,60,100)).toBe(true);
    expect(storySceneMaskContains(frame,mask,160,100)).toBe(false);
    expect(storySceneMaskContains(frame,null,60,100)).toBe(false);
  });
  it('يختار الجسم المرئي الأعلى ويترك النقر ينفذ عبر شفافيته إلى الجسم خلفه',()=>{
    const rect={left:0,top:0,width:100,height:100};
    const opaque={width:2,height:1,pixels:new Uint8ClampedArray([0,0,0,255,0,0,0,255])};
    const half={...opaque,pixels:new Uint8ClampedArray([0,0,0,255,0,0,0,0])};
    const behind={id:'behind',zIndex:2,foreground:[]},later={id:'later',zIndex:2,foreground:[]};
    const layers=[{item:behind,rect,mask:opaque},{item:later,rect,mask:half}];
    expect(storyScenePick(layers,25,50)).toBe(later);
    expect(storyScenePick(layers,75,50)).toBe(behind);
    expect(storyScenePick(layers,25,5)).toBeUndefined();
  });
  it('يحجب وجه الصندوق جسم الأرنب خلفه فقط في حدود الجزء الأمامي',()=>{
    const rect={left:0,top:0,width:100,height:100},mask={width:1,height:1,pixels:new Uint8ClampedArray([0,0,0,255])};
    const box={id:'box',zIndex:1,foregroundZ:3,foreground:[[0,60],[100,60],[100,100],[0,100]]};
    const rabbit={id:'rabbit',zIndex:2,foreground:[]};
    const layers=[{item:box,rect,mask},{item:rabbit,rect,mask}];
    expect(storyScenePick(layers,50,30)).toBe(rabbit);
    expect(storyScenePick(layers,50,80)).toBe(box);
  });
  it('يحفظ اللون الكريمي دون السماح بقيم CSS تنفيذية',()=>{
    const scene=normalizeStoryScene({enabled:true,backgroundColor:'#fff2d6'});
    const saved=writeStoryLearning('<div><p>نُورٌ.</p></div>',{imageScene:scene});
    expect(readStoryLearning(saved).imageScene.backgroundColor).toBe('#fff2d6');
    expect(normalizeStoryScene({backgroundColor:'url(https://invalid.test/a)'}).backgroundColor).toBe('#FFFFFF');
  });
  it('يبقي الربط اختياريًا ويضم الأحفاد دون الأب والإخوة عند فصل تابع',()=>{
    const config=normalizeStoryScene({enabled:true,items:[
      {id:'noor',word:'نُورٌ',imageUrl:'/noor.webp'},
      {id:'jug',parentId:'noor',word:'إِبْرِيقٌ',imageUrl:'/jug.webp'},
      {id:'water',parentId:'jug',word:'مَاءٌ',imageUrl:'/water.webp'},
      {id:'dish',word:'صَحْنٌ',imageUrl:'/dish.webp'},
      {id:'dish-water',parentId:'dish',word:'مَاءٌ',imageUrl:'/dish-water.webp'},
    ]});
    const ids=id=>storySceneLinkedItems(config.items,id).map(item=>item.id);
    expect(ids('noor')).toEqual(['noor','jug','water']);
    expect(ids('jug')).toEqual(['jug','water']);expect(ids('water')).toEqual(['water']);
    expect(ids('dish')).toEqual(['dish','dish-water']);expect(ids('missing')).toEqual([]);
    const rabbit=normalizeStoryScene({enabled:true,items:[{id:'rabbit',word:'أَرْنَبٌ',imageUrl:'/rabbit.webp'},{id:'box',word:'صُنْدُوقٌ',imageUrl:'/box.webp'}]});
    expect(rabbit.items[0].parentId).toBe('');expect(storySceneLinkedItems(rabbit.items,'rabbit')).toEqual([rabbit.items[0]]);
  });
  it('يحفظ عرض الحامل وحده دون حذف توابعه أو ارتباطها ووسائطها',()=>{
    const defaults=normalizeStoryScene({items:[{id:'maryam',word:'بِنْتٌ'}]});
    expect(defaults.items[0].includeChildrenInSelection).toBe(true);
    const scene=normalizeStoryScene({enabled:true,items:[
      {id:'maryam',word:'بِنْتٌ',imageUrl:'/maryam.webp',audioUrl:'/girl.mp3',includeChildrenInSelection:false},
      {id:'hat',parentId:'maryam',word:'قُبَّعَةٌ',imageUrl:'/hat.webp',audioUrl:'/hat.mp3'},
    ]});
    const saved=readStoryLearning(writeStoryLearning('<p>مَرْيَمُ.</p>',{imageScene:scene})).imageScene;
    expect(saved).toEqual(scene);
    expect(saved.items[0].includeChildrenInSelection).toBe(false);
    expect(saved.items[1]).toMatchObject({parentId:'maryam',imageUrl:'/hat.webp',audioUrl:'/hat.mp3'});
    // The relationship remains intact for source hiding and restoration.
    expect(storySceneLinkedItems(saved.items,'maryam').map(item=>item.id)).toEqual(['maryam','hat']);
  });
  it('يتوقف عند الأعضاء المعطلة ويحفظ الروابط والوسائط دون التعليق في دورة',()=>{
    const config=normalizeStoryScene({enabled:true,items:[
      {id:'noor',word:'نور',imageUrl:'/noor.webp'},
      {id:'jug',parentId:' noor! ',enabled:false,imageEnabled:false,word:'إبريق',imageUrl:'/jug.webp',audioUrl:'/jug.mp3'},
      {id:'water',parentId:'jug',word:'ماء',imageUrl:'/water.webp'},
      {id:'a',parentId:'b',word:'أ',imageUrl:'/a.webp'},
      {id:'b',parentId:'a',word:'ب',imageUrl:'/b.webp'},
      {id:'self',parentId:'self',word:'س',imageUrl:'/self.webp'},
    ]});
    const before=JSON.stringify(config);
    expect(storySceneLinkedItems(config.items,'noor').map(item=>item.id)).toEqual(['noor']);
    expect(storySceneLinkedItems(config.items,'jug')).toEqual([]);
    expect(storySceneLinkedItems(config.items,'water').map(item=>item.id)).toEqual(['water']);
    expect(storySceneLinkedItems(config.items,'a').map(item=>item.id)).toEqual(['a','b']);
    expect(storySceneLinkedItems(config.items,'self').map(item=>item.id)).toEqual(['self']);
    expect(JSON.stringify(config)).toBe(before);
    expect(readStoryLearning(writeStoryLearning('<p>نُورٌ.</p>',{imageScene:config})).imageScene).toEqual(config);
    expect(config.items[1]).toMatchObject({parentId:'noor',imageUrl:'/jug.webp',audioUrl:'/jug.mp3',enabled:false,imageEnabled:false});
  });
  it('يجمع حدود الإطارات الفعلية دون افتراض أن المشهد مربع أو قص الأطراف',()=>{
    const scene={left:100,top:20,width:800,height:400};
    const bounds=storySceneBounds([
      storySceneItemRect(scene,{x:10,y:10,width:20,height:70}),
      storySceneItemRect(scene,{x:25,y:40,width:30,height:35}),
    ]);
    expect(bounds).toEqual({left:180,top:60,width:360,height:280});
    expect(storySceneBounds([])).toBeNull();expect(storySceneBounds([null])).toBeNull();
    expect(storySceneBounds([{left:0,top:0,width:Infinity,height:10}])).toBeNull();
  });
  it('يحفظ السهم والاسم مستقلين ويبقي الأسهم معطلة افتراضيًا للقصص القديمة',()=>{
    const defaults=normalizeStoryScene({items:[{id:'rabbit',word:'أرنب'}]});
    expect(defaults.arrowEnabled).toBe(false);expect(defaults.items[0].arrowEnabled).toBe(true);
    const scene=normalizeStoryScene({arrowEnabled:true,labelEnabled:false,items:[{id:'body',arrowEnabled:false,labelEnabled:true,word:'نور',imageUrl:'/noor.webp'}]});
    expect(readStoryLearning(writeStoryLearning('<p>نور</p>',{imageScene:scene})).imageScene).toEqual(scene);
  });
  it('يضع رأس السهم داخل بكسلات الجسم غير المربع بعيدًا عن فراغ contain',()=>{
    const pixels=new Uint8ClampedArray(4*2*4);for(const index of [1,2,5])pixels[index*4+3]=255;
    const mask={width:4,height:2,pixels},rect={left:10,top:20,width:200,height:200};
    const item={id:'body',zIndex:0,foreground:[]};
    const anchor=storySceneArrowAnchor([{item,rect,mask}],'body');
    expect(storySceneMaskContains(rect,mask,anchor.x,anchor.y)).toBe(true);
    expect(anchor.y).toBeGreaterThan(120);expect(anchor.y).toBeLessThan(170);
    expect(storySceneArrowAnchor([{item,rect,mask:{...mask,pixels:new Uint8ClampedArray(pixels.length)}}],'body')).toBeNull();
  });
  it('يشير في المجموعة إلى الجسم المسمّى نفسه ويحترم حجب الجزء الأمامي',()=>{
    const rect={left:0,top:0,width:100,height:100},mask={width:1,height:1,pixels:new Uint8ClampedArray([0,0,0,255])};
    const body={id:'noor',zIndex:1,foregroundZ:3,foreground:[[0,70],[100,70],[100,100],[0,100]]};
    const jug={id:'jug',zIndex:2,foreground:[]};
    const layers=[{item:body,rect,mask},{item:jug,rect:{left:40,top:30,width:60,height:70},mask}];
    for(const id of ['noor','jug']) {
      const anchor=storySceneArrowAnchor(layers,id);expect(storyScenePick(layers,anchor.x,anchor.y).id).toBe(id);
    }
  });
});
