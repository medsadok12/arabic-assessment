'use client';

import { useState, useRef, Fragment } from 'react';
import { keepRowInPlace, returnRow, revealBelow, flashRow } from '../../../../lib/edit-scroll';
import AudioUploadButton from '../../../../components/AudioUploadButton';
import AudioPreview from '../../../../components/AudioPreview';
import { OPTIONS_COUNT_CHOICES, LEN_NO_LIMIT, normalizeLcSettings } from '../../../../lib/letter-catcher';
import { sortLcCategories, sortLcCategoryWords } from '../../../../lib/letter-catcher-categories';
import { prepareLetterCatcherImageUpload } from '../../../../lib/letter-catcher-image-upload';
import { childFetch } from '../../../../lib/child-fetch';
import { displayNumber } from '../../../../lib/display-number';

/* ── category styles; topic choices come from the actual word bank ── */

const CAT_META = {
  'الحيوانات': { emoji:'🦁', grad:'linear-gradient(135deg,#f59e0b,#f97316)' },
  'الفواكه':   { emoji:'🍎', grad:'linear-gradient(135deg,#ef4444,#fb923c)' },
  'الغلال':    { emoji:'🍇', grad:'linear-gradient(135deg,#8b5cf6,#a855f7)' },
  'الخضروات':  { emoji:'🥦', grad:'linear-gradient(135deg,#10b981,#34d399)' },
  'الأشكال':   { emoji:'🔷', grad:'linear-gradient(135deg,#3b82f6,#60a5fa)' },
  'الأسرة':    { emoji:'👨‍👩‍👧‍👦', grad:'linear-gradient(135deg,#ec4899,#f472b6)' },
  'الألوان':   { emoji:'🎨', grad:'linear-gradient(135deg,#eab308,#f59e0b)' },
  'المدرسة':   { emoji:'📚', grad:'linear-gradient(135deg,#06b6d4,#0ea5e9)' },
  'الطقس':     { emoji:'⛅', grad:'linear-gradient(135deg,#818cf8,#60a5fa)' },
  'الأرقام':   { emoji:'🔢', grad:'linear-gradient(135deg,#84cc16,#10b981)' },
  'الأعداد':   { emoji:'🔢', grad:'linear-gradient(135deg,#84cc16,#10b981)' },
  'الجوّ والفصول': { emoji:'⛅', grad:'linear-gradient(135deg,#818cf8,#60a5fa)' },
  'المزرعة': { emoji:'🌾', grad:'linear-gradient(135deg,#84cc16,#10b981)' },
  'المهن': { emoji:'🧑‍🔧', grad:'linear-gradient(135deg,#f59e0b,#f97316)' },
  'الرياضة والألعاب': { emoji:'⚽', grad:'linear-gradient(135deg,#7c3aed,#8b5cf6)' },
  'الملابس والزينة': { emoji:'👕', grad:'linear-gradient(135deg,#ec4899,#f43f5e)' },
  'أماكن من حولنا': { emoji:'🏙️', grad:'linear-gradient(135deg,#3b82f6,#06b6d4)' },
  'بلدان ومدن': { emoji:'🌍', grad:'linear-gradient(135deg,#3b82f6,#06b6d4)' },
  'الطبيعة': { emoji:'🏞️', grad:'linear-gradient(135deg,#10b981,#84cc16)' },
};
const FALLBACK_CAT_STYLES = [
  { emoji:'🌟', grad:'linear-gradient(135deg,#f59e0b,#f97316)' },
  { emoji:'🎯', grad:'linear-gradient(135deg,#7c3aed,#8b5cf6)' },
  { emoji:'🚀', grad:'linear-gradient(135deg,#3b82f6,#06b6d4)' },
  { emoji:'🌈', grad:'linear-gradient(135deg,#10b981,#84cc16)' },
  { emoji:'🎪', grad:'linear-gradient(135deg,#ec4899,#f43f5e)' },
];
function getCatStyle(cat, idx) {
  return CAT_META[cat] || FALLBACK_CAT_STYLES[idx % FALLBACK_CAT_STYLES.length];
}

function speak(text) {
  if (typeof window === 'undefined' || !('speechSynthesis' in window)) return;
  window.speechSynthesis.cancel();
  const u = new SpeechSynthesisUtterance(text);
  u.lang = 'ar-SA'; u.rate = 0.82;
  function go() {
    window.speechSynthesis.cancel();
    const voices = window.speechSynthesis.getVoices();
    const ar = voices.find(v => v.lang.startsWith('ar'));
    if (ar) u.voice = ar;
    window.speechSynthesis.speak(u);
  }
  if (window.speechSynthesis.getVoices().length > 0) go();
  else { window.speechSynthesis.addEventListener('voiceschanged', go, { once: true }); setTimeout(go, 500); }
}


async function uploadWordImage(file) {
  const { blob, fileName } = await prepareLetterCatcherImageUpload(file);
  const fd = new FormData();
  fd.append('file', blob, fileName);
  const res  = await fetch('/api/games/letter-catcher/upload', { method: 'POST', body: fd });
  const json = await res.json();
  if (!res.ok) throw new Error(json.error || 'فشل رفع الصورة');
  return json.url;
}

/* ── styles used only in this panel ── */
const P = {
  input: {
    width: '100%', border: '1.5px solid #e5e7eb', borderRadius: 10,
    padding: '9px 12px', fontSize: '1rem', fontFamily:'inherit',
    boxSizing: 'border-box', outline: 'none',
  },
  addBtn: {
    marginTop: 12, width: '100%', background: 'linear-gradient(135deg,#5b4fc4,#7c3aed)',
    color: '#fff', border: 'none', borderRadius: 10, padding: '11px 0',
    fontSize: '.9rem', fontWeight: 700, fontFamily:'inherit',
  },
  btnGold: {
    background: 'linear-gradient(135deg, #f59e0b, #f97316)', color: '#fff', border: 'none',
    borderRadius: 14, padding: '14px 0', fontSize: '1.1rem', fontWeight: 700,
    cursor: 'pointer', fontFamily:'inherit', width: '100%',
    boxShadow: '0 4px 16px rgba(245,158,11,0.4)',
  },
  overlay: {
    position: 'fixed', inset: 0, background: 'rgba(0,0,0,0.5)',
    display: 'flex', alignItems: 'center', justifyContent: 'center', zIndex: 999, padding: 20,
  },
  card: {
    background: '#fff', borderRadius: 20, padding: '24px 20px', width: '100%', maxWidth: 520,
    boxSizing: 'border-box', display: 'flex', flexDirection: 'column', gap: 0,
    boxShadow: '0 16px 48px rgba(0,0,0,0.3)', maxHeight: '90vh', overflowY: 'auto',
    fontFamily:'inherit',
  },
  label: {
    display: 'flex', flexDirection: 'column', gap: 6, fontSize: '0.95rem', fontWeight: 600,
    color: '#374151', textAlign: 'right', marginBottom: 16,
  },
  select: {
    padding: '10px 14px', borderRadius: 10, border: '2px solid #e5e7eb',
    fontSize: '1rem', fontFamily:'inherit', direction: 'rtl',
    color: '#1a1a2e', cursor: 'pointer',
  },
};

/* ════════════════════════ WordManager ════════════════════════ */
function WordManager({ dbWords, onRefresh, catMeta, onCatMetaRefresh }) {
  const [word,      setWord]      = useState('');
  const [missing,   setMissing]   = useState('');
  const [audioUrl,  setAudioUrl]  = useState(null);
  const [recording, setRecording] = useState(false);
  const [recSecs,   setRecSecs]   = useState(0);
  const [saving,    setSaving]    = useState(false);
  const [deleting,  setDeleting]  = useState(null);
  const [msg,       setMsg]       = useState(null);
  const [category,  setCategory]  = useState('');
  const [imgFile,   setImgFile]   = useState(null);
  const [imgPrev,   setImgPrev]   = useState(null);
  // وضع التعديل: عند تفعيله، existingImageUrl يحمل رابط صورة الكلمة الحالي
  // (يبقى محفوظاً كما هو إن لم يختر المعلم صورة جديدة)، وaudioUrl يُعبَّأ
  // برابط التسجيل الحالي (يُستبدَل فقط إذا أعاد المعلم التسجيل فعلياً).
  const [editingWordId,    setEditingWordId]    = useState(null);
  const [existingImageUrl, setExistingImageUrl] = useState(null);
  const fileRef   = useRef();
  const formRef   = useRef(null);
  const catImgRef = useRef();
  const mediaRef  = useRef(null);
  const chunksRef = useRef([]);
  const timerRef  = useRef(null);

  /* inline category icon editor */
  const [editingCat,  setEditingCat]  = useState(null);
  const [catEmojiVal, setCatEmojiVal] = useState('');
  const [catImgVal,   setCatImgVal]   = useState(null);
  const [catSaving,   setCatSaving]   = useState(false);
  const [catMsg,      setCatMsg]      = useState(null);
  const [catUploading, setCatUploading] = useState(false);

  const openCatEdit = (cat, idx) => {
    setEditingCat(cat);
    setCatEmojiVal(catMeta?.[cat]?.emoji ?? getCatStyle(cat, idx).emoji);
    setCatImgVal(catMeta?.[cat]?.image_url ?? null);
    setCatMsg(null);
  };

  const saveCatMeta = async () => {
    setCatSaving(true); setCatMsg(null);
    try {
      const res = await fetch('/api/games/letter-catcher/categories', {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ name: editingCat, emoji: catImgVal ? null : catEmojiVal, image_url: catImgVal || null }),
      });
      if (!res.ok) throw new Error();
      setCatMsg({ ok: true, text: '✅ تم الحفظ' });
      onCatMetaRefresh?.();
      setTimeout(() => setEditingCat(null), 800);
    } catch { setCatMsg({ ok: false, text: '❌ فشل الحفظ' }); }
    setCatSaving(false);
  };

  const resetCatMeta = async () => {
    setCatSaving(true); setCatMsg(null);
    try {
      await fetch(`/api/games/letter-catcher/categories?name=${encodeURIComponent(editingCat)}`, { method: 'DELETE' });
      setCatMsg({ ok: true, text: '↩️ أُعيد للافتراضي' });
      onCatMetaRefresh?.();
      setTimeout(() => setEditingCat(null), 800);
    } catch { setCatMsg({ ok: false, text: '❌ فشل' }); }
    setCatSaving(false);
  };

  const handleImg = (e) => {
    const f = e.target.files?.[0]; if (!f) return;
    setImgFile(f); setImgPrev(URL.createObjectURL(f));
  };

  const startRecording = async () => {
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      chunksRef.current = [];
      const mr = new MediaRecorder(stream);
      mr.ondataavailable = e => { if (e.data.size > 0) chunksRef.current.push(e.data); };
      mr.onstop = () => {
        const blob = new Blob(chunksRef.current, { type: mr.mimeType || 'audio/webm' });
        const reader = new FileReader();
        reader.onload = () => setAudioUrl(reader.result);
        reader.readAsDataURL(blob);
        stream.getTracks().forEach(t => t.stop());
      };
      mediaRef.current = mr; mr.start();
      setRecording(true); setRecSecs(0);
      timerRef.current = setInterval(() => setRecSecs(s => s + 1), 1000);
    } catch { alert('تعذّر الوصول إلى الميكروفون — تأكد من منح الإذن'); }
  };

  const stopRecording = () => {
    clearInterval(timerRef.current);
    mediaRef.current?.stop();
    setRecording(false);
  };

  // الانتقال لكلمة أخرى أثناء التسجيل: يُلغى التسجيل كي لا يُلصق صوته بالكلمة الجديدة
  const discardRecording = () => {
    const mr = mediaRef.current;
    if (mr) mr.onstop = () => mr.stream.getTracks().forEach(t => t.stop());
    stopRecording();
  };

  const resetForm = () => {
    setWord(''); setMissing(''); setCategory('');
    setImgFile(null); setImgPrev(null); setAudioUrl(null);
    setEditingWordId(null); setExistingImageUrl(null);
    if (fileRef.current) fileRef.current.value = '';
  };

  /* ✏️ ← نموذج التعديل يُفتح تحت صف الكلمة نفسها، والصف لا يتحرك من مكانه (طلب الأستاذ محمد) */
  const startEditWord = (w) => {
    if (recording) discardRecording();
    const restore = keepRowInPlace(editingWordId === w.id ? null : w.id);
    setWord(w.word);
    setMissing(w.missing_letter);
    setCategory(w.category || '');
    setAudioUrl(w.audio_url || null);
    setExistingImageUrl(w.image_url || null);
    setImgFile(null);
    setImgPrev(w.image_url || null);
    setEditingWordId(w.id);
    setMsg(null);
    restore(() => revealBelow(formRef.current));
  };

  const cancelEdit = () => {
    if (recording) discardRecording();
    const restore = returnRow(editingWordId);
    resetForm(); setMsg(null);
    restore();
  };

  const handleAdd = async () => {
    if (!word.trim() || !missing.trim()) { setMsg({ ok: false, text: 'اكتب الكلمة والحرف الناقص أولاً' }); return; }
    if (!word.includes('_')) { setMsg({ ok: false, text: 'ضع رمز _ في مكان الحرف الناقص\nمثال: مَد_رَسة' }); return; }
    setSaving(true); setMsg(null);
    try {
      // إن اختار المعلم صورة جديدة تُرفَع وتحلّ محل القديمة، وإلا تبقى صورة
      // الكلمة الحالية كما هي (existingImageUrl لا تُملأ إلا في وضع التعديل).
      let image_url = existingImageUrl;
      if (imgFile) {
        setMsg({ ok: true, text: '⏳ جارٍ رفع الصورة...' });
        image_url = await uploadWordImage(imgFile);
      }
      const isEditing = !!editingWordId;
      const res = await fetch('/api/games/letter-catcher', {
        method: isEditing ? 'PUT' : 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          ...(isEditing ? { id: editingWordId } : {}),
          word: word.trim(), missing_letter: missing.trim(), image_url,
          audio_url: audioUrl || null,
          topic: category.trim() || null, category: category.trim() || null,
        }),
      });
      const json = await res.json();
      if (!res.ok) throw new Error(json.error || (isEditing ? 'فشل التحديث' : 'فشل الحفظ'));
      setMsg({ ok: true, text: isEditing
        ? `✅ حُدِّثت "${word.trim().replace('_', missing.trim())}" بنجاح`
        : `✅ أُضيفت "${word.trim().replace('_', missing.trim())}" بنجاح` });
      const savedId = editingWordId;
      // بعد حفظ التعديل يُغلق النموذج ويبقى المعلم في مكانه أمام الكلمة نفسها مع وميض أخضر
      const restore = isEditing ? returnRow(savedId) : null;
      resetForm();
      if (isEditing) setMsg(null);
      await onRefresh();
      restore?.(() => flashRow(savedId));
    } catch (e) { setMsg({ ok: false, text: `❌ ${e.message}` }); }
    setSaving(false);
  };

  const handleDelete = async (id, w) => {
    if (!confirm(`حذف كلمة "${w}"؟`)) return;
    setDeleting(id);
    try {
      const res = await fetch(`/api/games/letter-catcher?id=${id}`, { method: 'DELETE' });
      if (!res.ok) throw new Error();
      if (id === editingWordId) { resetForm(); setMsg(null); } // الكلمة المحذوفة كانت قيد التعديل
      onRefresh();
    } catch { alert('فشل الحذف'); }
    setDeleting(null);
  };

  /* نموذج الإضافة/التعديل: في أعلى القائمة للإضافة، وتحت صف الكلمة نفسها عند تعديلها */
  const formEl = (
      <div ref={formRef} style={{ background: editingWordId ? '#fffbeb' : '#f5f3ff', borderRadius:14, padding:16, marginBottom: editingWordId ? 6 : 18, marginTop: editingWordId ? 4 : 0, border: `1.5px dashed ${editingWordId ? '#f59e0b' : '#7c3aed'}`, scrollMarginTop:12 }}>
        <div style={{ display:'flex', alignItems:'center', justifyContent:'space-between', marginBottom:12 }}>
          <div style={{ fontWeight:800, color: editingWordId ? '#d97706' : '#7c3aed', fontSize:'.92rem' }}>
            {editingWordId ? '✏️ تعديل كلمة' : '➕ إضافة كلمة جديدة'}
          </div>
          {editingWordId && (
            <button type="button" onClick={cancelEdit}
              style={{ background:'#fef2f2', border:'none', borderRadius:6, padding:'3px 9px', cursor:'pointer', fontSize:'.75rem', fontWeight:700, color:'#ef4444' }}>
              ✕ إلغاء التعديل
            </button>
          )}
        </div>

        <input value={word} onChange={e => setWord(e.target.value)}
          placeholder="مثال: مَد_رَسة  (ضع _ مكان الحرف الناقص)"
          style={P.input} dir="rtl" />
        <div style={{ fontSize:'.78rem', color:'#7c3aed', marginTop:3, textAlign:'right', fontWeight:600 }}>
          💡 اكتب الكلمة وضع رمز الشرطة السفلية _ في مكان الحرف الناقص
        </div>

        <div style={{ display:'flex', gap:8, marginTop:8, alignItems:'center' }}>
          <input value={missing} onChange={e => setMissing(e.target.value)}
            placeholder="الحرف الناقص (مثال: ق)"
            style={{ ...P.input, flex:1, marginTop:0 }} dir="rtl" maxLength={2} />
          <button type="button"
            onClick={() => word.trim() && speak(word.includes('_') ? word.replace('_', missing.trim() || '') : word.trim())}
            title="استمع للكلمة"
            style={{ flexShrink:0, background:'#ede9fe', border:'none', borderRadius:10, width:42, height:42, cursor:'pointer', fontSize:'1.2rem' }}>
            🔊
          </button>
        </div>

        {/* image picker */}
        <div onClick={() => fileRef.current?.click()} style={{
          marginTop:8, borderRadius:12, border:'2px dashed #c4b5fd', background:'#faf5ff',
          cursor:'pointer', overflow:'hidden', display:'flex', alignItems:'center', justifyContent:'center',
          height: imgPrev ? 'auto' : 72, minHeight:72,
        }}>
          {imgPrev
            ? <img src={imgPrev} alt="preview" style={{ width:'100%', maxHeight:140, objectFit:'contain', display:'block' }} />
            : <span style={{ color:'#a78bfa', fontSize:'.85rem', fontWeight:700 }}>📷 انقر لاختيار صورة الكلمة</span>
          }
        </div>
        <input ref={fileRef} type="file" accept="image/*" onChange={handleImg} style={{ display:'none' }} />

        {/* صوت الكلمة: تسجيل من الميكروفون أو رفع ملف جاهز (مثل ElevenLabs) */}
        <div style={{ marginTop:8 }}>
          {!audioUrl ? (
            <div style={{ display:'flex', gap:8 }}>
              <button type="button" onClick={recording ? stopRecording : startRecording} style={{
                flex:1, minHeight:44, border:'none', borderRadius:10, padding:'10px 8px',
                fontSize:'.86rem', fontWeight:700, cursor:'pointer', fontFamily:'inherit',
                background: recording ? '#fee2e2' : '#f0fdf4',
                color: recording ? '#dc2626' : '#16a34a',
              }}>
                {recording ? `⏹️ إيقاف التسجيل (${recSecs}ث)` : '🎙️ تسجيل صوت الكلمة'}
              </button>
              <AudioUploadButton disabled={recording}
                onPick={(url) => { setAudioUrl(url); setMsg(null); }}
                onError={(text) => setMsg({ ok: false, text: `❌ ${text}` })}
                style={{ flex:1, minHeight:44, borderRadius:10, padding:'10px 8px', fontSize:'.86rem', fontWeight:700,
                  fontFamily:'inherit', background:'#eff6ff', color:'#1d4ed8', border:'none' }} />
            </div>
          ) : (
            <div style={{ background:'#f0fdf4', borderRadius:10, padding:10, border:'1.5px solid #86efac' }}>
              <div style={{ fontSize:'.78rem', color:'#16a34a', fontWeight:700, marginBottom:6, textAlign:'right' }}>
                ✅ الصوت جاهز — سيُحفظ مع الكلمة عند الضغط على زر الحفظ
              </div>
              <AudioPreview src={audioUrl} controls style={{ width:'100%', height:36, display:'block', borderRadius:6 }} />
              <div style={{ display:'flex', gap:6, marginTop:8, flexWrap:'wrap' }}>
                <button type="button" onClick={recording ? stopRecording : startRecording} style={{
                  flex:1, minHeight:38, border:'none', borderRadius:8, padding:'7px', fontSize:'.8rem',
                  fontWeight:700, cursor:'pointer', fontFamily:'inherit',
                  background: recording ? '#fee2e2' : '#ede9fe',
                  color: recording ? '#dc2626' : '#7c3aed',
                }}>{recording ? `⏹️ إيقاف (${recSecs}ث)` : '🔄 إعادة التسجيل'}</button>
                <AudioUploadButton label="📁 استبدال بملف" disabled={recording}
                  onPick={(url) => { setAudioUrl(url); setMsg(null); }}
                  onError={(text) => setMsg({ ok: false, text: `❌ ${text}` })}
                  style={{ flex:1, minHeight:38, borderRadius:8, padding:'7px', fontSize:'.8rem', fontWeight:700,
                    fontFamily:'inherit', background:'#eff6ff', color:'#1d4ed8', border:'none' }} />
                <button type="button" onClick={() => setAudioUrl(null)} style={{
                  minHeight:38, border:'none', borderRadius:8, padding:'7px 14px', fontSize:'.8rem',
                  fontWeight:700, cursor:'pointer', fontFamily:'inherit',
                  background:'#fee2e2', color:'#dc2626',
                }}>🗑️ حذف</button>
              </div>
            </div>
          )}
        </div>

        <input list="lc-cat-list" value={category} onChange={e => setCategory(e.target.value)}
          placeholder="التصنيف التعليمي: الحيوانات، الفواكه... (اختياري)"
          style={{ ...P.input, marginTop:8 }} dir="rtl" />
        <datalist id="lc-cat-list">
          {sortLcCategories(dbWords.map(w => w.category).filter(Boolean)).map(c => <option key={c} value={c} />)}
        </datalist>
        <div style={{ fontSize:'.72rem', color:'#7c3aed', marginTop:3, textAlign:'right', fontWeight:600 }}>
          💡 التصنيف يُظهر الكلمة في دائرة مجموعتها في شاشة الاختيار
        </div>

        {msg && (
          <div style={{ marginTop:10, padding:'8px 12px', borderRadius:8, fontSize:'.85rem', fontWeight:700, background: msg.ok ? '#d4edda' : '#f8d7da', color: msg.ok ? '#155724' : '#721c24' }}>
            {msg.text}
          </div>
        )}

        <button onClick={handleAdd} disabled={saving || !word.trim() || !missing.trim()}
          style={{
            ...P.addBtn,
            background: editingWordId ? 'linear-gradient(135deg,#f59e0b,#f97316)' : P.addBtn.background,
            opacity:(saving || !word.trim() || !missing.trim()) ? 0.6 : 1,
            cursor:(saving || !word.trim() || !missing.trim()) ? 'not-allowed' : 'pointer',
          }}>
          {saving
            ? (editingWordId ? 'جارٍ التحديث…' : 'جارٍ الحفظ…')
            : (editingWordId ? '💾 حفظ التعديل' : '💾 حفظ في قاعدة البيانات')}
        </button>
      </div>
  );

  return (
    <div>
      {!editingWordId && formEl}

      {dbWords.length > 0 && <div style={{ fontWeight:700, color:'#374151', marginBottom:10, fontSize:'.88rem' }}>📚 الكلمات ({dbWords.length})</div>}
      {dbWords.length === 0 ? (
        <div style={{ textAlign:'center', color:'#9ca3af', padding:'16px 0', fontSize:'.88rem' }}>لا توجد كلمات بعد — أضف أولى كلماتك أعلاه</div>
      ) : (() => {
        const groups = {};
        dbWords.forEach(w => { const key = w.category || '__none__'; (groups[key] = groups[key] || []).push(w); });
        const keys = [...sortLcCategories(Object.keys(groups).filter(k => k !== '__none__')), ...(groups.__none__ ? ['__none__'] : [])];
        return (
          <div style={{ display:'flex', flexDirection:'column', gap:12 }}>
            {keys.map((key, gIdx) => {
              const cat = key === '__none__' ? null : key;
              const words = sortLcCategoryWords(groups[key], cat);
              const cs = getCatStyle(cat, gIdx);
              const customMeta = catMeta?.[cat];
              const displayEmoji = customMeta?.emoji || cs.emoji;
              const displayImg   = customMeta?.image_url || null;
              const accentColor  = cs.grad.match(/#[0-9a-fA-F]{3,6}/g)?.[0] || '#7c3aed';
              const isEditing    = editingCat === cat;
              return (
                <div key={key}>
                  <div style={{ display:'flex', alignItems:'center', gap:6, padding:'5px 10px', borderRadius:8, marginBottom: isEditing ? 0 : 6, background: accentColor+'12', borderRight:`3px solid ${accentColor}`, borderBottomLeftRadius: isEditing ? 0 : 8, borderBottomRightRadius: isEditing ? 0 : 8 }}>
                    {displayImg ? <img src={displayImg} alt="" style={{ width:22, height:22, borderRadius:5, objectFit:'cover', flexShrink:0 }} /> : <span style={{ fontSize:'1rem' }}>{displayEmoji}</span>}
                    <span style={{ fontWeight:800, color:'#1f2937', fontSize:'.86rem' }}>{cat || 'بدون تصنيف'}</span>
                    <span style={{ marginRight:'auto', background:'#f3f4f6', borderRadius:20, padding:'1px 8px', fontSize:'.72rem', color:'#6b7280', fontWeight:700 }}>{words.length}</span>
                    {cat && (
                      <button onClick={() => isEditing ? setEditingCat(null) : openCatEdit(cat, gIdx)}
                        style={{ background: isEditing ? '#fef2f2' : '#f5f3ff', border:'none', borderRadius:6, padding:'3px 7px', cursor:'pointer', fontSize:'.72rem', fontWeight:700, color: isEditing ? '#ef4444' : '#7c3aed', flexShrink:0 }}>
                        {isEditing ? '✕ إغلاق' : '✏️ تعديل الأيقونة'}
                      </button>
                    )}
                  </div>

                  {isEditing && (
                    <div style={{ background:'#faf5ff', border:`1.5px solid ${accentColor}40`, borderTop:'none', borderRadius:'0 0 8px 8px', padding:'10px 12px', marginBottom:6 }}>
                      <div style={{ display:'flex', alignItems:'center', gap:8, flexWrap:'wrap' }}>
                        <div onClick={() => catImgRef.current?.click()} title="انقر لتغيير الصورة"
                          style={{ width:44, height:44, borderRadius:10, overflow:'hidden', background:cs.grad, display:'flex', alignItems:'center', justifyContent:'center', cursor:'pointer', boxShadow:'0 2px 8px rgba(0,0,0,.18)', flexShrink:0 }}>
                          {catImgVal ? <img src={catImgVal} alt="" style={{ width:'100%', height:'100%', objectFit:'cover' }} /> : <span style={{ fontSize:'1.5rem', lineHeight:1 }}>{catEmojiVal}</span>}
                        </div>
                        <input value={catImgVal ? '' : catEmojiVal} onChange={e => { setCatEmojiVal(e.target.value); setCatImgVal(null); }}
                          placeholder="🔤 أيقونة" disabled={!!catImgVal} maxLength={2}
                          style={{ width:54, textAlign:'center', fontSize:'1.2rem', border:'1.5px solid #ddd6fe', borderRadius:8, padding:'5px', fontFamily:'inherit', background: catImgVal ? '#f3f4f6' : '#fff' }} />
                        <button onClick={() => catImgRef.current?.click()}
                          style={{ background:'#f0fdf4', border:'1.5px solid #86efac', borderRadius:8, padding:'6px 10px', cursor:'pointer', fontSize:'.78rem', fontWeight:700, color:'#15803d' }}>🖼️ صورة</button>
                        <input type="file" accept="image/*" hidden ref={catImgRef}
                          onChange={async e => {
                            const f = e.target.files?.[0]; if (!f) return;
                            setCatUploading(true); setCatMsg(null);
                            try {
                              const url = await uploadCatImage(f);
                              setCatImgVal(url); setCatEmojiVal('');
                            } catch (err) { setCatMsg({ ok: false, text: `❌ ${err.message}` }); }
                            setCatUploading(false);
                          }} />
                        {catImgVal && <button onClick={() => setCatImgVal(null)} style={{ background:'none', border:'none', cursor:'pointer', color:'#ef4444', fontSize:'.9rem', padding:'2px 4px' }}>✕ مسح</button>}
                        <button onClick={saveCatMeta} disabled={catSaving || catUploading}
                          style={{ background:'linear-gradient(135deg,#5b4fc4,#7c3aed)', border:'none', borderRadius:8, padding:'6px 14px', color:'#fff', fontSize:'.8rem', fontWeight:700, cursor:'pointer' }}>
                          {catUploading ? '⏳ جارٍ الرفع...' : catSaving ? '…' : 'حفظ'}
                        </button>
                        {(customMeta?.emoji || customMeta?.image_url) && (
                          <button onClick={resetCatMeta} disabled={catSaving}
                            style={{ background:'none', border:'1.5px solid #e5e7eb', borderRadius:8, padding:'5px 10px', color:'#9ca3af', fontSize:'.75rem', fontWeight:700, cursor:'pointer' }}>
                            ↩️ افتراضي
                          </button>
                        )}
                      </div>
                      {catMsg && <div style={{ marginTop:6, fontSize:'.78rem', fontWeight:700, color: catMsg.ok ? '#15803d' : '#b91c1c' }}>{catMsg.text}</div>}
                    </div>
                  )}

                  <div style={{ display:'flex', flexDirection:'column', gap:4, paddingRight:10 }}>
                    {words.map(w => (
                      <Fragment key={w.id}>
                      <div data-edit-row={w.id} style={{
                        display:'flex', alignItems:'center', gap:7, borderRadius:8, padding:'6px 10px',
                        background: editingWordId === w.id ? '#fffbeb' : '#f9fafb',
                        border: `1px solid ${editingWordId === w.id ? '#f59e0b' : '#e5e7eb'}`,
                      }}>
                        {w.image_url ? <img src={w.image_url} alt="" style={{ width:26, height:26, objectFit:'cover', borderRadius:5, flexShrink:0 }} /> : w.emoji ? <span style={{ fontSize:'1rem' }}>{w.emoji}</span> : null}
                        <span style={{ flex:1, fontWeight:700, color:'#1f2937', fontSize:'.88rem' }}>{w.word.includes('_') ? w.word.replace('_', w.missing_letter) : w.word}</span>
                        <span style={{ background:'#ede9fe', color:'#7c3aed', borderRadius:20, padding:'1px 7px', fontSize:'.72rem', fontWeight:700 }}>{w.missing_letter}</span>
                        {w.audio_url && <span title="يحتوي على تسجيل" style={{ fontSize:'.7rem' }}>🎙️</span>}
                        <button onClick={() => w.audio_url ? new Audio(w.audio_url).play() : speak(w.word.includes('_') ? w.word.replace('_', w.missing_letter) : w.word)}
                          title="استمع" style={{ background:'none', border:'none', cursor:'pointer', fontSize:'.9rem', padding:'2px 3px', lineHeight:1 }}>🔊</button>
                        <button onClick={() => (editingWordId === w.id ? cancelEdit() : startEditWord(w))}
                          title={editingWordId === w.id ? 'إغلاق التعديل' : 'تعديل'} aria-expanded={editingWordId === w.id}
                          style={{ background: editingWordId === w.id ? '#fde68a' : 'none', border:'none', borderRadius:6, cursor:'pointer', fontSize:'.9rem', padding:'2px 5px', lineHeight:1 }}>✏️</button>
                        <button onClick={() => handleDelete(w.id, w.word)} disabled={deleting === w.id}
                          style={{ background:'none', border:'none', cursor:'pointer', color:'#ef4444', fontSize:'.9rem', padding:'2px 3px', lineHeight:1 }} title="حذف">
                          {deleting === w.id ? '…' : '🗑️'}
                        </button>
                      </div>
                      {editingWordId === w.id && formEl}
                      </Fragment>
                    ))}
                  </div>
                </div>
              );
            })}
          </div>
        );
      })()}
    </div>
  );
}

/* ════════════════════════ SettingsPanel (default export) ════════════════════════ */
export default function SettingsPanel({ cfg, onChange, settings, onSettingsSaved, onClose, dbWords, onRefresh, catMeta, onCatMetaRefresh }) {
  const topics = sortLcCategories(dbWords.map(w => w.topic || w.category).filter(Boolean));
  const [cfgOpen, setCfgOpen] = useState(false);
  const [draft,   setDraft]   = useState(() => normalizeLcSettings(settings));
  const [stSaving, setStSaving] = useState(false);
  const [stMsg,   setStMsg]   = useState(null);
  const [resetConfirm, setResetConfirm] = useState(false);
  const [resetting, setResetting] = useState(false);
  const [resetMsg, setResetMsg] = useState(null);
  const savedSettings = normalizeLcSettings(settings);
  const dirty = ['options_count', 'progress_motion', 'victory_sound', 'loading_welcome', 'loading_welcome_motion']
    .some(key => draft[key] !== savedSettings[key]) || JSON.stringify(draft.duel) !== JSON.stringify(savedSettings.duel);

  const changeDuel = (values) => {
    setDraft(d => ({ ...d, duel: { ...d.duel, ...values } }));
    setStMsg(null);
  };

  const resetOpenDuels = async () => {
    setResetting(true); setResetMsg(null);
    try {
      const res = await childFetch('/api/games/letter-catcher/duel', {
        method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ action: 'reset' }),
      });
      const json = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(json.error || 'تعذر إنهاء التحديات. حاول مرة أخرى.');
      setResetMsg({ ok: true, text: `أُنهيت ${displayNumber(json.resetCount ?? 0)} من التحديات المفتوحة.${json.remaining ? ' بقيت تحديات مفتوحة؛ اضغط مجددًا لإنهائها.' : ''}` });
      setResetConfirm(false);
    } catch (e) { setResetMsg({ ok: false, text: e.message }); }
    setResetting(false);
  };

  const saveSettings = async () => {
    setStSaving(true); setStMsg(null);
    try {
      const res  = await fetch('/api/games/letter-catcher/settings', {
        method: 'PUT', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(draft),
      });
      const json = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(json.error || 'فشل الحفظ');
      setDraft(normalizeLcSettings(json.settings));
      onSettingsSaved?.(json.settings);
      setStMsg({ ok: true, text: '✅ حُفظت — تُطبَّق على كل الطلاب عند بدء موضوع جديد' });
    } catch (e) { setStMsg({ ok: false, text: `❌ ${e.message}` }); }
    setStSaving(false);
  };

  const chip = (active) => ({
    border: `2px solid ${active ? '#E8B84B' : '#e5e7eb'}`, background: active ? '#fdf6e3' : '#fff',
    color: '#1A2B4A', borderRadius: 10, padding: '9px 12px', minHeight: 44, cursor: 'pointer',
    fontFamily: 'inherit', fontSize: '.92rem', fontWeight: active ? 800 : 600,
  });

  return (
    <div style={P.overlay} onClick={onClose}>
      <div style={P.card} onClick={e => e.stopPropagation()}>

        <div style={{ display:'flex', alignItems:'center', justifyContent:'space-between', marginBottom:16 }}>
          <h3 style={{ margin:0, color:'#1f2937', fontSize:'1.1rem' }}>📖 إدارة الكلمات</h3>
          <button onClick={onClose} style={{ background:'#f3f4f6', border:'none', borderRadius:'50%', width:32, height:32, cursor:'pointer', fontSize:'1rem', display:'flex', alignItems:'center', justifyContent:'center' }}>✕</button>
        </div>

        {/* flexShrink:0 — النافذة عمود flex قابل للتمرير، فبدونه ينضغط القسم ويُقصّ محتواه */}
        <div style={{ marginBottom:16, borderRadius:12, border:'1.5px solid #e5e7eb', overflow:'hidden', flexShrink:0 }}>
          <button onClick={() => setCfgOpen(o => !o)} style={{ width:'100%', background: cfgOpen ? '#f5f3ff' : '#f9fafb', border:'none', padding:'10px 14px', display:'flex', alignItems:'center', justifyContent:'space-between', cursor:'pointer', fontFamily:'inherit' }}>
            <span style={{ fontWeight:700, color:'#5b4fc4', fontSize:'.9rem' }}>
              ⚙️ إعدادات اللعب — الموضوع كاملًا
            </span>
            <span style={{ color:'#9ca3af', fontSize:'.78rem' }}>{cfgOpen ? '▲ طي' : '▼ توسيع'}</span>
          </button>
          {cfgOpen && (
            <div style={{ padding:'14px', borderTop:'1px solid #e5e7eb' }}>

              {/* ── يُحفظ ويُطبَّق على كل الطلاب ── */}
              <div style={{ background:'#fffbeb', border:'1.5px solid #E8B84B', borderRadius:12, padding:'12px 12px 14px', marginBottom:14 }}>
                <div style={{ fontWeight:800, color:'#1A2B4A', fontSize:'.9rem', marginBottom:10 }}>👥 تُطبَّق على كل الطلاب</div>

                <div style={{ fontSize:'.88rem', fontWeight:700, color:'#374151', marginBottom:6 }}>كلمات الموضوع كاملة</div>
                <div style={{ fontSize:'.82rem', color:'#6b7280', marginBottom:12, lineHeight:1.7 }}>
                  يبدأ الطالب الموضوع مباشرةً، ويلعب جميع كلماته دون تقسيم داخلي. يمكنك إضافة الكلمات وتعديلها من القائمة أدناه.
                </div>

                <div style={{ fontSize:'.88rem', fontWeight:700, color:'#374151', marginBottom:6 }}>عدد الخيارات لكل سؤال</div>
                <div style={{ display:'flex', flexWrap:'wrap', gap:6, marginBottom:12 }}>
                  {OPTIONS_COUNT_CHOICES.map(n => (
                    <button key={n} type="button" style={chip(draft.options_count === n)}
                      onClick={() => { setDraft(d => ({ ...d, options_count: n })); setStMsg(null); }}>
                      {n} خيارات
                    </button>
                  ))}
                </div>

                <label style={{ display:'flex', alignItems:'center', gap:10, minHeight:44, marginBottom:12, fontSize:'.88rem', fontWeight:700, color:'#374151', cursor:'pointer' }}>
                  <input type="checkbox" checked={draft.progress_motion}
                    onChange={e => { setDraft(d => ({ ...d, progress_motion: e.target.checked })); setStMsg(null); }}
                    style={{ width:20, height:20, accentColor:'#C59A2E', flexShrink:0 }} />
                  حركة مسار التقدّم
                </label>

                {[
                  ['victory_sound', 'لحن «كرنفال الفوز» عند الإجابة الصحيحة'],
                  ['loading_welcome', 'ترحيب فهيم أثناء تحميل العوالم'],
                  ['loading_welcome_motion', 'حركة فهيم أثناء الترحيب'],
                ].map(([key, label]) => <label key={key} style={{ display:'flex', alignItems:'center', gap:10, minHeight:44, marginBottom:12, fontSize:'.88rem', fontWeight:700, color:'#374151', cursor:'pointer' }}>
                  <input type="checkbox" checked={draft[key]}
                    onChange={e => { setDraft(d => ({ ...d, [key]: e.target.checked })); setStMsg(null); }}
                    style={{ width:20, height:20, accentColor:'#7C5CD9', flexShrink:0 }} />
                  {label}
                </label>)}

                <div style={{ fontSize:'.78rem', color:'#6b7280', marginBottom:10, lineHeight:1.6 }}>
                  يكون التقدّم بين المواضيع فقط، وتبدأ الأعداد من 0.
                </div>

                <div style={{ borderTop:'1px solid #e8d9ad', paddingTop:12, marginTop:12, marginBottom:14 }}>
                  <label style={{ display:'flex', alignItems:'center', gap:10, minHeight:44, fontSize:'.9rem', fontWeight:800, color:'#1A2B4A', cursor:'pointer' }}>
                    <input type="checkbox" checked={draft.duel.enabled} onChange={e => changeDuel({ enabled: e.target.checked })}
                      style={{ width:20, height:20, accentColor:'#C59A2E', flexShrink:0 }} />
                    تفعيل تحدي صديق — الحيوانات
                  </label>
                  <div style={{ fontSize:'.76rem', color:'#6b7280', lineHeight:1.7, marginBottom:10 }}>
                    يستخدم كلمات الحيوانات وصورها وتسجيلاتها من القائمة أدناه. يحتفظ التعطيل بالإعدادات والمحتوى.
                  </div>
                  <label style={{ ...P.label, fontSize:'.85rem', marginBottom:10 }}>
                    عنوان التحدي
                    <input value={displayNumber(draft.duel.title)} onChange={e => changeDuel({ title: e.target.value })} maxLength={80} style={P.input} />
                  </label>
                  <label style={{ ...P.label, fontSize:'.85rem', marginBottom:10 }}>
                    وصف التحدي
                    <input value={displayNumber(draft.duel.subtitle)} onChange={e => changeDuel({ subtitle: e.target.value })} maxLength={160} style={P.input} />
                  </label>
                  <label style={{ ...P.label, fontSize:'.85rem', marginBottom:8 }}>
                    عدد أسئلة التحدي
                    <select value={draft.duel.questionCount} onChange={e => changeDuel({ questionCount: Number(e.target.value) })} style={P.select}>
                      {[5, 6, 7, 8, 9, 10].map(n => <option key={n} value={n}>{displayNumber(n)} أسئلة</option>)}
                    </select>
                  </label>
                  <div style={{ fontSize:'.76rem', color:'#6b7280', lineHeight:1.7, marginBottom:8 }}>
                    {displayNumber(draft.duel.optionsCount)} خيارات لكل سؤال.
                  </div>
                  {[
                    ['soundEnabled', 'الأصوات والتسجيلات'],
                    ['motionEnabled', 'حركة النجوم والمكافآت'],
                    ['encouragementEnabled', 'ظهور فهيم وتشجيعه'],
                  ].map(([key, label]) => (
                    <label key={key} style={{ display:'flex', alignItems:'center', gap:10, minHeight:44, fontSize:'.85rem', fontWeight:700, color:'#374151', cursor:'pointer' }}>
                      <input type="checkbox" checked={draft.duel[key]} onChange={e => changeDuel({ [key]: e.target.checked })}
                        style={{ width:20, height:20, accentColor:'#C59A2E', flexShrink:0 }} />
                      {label}
                    </label>
                  ))}
                </div>

                {stMsg && (
                  <div style={{ marginBottom:8, padding:'8px 12px', borderRadius:8, fontSize:'.85rem', fontWeight:700, background: stMsg.ok ? '#d4edda' : '#f8d7da', color: stMsg.ok ? '#155724' : '#721c24' }}>
                    {stMsg.text}
                  </div>
                )}
                <button type="button" onClick={saveSettings} disabled={stSaving || !dirty}
                  style={{ width:'100%', minHeight:48, border:'none', borderRadius:12, fontFamily:'inherit', fontSize:'1rem', fontWeight:800,
                    background:'#E8B84B', color:'#1A2B4A', cursor: (stSaving || !dirty) ? 'not-allowed' : 'pointer', opacity: (stSaving || !dirty) ? 0.55 : 1 }}>
                  {stSaving ? 'جارٍ الحفظ…' : '💾 حفظ لكل الطلاب'}
                </button>

                <div style={{ marginTop:12, borderTop:'1px solid #e8d9ad', paddingTop:12 }}>
                  {!resetConfirm ? (
                    <button type="button" onClick={() => { setResetConfirm(true); setResetMsg(null); }}
                      style={{ width:'100%', minHeight:44, background:'#fff', color:'#b45309', border:'1px solid #f4c26a', borderRadius:10, fontFamily:'inherit', fontSize:'.84rem', fontWeight:700, cursor:'pointer' }}>
                      إنهاء التحديات المفتوحة
                    </button>
                  ) : (
                    <div style={{ background:'#fff7ed', border:'1px solid #fed7aa', borderRadius:10, padding:10 }}>
                      <div style={{ color:'#9a3412', fontSize:'.82rem', lineHeight:1.7, marginBottom:8 }}>سيتم إنهاء التحديات المفتوحة والجارية، مع الاحتفاظ بالنتائج والنقاط السابقة.</div>
                      <div style={{ display:'flex', flexWrap:'wrap', gap:8 }}>
                        <button type="button" onClick={resetOpenDuels} disabled={resetting}
                          style={{ minHeight:44, padding:'8px 12px', background:'#b45309', color:'#fff', border:'none', borderRadius:8, fontFamily:'inherit', fontWeight:700, cursor:resetting ? 'wait' : 'pointer' }}>
                          {resetting ? 'جارٍ الإنهاء…' : 'نعم، إنهاء التحديات'}
                        </button>
                        <button type="button" onClick={() => setResetConfirm(false)} disabled={resetting}
                          style={{ minHeight:44, padding:'8px 12px', background:'#fff', color:'#374151', border:'1px solid #d1d5db', borderRadius:8, fontFamily:'inherit', fontWeight:700, cursor:'pointer' }}>إلغاء</button>
                      </div>
                    </div>
                  )}
                  {resetMsg && <div role="status" style={{ marginTop:8, fontSize:'.8rem', lineHeight:1.7, color:resetMsg.ok ? '#15803d' : '#b91c1c' }}>{resetMsg.text}</div>}
                </div>
              </div>

              {/* ── معاينة عندك فقط ── */}
              <div style={{ fontWeight:800, color:'#374151', fontSize:'.88rem', marginBottom:4 }}>👁️ تصفية للمعاينة عندك فقط</div>
              <div style={{ fontSize:'.76rem', color:'#9ca3af', marginBottom:12 }}>لا تُحفظ ولا تغيّر ما يراه الطلاب</div>
              <label style={P.label}>
                الموضوع
                <select value={cfg.topic} onChange={e => onChange({ ...cfg, topic: e.target.value })} style={P.select}>
                  <option value=''>كل المواضيع</option>
                  {topics.map(t => <option key={t} value={t}>{t}</option>)}
                </select>
              </label>
              <label style={P.label}>
                الصف الدراسي
                <select value={cfg.grade} onChange={e => onChange({ ...cfg, grade: Number(e.target.value) })} style={P.select}>
                  <option value={0}>كل الصفوف</option>
                  {[1, 2, 3, 4, 5, 6].map(g => <option key={g} value={g}>الصف {g}</option>)}
                </select>
              </label>
              <label style={P.label}>
                طول الكلمة بالحروف (المسافة لا تُحسب): {cfg.minLen} – {cfg.maxLen >= LEN_NO_LIMIT ? 'بلا حد' : cfg.maxLen}
                <div style={{ display:'flex', gap:16, marginTop:4 }}>
                  <div style={{ flex:1 }}>
                    <div style={{ fontSize:'.75rem', color:'#9ca3af', marginBottom:4, textAlign:'center' }}>أدنى: {cfg.minLen}</div>
                    <input type="range" min={2} max={Math.min(cfg.maxLen, LEN_NO_LIMIT - 1)} value={cfg.minLen}
                      onChange={e => onChange({ ...cfg, minLen: Number(e.target.value) })}
                      style={{ width:'100%', accentColor:'#7c3aed' }} />
                  </div>
                  <div style={{ flex:1 }}>
                    <div style={{ fontSize:'.75rem', color:'#9ca3af', marginBottom:4, textAlign:'center' }}>أقصى: {cfg.maxLen >= LEN_NO_LIMIT ? 'بلا حد' : cfg.maxLen}</div>
                    <input type="range" min={cfg.minLen} max={LEN_NO_LIMIT} value={cfg.maxLen}
                      onChange={e => onChange({ ...cfg, maxLen: Number(e.target.value) })}
                      style={{ width:'100%', accentColor:'#7c3aed' }} />
                  </div>
                </div>
              </label>
              <button style={P.btnGold} onClick={() => setCfgOpen(false)}>تم ✓</button>
            </div>
          )}
        </div>

        <WordManager dbWords={dbWords} onRefresh={onRefresh} catMeta={catMeta} onCatMetaRefresh={onCatMetaRefresh} />
      </div>
    </div>
  );
}
