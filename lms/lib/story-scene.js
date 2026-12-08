// عناصر مستقلة داخل صورة الصفحة؛ الإيقاف لا يمحو الوسائط أو مواضعها.
const number = (value,fallback,min=0,max=100) => {
  const parsed=value!=='' && value!==null && value!==undefined ? Number(value) : NaN;
  return Number.isFinite(parsed) ? Math.max(min,Math.min(max,parsed)) : fallback;
};
export function storySceneUrl(value) {
  const url=typeof value==='string' ? value.trim().slice(0,2048) : '';
  if(url.startsWith('/') && !url.startsWith('//') && !url.includes('\\'))return url;
  try{return new URL(url).protocol==='https:' ? url : '';}catch{return '';}
}
export function storySceneColor(value) {
  return typeof value==='string' && /^#(?:[a-f\d]{3}|[a-f\d]{6})$/i.test(value.trim()) ? value.trim() : '#FFFFFF';
}
export function normalizeStoryScene(value) {
  const source=value && typeof value==='object' && !Array.isArray(value) ? value : {};
  const ids=new Set();
  const items=(Array.isArray(source.items)?source.items:[]).slice(0,20).map((entry,index)=>{
    const item=entry && typeof entry==='object' ? entry : {};
    const proposed=typeof item.id==='string'?item.id.replace(/[^a-z0-9_-]/gi,'').slice(0,70):'';
    let id=proposed||`scene-item-${index+1}`;
    while(ids.has(id))id+=`-${index+1}`;
    ids.add(id);
    const width=number(item.width,30,1),height=number(item.height,30,1);
    const foreground=(Array.isArray(item.foreground)?item.foreground:[]).slice(0,12)
      .filter(point=>Array.isArray(point) && point.length===2 && point.every(v=>v!=='' && Number.isFinite(Number(v))))
      .map(point=>point.map(v=>number(v,0)));
    return {
      id,parentId:typeof item.parentId==='string'?item.parentId.replace(/[^a-z0-9_-]/gi,'').slice(0,70):'',
      enabled:item.enabled!==false,word:typeof item.word==='string'?item.word.slice(0,120):'',
      imageUrl:storySceneUrl(item.imageUrl),imageEnabled:item.imageEnabled!==false,
      audioUrl:storySceneUrl(item.audioUrl),audioEnabled:item.audioEnabled!==false,
      motionEnabled:item.motionEnabled!==false,labelEnabled:item.labelEnabled!==false,arrowEnabled:item.arrowEnabled!==false,
      includeChildrenInSelection:item.includeChildrenInSelection!==false,
      x:number(item.x,35,0,100-width),y:number(item.y,35,0,100-height),width,height,
      zIndex:number(item.zIndex,index,0,40),foregroundZ:number(item.foregroundZ,index+2,0,40),
      foreground:foreground.length>=3?foreground:[],
    };
  });
  return {enabled:source.enabled===true,backgroundUrl:storySceneUrl(source.backgroundUrl),backgroundColor:storySceneColor(source.backgroundColor),
    backgroundEnabled:source.backgroundEnabled===true,audioEnabled:source.audioEnabled!==false,
    motionEnabled:source.motionEnabled!==false,labelEnabled:source.labelEnabled!==false,arrowEnabled:source.arrowEnabled===true,items};
}
export function storySceneItems(config) {
  return config?.enabled ? config.items.filter(item=>item.enabled && item.imageEnabled && item.imageUrl && item.word.trim()) : [];
}
// ينتقل التابع مع حامله فقط؛ اختياره وحده لا يسحب الأب أو الإخوة.
// لا نعبر عنصرًا مخفيًا أو معطلًا، ونحتفظ بالروابط المحفوظة دون تصحيح هدّام للدورات.
export function storySceneLinkedItems(items,id) {
  const visible=(Array.isArray(items)?items:[]).filter(item=>item?.enabled!==false && item.imageEnabled!==false && item.imageUrl && typeof item.word==='string' && item.word.trim());
  if(!visible.some(item=>item.id===id))return [];
  const linked=new Set([id]);
  let changed=true;
  while(changed) {
    changed=false;
    for(const item of visible)if(!linked.has(item.id) && linked.has(item.parentId)) {
      linked.add(item.id);changed=true;
    }
  }
  return visible.filter(item=>linked.has(item.id));
}
export function storySceneBounds(rects) {
  if(!rects?.length || rects.some(rect=>!(rect?.width>0 && rect?.height>0 && ['left','top','width','height'].every(key=>Number.isFinite(rect[key])))))return null;
  const left=Math.min(...rects.map(rect=>rect.left)),top=Math.min(...rects.map(rect=>rect.top));
  return {left,top,width:Math.max(...rects.map(rect=>rect.left+rect.width))-left,height:Math.max(...rects.map(rect=>rect.top+rect.height))-top};
}
export function storySceneItemRect(rect,item) {
  return {left:rect.left+rect.width*item.x/100,top:rect.top+rect.height*item.y/100,
    width:rect.width*item.width/100,height:rect.height*item.height/100};
}
// object-fit:contain يترك فراغًا داخل إطار الصورة غير المربعة؛ لا يُعد هذا الفراغ جزءًا من الجسم.
export function storySceneContainedRect(frame,width,height) {
  if(!(frame?.width>0 && frame?.height>0 && width>0 && height>0))return null;
  const scale=Math.min(frame.width/width,frame.height/height),paintWidth=width*scale,paintHeight=height*scale;
  return {left:frame.left+(frame.width-paintWidth)/2,top:frame.top+(frame.height-paintHeight)/2,width:paintWidth,height:paintHeight};
}
export function storySceneMaskContains(frame,mask,x,y) {
  if(!mask)return false;
  const paint=storySceneContainedRect(frame,mask.width,mask.height);
  if(!paint || x<paint.left || y<paint.top || x>=paint.left+paint.width || y>=paint.top+paint.height)return false;
  const px=Math.min(mask.width-1,Math.floor((x-paint.left)/paint.width*mask.width));
  const py=Math.min(mask.height-1,Math.floor((y-paint.top)/paint.height*mask.height));
  return mask.pixels?.[(py*mask.width+px)*4+3]>28;
}
export function storyScenePick(layers,x,y) {
  const candidates=[];
  layers.forEach(({item,rect,mask},order)=>{
    if(!storySceneMaskContains(rect,mask,x,y))return;
    candidates.push({item,z:item.zIndex,order});
    if(item.foreground.length && storyScenePointInside(item.foreground,(x-rect.left)/rect.width*100,(y-rect.top)/rect.height*100))
      candidates.push({item,z:item.foregroundZ,order});
  });
  // عند تساوي الطبقات يرسم المتصفح العنصر اللاحق فوق السابق.
  return candidates.sort((a,b)=>b.z-a.z || b.order-a.order)[0]?.item;
}
// رأس السهم داخل الجسم المسمّى المرئي، لا في فراغ إطاره أو فوق عضو آخر من المجموعة.
export function storySceneArrowAnchor(layers,targetId) {
  const bounds=storySceneBounds(layers.map(layer=>storySceneContainedRect(layer.rect,layer.mask?.width,layer.mask?.height)));
  if(!bounds)return null;
  const stepX=bounds.width/64,stepY=bounds.height/64,points=[];
  for(let y=0;y<64;y++)for(let x=0;x<64;x++) {
    const point={x:bounds.left+(x+.5)*stepX,y:bounds.top+(y+.5)*stepY};
    const item=storyScenePick(layers,point.x,point.y);
    if(item&&(!targetId||item.id===targetId))points.push({...point,id:item.id});
  }
  if(!points.length) {
    // الأشكال الرفيعة قد تقع بين عينات الشبكة؛ لا نختلق لها نقطة شفافة.
    for(const {item,rect,mask} of layers) {
      if(targetId&&item.id!==targetId)continue;
      const paint=storySceneContainedRect(rect,mask?.width,mask?.height);if(!paint)continue;
      for(let py=mask.height-1;py>=0;py--)for(let px=0;px<mask.width;px++)if(mask.pixels?.[(py*mask.width+px)*4+3]>28) {
        const point={x:paint.left+(px+.5)/mask.width*paint.width,y:paint.top+(py+.5)/mask.height*paint.height};
        if(storyScenePick(layers,point.x,point.y)?.id===item.id)return point;
      }
    }
    return null;
  }
  const visible=storySceneBounds(points.map(point=>({left:point.x,top:point.y,width:stepX,height:stepY})));
  const target={x:visible.left+(visible.width-stepX)/2,y:visible.top+visible.height-Math.max(stepY*2,visible.height*.08)};
  const interior=points.filter(point=>[[stepX/2,0],[-stepX/2,0],[0,stepY/2],[0,-stepY/2]]
    .every(([dx,dy])=>storyScenePick(layers,point.x+dx,point.y+dy)?.id===point.id));
  const candidates=interior.length?interior:points;
  const best=candidates.reduce((nearest,point)=>(point.x-target.x)**2+(point.y-target.y)**2<(nearest.x-target.x)**2+(nearest.y-target.y)**2?point:nearest);
  return {x:best.x,y:best.y};
}
export function storyScenePolygon(points) {
  return points?.length>=3?`polygon(${points.map(point=>`${point[0]}% ${point[1]}%`).join(',')})`:undefined;
}
export function storyScenePointInside(points,x,y) {
  let inside=false;
  for(let i=0,j=points.length-1;i<points.length;j=i++) {
    const [xi,yi]=points[i],[xj,yj]=points[j];
    if((yi>y)!==(yj>y) && x<(xj-xi)*(y-yi)/(yj-yi)+xi)inside=!inside;
  }
  return inside;
}
