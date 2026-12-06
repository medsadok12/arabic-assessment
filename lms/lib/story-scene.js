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
  return typeof value==='string' && /^#(?:[a-f\d]{3}|[a-f\d]{6})$/i.test(value.trim()) ? value.trim() : '#FFF5DF';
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
      id,enabled:item.enabled!==false,word:typeof item.word==='string'?item.word.slice(0,120):'',
      imageUrl:storySceneUrl(item.imageUrl),imageEnabled:item.imageEnabled!==false,
      audioUrl:storySceneUrl(item.audioUrl),audioEnabled:item.audioEnabled!==false,
      motionEnabled:item.motionEnabled!==false,labelEnabled:item.labelEnabled!==false,
      x:number(item.x,35,0,100-width),y:number(item.y,35,0,100-height),width,height,
      zIndex:number(item.zIndex,index,0,40),foregroundZ:number(item.foregroundZ,index+2,0,40),
      foreground:foreground.length>=3?foreground:[],
    };
  });
  return {enabled:source.enabled===true,backgroundUrl:storySceneUrl(source.backgroundUrl),backgroundColor:storySceneColor(source.backgroundColor),
    backgroundEnabled:source.backgroundEnabled!==false,audioEnabled:source.audioEnabled!==false,
    motionEnabled:source.motionEnabled!==false,labelEnabled:source.labelEnabled!==false,items};
}
export function storySceneItems(config) {
  return config?.enabled ? config.items.filter(item=>item.enabled && item.imageEnabled && item.imageUrl && item.word.trim()) : [];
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
