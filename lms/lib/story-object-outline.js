// تحديد محيط العنصر الخارجي من شفافيته؛ لا يرسم إطار الصورة ولا حدود الثقوب المغلقة.
const topologyCache=new WeakMap();
const bounded=(value,fallback,min,max)=>Number.isFinite(Number(value))?Math.max(min,Math.min(max,Number(value))):fallback;
const alphaAt=(alpha,index)=>bounded(alpha[index],0,0,255);
function topology(mask,threshold){
  const width=mask?.width,height=mask?.height,alpha=mask?.alpha;
  if(!Number.isInteger(width)||!Number.isInteger(height)||width<1||height<1||width*height>1048576||!alpha||alpha.length<width*height)return null;
  const cached=topologyCache.get(mask);
  if(cached?.alpha===alpha&&cached.width===width&&cached.height===height&&cached.threshold===threshold)return cached;
  const size=width*height,outside=new Uint8Array(size),queue=new Uint32Array(size),boundary=[];
  let head=0,tail=0;
  const visit=index=>{
    if(!outside[index]&&alphaAt(alpha,index)<=threshold){outside[index]=1;queue[tail++]=index;}
  };
  for(let x=0;x<width;x++){visit(x);visit((height-1)*width+x);}
  for(let y=0;y<height;y++){visit(y*width);visit(y*width+width-1);}
  while(head<tail){
    const index=queue[head++],x=index%width,y=Math.floor(index/width);
    for(let dy=-1;dy<=1;dy++)for(let dx=-1;dx<=1;dx++){
      const nx=x+dx,ny=y+dy;if(nx>=0&&nx<width&&ny>=0&&ny<height)visit(ny*width+nx);
    }
  }
  for(let y=0;y<height;y++)for(let x=0;x<width;x++){
    const index=y*width+x;if(outside[index])continue;
    let edge=x===0||y===0||x===width-1||y===height-1;
    for(let dy=-1;!edge&&dy<=1;dy++)for(let dx=-1;!edge&&dx<=1;dx++)edge=!!outside[(y+dy)*width+x+dx];
    if(edge)boundary.push(index);
  }
  const result={width,height,alpha,threshold,outside,boundary};topologyCache.set(mask,result);return result;
}
function rgb(color){
  if(Array.isArray(color)&&color.length>=3)return color.slice(0,3).map(channel=>Math.round(bounded(channel,0,0,255)));
  if(typeof color==='string'){
    const short=/^#([\da-f]{3})$/i.exec(color.trim());
    const full=/^#([\da-f]{6})$/i.exec(color.trim());
    const hex=full?.[1]||short?.[1].split('').map(value=>value+value).join('');
    if(hex)return [0,2,4].map(index=>parseInt(hex.slice(index,index+2),16));
  }
  return [42,187,122];
}

export function createStoryObjectOutline(mask,{color='#2ABB7A',radiusX=3,radiusY=radiusX,tintOpacity=.10,outlineOpacity=.95,threshold=32}={}){
  threshold=bounded(threshold,32,0,255);
  const shape=topology(mask,threshold);if(!shape)return null;
  const {width,height,alpha,outside,boundary}=shape,data=new Uint8ClampedArray(width*height*4),painted=new Uint8Array(width*height);
  const rx=bounded(radiusX,3,1,12),ry=bounded(radiusY,rx,1,12),offsets=[],channels=rgb(color);
  const tint=bounded(tintOpacity,.1,0,.2),stroke=Math.round(bounded(outlineOpacity,.95,0,1)*255);
  for(let dy=-Math.ceil(ry);dy<=Math.ceil(ry);dy++)for(let dx=-Math.ceil(rx);dx<=Math.ceil(rx);dx++)
    if((dx/rx)**2+(dy/ry)**2<=1)offsets.push([dx,dy]);
  if(stroke)for(const index of boundary){
    const x=index%width,y=Math.floor(index/width);
    for(const [dx,dy] of offsets){
      const nx=x+dx,ny=y+dy;if(nx<0||nx>=width||ny<0||ny>=height)continue;
      const next=ny*width+nx;if(outside[next])painted[next]=stroke;
    }
  }
  for(let index=0;index<painted.length;index++){
    const original=alphaAt(alpha,index),opacity=painted[index]||(original>threshold?Math.round(original*tint):0);
    if(!opacity)continue;
    const pixel=index*4;data[pixel]=channels[0];data[pixel+1]=channels[1];data[pixel+2]=channels[2];data[pixel+3]=opacity;
  }
  return {width,height,data};
}
