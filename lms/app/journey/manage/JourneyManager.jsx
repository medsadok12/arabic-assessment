'use client';
import { useCallback, useEffect, useRef, useState } from 'react';
import Link from 'next/link';
import dynamic from 'next/dynamic';
import { ArrowLeft, BookOpen, PlayCircle, Save, Settings, ShieldCheck, Users } from 'lucide-react';
import { asList } from '../journey-ui';

const JourneyReviewDesk = dynamic(() => import('./JourneyReviewDesk'));
const JourneyContentEditor = dynamic(() => import('./JourneyContentEditor'));
const SelfLearningOverview = dynamic(() => import('./SelfLearningOverview'));

export default function JourneyManager({ role }) {
  const isAdmin = ['admin', 'super_admin'].includes(role);
  const [tab, setTab] = useState('self');
  const [managed, setManaged] = useState(null);
  const [config, setConfig] = useState(null);
  const [dirty, setDirty] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');
  const [grantStudent, setGrantStudent] = useState('');
  const [teacherIds, setTeacherIds] = useState([]);
  const locked = useRef(false);

  const load = useCallback(async () => {
    if (!isAdmin) return;
    setError('');
    try {
      const [legacyResponse, selfResponse] = await Promise.all([
        fetch('/api/learning-journey/manage', { cache: 'no-store' }),
        fetch('/api/learning-journey/self/manage', { cache: 'no-store' }),
      ]);
      const [body, selfBody] = await Promise.all([legacyResponse.json(), selfResponse.json()]);
      if (!legacyResponse.ok || !selfResponse.ok) throw new Error(body.error || selfBody.error || 'تعذّر تحميل الإدارة.');
      const students = [...new Map([...asList(body.students), ...asList(selfBody.students)].map(student => [student.id, student])).values()];
      setManaged({ ...body, students });
      setConfig({ ...body.config, settings: { ...body.settings, ...body.config?.settings }, worlds: body.config?.worlds || body.catalog?.worlds || [], goals: body.config?.goals || body.catalog?.goals || [], activities: body.config?.activities || [] });
      setDirty(false);
    } catch (err) { setError(err.message); }
  }, [isAdmin]);
  useEffect(() => { if (isAdmin && ['content','settings','access'].includes(tab) && !managed) load(); }, [load, isAdmin, tab, managed]);
  useEffect(() => {
    if (!dirty) return;
    const warn = event => { event.preventDefault(); event.returnValue = ''; };
    window.addEventListener('beforeunload', warn);
    return () => window.removeEventListener('beforeunload', warn);
  }, [dirty]);

  function change(next) { setConfig(previous => typeof next === 'function' ? next(previous) : next); setDirty(true); setNotice(''); }
  async function saveConfig() {
    if (locked.current || !config) return;
    locked.current = true; setBusy(true); setError(''); setNotice('');
    try {
      const response = await fetch('/api/learning-journey/manage', { method: 'PUT', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ action: 'save-config', version: managed.version, config }) });
      const body = await response.json();
      if (!response.ok) throw new Error(body.error || 'لم يُحفظ التعديل.');
      setNotice('حُفظ محتوى الرحلة. يظهر التحديث للطلاب عند فتح الرحلة أو تحديثها.');
      await load();
    } catch (err) { setError(err.message); }
    finally { locked.current = false; setBusy(false); }
  }
  function selectStudent(id) {
    setGrantStudent(id);
    const grants = managed?.grants;
    const value = Array.isArray(grants) ? grants.find(item => item.studentId === id) : grants?.[id];
    setTeacherIds(asList(Array.isArray(value) ? value : value?.teacherIds));
    setNotice('');
  }
  async function saveGrant() {
    if (locked.current || !grantStudent) return;
    locked.current = true; setBusy(true); setError('');
    try {
      const grant = asList(managed.grants).find(item => item.studentId === grantStudent);
      const response = await fetch('/api/learning-journey/manage', { method: 'PUT', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ action: 'grant', studentId: grantStudent, teacherIds, version: grant?.version || null }) });
      const body = await response.json();
      if (!response.ok) throw new Error(body.error || 'تعذّر حفظ صلاحية المتابعة.');
      setNotice('حُفظ المعلمون المسموح لهم بمتابعة رحلة هذا الطالب.');
      await load();
    } catch (err) { setError(err.message); }
    finally { locked.current = false; setBusy(false); }
  }
  const tabs = [['self','التعلّم الذاتي',PlayCircle],['reviews','السجل السابق',Users], ...(isAdmin ? [['content','المرجع التربوي',BookOpen],['settings','الإعدادات',Settings],['access','صلاحيات المتابعة',ShieldCheck]] : [])];

  return <main className="jr-page" dir="rtl"><div className="jr-topline"><Link href={isAdmin ? '/bogga' : '/teacher'}>لوحة الأكاديمية</Link><span>إدارة الرحلة التعليمية</span><div className="jr-toplinks"><Link href="/journey">جرّب تجربة المتعلم <ArrowLeft size={16}/></Link></div></div>
    <div className="jr-manage-heading"><div><span className="jr-eyebrow">الصورة والصوت والمحاولة</span><h1>رحلة الطفل المستقلة</h1><p>تابع التعلم المحفوظ، وراجع المواد التي يستخدمها الطفل بنفسه.</p></div><Link className="jr-primary" href="/journey">افتح الرحلة</Link></div>
    {error && <div className="jr-error" role="alert">{error}<button disabled={busy} onClick={load}>تحديث الإدارة</button></div>}{notice && <div className="jr-notice" role="status">{notice}</div>}
    <nav className="jr-tabs jr-manager-tabs" aria-label="أقسام إدارة الرحلة">{tabs.map(([id,label,Icon]) => <button key={id} className={tab === id ? 'active' : ''} aria-current={tab === id ? 'page' : undefined} onClick={() => setTab(id)}><Icon size={18}/>{label}</button>)}</nav>
    {tab === 'self' && <SelfLearningOverview isAdmin={isAdmin}/>}
    {tab === 'reviews' && <JourneyReviewDesk isAdmin={isAdmin}/>}
    {isAdmin && ['content','settings','access'].includes(tab) && !config && !error && <div className="jr-loading">نحمّل المحتوى والإعدادات…</div>}
    {isAdmin && tab === 'content' && asList(managed?.validationIssues).length > 0 && <div className="jr-notice">توجد مسودات تحتاج استكمالاً أو تصحيحاً. تظهر ملاحظتها عند اختيارها من قائمة الأهداف، وتبقى مخفية عن الطلاب.</div>}
    {isAdmin && tab === 'content' && config && <JourneyContentEditor config={config} catalog={managed.catalog} onChange={change} busy={busy} onError={setError}/>}
    {isAdmin && tab === 'settings' && config && <section className="jr-editor"><h2>إعدادات الرحلة</h2><div className="jr-fields"><label>عنوان الرحلة<input value={config.settings?.title || ''} maxLength={100} onChange={event => change({ ...config, settings: { ...config.settings, title: event.target.value } })}/></label><label className="full">رسالة البداية<textarea value={config.settings?.description || ''} maxLength={600} onChange={event => change({ ...config, settings: { ...config.settings, description: event.target.value } })}/></label></div>{[['enabled','إتاحة الرحلة للطلاب'],['soundEnabled','إتاحة التسجيلات الصوتية في أهداف الرحلة'],['imageEnabled','إظهار الصور في أهداف الرحلة'],['motionEnabled','إتاحة الحركات البصرية الخفيفة'],['mascotEnabled','إظهار فهيم في واجهة الرحلة']].map(([key,label]) => <label className="jr-toggle" key={key}><input type="checkbox" checked={config.settings?.[key] !== false} onChange={event => change({ ...config, settings: { ...config.settings, [key]: event.target.checked } })}/>{label}</label>)}<p className="jr-field-help">إيقاف صورة أو تسجيل يخفيه مع الاحتفاظ برابطه. تظل إعدادات الألعاب الأصلية تحت إدارتها الخاصة.</p></section>}
    {isAdmin && tab === 'access' && managed && <section className="jr-editor"><h2>من يتابع رحلة كل طفل؟</h2><p className="jr-field-help">اختر الطالب ثم المعلمين الذين يمكنهم الاطلاع على تقدمه. يتعلم الطفل ويواصل بنفسه؛ لا تتوقف رحلته على موافقة المعلم. يحتفظ المدير بصلاحية المتابعة.</p><label className="jr-form-label">الطالب<select value={grantStudent} onChange={event => selectStudent(event.target.value)}><option value="">اختر طالباً</option>{asList(managed.students).map(student => <option key={student.id} value={student.id}>{student.name || student.id}</option>)}</select></label>{grantStudent && <><div className="jr-checklist">{asList(managed.reviewers).map(teacher => <label key={teacher.id}><input type="checkbox" checked={teacherIds.includes(teacher.id)} onChange={event => setTeacherIds(event.target.checked ? [...teacherIds, teacher.id] : teacherIds.filter(id => id !== teacher.id))}/><span>{teacher.name || teacher.id}</span></label>)}{!asList(managed.reviewers).length && <p>لا توجد حسابات معلمين متاحة في القائمة.</p>}</div><button className="jr-primary" disabled={busy} onClick={saveGrant}><Save size={17}/>حفظ صلاحيات هذا الطالب</button></>}</section>}
    {isAdmin && config && ['content','settings'].includes(tab) && <div className="jr-editor-sticky"><span>{dirty ? 'توجد تعديلات لم تُحفظ بعد' : 'المحتوى محفوظ'}</span><button className="jr-primary" disabled={busy || !dirty} onClick={saveConfig}><Save size={17}/>{busy ? 'جارٍ الحفظ…' : 'حفظ التعديلات'}</button></div>}
  </main>;
}
