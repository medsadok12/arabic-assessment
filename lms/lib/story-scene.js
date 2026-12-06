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
  return {enabled:source.enabled===true,backgroundUrl:storySceneUrl(source.backgroundUrl),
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
