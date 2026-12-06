// موضع الاسم خارج العنصر مع سهم ينتهي على شفافيته الفعلية، لا على مستطيل تقريبي.
const cache=new WeakMap();
const rect=value=>{
  if(!value)return null;
  const left=value.left ?? value.x,top=value.top ?? value.y,width=value.width,height=value.height;
  return [left,top,width,height].every(Number.isFinite)&&width>0&&height>0
    ? {left,top,width,height,right:left+width,bottom:top+height}:null;
};
const union=boxes=>{
  if(!boxes.length)return null;
  const left=Math.min(...boxes.map(b=>b.left)),top=Math.min(...boxes.map(b=>b.top));
  const right=Math.max(...boxes.map(b=>b.right)),bottom=Math.max(...boxes.map(b=>b.bottom));
  return rect({left,top,width:right-left,height:bottom-top});
};
const expanded=(box,gap)=>rect({left:box.left-gap,top:box.top-gap,width:box.width+gap*2,height:box.height+gap*2});
const overlap=(a,b)=>Math.max(0,Math.min(a.right,b.right)-Math.max(a.left,b.left))*Math.max(0,Math.min(a.bottom,b.bottom)-Math.max(a.top,b.top));
const clamp=(value,min,max)=>Math.max(min,Math.min(max,value));

// الأقنعة ثابتة بعد تجهيزها؛ يُعاد استخدام فهرسها عند تحريك العنصر أو تدوير الشاشة.
function geometry(mask,threshold){
  const w=mask?.width,h=mask?.height,alpha=mask?.alpha;
  if(!Number.isInteger(w)||!Number.isInteger(h)||w<1||h<1||!alpha||alpha.length<w*h)return null;
  const old=cache.get(mask);
  if(old&&old.alpha===alpha&&old.threshold===threshold)return old;
  const stride=w+1,prefix=new Uint32Array((w+1)*(h+1)),boundary=[];
  let minX=w,minY=h,maxX=-1,maxY=-1;
  for(let y=0;y<h;y++){
    let row=0;
    for(let x=0;x<w;x++){
      const index=y*w+x,on=alpha[index]>threshold;
      row+=on?1:0;prefix[(y+1)*stride+x+1]=prefix[y*stride+x+1]+row;
      if(!on)continue;
      minX=Math.min(minX,x);minY=Math.min(minY,y);maxX=Math.max(maxX,x);maxY=Math.max(maxY,y);
      if(x===0||y===0||x===w-1||y===h-1||alpha[index-1]<=threshold||alpha[index+1]<=threshold||alpha[index-w]<=threshold||alpha[index+w]<=threshold)boundary.push([x+.5,y+.5]);
    }
  }
  const result={w,h,alpha,threshold,prefix,stride,boundary,bounds:maxX<0?null:{minX,minY,maxX:maxX+1,maxY:maxY+1}};
  cache.set(mask,result);return result;
}

export function storyLiftAlphaBounds(mask,box={left:0,top:0,width:1,height:1},threshold=32){
  const g=geometry(mask,threshold),r=rect(box),b=g?.bounds;
  if(!b||!r)return null;
  return rect({left:r.left+b.minX/g.w*r.width,top:r.top+b.minY/g.h*r.height,
    width:(b.maxX-b.minX)/g.w*r.width,height:(b.maxY-b.minY)/g.h*r.height});
}

function occupied(layer,box,threshold){
  const r=rect(layer.rect),g=geometry(layer.mask,threshold);
  if(!r||!g||!overlap(r,box))return false;
  const x0=clamp(Math.floor((box.left-r.left)/r.width*g.w),0,g.w),x1=clamp(Math.ceil((box.right-r.left)/r.width*g.w),0,g.w);
  const y0=clamp(Math.floor((box.top-r.top)/r.height*g.h),0,g.h),y1=clamp(Math.ceil((box.bottom-r.top)/r.height*g.h),0,g.h);
  return g.prefix[y1*g.stride+x1]-g.prefix[y0*g.stride+x1]-g.prefix[y1*g.stride+x0]+g.prefix[y0*g.stride+x0]>0;
}

// الموضع المقصود قد يكون داخل تاج الشجرة أو واجهة البيت، لا عند أقرب حافة للكلمة.
function preferredOpaquePoint(layers,scene,threshold,point,isPointVisible){
  let best=null,score=Infinity;
  for(const layer of layers){
    const r=rect(layer.rect),g=geometry(layer.mask,threshold),bounds=g?.bounds;if(!r||!bounds)continue;
    const consider=(px,py)=>{
      if(g.alpha[py*g.w+px]<=threshold)return;
      const x=r.left+(px+.5)/g.w*r.width,y=r.top+(py+.5)/g.h*r.height;
      const distance=(x-point.x)**2+(y-point.y)**2;
      if(distance>=score||scene&&(x<scene.left||x>scene.right||y<scene.top||y>scene.bottom)
        ||isPointVisible&&!isPointVisible(x,y))return;
      score=distance;best={x,y};
    };
    // المرساة السليمة تصيب بكسلًا ظاهرًا غالبًا؛ يبدأ الفحص به قبل البحث في الجزء المحجوب.
    consider(clamp(Math.round((point.x-r.left)/r.width*g.w-.5),bounds.minX,bounds.maxX-1),
      clamp(Math.round((point.y-r.top)/r.height*g.h-.5),bounds.minY,bounds.maxY-1));
    if(score===0)return best;
    for(let py=bounds.minY;py<bounds.maxY;py++){
      const dy=r.top+(py+.5)/g.h*r.height-point.y;if(dy*dy>=score)continue;
      const span=Number.isFinite(score)?Math.sqrt(score-dy*dy):Infinity;
      const from=Number.isFinite(span)?Math.max(bounds.minX,Math.ceil((point.x-span-r.left)/r.width*g.w-.5)):bounds.minX;
      const to=Number.isFinite(span)?Math.min(bounds.maxX-1,Math.floor((point.x+span-r.left)/r.width*g.w-.5)):bounds.maxX-1;
      for(let px=from;px<=to;px++)consider(px,py);
    }
  }
  return best;
}

function arrowFor(card,layers,scene,threshold,isPointVisible,preferredTarget){
  const cx=card.left+card.width/2,cy=card.top+card.height/2;
  const preferred=preferredTarget&&Number.isFinite(preferredTarget.x)&&Number.isFinite(preferredTarget.y)?preferredTarget:null;
  let best=preferred?preferredOpaquePoint(layers,scene,threshold,preferred,isPointVisible):null,score=Infinity;
  for(const layer of preferred?[]:layers){
    const r=rect(layer.rect),g=geometry(layer.mask,threshold);if(!r||!g)continue;
    for(const [px,py] of g.boundary){
      const x=r.left+px/g.w*r.width,y=r.top+py/g.h*r.height;
      if(scene&&(x<scene.left||x>scene.right||y<scene.top||y>scene.bottom))continue;
      const dx=x-clamp(x,card.left,card.right),dy=y-clamp(y,card.top,card.bottom);
      const distance=dx*dx+dy*dy+((x-cx)**2+(y-cy)**2)*.001;
      if(distance>=score||isPointVisible&&!isPointVisible(x,y))continue;
      score=distance;best={x,y};
    }
  }
  if(!best)return null;
  const dx=best.x-cx,dy=best.y-cy;
  const scale=Math.min(dx?card.width/2/Math.abs(dx):Infinity,dy?card.height/2/Math.abs(dy):Infinity);
  return Number.isFinite(scale)?{x1:cx+dx*scale,y1:cy+dy*scale,x2:best.x,y2:best.y}:null;
}

export function storyVocabularyCalloutArrow({card,sceneBounds,targetMasks=[],isPointVisible,preferredTarget,threshold=32}={}){
  const label=rect(card),scene=rect(sceneBounds);return label&&scene?arrowFor(label,targetMasks,scene,threshold,isPointVisible,preferredTarget):null;
}

export function layoutStoryVocabularyCallout({rootBounds,sceneBounds,targetBounds,labelSize,avoidRects=[],softAvoidRects=[],targetMasks=[],collisionMasks=targetMasks,isPointVisible,preferredTarget,requireArrow=true,gap=14,padding=8,threshold=32}={}){
  const root=rect(rootBounds),scene=rect(sceneBounds);
  if(!root||!scene||!(labelSize?.width>0&&labelSize?.height>0))return null;
  const w=labelSize.width,h=labelSize.height;
  gap=Math.max(0,Number(gap)||0);padding=Math.max(0,Number(padding)||0);
  if(w>root.width-padding*2||h>root.height-padding*2)return null;
  const target=rect(targetBounds)||union(collisionMasks.map(layer=>storyLiftAlphaBounds(layer.mask,layer.rect,threshold)).filter(Boolean));
  if(!target)return null;
  const knownShape=collisionMasks.some(layer=>geometry(layer.mask,threshold)?.bounds);
  const hard=avoidRects.map(rect).filter(Boolean),soft=softAvoidRects.map(rect).filter(Boolean);
  const minX=root.left+padding,maxX=root.right-padding-w,minY=root.top+padding,maxY=root.bottom-padding-h;
  const candidates=[],seen=new Set(),cx=target.left+target.width/2,cy=target.top+target.height/2;
  const add=(x,y,placement)=>{
    x=clamp(x,minX,maxX);y=clamp(y,minY,maxY);
    const key=`${Math.round(x*10)},${Math.round(y*10)}`;if(seen.has(key))return;seen.add(key);
    candidates.push({box:rect({left:x,top:y,width:w,height:h}),placement});
  };
  const around=(box,prefix)=>{
    for(const x of [cx-w/2,box.left,box.right-w,scene.left+padding,scene.right-w-padding]){
      add(x,box.top-gap-h,`${prefix}-above`);add(x,box.bottom+gap,`${prefix}-below`);
    }
    for(const y of [cy-h/2,box.top,box.bottom-h,scene.top+padding,scene.bottom-h-padding]){
      add(box.left-gap-w,y,`${prefix}-left`);add(box.right+gap,y,`${prefix}-right`);
    }
  };
  around(target,'target');around(scene,'scene');
  for(const x of [minX,maxX,cx-w/2])for(const y of [minY,maxY,cy-h/2])add(x,y,'margin');
  const choose=(list,bboxOnly)=>{
    const valid=list.filter(({box})=>!hard.some(b=>overlap(box,expanded(b,2)))
      &&(!(bboxOnly||!knownShape)||!overlap(expanded(box,gap),target))
      &&!collisionMasks.some(layer=>occupied(layer,expanded(box,gap),threshold)))
      .map(candidate=>({...candidate,score:Math.hypot(candidate.box.left+w/2-cx,candidate.box.top+h/2-cy)
        +soft.reduce((total,b)=>total+overlap(candidate.box,b)/(w*h)*150,0)})).sort((a,b)=>a.score-b.score);
    for(const {box,placement} of valid){
      const arrow=arrowFor(box,targetMasks,scene,threshold,isPointVisible,preferredTarget);if(!arrow&&requireArrow)continue;
      return {card:{x:box.left,y:box.top,width:w,height:h},arrow,placement};
    }
    return null;
  };
  const preferred=choose(candidates,true);if(preferred)return preferred;
  const step=Math.max(6,Math.min(14,h/3));
  for(let y=Math.max(minY,scene.top+padding);y<=Math.min(maxY,scene.bottom-padding-h);y+=step)
    for(let x=Math.max(minX,scene.left+padding);x<=Math.min(maxX,scene.right-padding-w);x+=step)add(x,y,'alpha-gap');
  return choose(candidates,false);
}
