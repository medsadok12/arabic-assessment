'use client';
import { useState } from 'react';
import AudioClipField from './AudioClipField';
import { MAX_STORY_IMAGE_VOCABULARY_ITEMS, normalizeStoryImageVocabulary } from '../lib/story-learning';

const control = { display:'flex', alignItems:'center', gap:8, minHeight:44, fontSize:14, fontWeight:700 };
const inputStyle = { display:'block', width:'100%', boxSizing:'border-box', minHeight:44, border:'1px solid #EDE5D8', borderRadius:10, padding:8, font:'inherit', marginTop:6 };
const buttonStyle = { minHeight:44, border:'1px solid #EDE5D8', borderRadius:10, padding:'8px 14px', font:'inherit', color:'#1A2B4A', background:'#F4EFE6', cursor:'pointer' };
const makeId = () => `image-word-${globalThis.crypto?.randomUUID?.() || `${Date.now()}-${Math.random().toString(36).slice(2, 8)}`}`;

export default function StoryImageVocabularyEditor({ value, onChange, pageImageUrl, uploadHandImage, uploadImageWordAudio,
  uploadLiftSceneImage, uploadLiftForegroundImage, uploadImageWordImage }) {
  const config = normalizeStoryImageVocabulary(value);
  const [selectedId, setSelectedId] = useState(config.items[0]?.id || '');
  const [busy, setBusy] = useState(false), [error, setError] = useState('');
  const selected = config.items.find(item => item.id === selectedId) || config.items[0];
  const patch = change => onChange(current => ({ ...current, ...change }));
  const patchItem = (id, change) => onChange(current => ({ ...current,
    items:(current.items || []).map(item => item.id === id ? { ...item, ...change } : item),
  }));
  const parentChoices = item => config.items.filter(candidate => {
    const visited = new Set();
    let current = candidate;
    while (current && !visited.has(current.id)) {
      if (current.id === item.id) return false;
      visited.add(current.id);
      current = config.items.find(entry => entry.id === current.liftParentId);
    }
    return true;
  });
  const addWord = () => {
    if (config.items.length >= MAX_STORY_IMAGE_VOCABULARY_ITEMS) return;
    const id = makeId();
    onChange(current => ({ ...current, items:[...(current.items || []), {
      id, enabled:true, word:'', forms:[], audioUrl:'', audioEnabled:true, highlightEnabled:true,
      x:50, y:50, width:16, height:20,
    }] }));
    setSelectedId(id);
  };
  const moveWord = (id, delta) => onChange(current => {
    const items = [...(current.items || [])], from = items.findIndex(item => item.id === id), to = from + delta;
    if (from < 0 || to < 0 || to >= items.length) return current;
    [items[from], items[to]] = [items[to], items[from]];
    return { ...current, items };
  });
  const uploadLiftImage = async (event, upload, save) => {
    const file = event.target.files?.[0]; event.target.value = ''; if (!file) return;
    setBusy(true); setError('');
    try {
      const result = await upload(file);
      const url = typeof result === 'string' ? result : result?.url;
      if (!url) throw new Error('لم تُحفظ الصورة');
      save(url);
    } catch (cause) { setError(cause.message || 'تعذّر حفظ الصورة'); }
    finally { setBusy(false); }
  };
  return <section data-story-image-vocabulary-editor style={{ borderTop:'1px solid #EDE5D8', marginTop:20, paddingTop:18 }}>
    <h3 style={{ fontSize:18, margin:'0 0 8px' }}>كلمات مرتبطة بصورة الصفحة</h3>
    <label style={control}><input type="checkbox" checked={config.enabled} onChange={event => patch({ enabled:event.target.checked })} />تفعيل لمس الكلمات داخل القصة</label>
    <label style={control}><input type="checkbox" checked={config.handEnabled} onChange={event => patch({ handEnabled:event.target.checked })} />إظهار تلميح اليد</label>
    <label style={control}><input type="checkbox" checked={config.highlightEnabled} onChange={event => patch({ highlightEnabled:event.target.checked })} />تحديد العنصر بدائرة داخل الصورة</label>
    <label style={control}><input type="checkbox" checked={config.audioEnabled} onChange={event => patch({ audioEnabled:event.target.checked })} />نطق اسم العنصر عند كل ضغطة</label>
    <fieldset style={{ border:'1px solid #EDE5D8', borderRadius:12, padding:14, margin:'14px 0', minWidth:0 }} data-story-lift-settings>
      <legend style={{ fontWeight:700, padding:'0 6px' }}>عناصر الصورة المنفصلة</legend>
      <label style={control}><input type="checkbox" checked={config.liftEnabled} onChange={event => patch({ liftEnabled:event.target.checked })} />تفعيل العناصر المنفصلة داخل الصورة</label>
      <label style={control}><input type="checkbox" checked={config.liftMotionEnabled} onChange={event => patch({ liftMotionEnabled:event.target.checked })} />تكبير العنصر قليلًا عند اختياره</label>
      <label style={control}><input type="checkbox" checked={config.imageClickEnabled} onChange={event => patch({ imageClickEnabled:event.target.checked })} />السماح بلمس العنصر مباشرة في الصورة</label>
      <label style={control}><input type="checkbox" checked={config.liftLabelEnabled} onChange={event => patch({ liftLabelEnabled:event.target.checked })} />إظهار اسم العنصر عند اختياره</label>
      <label style={control}><input type="checkbox" checked={config.liftArrowEnabled} onChange={event => patch({ liftArrowEnabled:event.target.checked })} />إظهار سهم من الاسم إلى العنصر</label>
      <label style={{ display:'block', fontSize:14, fontWeight:700, marginTop:10 }}>خلفية المشهد دون العناصر المتحركة
        <input key={`lift-scene-${config.liftSceneUrl}`} defaultValue={config.liftSceneUrl} maxLength={2048}
          onBlur={event => patch({ liftSceneUrl:event.target.value })} style={inputStyle} />
      </label>
      {uploadLiftSceneImage && <label style={{ ...control, flexWrap:'wrap' }}>استبدال خلفية المشهد المنفصل
        <input type="file" accept="image/png,image/jpeg,image/webp" disabled={busy}
          onChange={event => uploadLiftImage(event, uploadLiftSceneImage, url => patch({ liftSceneUrl:url }))} />
      </label>}
      {config.liftSceneUrl && <img src={config.liftSceneUrl} alt="خلفية المشهد دون العناصر المنفصلة" style={{ display:'block', width:'100%', maxHeight:180, objectFit:'contain', margin:'10px auto' }} />}
      <label style={control}><input type="checkbox" checked={config.liftForegroundEnabled} onChange={event => patch({ liftForegroundEnabled:event.target.checked })} />إظهار العناصر الثابتة أمام المشهد</label>
      <label style={{ display:'block', fontSize:14, fontWeight:700, marginTop:10 }}>صورة العناصر الثابتة أمام المشهد
        <input key={`lift-foreground-${config.liftForegroundUrl}`} defaultValue={config.liftForegroundUrl} maxLength={2048}
          onBlur={event => patch({ liftForegroundUrl:event.target.value })} style={inputStyle} />
      </label>
      {uploadLiftForegroundImage && <label style={{ ...control, flexWrap:'wrap' }}>استبدال صورة العناصر الثابتة
        <input type="file" accept="image/png,image/webp" disabled={busy}
          onChange={event => uploadLiftImage(event, uploadLiftForegroundImage, url => patch({ liftForegroundUrl:url }))} />
      </label>}
      <label style={{ display:'block', fontSize:14, fontWeight:700, marginTop:10 }}>ترتيب طبقة العناصر الثابتة
        <input key={`lift-foreground-z-${config.liftForegroundZ}`} type="number" min={0} max={100} step={1} defaultValue={config.liftForegroundZ}
          onBlur={event => patch({ liftForegroundZ:event.target.value })} style={inputStyle} />
      </label>
      {config.liftForegroundUrl && <img src={config.liftForegroundUrl} alt="العناصر الثابتة أمام المشهد" style={{ display:'block', width:'100%', maxHeight:180, objectFit:'contain', margin:'10px auto' }} />}
      <p style={{ fontSize:14, lineHeight:1.8, margin:'6px 0 0' }}>تحافظ هذه الصورة على ظهور العناصر الأمامية في مكانها. عند تعطيلها تعود صورة الصفحة الأصلية، وتبقى الصور المحفوظة لإعادة تشغيلها.</p>
      <p style={{ fontSize:14, lineHeight:1.8, margin:'6px 0 0' }}>تُرفع خلفية خالية من العناصر المنفصلة، ولكل عنصر صورة شفافة بحجم المشهد نفسه وفي موضعه الأصلي. يجب ألا تحتوي صورة القطة مثلًا على الكرة. صورة الصفحة الأصلية تبقى محفوظة.</p>
    </fieldset>
    <label style={{ display:'block', fontSize:14, fontWeight:700, marginTop:10 }}>صورة اليد
      <input key={`hand-${config.handImageUrl}`} defaultValue={config.handImageUrl} maxLength={2048} onBlur={event => patch({ handImageUrl:event.target.value })} style={inputStyle} />
    </label>
    {config.handImageUrl && <img src={config.handImageUrl} alt="اليد المستخدمة في التلميح" style={{ display:'block', width:72, height:80, objectFit:'contain', margin:'10px auto' }} />}
    {uploadHandImage && <label style={{ ...control, flexWrap:'wrap' }}>استبدال صورة اليد
      <input type="file" accept="image/png,image/jpeg,image/webp" disabled={busy} onChange={async event => {
        const file = event.target.files?.[0]; event.target.value = ''; if (!file) return;
        setBusy(true); setError('');
        try {
          const result = await uploadHandImage(file);
          const url = typeof result === 'string' ? result : result?.url;
          if (!url) throw new Error('لم يُحفظ ملف اليد');
          patch({ handImageUrl:url });
        } catch (cause) { setError(cause.message || 'تعذّر حفظ صورة اليد'); }
        finally { setBusy(false); }
      }} />
    </label>}
    {busy && <p role="status">جارٍ حفظ الصورة…</p>}
    {error && <p role="alert">{error}</p>}
    {pageImageUrl && selected && <div style={{ margin:'16px 0' }}>
      <label style={control}>تحديد موضع الكلمة في الصورة
        <select value={selected.id} onChange={event => setSelectedId(event.target.value)} style={{ ...inputStyle, width:'auto', marginTop:0, maxWidth:'100%' }}>
          {config.items.map((item, index) => <option key={item.id} value={item.id}>{item.word || `كلمة ${index + 1}`}</option>)}
        </select>
      </label>
      <div style={{ position:'relative', maxWidth:540, margin:'8px auto', lineHeight:0 }}>
        <img src={pageImageUrl} alt="صورة الصفحة لتحديد مواضع الكلمات" style={{ display:'block', width:'100%', height:'auto', borderRadius:12 }} />
        {config.items.map(item => <span key={item.id} aria-hidden="true" style={{
          position:'absolute', left:`${item.x}%`, top:`${item.y}%`, width:`${item.width}%`, height:`${item.height}%`,
          transform:'translate(-50%,-50%)', border:`${item.id === selected.id ? 3 : 1}px solid ${item.id === selected.id ? '#E8B84B' : '#1A2B4A'}`,
          borderRadius:'50%', boxSizing:'border-box', pointerEvents:'none', opacity:item.enabled ? 1 : .4,
        }} />)}
        <button type="button" aria-label={`تحديد موضع ${selected.word || 'الكلمة المختارة'} في صورة الصفحة`} style={{
          position:'absolute', inset:0, width:'100%', height:'100%', padding:0, border:0, borderRadius:12, background:'transparent', cursor:'crosshair',
        }} onClick={event => {
          if (!event.detail) return;
          const box = event.currentTarget.getBoundingClientRect();
          if (box.width <= 0 || box.height <= 0) return;
          patchItem(selected.id, { x:Math.max(0, Math.min(100, (event.clientX - box.left) / box.width * 100)),
            y:Math.max(0, Math.min(100, (event.clientY - box.top) / box.height * 100)) });
        }} />
      </div>
      <p style={{ fontSize:14, lineHeight:1.8, margin:0 }}>اختر الكلمة ثم المس عنصرها داخل الصورة. يمكنك ضبط حجم الدائرة ومكانها بالأرقام أيضًا.</p>
    </div>}
    {config.items.map((item, index) => <fieldset key={item.id} data-story-image-word-editor={item.id} style={{ border:'1px solid #EDE5D8', borderRadius:12, padding:14, margin:'14px 0', minWidth:0 }}>
      <legend style={{ fontWeight:700, padding:'0 6px' }}>{item.word || `كلمة ${index + 1}`}</legend>
      <label style={control}><input type="checkbox" checked={item.enabled} onChange={event => patchItem(item.id, { enabled:event.target.checked })} />تفعيل هذه الكلمة</label>
      <label style={{ display:'block', fontSize:14, fontWeight:700 }}>اسم العنصر المنطوق
        <input value={item.word} maxLength={120} onChange={event => patchItem(item.id, { word:event.target.value })} style={inputStyle} />
      </label>
      <label style={{ display:'block', fontSize:14, fontWeight:700, marginTop:10 }}>أشكال الكلمة في نص القصة
        <input key={`${item.id}-${item.forms.join('|')}`} defaultValue={item.forms.join('، ')} maxLength={1500}
          onBlur={event => patchItem(item.id, { forms:event.target.value.split(/[,،\n]+/).map(form => form.trim()).filter(Boolean) })} style={inputStyle} />
      </label>
      <p style={{ fontSize:13, lineHeight:1.8, margin:'6px 0 12px' }}>مثل: الكرة، كرته، كرتك. افصل بينها بفاصلة.</p>
      <div style={{ display:'grid', gridTemplateColumns:'repeat(auto-fit,minmax(125px,1fr))', gap:10 }}>
        {[['x','الموضع الأفقي (%)'], ['y','الموضع العمودي (%)'], ['width','عرض الدائرة (%)'], ['height','ارتفاع الدائرة (%)']].map(([name,label]) => <label key={name} style={{ fontSize:14, fontWeight:700 }}>{label}
          <input key={`${item.id}-${name}-${item[name]}`} type="number" min={name === 'width' || name === 'height' ? 1 : 0} max={100} step="0.1" defaultValue={item[name]}
            onBlur={event => patchItem(item.id, { [name]:event.target.value })} style={inputStyle} />
        </label>)}
      </div>
      <label style={control}><input type="checkbox" checked={item.highlightEnabled} onChange={event => patchItem(item.id, { highlightEnabled:event.target.checked })} />إظهار دائرة هذه الكلمة</label>
      {item.hitRegions?.length > 0 && <div data-story-image-region-settings={item.id}>
        <label style={control}><input type="checkbox" checked={item.hitRegionsEnabled} onChange={event => patchItem(item.id, { hitRegionsEnabled:event.target.checked })} />تفعيل لمس كامل شكل العنصر</label>
        <label style={control}><input type="checkbox" checked={item.recognitionOnly} onChange={event => patchItem(item.id, { recognitionOnly:event.target.checked })} />التعرّف في مكان العنصر</label>
        <p style={{ fontSize:13, lineHeight:1.8, margin:'6px 0 10px' }}>منطقة لمس محفوظة تتبع شكل العنصر. التعرّف في مكانه يُبقي الرسم ثابتًا عند سماع اسمه، مع حفظ صورة التكبير وإعداداتها.</p>
      </div>}
      <label style={control}><input type="checkbox" checked={item.liftEnabled} onChange={event => patchItem(item.id, { liftEnabled:event.target.checked })} />تكبير هذا العنصر عند اختياره</label>
      <label style={control}><input type="checkbox" checked={item.liftFitToTarget} onChange={event => patchItem(item.id, { liftFitToTarget:event.target.checked })} />محاذاة القصاصة مع موضع العنصر وحجمه</label>
      <label style={control}><input type="checkbox" checked={item.liftOutlineEnabled} onChange={event => patchItem(item.id, { liftOutlineEnabled:event.target.checked })} />إبراز حدود رسم العنصر كاملًا</label>
      <label style={{ display:'block', fontSize:14, fontWeight:700 }}>لون حدود رسم العنصر
        <input type="color" value={item.liftOutlineColor}
          onChange={event => patchItem(item.id, { liftOutlineColor:event.target.value })}
          onBlur={event => patchItem(item.id, { liftOutlineColor:event.target.value })}
          style={{ ...inputStyle, maxWidth:120, padding:4 }} />
      </label>
      <div style={{ display:'grid', gridTemplateColumns:'repeat(auto-fit,minmax(150px,1fr))', gap:10, marginTop:10 }}>
        {[['liftArrowAnchorX','نهاية السهم أفقيًا (%)'],['liftArrowAnchorY','نهاية السهم عموديًا (%)']].map(([name,label]) => <label key={name} style={{ fontSize:14, fontWeight:700 }}>{label}
          <input key={`${item.id}-${name}-${item[name]}`} type="number" min={0} max={100} step="0.00001" placeholder="تلقائي" defaultValue={item[name] ?? ''}
            onBlur={event => patchItem(item.id, { [name]:event.target.value })} style={inputStyle} />
        </label>)}
      </div>
      <p style={{ fontSize:13, lineHeight:1.8, margin:'6px 0 10px' }}>تتبع الحدود شكل العنصر نفسه. حدّد نهاية السهم داخل الشيء المقصود، أو اترك الموضعين فارغين للاختيار التلقائي.</p>
      <label style={{ display:'block', fontSize:14, fontWeight:700 }}>صورة شفافة لهذا العنصر وحده
        <input key={`lift-image-${item.id}-${item.liftImageUrl}`} defaultValue={item.liftImageUrl} maxLength={2048}
          onBlur={event => patchItem(item.id, { liftImageUrl:event.target.value })} style={inputStyle} />
      </label>
      {uploadImageWordImage && <label style={{ ...control, flexWrap:'wrap' }}>استبدال صورة العنصر المنفصل
        <input type="file" accept="image/png,image/webp" disabled={busy}
          onChange={event => uploadLiftImage(event, file => uploadImageWordImage(item.id, file), url => patchItem(item.id, { liftImageUrl:url }))} />
      </label>}
      {item.liftImageUrl && <img src={item.liftImageUrl} alt={`الصورة المنفصلة: ${item.word || 'العنصر'}`} style={{ display:'block', width:'100%', maxHeight:160, objectFit:'contain', margin:'10px auto' }} />}
      <label style={{ display:'block', fontSize:14, fontWeight:700, marginTop:10 }}>يتحرك مع العنصر
        <select value={item.liftParentId} onChange={event => patchItem(item.id, { liftParentId:event.target.value })} style={inputStyle}>
          <option value="">عنصر مستقل</option>
          {parentChoices(item).map(parent => <option key={parent.id} value={parent.id}>{parent.word || parent.id}</option>)}
        </select>
      </label>
      <p style={{ fontSize:13, lineHeight:1.8, margin:'6px 0 0' }}>مثل: تتحرك رِجل القطة معها عند اختيار القطة، ويمكن اختيار الرِجل وحدها أيضًا.</p>
      <div style={{ display:'grid', gridTemplateColumns:'repeat(auto-fit,minmax(150px,1fr))', gap:10, marginTop:10 }}>
        <label style={{ fontSize:14, fontWeight:700 }}>ترتيب طبقة العنصر
          <input key={`${item.id}-liftZ-${item.liftZ}`} type="number" min={0} max={100} step={1} defaultValue={item.liftZ}
            onBlur={event => patchItem(item.id, { liftZ:event.target.value })} style={inputStyle} />
        </label>
        <label style={{ fontSize:14, fontWeight:700 }}>تكبير العنصر (×)
          <input key={`${item.id}-liftScale-${item.liftScale}`} type="number" min={1.02} max={1.15} step={0.005} defaultValue={item.liftScale}
            onBlur={event => patchItem(item.id, { liftScale:event.target.value })} style={inputStyle} />
        </label>
      </div>
      <div style={{ display:'grid', gridTemplateColumns:'repeat(auto-fit,minmax(150px,1fr))', gap:10, marginTop:10 }}>
        {[['liftOriginX','مركز التكبير الأفقي (%)'], ['liftOriginY','مركز التكبير العمودي (%)']].map(([name,label]) => <label key={name} style={{ fontSize:14, fontWeight:700 }}>{label}
          <input key={`${item.id}-${name}-${item[name]}`} type="number" min={0} max={100} step="0.1" defaultValue={item[name]}
            onBlur={event => patchItem(item.id, { [name]:event.target.value })} style={inputStyle} />
        </label>)}
      </div>
      <label style={control}><input type="checkbox" checked={item.audioEnabled} onChange={event => patchItem(item.id, { audioEnabled:event.target.checked })} />تشغيل تسجيل هذه الكلمة</label>
      <label style={{ display:'block', fontSize:14, fontWeight:700 }}>رابط تسجيل الكلمة
        <input key={`audio-${item.id}-${item.audioUrl}`} defaultValue={item.audioUrl} maxLength={2048} onBlur={event => patchItem(item.id, { audioUrl:event.target.value })} style={inputStyle} />
      </label>
      {uploadImageWordAudio && <AudioClipField audioUrl={item.audioUrl || null}
        onChange={url => patchItem(item.id, { audioUrl:url || '' })}
        upload={(blob, onProgress) => uploadImageWordAudio(item.id, blob, onProgress)}
        texts={{ title:`تسجيل ${item.word || 'اسم العنصر'}`, has:'للكلمة تسجيل محفوظ', record:'سجّل اسم العنصر', rerecord:'أعد تسجيل اسم العنصر',
          clipName:'تسجيل اسم العنصر', recordingHint:'اقرأ اسم العنصر بوضوح', added:'رُفع التسجيل؛ احفظ تغييرات القصة لاعتماده.',
          removeConfirm:'إزالة تسجيل هذه الكلمة؟', removed:'أُزيل التسجيل من الكلمة؛ احفظ التغييرات.', footer:'يمكنك رفع ملف صوتي أو التسجيل بصوتك.' }} />}
      <div style={{ display:'flex', gap:8, flexWrap:'wrap', marginTop:10 }}>
        {pageImageUrl && <button type="button" onClick={() => setSelectedId(item.id)} style={buttonStyle}>تحديد موضع هذه الكلمة</button>}
        <button type="button" disabled={index === 0} onClick={() => moveWord(item.id, -1)} style={buttonStyle}>تقديم الكلمة</button>
        <button type="button" disabled={index === config.items.length - 1} onClick={() => moveWord(item.id, 1)} style={buttonStyle}>تأخير الكلمة</button>
        <button type="button" onClick={() => onChange(current => ({ ...current, items:(current.items || []).filter(entry => entry.id !== item.id) }))} style={buttonStyle}>حذف الكلمة من هذه الصفحة</button>
      </div>
    </fieldset>)}
    <button type="button" disabled={config.items.length >= MAX_STORY_IMAGE_VOCABULARY_ITEMS} onClick={addWord} style={{ ...buttonStyle, background:'#E8B84B', marginTop:6 }}>إضافة كلمة مرتبطة بالصورة</button>
    <p style={{ fontSize:14, lineHeight:1.8, margin:'10px 0 0' }}>التعطيل يحفظ الكلمات والتسجيلات والمواضع لاستخدامها مجددًا. تُحفظ هذه الإعدادات مع «حفظ التغييرات».</p>
  </section>;
}
