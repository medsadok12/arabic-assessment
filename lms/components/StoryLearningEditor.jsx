'use client';
import { useState } from 'react';
import AudioClipField from './AudioClipField';
import StoryImageVocabularyEditor from './StoryImageVocabularyEditor';
import StorySceneEditor from './StorySceneEditor';

const control = { display:'flex', alignItems:'center', gap:8, minHeight:44, fontSize:14, fontWeight:700 };
export default function StoryLearningEditor({ learning, onChange, uploadImage, uploadAudio, pageImageUrl, uploadHandImage, uploadImageWordAudio,
  uploadLiftSceneImage, uploadLiftForegroundImage, uploadImageWordImage, uploadSceneImage, uploadSceneAudio }) {
  const [busy, setBusy] = useState(false), [error, setError] = useState('');
  const word = learning.vocabulary;
  const patchWord = patch => onChange(current => ({ ...current, vocabulary:{ ...current.vocabulary, ...patch } }));
  return <section style={{ margin:'18px 0', padding:18, border:'1px solid #EDE5D8', borderRadius:16, background:'#FAF7F2', color:'#1A2B4A' }}>
    <label style={{ ...control, marginBottom:14 }}>خط نص الصفحة
      <select value={learning.readingFont || 'cairo'} onChange={event => {
        const readingFont=event.target.value;onChange(current=>({...current,readingFont}));
      }} style={{ font:'inherit', minHeight:44, border:'1px solid #EDE5D8', borderRadius:10, padding:8 }}>
        <option value="naskh">النسخ — خط بطاقة الكلمة</option>
        <option value="cairo">الخط السابق</option>
      </select>
    </label>
    <h3 style={{ fontSize:18, margin:'0 0 8px' }}>إظهار الصورة وتشغيل الصوت</h3>
    <label style={control}><input type="checkbox" checked={learning.imageEnabled}
      onChange={e => onChange(current => ({ ...current, imageEnabled:e.target.checked }))} />إظهار صورة الصفحة</label>
    <label style={control}><input type="checkbox" checked={learning.audioEnabled}
      onChange={e => onChange(current => ({ ...current, audioEnabled:e.target.checked }))} />تشغيل صوت الصفحة</label>
    <h3 style={{ fontSize:18, margin:'18px 0 8px' }}>الكلمة الجديدة بعد الصفحة</h3>
    <label style={control}><input type="checkbox" checked={word.enabled}
      onChange={e => patchWord({ enabled:e.target.checked })} />إظهار بطاقة الكلمة بعد القراءة</label>
    <label style={{ display:'block', fontSize:14, fontWeight:700 }}>
      الكلمة الجديدة
      <input value={word.word} maxLength={120} onChange={e => patchWord({ word:e.target.value })}
        style={{ display:'block', width:'100%', minHeight:48, border:'1px solid #EDE5D8', borderRadius:10, padding:10, font:'inherit', marginTop:8 }} />
    </label>
    {word.imageUrl && <img src={word.imageUrl} alt={word.word || 'صورة الكلمة'} style={{ width:'100%', height:170, objectFit:'contain', marginTop:12 }} />}
    <label style={{ ...control, flexWrap:'wrap' }}>استبدال صورة الكلمة
      <input type="file" accept="image/png,image/jpeg,image/webp" disabled={busy} onChange={async event => {
        const file=event.target.files?.[0];event.target.value='';if(!file)return;
        setBusy(true);setError('');
        try { await uploadImage(file); } catch(e){setError(e.message || 'تعذّر رفع الصورة');}
        finally {setBusy(false);}
      }} />
    </label>
    {busy && <p role="status">جارٍ حفظ صورة الكلمة…</p>}
    {error && <p role="alert">{error}</p>}
    <label style={control}><input type="checkbox" checked={word.imageEnabled}
      onChange={e => patchWord({ imageEnabled:e.target.checked })} />إظهار صورة الكلمة</label>
    <label style={control}><input type="checkbox" checked={word.audioEnabled}
      onChange={e => patchWord({ audioEnabled:e.target.checked })} />تشغيل صوت الكلمة</label>
    <AudioClipField audioUrl={word.audioUrl || null} onChange={url => patchWord({ audioUrl:url || '' })}
      upload={uploadAudio} texts={{ title:'صوت الكلمة الجديدة', has:'للكلمة تسجيل محفوظ', record:'سجّل الكلمة',
        rerecord:'أعد تسجيل الكلمة', clipName:'تسجيل الكلمة', recordingHint:'اقرأ الكلمة بوضوح',
        added:'رُفع التسجيل؛ اضغط حفظ التغييرات لاعتماده.', removeConfirm:'إزالة تسجيل الكلمة؟',
        removed:'أُزيل تسجيل الكلمة من هذه البطاقة؛ احفظ التغييرات.', footer:'يمكن رفع ملف صوتي أو تسجيل الكلمة بصوتك.' }} />
    <p style={{ fontSize:14, lineHeight:1.8, margin:'10px 0 0' }}>تعطيل أي خيار يحفظ الصورة والتسجيل لإعادة تشغيلهما لاحقًا. تُحفظ تعديلات البطاقة مع «حفظ التغييرات».</p>
    <StoryImageVocabularyEditor value={learning.imageVocabulary} pageImageUrl={pageImageUrl}
      uploadHandImage={uploadHandImage} uploadImageWordAudio={uploadImageWordAudio}
      uploadLiftSceneImage={uploadLiftSceneImage} uploadLiftForegroundImage={uploadLiftForegroundImage} uploadImageWordImage={uploadImageWordImage}
      onChange={update => onChange(current => ({ ...current, imageVocabulary:typeof update === 'function' ? update(current.imageVocabulary || {}) : update }))} />
    <StorySceneEditor value={learning.imageScene} uploadImage={uploadSceneImage} uploadAudio={uploadSceneAudio}
      onChange={update=>onChange(current=>({...current,imageScene:typeof update==='function'?update(current.imageScene||{}):update}))}/>
  </section>;
}
