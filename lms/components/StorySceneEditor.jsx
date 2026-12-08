'use client';
import { useState } from 'react';
import AudioClipField from './AudioClipField';
import { normalizeStoryScene } from '../lib/story-scene';

const control={display:'flex',alignItems:'center',gap:8,minHeight:44,fontSize:14,fontWeight:700};
const input={display:'block',width:'100%',boxSizing:'border-box',minHeight:44,border:'1px solid #EDE5D8',borderRadius:10,padding:8,font:'inherit',marginTop:6};
const button={minHeight:44,border:'1px solid #EDE5D8',borderRadius:10,padding:'8px 14px',font:'inherit',color:'#1A2B4A',background:'#F4EFE6',cursor:'pointer'};
export default function StorySceneEditor({value,onChange,uploadImage,uploadAudio}) {
  const config=normalizeStoryScene(value);
  const [selectedId,setSelectedId]=useState(config.items[0]?.id||''),[busy,setBusy]=useState(false),[error,setError]=useState('');
  const selected=config.items.find(item=>item.id===selectedId)||config.items[0];
  const parents=config.items.filter(candidate=>{
    const visited=new Set([selected?.id]);
    let ancestor=candidate;
    while(ancestor) {
      if(visited.has(ancestor.id))return false;
      visited.add(ancestor.id);ancestor=config.items.find(item=>item.id===ancestor.parentId);
    }
    return true;
  });
  const patch=change=>onChange(current=>({...current,...change}));
  const patchItem=(id,change)=>onChange(current=>({...current,items:(current.items||[]).map(item=>item.id===id?{...item,...change}:item)}));
  const fileField=(label,id)=><label style={{...control,flexWrap:'wrap'}}>{label}<input type="file" accept="image/png,image/webp,image/jpeg" disabled={busy||!uploadImage}
    onChange={async event=>{const file=event.target.files?.[0];event.target.value='';if(!file)return;setBusy(true);setError('');
      try{await uploadImage(id,file);}catch(e){setError(e.message||'تعذّر حفظ الصورة');}finally{setBusy(false);}}}/></label>;
  const move=delta=>onChange(current=>{
    const items=[...(current.items||[])],from=items.findIndex(item=>item.id===selected.id),to=from+delta;
    if(from<0||to<0||to>=items.length)return current;
    [items[from],items[to]]=[items[to],items[from]];
    return {...current,items};
  });
  return <section data-story-scene-editor style={{borderTop:'1px solid #EDE5D8',marginTop:20,paddingTop:18}}>
    <h3 style={{fontSize:18,margin:'0 0 8px'}}>عناصر تنفصل من صورة القصة</h3>
    {[
      ['enabled','تفعيل الضغط على العناصر وإخراجها من الصورة'],
      ['backgroundEnabled','إظهار خلفية المشهد'],['audioEnabled','تشغيل أصوات العناصر'],
      ['motionEnabled','تحريك خروج العناصر وعودتها'],['labelEnabled','إظهار أسماء العناصر'],['arrowEnabled','إظهار الأسهم نحو العناصر'],
    ].map(([key,label])=><label key={key} style={control}><input type="checkbox" checked={config[key]} onChange={event=>patch({[key]:event.target.checked})}/>{label}</label>)}
    <label style={control}>لون الخلفية عند عدم استخدام صورة
      <input type="color" value={config.backgroundColor.length===4?'#'+[...config.backgroundColor.slice(1)].map(c=>c+c).join(''):config.backgroundColor}
        onChange={event=>patch({backgroundColor:event.target.value})} style={{width:64,height:44,padding:3,border:'1px solid #EDE5D8',borderRadius:8}}/>
    </label>
    <label style={{display:'block',fontSize:14,fontWeight:700,marginTop:10}}>رابط الخلفية بعد فصل العناصر
      <input key={config.backgroundUrl} style={input} defaultValue={config.backgroundUrl} maxLength={2048} dir="ltr" onBlur={event=>patch({backgroundUrl:event.target.value})}/>
    </label>
    {fileField('استبدال خلفية المشهد',null)}
    <div style={{display:'flex',gap:8,alignItems:'center',flexWrap:'wrap',marginTop:14}}>
      <label style={control}>العنصر<select value={selected?.id||''} style={input} onChange={event=>setSelectedId(event.target.value)}>
        {!config.items.length&&<option value="">لا توجد عناصر</option>}
        {config.items.map((item,index)=><option key={item.id} value={item.id}>{item.word||`عنصر ${index+1}`}</option>)}
      </select></label>
      <button type="button" style={button} disabled={config.items.length>=20} onClick={()=>{
        const id=`scene-${crypto.randomUUID()}`;onChange(current=>({...current,items:[...(current.items||[]),{id,enabled:true,word:'',imageUrl:'',audioUrl:'',x:35,y:35,width:30,height:30,zIndex:config.items.length}]}));setSelectedId(id);
      }}>إضافة عنصر</button>
    </div>
    {selected&&<div key={selected.id} style={{marginTop:12}}>
      <label style={{display:'block',fontSize:14,fontWeight:700}}>اسم العنصر
        <input style={input} value={selected.word} maxLength={120} onChange={event=>patchItem(selected.id,{word:event.target.value})}/>
      </label>
      <label style={{display:'block',fontSize:14,fontWeight:700,marginTop:10}}>يتحرك مع العنصر الحامل
        <select style={input} value={selected.parentId} onChange={event=>patchItem(selected.id,{parentId:event.target.value})}>
          <option value="">بلا ارتباط</option>
          {selected.parentId&&!parents.some(item=>item.id===selected.parentId)&&<option value={selected.parentId} disabled>ارتباط غير متاح: {selected.parentId}</option>}
          {parents.map(item=><option key={item.id} value={item.id}>{item.word||item.id}</option>)}
        </select>
      </label>
      <p style={{fontSize:13,lineHeight:1.7,margin:'6px 0'}}>عند إخراج الحامل يظهر هذا العنصر معه، إلا إذا اختير عرض الحامل وحده عند التعريف. يبقى قابلًا للاختيار منفردًا من الصورة.</p>
      {[
        ['enabled','تفعيل هذا العنصر'],['imageEnabled','إظهار صورة هذا العنصر'],['audioEnabled','تشغيل صوته'],
        ['motionEnabled','تحريك هذا العنصر'],['labelEnabled','إظهار اسمه'],['arrowEnabled','إظهار سهمه'],
        ['includeChildrenInSelection','إظهار العناصر التابعة مع الاسم'],
      ].map(([key,label])=><label key={key} style={control}><input type="checkbox" checked={selected[key]} onChange={event=>patchItem(selected.id,{[key]:event.target.checked})}/>{label}</label>)}
      {selected.imageUrl&&<img src={selected.imageUrl} alt={selected.word||'صورة العنصر'} style={{width:'100%',height:150,objectFit:'contain',background:'#fffdf5'}}/>}
      <label style={{display:'block',fontSize:14,fontWeight:700}}>رابط صورة العنصر الشفافة
        <input key={selected.imageUrl} style={input} defaultValue={selected.imageUrl} maxLength={2048} dir="ltr" onBlur={event=>patchItem(selected.id,{imageUrl:event.target.value})}/>
      </label>
      {fileField('استبدال صورة العنصر',selected.id)}
      <AudioClipField audioUrl={selected.audioUrl||null} onChange={url=>patchItem(selected.id,{audioUrl:url||''})}
        upload={(blob,progress)=>uploadAudio(selected.id,blob,progress)}
        texts={{title:'صوت اسم العنصر',has:'للعنصر تسجيل محفوظ',record:'سجّل اسم العنصر',rerecord:'أعد تسجيل الاسم',clipName:'تسجيل اسم العنصر',recordingHint:'اقرأ الاسم بوضوح',added:'رُفع التسجيل؛ احفظ التغييرات.',removeConfirm:'إزالة تسجيل هذا العنصر؟',removed:'أُزيل التسجيل؛ احفظ التغييرات.',footer:'يمكن رفع تسجيل أو تسجيل الاسم بصوتك.'}}/>
      <details style={{marginTop:12}}><summary style={control}>موضع العنصر وترتيب ظهوره</summary>
        <div style={{display:'grid',gridTemplateColumns:'repeat(2,minmax(0,1fr))',gap:10}}>
          {[
            ['x','الموضع الأفقي %',0,100],['y','الموضع العمودي %',0,100],['width','العرض %',1,100],['height','الارتفاع %',1,100],
            ['zIndex','ترتيب الطبقة',0,40],['foregroundZ','ترتيب الجزء الأمامي',0,40],
          ].map(([key,label,min,max])=><label key={key} style={{fontSize:14,fontWeight:700}}>{label}<input key={`${key}-${selected[key]}`} style={input} type="number" min={min} max={max} step="0.1" defaultValue={selected[key]} onBlur={event=>patchItem(selected.id,{[key]:event.target.value})}/></label>)}
        </div>
        <label style={{display:'block',fontSize:14,fontWeight:700,marginTop:12}}>حدود الجزء الأمامي الذي يحجب ما خلفه
          <input key={JSON.stringify(selected.foreground)} style={input} dir="ltr" defaultValue={selected.foreground.map(p=>p.join(',')).join(';')} maxLength={500}
            onBlur={event=>{const raw=event.target.value.trim();if(!raw){patchItem(selected.id,{foreground:[]});return;}
              const points=raw.split(';').map(pair=>pair.split(',').map(v=>Number(v.trim())));
              if(points.length<3||points.length>12||points.some(pair=>pair.length!==2||pair.some(v=>!Number.isFinite(v)||v<0||v>100))){setError('اكتب ثلاث نقاط على الأقل، مثل: 0,30;71,32;100,18;100,100;0,100');return;}
              setError('');patchItem(selected.id,{foreground:points});}}/>
        </label>
      </details>
      <div style={{display:'flex',gap:8,flexWrap:'wrap',marginTop:12}}>
        <button type="button" style={button} onClick={()=>move(-1)}>تقديم في القائمة</button>
        <button type="button" style={button} onClick={()=>move(1)}>تأخير في القائمة</button>
        <button type="button" style={button} onClick={()=>onChange(current=>({...current,items:current.items.filter(item=>item.id!==selected.id)}))}>حذف العنصر</button>
      </div>
    </div>}
    {busy&&<p role="status">جارٍ حفظ الصورة…</p>}{error&&<p role="alert">{error}</p>}
    <p style={{fontSize:14,lineHeight:1.8}}>استخدم صور PNG أو WebP بخلفية شفافة للعناصر. تعطيل أي خيار يحفظ روابطه وإعداداته. تُحفظ هذه الإعدادات مع «حفظ التغييرات».</p>
  </section>;
}
