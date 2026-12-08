'use client';

export default function ListeningFields({item,change,upload,uploading}){
 const english=item.prompt_language==='en';
 return <>
  <label>نوع السؤال<select value={item.prompt_language||'ar'} onChange={e=>change('prompt_language',e.target.value)}>
   <option value="ar">صورة أو استماع بالعربية ← ترتيب بالعربية</option>
   <option value="en">استماع بالإنجليزية ← ترتيب بالعربية</option>
  </select></label>
  <label className="sbe-check"><input type="checkbox" checked={item.prompt_audio_enabled!==false} onChange={e=>change('prompt_audio_enabled',e.target.checked)}/>تشغيل تسجيل السؤال</label>
  {english&&<>
   <label>الجملة الإنجليزية المقابلة<input lang="en" dir="ltr" value={item.english_text||''} maxLength={300} placeholder="I play in the garden." onChange={e=>change('english_text',e.target.value)}/></label>
   <label>تسجيل السؤال بالإنجليزية<input type="file" accept="audio/*" disabled={uploading} onChange={e=>{upload(e.target.files?.[0],'audio',url=>change('english_audio_url',url));e.target.value=''}}/>
    {item.english_audio_url&&<><audio src={item.english_audio_url} controls onPlay={e=>document.querySelectorAll('.sbe-wrap audio').forEach(a=>{if(a!==e.currentTarget)a.pause()})}/><button type="button" onClick={()=>change('english_audio_url','')}>مسح التسجيل الإنجليزي</button></>}
    <span className="sbe-muted">يسمع الطالب الإنجليزية ويختار الكلمات العربية. تعطيل التسجيل يحفظ الملف ويعرض النص الإنجليزي.</span>
   </label>
   <label className="sbe-check"><input type="checkbox" checked={item.show_english_text===true} onChange={e=>change('show_english_text',e.target.checked)}/>إظهار النص الإنجليزي أثناء السؤال</label>
   <label className="sbe-check"><input type="checkbox" checked={item.answer_audio_enabled!==false} onChange={e=>change('answer_audio_enabled',e.target.checked)}/>قراءة التسجيل العربي بعد الإجابة الصحيحة</label>
  </>}
 </>;
}
