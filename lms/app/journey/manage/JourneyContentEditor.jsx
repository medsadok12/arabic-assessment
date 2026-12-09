'use client';
import { useState } from 'react';
import { ArrowDown, ArrowUp, ExternalLink, Plus, Search, Upload } from 'lucide-react';
import { TRACKS, asList, textOf } from '../journey-ui';

const lines = value => value.split('\n').map(item => item.trim()).filter(Boolean);
const toLines = value => asList(value).map(textOf).join('\n');

function MediaField({ kind, goal, update, busy, onError }) {
  const [uploading, setUploading] = useState(false);
  const key = kind === 'image' ? 'imageUrl' : 'audioUrl';
  const toggle = kind === 'image' ? 'imageEnabled' : 'audioEnabled';
  async function upload(event) {
    const file = event.target.files?.[0]; event.target.value = '';
    if (!file) return;
    if (file.size > 3 * 1024 * 1024) { onError('اختر ملفاً حجمه 3MB أو أقل.'); return; }
    setUploading(true); onError('');
    try {
      const form = new FormData(); form.append('file',file); form.append('kind',kind);
      const response = await fetch('/api/learning-journey/upload', { method: 'POST', body: form });
      const body = await response.json();
      if (!response.ok || !body.url) throw new Error(body.error || 'تعذّر رفع الملف.');
      update({ [key]: body.url });
    } catch (err) { onError(err.message); }
    finally { setUploading(false); }
  }
  return <div><label className="jr-toggle"><input type="checkbox" checked={goal[toggle] !== false} onChange={event => update({ [toggle]: event.target.checked })}/>{kind === 'image' ? 'إظهار الصورة' : 'إتاحة التسجيل الصوتي'}</label><label className="jr-form-label">{kind === 'image' ? 'رابط الصورة' : 'رابط التسجيل'}<input dir="ltr" type="text" inputMode="url" value={goal[key] || ''} maxLength={2000} onChange={event => update({ [key]: event.target.value })} placeholder="https://…"/></label><div className="jr-upload"><label><Upload size={15}/>{uploading ? 'جارٍ الرفع…' : kind === 'image' ? 'رفع صورة' : 'رفع تسجيل'}<input type="file" accept={kind === 'image' ? 'image/png,image/jpeg,image/webp' : 'audio/*,.mp3,.m4a,.wav,.ogg,.webm,.aac'} disabled={busy || uploading} onChange={upload}/></label>{goal[key] && (kind === 'image' ? <img src={goal[key]} alt="معاينة الصورة"/> : <audio controls preload="none" src={goal[key]}/>)}</div><small className="jr-field-help">حتى 3MB. يبقى الرابط محفوظاً عند إيقاف العرض.</small></div>;
}

export default function JourneyContentEditor({ config, catalog, onChange, busy, onError }) {
  const [section, setSection] = useState('goals');
  const [selected, setSelected] = useState(config.goals?.[0]?.id || '');
  const [selectedWorld, setSelectedWorld] = useState(config.worlds?.[0]?.id || '');
  const [query, setQuery] = useState('');
  const goals = asList(config.goals);
  const worlds = asList(config.worlds);
  const goal = goals.find(item => item.id === selected);
  const world = worlds.find(item => item.id === selectedWorld);
  const sourceActivities = asList(catalog?.activities).filter(item => item.kind === 'source');

  function updateGoal(patch) { onChange(current => ({ ...current, goals: asList(current.goals).map(item => item.id === selected ? { ...item, ...patch } : item) })); }
  function updateWorld(patch) { onChange({ ...config, worlds: worlds.map(item => item.id === selectedWorld ? { ...item, ...patch } : item) }); }
  function moveGoal(offset) {
    const index = goals.findIndex(item => item.id === selected), next = index + offset;
    if (index < 0 || next < 0 || next >= goals.length) return;
    const copy = [...goals]; [copy[index],copy[next]] = [copy[next],copy[index]];
    onChange({ ...config, goals: copy.map((item,order) => ({ ...item, order })) });
  }
  function addGoal() {
    const id = `custom-${crypto.randomUUID()}`;
    onChange({ ...config, goals: [...goals, { id, title: 'هدف جديد', childPrompt: 'أجرّب هذه الخطوة مع معلمي.', teacherAim: '', worldId: worlds[0]?.id || 'T00', track: 'language', level: '', enabled: false, prerequisites: [], learning: { steps: ['يتدرّب الطفل مع المعلم على مثال واضح.'], example: '' }, check: { mode: 'oral', prompt: 'حان دوري للمحاولة.', teacherInstructions: '', criteria: [], evidenceScope: '' }, help: { steps: ['يعرض المعلم مثالاً آخر ثم يتيح محاولة جديدة.'] }, sourceSuggestions: [], imageUrl: '', audioUrl: '', imageEnabled: true, audioEnabled: true, order: goals.length }] });
    setSelected(id); setSection('goals'); setQuery('');
  }
  function updateActivity(id, patch) {
    const overrides = asList(config.activities);
    const exists = overrides.some(item => item.id === id);
    const next = exists ? overrides.map(item => item.id === id ? { ...item, ...patch } : item) : [...overrides, { id, ...patch }];
    onChange({ ...config, activities: next });
  }
  return <>
    <div className="jr-section-heading"><div className="jr-worlds">{[['goals','الأهداف'],['worlds','العوالم'],['sources','أنشطة المكتبة']].map(([id,label]) => <button className={section === id ? 'active' : ''} key={id} onClick={() => setSection(id)}>{label}</button>)}</div><button className="jr-secondary" onClick={addGoal} disabled={busy}><Plus size={17}/>أضف هدفاً</button></div>
    {section === 'goals' && <div className="jr-manager-grid"><aside className="jr-side-list"><label className="jr-search"><Search size={17}/><input placeholder="ابحث في الأهداف…" aria-label="بحث الأهداف" value={query} onChange={event => setQuery(event.target.value)}/></label>{goals.filter(item => !query || `${item.id} ${item.title} ${item.targetWord || ''}`.includes(query)).map(item => <button key={item.id} className={selected === item.id ? 'active' : ''} onClick={() => setSelected(item.id)}><strong>{item.title}</strong><small>{item.worldId} · {TRACKS.find(track => track.id === item.track)?.title || item.track} · {item.enabled === false ? 'متوقف' : 'مفعّل'}</small></button>)}</aside>
      {goal ? <section className="jr-editor"><h2>{goal.title}</h2>{asList(goal.validationIssues).length > 0 && <div className="jr-notice">هذه مسودة غير متاحة للطلاب. أكمل تعليمات المعلم ومعايير الملاحظة وراجع العالم والخطوات السابقة، ثم فعّل الهدف.</div>}<label className="jr-toggle"><input type="checkbox" checked={goal.enabled !== false} onChange={event => updateGoal({ enabled: event.target.checked })}/>إتاحة هذا الهدف</label><div className="jr-fields"><label>العنوان للطفل<input value={goal.title || ''} maxLength={180} onChange={event => updateGoal({ title: event.target.value })}/></label><label>العالم<select value={goal.worldId} onChange={event => updateGoal({ worldId: event.target.value })}>{worlds.map(item => <option value={item.id} key={item.id}>{item.id} · {item.title}</option>)}</select></label><label>المسار<select value={goal.track} onChange={event => updateGoal({ track: event.target.value })}>{TRACKS.map(item => <option key={item.id} value={item.id}>{item.title}</option>)}</select></label><label>المستوى المرجعي<input value={goal.level || ''} maxLength={40} onChange={event => updateGoal({ level: event.target.value })}/></label><label className="full">رسالة الطفل<input value={goal.childPrompt || ''} maxLength={600} onChange={event => updateGoal({ childPrompt: event.target.value })}/></label><label className="full">ما الذي يلاحظه المعلم؟<textarea value={goal.teacherAim || ''} maxLength={4000} onChange={event => updateGoal({ teacherAim: event.target.value })}/></label></div>
        <div className="jr-editor-section"><h3>1 · أتعلّم</h3><div className="jr-fields"><label className="full">خطوات التعليم — خطوة في كل سطر<textarea value={toLines(goal.learning?.steps)} onChange={event => updateGoal({ learning: { ...goal.learning, steps: event.target.value.split('\n') } })}/></label><label className="full">تفصيل التعليم للمعلم — لا يظهر للطالب<textarea value={goal.learning?.teacherInstructions || ''} onChange={event => updateGoal({ learning: { ...goal.learning, teacherInstructions: event.target.value } })}/></label><label className="full">المثال الذي يظهر أثناء التعلّم<textarea value={textOf(goal.learning?.example)} onChange={event => updateGoal({ learning: { ...goal.learning, example: event.target.value } })}/></label></div></div>
        <div className="jr-editor-section"><h3>2 · أجرّب بنفسي</h3><div className="jr-fields"><label>طريقة الاستجابة<select value={goal.check?.mode || 'oral'} onChange={event => updateGoal({ check: { ...goal.check, mode: event.target.value } })}><option value="oral">شفهي أمام المعلم</option><option value="reading">قراءة أمام المعلم</option><option value="writing">إجابة مكتوبة بلوحة المفاتيح</option><option value="action">فعل أو عمل يلاحظه المعلم</option></select></label><label className="full">التعليمات التي يراها الطفل<textarea value={goal.check?.prompt || ''} onChange={event => updateGoal({ check: { ...goal.check, prompt: event.target.value } })}/><small>لا تضع كلمة الإجابة في تعليمات تسمية الأشياء.</small></label><label className="full">نص القراءة أو النص المطلوب في المحاولة<textarea value={goal.check?.displayText || ''} onChange={event => updateGoal({ check: { ...goal.check, displayText: event.target.value } })}/><small>اتركه فارغاً في التسمية والإملاء عندما يكون ظهور الجواب تلقيناً.</small></label><label className="full">إرشادات المعلم — لا تظهر للطالب<textarea value={textOf(goal.check?.teacherInstructions)} onChange={event => updateGoal({ check: { ...goal.check, teacherInstructions: event.target.value } })}/></label><label className="full">معايير الملاحظة — معيار في كل سطر<textarea value={toLines(goal.check?.criteria)} onChange={event => updateGoal({ check: { ...goal.check, criteria: event.target.value.split('\n') } })}/></label><label className="full">حدود ما يثبته هذا الدليل<textarea value={goal.check?.evidenceScope || ''} onChange={event => updateGoal({ check: { ...goal.check, evidenceScope: event.target.value } })}/></label></div></div>
        <div className="jr-editor-section"><h3>3 · المساعدة</h3><label className="jr-form-label">خطوات الدعم — خطوة في كل سطر<textarea value={toLines(goal.help?.steps)} onChange={event => updateGoal({ help: { ...goal.help, steps: event.target.value.split('\n') } })}/></label><label className="jr-form-label">تفصيل الدعم للمعلم — لا يظهر للطالب<textarea value={goal.help?.teacherInstructions || ''} onChange={event => updateGoal({ help: { ...goal.help, teacherInstructions: event.target.value } })}/></label><p className="jr-field-help">يُسجّل طلب المساعدة قبل عرض هذه الخطوات.</p></div>
        <div className="jr-editor-section"><h3>وسائط التعليم</h3><div className="jr-fields"><MediaField kind="image" goal={goal} update={updateGoal} busy={busy} onError={onError}/><MediaField kind="audio" goal={goal} update={updateGoal} busy={busy} onError={onError}/></div></div>
        <div className="jr-editor-section"><h3>الخطوات السابقة</h3><label className="jr-form-label">معرّفات الأهداف — معرّف في كل سطر<textarea value={asList(goal.prerequisites).join('\n')} onChange={event => updateGoal({ prerequisites: lines(event.target.value) })}/></label><p className="jr-field-help">معرّف هذا الهدف: <bdi>{goal.id}</bdi>. تظل الأهداف السابقة إرشاداً للمعلم، ولا يُستنتج إتقانها من نقاط لعبة.</p></div>
        <div className="jr-editor-actions"><button className="jr-secondary" onClick={() => moveGoal(-1)} disabled={goals[0]?.id === goal.id}><ArrowUp size={15}/>تقديم الهدف</button><button className="jr-secondary" onClick={() => moveGoal(1)} disabled={goals.at(-1)?.id === goal.id}><ArrowDown size={15}/>تأخير الهدف</button><span className="jr-field-help">لإخفائه مع الاحتفاظ بالسجل، أوقف إتاحته.</span></div>
      </section> : <div className="jr-empty">اختر هدفاً لتحريره.</div>}</div>}
    {section === 'worlds' && <div className="jr-manager-grid"><aside className="jr-side-list">{worlds.map(item => <button className={selectedWorld === item.id ? 'active' : ''} key={item.id} onClick={() => setSelectedWorld(item.id)}><strong>{item.id} · {item.title}</strong><small>{item.enabled === false ? 'متوقف' : 'مفعّل'}</small></button>)}</aside>{world && <section className="jr-editor"><h2>العالم: {world.title}</h2><label className="jr-toggle"><input type="checkbox" checked={world.enabled !== false} onChange={event => updateWorld({ enabled: event.target.checked })}/>إتاحة هذا العالم وأهدافه</label><div className="jr-fields"><label>العنوان<input value={world.title || ''} onChange={event => updateWorld({ title: event.target.value })}/></label><label>الرمز<input value={world.icon || ''} maxLength={20} onChange={event => updateWorld({ icon: event.target.value })}/></label><label className="full">الوصف<textarea value={world.description || ''} onChange={event => updateWorld({ description: event.target.value })}/></label></div></section>}</div>}
    {section === 'sources' && <section className="jr-editor"><h2>أنشطة من المحتوى الحالي</h2><p className="jr-field-help">هذه الأنشطة مرتبطة بمصادرها داخل المكتبة. تتحكم هنا في ظهورها بالرحلة، وتعدّل الأسئلة والتسجيلات في لوحة النشاط الأصلية.</p>{sourceActivities.map(activity => { const override = asList(config.activities).find(item => item.id === activity.id) || activity; return <article className="jr-source-edit" key={activity.id}><div><h3>{activity.title}</h3><p>{activity.description}</p></div><label className="jr-toggle"><input type="checkbox" checked={override.enabled !== false} onChange={event => updateActivity(activity.id,{ enabled: event.target.checked })}/>متاح في الرحلة</label><a className="jr-secondary" href={activity.href} target="_blank" rel="noreferrer">افتح المصدر <ExternalLink size={14}/></a></article>; })}{!sourceActivities.length && <div className="jr-empty">لا توجد مصادر متاحة حالياً.</div>}</section>}
  </>;
}
