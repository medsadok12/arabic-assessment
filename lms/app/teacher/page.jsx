'use client';
import { useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';
import { createClient } from '../../lib/supabase';
import Navbar from '../../components/Navbar';
import TeacherSpace from '../../components/TeacherSpace';
import LifeSceneSimulator from '../../components/LifeSceneSimulator';
import NotificationBell from '../../components/NotificationBell';
import SceneInboxButton from '../../components/SceneInboxButton';
import StudentProfilePanel from '../../components/StudentProfilePanel';
import { getRole } from '../../lib/auth-role';

const TIME_SLOTS = Array.from({ length: 288 }, (_, i) => {
  const mins = i * 5;
  const h = Math.floor(mins / 60);
  const m = mins % 60;
  return `${String(h).padStart(2, '0')}:${String(m).padStart(2, '0')}`;
});

const MONTHS_AR  = ['يناير','فبراير','مارس','أبريل','مايو','يونيو','يوليو','أغسطس','سبتمبر','أكتوبر','نوفمبر','ديسمبر'];
const DAYS_AR    = ['الأحد','الاثنين','الثلاثاء','الأربعاء','الخميس','الجمعة','السبت'];
const LEVEL_AR   = ['','الأول','الثاني','الثالث','الرابع','الخامس','السادس','السابع'];
const SECTIONS   = ['أ','ب','ج','د','هـ','و'];

function fmtDate(iso) {
  if (!iso) return '';
  const [y, m, d] = iso.split('-');
  return `${parseInt(d)} ${MONTHS_AR[parseInt(m) - 1]} ${y}`;
}
function fmtDateShort(iso) {
  if (!iso) return '';
  const [, m, d] = iso.split('-');
  return `${parseInt(d)} ${MONTHS_AR[parseInt(m) - 1]}`;
}
function dayName(iso) {
  return DAYS_AR[new Date(iso).getDay()];
}

function sessionMessage(s, teacherName, link) {
  return `📚 *دعوة حصة — أكاديمية عارم*\n\nالموضوع: ${s.subject || 'حصة عامة'}\nالمعلم: ${teacherName}\nالتاريخ: ${fmtDate(s.session_date)}\nالوقت: ${s.start_time?.slice(0,5)}\nالمدة: ${s.duration_minutes} دقيقة\n\n🎥 رابط الانضمام:\n${link ?? 'لا يتوفر رابط بعد'}`;
}

const EMPTY_FORM   = { studentName: '', studentEmail: '', sessionDate: '', startTime: '', durationMinutes: '60', subject: '' };
const EMPTY_INVITE = { studentName: '', studentEmail: '' };

export default function TeacherPage() {
  const supabase = createClient();
  const router   = useRouter();

  const [user,         setUser]         = useState(null);
  // صلاحيات فرعية مُفوَّضة صراحة من super_admin (راجع lib/teacher-permissions.js
  // وTeacherPermissionsPanel.jsx) — تتحكم فقط بظهور روابط إضافية هنا؛ الحماية
  // الفعلية على مستوى الخادم في assessment-cms/layout.jsx.
  const [assessmentCmsAccess, setAssessmentCmsAccess] = useState(false);
  const [sessions,     setSessions]     = useState([]);
  const [students,     setStudents]     = useState([]);
  const [loading,      setLoading]      = useState(true);
  const [showModal,    setShowModal]    = useState(false);
  const [editSession,  setEditSession]  = useState(null);
  const [form,         setForm]         = useState(EMPTY_FORM);
  const [saving,       setSaving]       = useState(false);
  const [msg,          setMsg]          = useState(null);
  const [cancelling,   setCancelling]   = useState(null);
  const [copied,       setCopied]       = useState(null);
  const [activeTab,    setActiveTab]    = useState('sessions');
  const [inviteFor,    setInviteFor]    = useState(null);
  const [inviteForm,   setInviteForm]   = useState(EMPTY_INVITE);
  const [inviteSaving, setInviteSaving] = useState(false);
  const [inviteMsg,    setInviteMsg]    = useState(null);
  // Notes state
  const [notesFor,     setNotesFor]     = useState(null);
  const [notesText,    setNotesText]    = useState('');
  const [notesSaving,  setNotesSaving]  = useState(false);
  // Complete session state
  const [completeFor,    setCompleteFor]    = useState(null);
  const [recordingUrl,   setRecordingUrl]   = useState('');
  const [completeSaving, setCompleteSaving] = useState(false);
  const [completeNotes,  setCompleteNotes]  = useState('');
  const [recordingError, setRecordingError] = useState(false);
  // Calendar week offset
  const [weekOffset,   setWeekOffset]   = useState(0);
  // Student profile panel
  const [profileStudent, setProfileStudent] = useState(null);
  // Class picker state for session modal
  const [pickerClass,       setPickerClass]       = useState('');
  const [selectedStudents,  setSelectedStudents]  = useState([]);
  // My student roster (with level/section)
  const [myStudents,   setMyStudents]   = useState([]);
  const [rosterForm,   setRosterForm]   = useState({ student_name:'', student_email:'', level:'1', section:'أ', age:'' });
  const [rosterSaving, setRosterSaving] = useState(false);
  const [rosterMsg,    setRosterMsg]    = useState(null);
  // Homework state
  const [homework,     setHomework]     = useState([]);
  const [hwForm,       setHwForm]       = useState({ title:'', description:'', student_email:'', student_name:'', due_date:'' });
  const [hwSaving,     setHwSaving]     = useState(false);
  const [hwMsg,        setHwMsg]        = useState(null);
  // Support students for new session
  const [showSupport,          setShowSupport]          = useState(false);
  const [supportPickerClass,   setSupportPickerClass]   = useState('');
  const [selectedSupport,      setSelectedSupport]      = useState([]);
  // Colleague invite for new session
  const [showColleague,        setShowColleague]        = useState(false);
  const [colleagues,           setColleagues]           = useState([]);
  const [colleaguesLoading,    setColleaguesLoading]    = useState(false);
  const [selectedColleague,    setSelectedColleague]    = useState(null);
  // Pending invites received by this teacher
  const [pendingInvites,       setPendingInvites]       = useState([]);
  const [inviteResponding,     setInviteResponding]     = useState(null);
  const [startedIds,           setStartedIds]           = useState(new Set());
  const [startingId,           setStartingId]           = useState(null);
  const [personalMeetLink,     setPersonalMeetLink]     = useState('');
  const [meetLinkSaving,       setMeetLinkSaving]       = useState(false);
  const [meetLinkMsg,          setMeetLinkMsg]          = useState(null);

  const set    = k => e => setForm(p => ({ ...p, [k]: e.target.value }));
  const setInv = k => e => setInviteForm(p => ({ ...p, [k]: e.target.value }));

  async function startSession(s) {
    const link = s.meet_link ?? personalMeetLink ?? null;
    if (!link) {
      setActiveTab('settings');
      setMeetLinkMsg({ type: 'error', text: '⬆️ أضف رابط Google Meet الشخصي ثم اضغط حفظ' });
      return;
    }
    setStartingId(s.id);
    try {
      const res  = await fetch('/api/teacher/sessions', {
        method:  'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body:    JSON.stringify({ id: s.id, status: 'active', meet_link: link }),
      });
      const data = await res.json();
      if (!res.ok) {
        setMsg({ type: 'error', text: data.error || 'فشل بدء الحصة — حاول مرة أخرى' });
        return;
      }
      // تحديث sessions المحلية بالرد الفعلي من DB حتى يعكس refresh الحالة الصحيحة
      const updated = data.session ?? { ...s, status: 'active', meet_link: link };
      setSessions(prev => prev.map(x => x.id === s.id ? updated : x));
      setStartedIds(prev => new Set([...prev, s.id]));
      window.open(link, '_blank', 'noopener');
    } catch {
      setMsg({ type: 'error', text: 'خطأ في الاتصال — تحقق من الإنترنت وحاول مرة أخرى' });
    } finally {
      setStartingId(null);
    }
  }

  async function saveMeetLink() {
    const link = personalMeetLink.trim();
    if (!link) { setMeetLinkMsg({ type:'error', text:'أدخل رابط Google Meet أولاً' }); return; }
    if (!link.startsWith('http')) { setMeetLinkMsg({ type:'error', text:'الرابط يجب أن يبدأ بـ https://' }); return; }
    setMeetLinkSaving(true); setMeetLinkMsg(null);
    const { error } = await supabase.auth.updateUser({ data: { meet_link: link } });
    if (error) {
      setMeetLinkMsg({ type:'error', text:'فشل الحفظ — ' + error.message });
    } else {
      setMeetLinkMsg({ type:'ok', text:'✅ تم حفظ رابط Google Meet بنجاح — يمكنك الآن ابدأ الحصة' });
      setUser(prev => prev ? { ...prev, user_metadata: { ...prev.user_metadata, meet_link: link } } : prev);
    }
    setMeetLinkSaving(false);
  }

  // Live clock — refreshes every second to drive per-session countdown badges
  const [now, setNow] = useState(() => new Date());
  useEffect(() => {
    const id = setInterval(() => setNow(new Date()), 1000);
    return () => clearInterval(id);
  }, []);

  // Auto-clear msg after 6 seconds
  useEffect(() => {
    if (!msg) return;
    const t = setTimeout(() => setMsg(null), 6000);
    return () => clearTimeout(t);
  }, [msg]);

  function sessionCountdown(s) {
    const dt   = new Date(`${s.session_date}T${s.start_time}`);
    const diff = dt - now;
    if (diff <= 0) {
      const endDT = new Date(dt.getTime() + (s.duration_minutes || 60) * 60000);
      if (now >= endDT) return { label: '⏹️ انتهت', active: false, ended: true };
      return { label: '🔴 الآن', active: true };
    }
    if (diff < 86400000) {
      const totalSecs = Math.floor(diff / 1000);
      const hh = Math.floor(totalSecs / 3600);
      const mm = Math.floor((totalSecs % 3600) / 60);
      const ss = totalSecs % 60;
      const label = hh > 0
        ? `⏱️ ${String(hh).padStart(2,'0')}:${String(mm).padStart(2,'0')}:${String(ss).padStart(2,'0')}`
        : `⏱️ ${String(mm).padStart(2,'0')}:${String(ss).padStart(2,'0')}`;
      return { label, active: false };
    }
    const d = Math.floor(diff / 86400000);
    return { label: `📆 بعد ${d} ${d === 1 ? 'يوم' : 'أيام'}`, active: false };
  }

  // Load colleagues whenever date+time change inside modal (with colleague section open)
  useEffect(() => {
    if (!showModal || editSession || !showColleague || !form.sessionDate || !form.startTime) return;
    setColleaguesLoading(true);
    setSelectedColleague('');
    fetch(`/api/teacher/colleagues?date=${form.sessionDate}&time=${form.startTime}`)
      .then(r => r.json())
      .then(d => { setColleagues(d.teachers ?? []); setColleaguesLoading(false); })
      .catch(() => setColleaguesLoading(false));
  }, [form.sessionDate, form.startTime, showColleague, showModal]);

  useEffect(() => {
    supabase.auth.getUser().then(({ data: { user: u } }) => {
      if (!u) { router.push('/auth/login'); return; }
      if (getRole(u) !== 'teacher') { router.push('/dashboard'); return; }
      setUser(u);
      setPersonalMeetLink(u.user_metadata?.meet_link ?? '');
    });
  }, []);

  // مستقل عمداً عن Promise.all بيانات اللوحة الرئيسية أدناه — فشله لا يجب
  // أن يؤثر على تحميل الحصص/الطلاب الأساسية.
  useEffect(() => {
    if (!user) return;
    fetch('/api/bogga/teacher-permissions/my').then(r => r.json())
      .then(d => setAssessmentCmsAccess(!!d.tabKeys?.includes('assessment_cms')))
      .catch(() => {});
  }, [user]);

  useEffect(() => {
    if (!user) return;
    Promise.all([
      fetch('/api/teacher/sessions').then(r => r.json()),
      fetch('/api/teacher/students').then(r => r.json()),
      fetch('/api/teacher/homework').then(r => r.json()),
      fetch('/api/teacher/my-students').then(r => r.json()),
      fetch('/api/teacher/teacher-invites').then(r => r.json()),
    ]).then(([sd, st, hw, ms, inv]) => {
      setSessions(sd.sessions ?? []);
      setStudents(st.students ?? []);
      setHomework(hw.homework ?? []);
      setMyStudents(ms.students ?? []);
      setPendingInvites(inv.invites ?? []);
      setLoading(false);
    }).catch(() => setLoading(false));
  }, [user]);

  const today      = new Date().toISOString().slice(0, 10);
  // active+today → upcoming حتى يرى المعلم الحصة الجارية
  // active+ماضٍ → past لئلا تختفي إن تجاوزت منتصف الليل دون إنهاء
  const upcoming = sessions.filter(s =>
    (s.status === 'scheduled' || s.status === 'active') && s.session_date >= today);
  const past     = sessions.filter(s =>
    s.status === 'completed' || s.status === 'cancelled' ||
    (s.status === 'active'    && s.session_date < today) ||
    (s.status === 'scheduled' && s.session_date < today));

  // ── 30-minute teacher banner ──
  const bannerSession      = upcoming[0] ?? null;
  const bannerDT           = bannerSession ? new Date(`${bannerSession.session_date}T${bannerSession.start_time}`) : null;
  const bannerDiffMs       = bannerDT ? bannerDT - now : null;
  const bannerDiffMins     = bannerDiffMs != null ? bannerDiffMs / 60000 : null;
  const bannerAlreadyStart = bannerSession
    ? (startedIds.has(bannerSession.id) || bannerSession.status === 'active')
    : false;
  // هل انتهت الحصة فعلياً (تجاوزت وقت البداية + المدة)؟
  const bannerEndDT        = bannerDT && bannerSession
    ? new Date(bannerDT.getTime() + (bannerSession.duration_minutes || 60) * 60000)
    : null;
  const bannerSessionEnded = bannerEndDT ? now >= bannerEndDT : false;
  // البانر يظهر: ضمن نافذة 30 دقيقة، أو دائماً إذا الحصة active في DB
  const showBanner = bannerAlreadyStart
    || (bannerDiffMins != null && bannerDiffMins <= 30 && bannerDiffMins > -120);
  const bannerIsLive = bannerDiffMins != null && bannerDiffMins <= 0 && !bannerSessionEnded;

  const weekStart  = (() => { const d = new Date(); d.setDate(d.getDate() - d.getDay()); return d.toISOString().slice(0, 10); })();
  const monthStart = new Date().toISOString().slice(0, 7) + '-01';
  const thisWeek   = upcoming.filter(s => s.session_date >= weekStart).length;
  const thisMonth  = upcoming.filter(s => s.session_date >= monthStart).length;
  const totalStudents = new Set(sessions.map(s => s.student_email || s.student_name)).size;

  // ── Calendar helpers ──
  const calWeekDays = Array.from({ length: 7 }, (_, i) => {
    const d = new Date();
    d.setDate(d.getDate() - d.getDay() + i + weekOffset * 7);
    return d.toISOString().slice(0, 10);
  });

  // ── Session modal ──
  function openCreate() {
    setForm(EMPTY_FORM); setEditSession(null); setShowModal(true); setMsg(null);
    setPickerClass(''); setSelectedStudents([]);
    setShowSupport(false); setSupportPickerClass(''); setSelectedSupport([]);
    setShowColleague(false); setSelectedColleague(null); setColleagues([]);
  }
  function openEdit(s) {
    setForm({
      studentName: s.student_name, studentEmail: s.student_email ?? '',
      sessionDate: s.session_date, startTime: s.start_time?.slice(0, 5),
      durationMinutes: String(s.duration_minutes), subject: s.subject ?? '',
    });
    setEditSession(s); setShowModal(true); setMsg(null);
  }

  async function handleSubmit(e) {
    e.preventDefault();
    // Require at least one student (from chips or manual fields)
    const hasStudents = selectedStudents.length > 0 || form.studentName;
    if (!hasStudents || !form.sessionDate || !form.startTime) {
      setMsg({ type: 'error', text: 'يرجى تحديد طالب والتاريخ والوقت' }); return;
    }
    setSaving(true); setMsg(null);

    let body;
    if (editSession) {
      body = { id: editSession.id, ...form, durationMinutes: parseInt(form.durationMinutes) || 60 };
    } else if (selectedStudents.length > 0) {
      body = {
        students:          selectedStudents.map(s => ({ name: s.name, email: s.email })),
        sessionDate:       form.sessionDate,
        startTime:         form.startTime,
        durationMinutes:   parseInt(form.durationMinutes) || 60,
        subject:           form.subject,
        supportStudents:  selectedSupport.map(s => ({ name: s.name, email: s.email })),
        invitedTeacher:   selectedColleague || null,
      };
    } else {
      body = {
        ...form,
        durationMinutes:  parseInt(form.durationMinutes) || 60,
        supportStudents:  selectedSupport.map(s => ({ name: s.name, email: s.email })),
        invitedTeacher:   selectedColleague || null,
      };
    }

    const res  = await fetch('/api/teacher/sessions', { method: editSession ? 'PATCH' : 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) });
    const data = await res.json();
    if (!res.ok) { setMsg({ type: 'error', text: data.error }); setSaving(false); return; }

    if (editSession) {
      setSessions(prev => prev.map(s => s.id === editSession.id ? data.session : s));
      setMsg({ type: 'success', text: '✅ تمّ تعديل الحصة بنجاح' });
    } else {
      const newSessions = data.sessions ?? [data.session];
      setSessions(prev => [...prev, ...newSessions].sort((a, b) =>
        a.session_date.localeCompare(b.session_date) || a.start_time.localeCompare(b.start_time)));
      setMsg({ type: 'success', text: `✅ تمّت جدولة ${newSessions.length} حصة${newSessions.length > 1 ? '' : ''}` });
    }
    setShowModal(false); setSaving(false);
  }

  async function handleCancel(id) {
    if (!confirm('هل تريد إلغاء هذه الحصة؟')) return;
    setCancelling(id);
    const res = await fetch('/api/teacher/sessions', { method: 'DELETE', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ id }) });
    if (res.ok) setSessions(prev => prev.map(s => s.id === id ? { ...s, status: 'cancelled' } : s));
    setCancelling(null);
  }

  // ── Notes ──
  function openNotes(s) { setNotesFor(s.id); setNotesText(s.notes || ''); }

  async function saveNotes() {
    setNotesSaving(true);
    const res = await fetch('/api/teacher/sessions', {
      method: 'PATCH', headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ id: notesFor, notes: notesText }),
    });
    if (res.ok) {
      setSessions(prev => prev.map(s => s.id === notesFor ? { ...s, notes: notesText } : s));
      setNotesFor(null);
    }
    setNotesSaving(false);
  }

  // ── Complete session ──
  function openComplete(s) {
    setCompleteFor(s);
    setRecordingUrl('');
    setCompleteNotes('');
    setRecordingError(false);
  }

  async function handleComplete() {
    // يُقبل إما رابط أو ملاحظة توضيحية — لا يجوز إنهاء الحصة بدون أيٍّ منهما
    if (!recordingUrl.trim() && !completeNotes.trim()) { setRecordingError(true); return; }
    setRecordingError(false);
    setCompleteSaving(true);
    const res = await fetch('/api/teacher/sessions', {
      method: 'PATCH', headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        id: completeFor.id,
        status: 'completed',
        recording_url: recordingUrl.trim(),
        notes: completeNotes.trim() || null,
      }),
    });
    if (res.ok) {
      setSessions(prev => prev.map(s => s.id === completeFor.id
        ? { ...s, status: 'completed', recording_url: recordingUrl.trim() } : s));
      setCompleteFor(null);
    }
    setCompleteSaving(false);
  }

  // ── Invite ──
  function openInvite(s) { setInviteFor(s); setInviteForm(EMPTY_INVITE); setInviteMsg(null); }

  async function handleInvite(e) {
    e.preventDefault();
    if (!inviteForm.studentEmail) { setInviteMsg({ type: 'error', text: 'البريد مطلوب' }); return; }
    setInviteSaving(true); setInviteMsg(null);
    const s = inviteFor;
    const res = await fetch('/api/teacher/invite', {
      method: 'POST', headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        studentName: inviteForm.studentName || 'الطالب', studentEmail: inviteForm.studentEmail,
        teacherName: user.user_metadata?.full_name ?? user.email,
        sessionDate: s.session_date, startTime: s.start_time,
        durationMinutes: s.duration_minutes, subject: s.subject, roomName: s.room_name, meetLink: s.meet_link,
      }),
    });
    const data = await res.json();
    if (!res.ok) { setInviteMsg({ type: 'error', text: data.error }); setInviteSaving(false); return; }
    setInviteMsg({ type: 'success', text: '✅ أُرسل الإيميل بنجاح' });
    setInviteSaving(false);
  }

  // ── Copy / WhatsApp ──
  function effectiveLink(s) { return s.meet_link ?? personalMeetLink ?? ''; }
  function copyLink(s) {
    navigator.clipboard.writeText(effectiveLink(s));
    setCopied(`link-${s.id}`); setTimeout(() => setCopied(null), 2000);
  }
  function copyMessage(s) {
    navigator.clipboard.writeText(sessionMessage(s, user.user_metadata?.full_name ?? user.email, effectiveLink(s)));
    setCopied(`msg-${s.id}`); setTimeout(() => setCopied(null), 2000);
  }
  function shareWhatsApp(s) {
    window.open(`https://wa.me/?text=${encodeURIComponent(sessionMessage(s, user.user_metadata?.full_name ?? user.email, effectiveLink(s)))}`, '_blank', 'noopener');
  }

  if (!user) return null;
  const displayName = user.user_metadata?.full_name ?? user.email;

  return (
    <>
      <style>{`
        .tw { max-width: 1100px; margin: 0 auto; padding: 32px 20px; direction: rtl; }
        .sc { background:#fff; border-radius:14px; border:1.5px solid var(--border);
              padding:16px 20px; display:flex; align-items:flex-start; gap:14px; flex-wrap:wrap; }
        .sc:hover { box-shadow:0 4px 18px rgba(24,95,165,.10); }
        .si { flex:1; min-width:180px; }
        .ss { font-weight:800; font-size:.97rem; color:var(--text); margin-bottom:3px; }
        .sm { font-size:.83rem; color:var(--muted); display:flex; flex-wrap:wrap; gap:10px; }
        .se { font-size:.79rem; color:var(--accent); margin-top:3px; }
        .stat-grid { display:grid; grid-template-columns:repeat(auto-fit,minmax(130px,1fr)); gap:12px; margin-bottom:28px; }
        .stat-b { background:#fff; border:1.5px solid var(--border); border-radius:12px; padding:14px 16px; text-align:center; }
        .stat-v { font-size:1.45rem; font-weight:900; color:var(--primary); }
        .stat-l { font-size:.76rem; color:var(--muted); margin-top:2px; }
        /* Sidebar layout */
        .tw-body { display:flex; gap:20px; align-items:flex-start; }
        .tw-sidebar {
          width: 180px; flex-shrink:0;
          background:#fff; border-radius:16px;
          border:1.5px solid var(--border);
          padding:10px 8px;
          position:sticky; top:80px;
          box-shadow:0 2px 12px rgba(24,95,165,.06);
        }
        .tw-content { flex:1; min-width:0; }
        .side-btn {
          display:flex; align-items:center; gap:9px;
          width:100%; padding:10px 12px;
          border:none; background:transparent; border-radius:10px;
          font-family:inherit; font-size:.88rem; font-weight:600;
          cursor:pointer; color:#475569; text-align:right;
          transition:.15s; white-space:nowrap;
        }
        .side-btn:hover { background:#f0f4f8; color:var(--primary); }
        .side-btn.active { background:var(--primary); color:#fff; font-weight:800; }
        .side-btn .badge {
          margin-right:auto; background:rgba(255,255,255,.25);
          border-radius:20px; padding:1px 7px;
          font-size:.75rem; font-weight:700;
        }
        .side-btn:not(.active) .badge { background:#eef5ff; color:var(--primary); }
        .side-sep { height:1px; background:var(--border); margin:6px 4px; }
        .side-link {
          display:flex; align-items:center; gap:9px;
          width:100%; padding:10px 12px;
          border:none; background:#fffbeb; border-radius:10px;
          font-family:inherit; font-size:.88rem; font-weight:700;
          cursor:pointer; color:#92400e; text-align:right;
          text-decoration:none; margin-top:4px;
          border:1.5px solid #fde68a;
          transition:.15s;
        }
        .side-link:hover { background:#fef3c7; }
        @media(max-width:680px) {
          .tw-body { flex-direction:column; }
          .tw-sidebar { width:100%; position:static; display:flex; flex-wrap:wrap; gap:4px; padding:8px; }
          .side-btn { flex:1; min-width:80px; justify-content:center; }
          .side-sep { display:none; }
          .side-link { flex:1; min-width:120px; justify-content:center; }
        }
        .tab-btn.active { background:#fff; color:var(--primary); box-shadow:0 1px 6px rgba(0,0,0,.1); }
        .modal-overlay { position:fixed; inset:0; background:rgba(0,0,0,.45); z-index:1000;
                         display:flex; align-items:center; justify-content:center; padding:20px; }
        .modal-box { background:#fff; border-radius:18px; padding:32px 28px; width:100%; max-width:480px;
                     max-height:90vh; overflow-y:auto; }
        .stu-table { width:100%; border-collapse:collapse; font-size:.88rem; }
        .stu-table th { background:var(--primary); color:#fff; padding:9px 14px; text-align:right; font-weight:700; }
        .stu-table td { padding:9px 14px; border-bottom:1px solid var(--border); vertical-align:middle; }
        .stu-table tr:last-child td { border-bottom:none; }
        .stu-table tr:nth-child(even) td { background:#f9fbff; }
        .icon-btn { background:transparent; border:none; cursor:pointer; font-size:1.05rem; padding:5px 7px;
                    border-radius:6px; transition:.15s; line-height:1; }
        .icon-btn:hover { background:#f0f4f8; }
        .sc-actions { display:flex; gap:5px; flex-shrink:0; flex-wrap:wrap; justify-content:flex-end; align-items:flex-start; }
        .action-row { display:flex; gap:5px; flex-wrap:wrap; justify-content:flex-end; }
        .invite-panel { margin-top:10px; background:#f0f7ff; border-radius:10px; padding:12px 14px;
                        border:1px solid #bcd4f0; width:100%; }
        .invite-row { display:flex; gap:8px; align-items:flex-end; flex-wrap:wrap; margin-top:8px; }
        .invite-row input { flex:1; min-width:130px; }
        .notes-box { margin-top:10px; background:#fffbeb; border-radius:10px; padding:12px 14px;
                     border:1px solid #fcd34d; width:100%; }
        /* Calendar */
        .cal-grid { display:grid; grid-template-columns:repeat(7,1fr); gap:8px; }
        .cal-day { border-radius:10px; border:1.5px solid var(--border); overflow:hidden; min-height:80px; }
        .cal-day-hdr { padding:6px 8px; font-size:.76rem; font-weight:800; text-align:center; }
        .cal-day-hdr.today { background:var(--primary); color:#fff; }
        .cal-day-hdr.has-sessions { background:#eef5ff; color:var(--primary); }
        .cal-day-hdr.empty { background:#f8fafc; color:var(--muted); }
        .cal-session { padding:4px 6px; font-size:.72rem; background:var(--accent); color:#fff;
                       border-radius:4px; margin:4px; font-weight:700; }
        .cal-session.cancelled { background:#e53e3e; }
        @media(max-width:600px) { .cal-grid { grid-template-columns:repeat(3,1fr); } }
      `}</style>

      <Navbar user={user} />
      <div className="tw">

        {/* Header */}
        <div style={{ display:'flex', alignItems:'center', gap:14, marginBottom:24, flexWrap:'wrap' }}>
          <div>
            <h1 style={{ fontSize:'1.5rem', fontWeight:800, color:'var(--primary)', marginBottom:4 }}>👨‍🏫 لوحة المعلم</h1>
            <p style={{ color:'var(--muted)', fontSize:'.88rem' }}>مرحباً {displayName}</p>
          </div>
          <div style={{ marginRight:'auto', display:'flex', alignItems:'center', gap:10, flexWrap:'wrap' }}>
            <NotificationBell userId={user?.id} role={getRole(user)} lang="ar" />
            <SceneInboxButton />
            <button onClick={openCreate} className="btn btn-accent">
              + جدولة حصة جديدة
            </button>
          </div>
        </div>

        {msg && !showModal && (
          <div className={`alert alert-${msg.type === 'error' ? 'error' : 'success'}`} style={{ marginBottom:20 }}>
            {msg.text}
          </div>
        )}

        {/* ── 30-min pre-session banner ── */}
        {showBanner && bannerSession && (
          <div style={{
            background: bannerAlreadyStart && bannerSessionEnded
              ? 'linear-gradient(135deg,#475569,#334155)'
              : bannerAlreadyStart
                ? 'linear-gradient(135deg,#1a7c40,#15803d)'
                : bannerIsLive
                  ? 'linear-gradient(135deg,#1a7c40,#15803d)'
                  : 'linear-gradient(135deg,#d97706,#b45309)',
            borderRadius:16, padding:'16px 22px', marginBottom:20,
            display:'flex', alignItems:'center', gap:16, flexWrap:'wrap',
            color:'#fff', boxShadow:'0 6px 24px rgba(0,0,0,.18)',
          }}>
            <div style={{ fontSize:'2.2rem', flexShrink:0 }}>
              {bannerAlreadyStart && bannerSessionEnded ? '⏹️' : bannerAlreadyStart ? '🟢' : bannerIsLive ? '🔴' : '⏰'}
            </div>
            <div style={{ flex:1, minWidth:200 }}>
              {bannerAlreadyStart && bannerSessionEnded ? (
                <>
                  <div style={{ fontWeight:900, fontSize:'1.08rem', marginBottom:4 }}>
                    انتهى وقت الحصة — هل أنهيت البث؟
                  </div>
                  <div style={{ opacity:.9, fontSize:'.88rem' }}>
                    {bannerSession.subject || 'حصة عامة'} — {bannerSession.student_name} — {bannerSession.start_time?.slice(0,5)}
                  </div>
                </>
              ) : bannerAlreadyStart ? (
                <>
                  <div style={{ fontWeight:900, fontSize:'1.08rem', marginBottom:4 }}>
                    🟢 الحصة جارية الآن — أنت في البث
                  </div>
                  <div style={{ opacity:.9, fontSize:'.88rem' }}>
                    {bannerSession.subject || 'حصة عامة'} — {bannerSession.student_name} — {bannerSession.start_time?.slice(0,5)}
                  </div>
                </>
              ) : bannerIsLive ? (
                <>
                  <div style={{ fontWeight:900, fontSize:'1.08rem', marginBottom:4 }}>
                    حان وقت الحصة! الطلاب في انتظارك 🎓
                  </div>
                  <div style={{ opacity:.9, fontSize:'.88rem' }}>
                    {bannerSession.subject || 'حصة عامة'} — {bannerSession.student_name} — {bannerSession.start_time?.slice(0,5)}
                  </div>
                </>
              ) : (
                <>
                  <div style={{ fontWeight:900, fontSize:'1.08rem', marginBottom:4 }}>
                    تذكير: لديك حصة بعد {Math.ceil(bannerDiffMins)} دقيقة
                  </div>
                  <div style={{ opacity:.9, fontSize:'.88rem', lineHeight:1.7 }}>
                    يرجى تجهيز العرض التقديمي المخصص وفتح الفصل في الوقت المحدد —
                    الطلاب أجانب وغير ناطقين بالعربية
                  </div>
                </>
              )}
            </div>
            <div style={{ flexShrink:0, display:'flex', flexDirection:'column', gap:8, alignItems:'center' }}>
              {bannerAlreadyStart && bannerSessionEnded ? (
                <button
                  onClick={() => openComplete(bannerSession)}
                  style={{
                    background:'#fff', border:'none', borderRadius:12,
                    padding:'11px 24px', fontWeight:900, fontSize:'.95rem',
                    cursor:'pointer', whiteSpace:'nowrap', color:'#334155',
                    boxShadow:'0 4px 14px rgba(0,0,0,.2)', fontFamily:'inherit',
                  }}>
                  ✅ أنهيت الحصة
                </button>
              ) : (
                <button
                  onClick={() => startSession(bannerSession)}
                  disabled={startingId === bannerSession.id}
                  style={{
                    background:'#fff', border:'none', borderRadius:12,
                    padding:'11px 24px', fontWeight:900, fontSize:'.95rem',
                    cursor: startingId === bannerSession.id ? 'wait' : 'pointer',
                    whiteSpace:'nowrap', color: '#1a7c40',
                    boxShadow:'0 4px 14px rgba(0,0,0,.2)',
                    fontFamily:'inherit',
                    opacity: startingId === bannerSession.id ? .7 : 1,
                  }}>
                  {startingId === bannerSession.id
                    ? '⏳ جارٍ البدء...'
                    : bannerAlreadyStart
                      ? '🎥 دخول البث'
                      : bannerIsLive
                        ? '▶️ ابدأ الحصة الآن'
                        : '🎥 فتح Google Meet'}
                </button>
              )}
              {!(bannerSession.meet_link ?? personalMeetLink) && !bannerAlreadyStart && (
                <div style={{ fontSize:'.75rem', opacity:.85, textAlign:'center' }}>
                  ⚠️ أضف رابطك في <button onClick={() => setActiveTab('settings')}
                    style={{ background:'none', border:'none', color:'#fff', textDecoration:'underline',
                      cursor:'pointer', fontSize:'.75rem', fontFamily:'inherit', fontWeight:700, padding:0 }}>
                    الإعدادات
                  </button>
                </div>
              )}
            </div>
          </div>
        )}

        {/* Stats */}
        <div className="stat-grid">
          {[
            { icon:'📅', val: upcoming.length,   lbl:'حصص قادمة'     },
            { icon:'📆', val: thisWeek,           lbl:'هذا الأسبوع'   },
            { icon:'🗓️', val: thisMonth,          lbl:'هذا الشهر'     },
            { icon:'👥', val: totalStudents,      lbl:'إجمالي الطلاب' },
            { icon:'✅', val: past.filter(s => s.status !== 'cancelled').length, lbl:'حصص منجزة' },
          ].map(s => (
            <div key={s.lbl} className="stat-b">
              <div style={{ fontSize:'1.3rem' }}>{s.icon}</div>
              <div className="stat-v">{s.val}</div>
              <div className="stat-l">{s.lbl}</div>
            </div>
          ))}
        </div>

        {/* Body: sidebar + content */}
        <div className="tw-body">

          {/* ── Sidebar ── */}
          <nav className="tw-sidebar">
            {[
              { key:'sessions', icon:'📅', label:'الحصص',    count: upcoming.length },
              { key:'calendar', icon:'🗓️', label:'التقويم', count: null },
              { key:'roster',   icon:'📒', label:'قائمتي',  count: myStudents.length || null },
              { key:'students', icon:'👥', label:'طلابي',   count: students.length },
              { key:'past',     icon:'📋', label:'السابقة', count: past.length },
              { key:'homework', icon:'📝', label:'الواجبات', count: homework.filter(h => h.status === 'pending').length || null },
              { key:'invites',  icon:'👨‍🏫', label:'دعواتي', count: pendingInvites.filter(i => i.status === 'pending').length || null },
            ].map(t => (
              <button
                key={t.key}
                className={`side-btn${activeTab === t.key ? ' active' : ''}`}
                onClick={() => setActiveTab(t.key)}
              >
                <span>{t.icon}</span>
                <span>{t.label}</span>
                {t.count !== null && <span className="badge">{t.count}</span>}
              </button>
            ))}
            <button
              className={`side-btn${activeTab === 'space' ? ' active' : ''}`}
              onClick={() => setActiveTab('space')}
            >
              <span>🏫</span>
              <span>فضاء المعلم</span>
            </button>
            <button
              className={`side-btn${activeTab === 'simulator' ? ' active' : ''}`}
              onClick={() => setActiveTab('simulator')}
            >
              <span>🎭</span>
              <span>مسرح التعبير</span>
            </button>
            <button
              className={`side-btn${activeTab === 'settings' ? ' active' : ''}`}
              onClick={() => setActiveTab('settings')}
              style={{ borderTop: '1.5px solid var(--border)', marginTop: 4, paddingTop: 12 }}
            >
              <span>⚙️</span>
              <span>الإعدادات</span>
              {!personalMeetLink && <span className="badge" style={{ background:'#e53e3e' }}>!</span>}
            </button>
            <div className="side-sep" />
            <a href="/teacher/logbook" className="side-link">
              <span>📓</span>
              <span>كراس الدروس</span>
            </a>
            <a href="/learn/units" className="side-link">
              <span aria-hidden="true">📘</span>
              <span>وحدات المنهج</span>
            </a>
            <a href="/journey/manage" className="side-link">
              <span>🧭</span>
              <span>متابعة الرحلة التعليمية</span>
            </a>
            <a href="/teacher/stories" className="side-link">
              <span>📚</span>
              <span>إدارة القصص</span>
            </a>
            {assessmentCmsAccess && (
              <a href="/assessment-cms" className="side-link">
                <span>📝</span>
                <span>إدارة التقييمات</span>
              </a>
            )}
          </nav>

          {/* ── Content ── */}
          <div className="tw-content">
        {loading ? (
          <div style={{ textAlign:'center', padding:'40px 0', color:'var(--muted)' }}>جارٍ التحميل...</div>
        ) : (
          <>
            {/* ── روابط سريعة ── */}
            {activeTab === 'sessions' && (
              <div style={{ display:'flex', gap:10, marginBottom:16, flexWrap:'wrap' }}>
                <a href="/teacher/stories" style={{
                  display:'flex', alignItems:'center', gap:10,
                  background:'linear-gradient(135deg,#ecfdf5,#d1fae5)',
                  border:'1.5px solid #86efac', borderRadius:14,
                  padding:'12px 18px', textDecoration:'none', flex:1, minWidth:160,
                  transition:'all .18s',
                }}>
                  <span style={{ fontSize:'1.6rem' }}>📚</span>
                  <div>
                    <div style={{ fontWeight:900, color:'#065f46', fontSize:'.88rem' }}>إدارة القصص</div>
                    <div style={{ color:'#059669', fontSize:'.72rem' }}>أضف وانشر قصصاً للطلاب</div>
                  </div>
                  <span style={{ marginRight:'auto', color:'#059669', fontSize:'.85rem' }}>←</span>
                </a>
                <a href="/teacher/logbook" style={{
                  display:'flex', alignItems:'center', gap:10,
                  background:'linear-gradient(135deg,#fffbeb,#fef3c7)',
                  border:'1.5px solid #fde68a', borderRadius:14,
                  padding:'12px 18px', textDecoration:'none', flex:1, minWidth:160,
                  transition:'all .18s',
                }}>
                  <span style={{ fontSize:'1.6rem' }}>📓</span>
                  <div>
                    <div style={{ fontWeight:900, color:'#78350f', fontSize:'.88rem' }}>كراس الدروس</div>
                    <div style={{ color:'#92400e', fontSize:'.72rem' }}>سجّل وتابع درس اليوم</div>
                  </div>
                  <span style={{ marginRight:'auto', color:'#92400e', fontSize:'.85rem' }}>←</span>
                </a>
              </div>
            )}

            {/* ── UPCOMING SESSIONS ── */}
            {activeTab === 'sessions' && (
              upcoming.length === 0 ? (
                <div className="card" style={{ textAlign:'center', padding:'40px 24px' }}>
                  <div style={{ fontSize:'2.5rem', marginBottom:10 }}>📭</div>
                  <p style={{ color:'var(--muted)' }}>لا توجد حصص قادمة — جدول حصة جديدة!</p>
                </div>
              ) : (
                <div style={{ display:'flex', flexDirection:'column', gap:12 }}>
                  {upcoming.map(s => {
                    const ct = sessionCountdown(s);
                    return (
                    <div key={s.id} className="sc" style={
                      ct.ended  ? { background:'#f8fafc', borderColor:'#cbd5e1', opacity:.85 } :
                      ct.active ? { background:'linear-gradient(135deg,#e8f5e9,#f1f8ff)', borderColor:'#4caf50' } : {}}>
                      <div style={{ fontSize:'1.8rem', paddingTop:2 }}>🎥</div>
                      <div className="si">
                        <div style={{ display:'flex', alignItems:'center', gap:8, flexWrap:'wrap' }}>
                          <div className="ss">{s.subject || 'حصة عامة'}</div>
                          <span style={{ fontSize:'.82rem', fontWeight:700,
                            color: ct.ended ? '#64748b' : ct.active ? '#1a7c40' : 'var(--primary)',
                            background: ct.ended ? '#f1f5f9' : ct.active ? '#d4edda' : '#e8f0fe',
                            borderRadius:20, padding:'2px 10px', whiteSpace:'nowrap' }}>{ct.label}</span>
                        </div>
                        <div className="sm">
                          <span>👤 {s.student_name}</span>
                          <span>📅 {fmtDate(s.session_date)}</span>
                          <span>⏰ {s.start_time?.slice(0, 5)}</span>
                          <span>⏱️ {s.duration_minutes} دقيقة</span>
                        </div>
                        {s.student_email && <div className="se">✉️ {s.student_email}</div>}

                        {inviteFor?.id === s.id && (
                          <div className="invite-panel">
                            <div style={{ fontSize:'.87rem', fontWeight:700, color:'var(--primary)', marginBottom:6 }}>
                              📨 دعوة طالب إضافي
                            </div>
                            <form onSubmit={handleInvite}>
                              <div className="invite-row">
                                <input className="form-input" type="text" placeholder="الاسم (اختياري)"
                                  value={inviteForm.studentName} onChange={setInv('studentName')}
                                  style={{ fontSize:'.85rem', padding:'7px 10px' }} />
                                <input className="form-input" type="email" placeholder="البريد *"
                                  value={inviteForm.studentEmail} onChange={setInv('studentEmail')}
                                  dir="ltr" style={{ fontSize:'.85rem', padding:'7px 10px' }} required />
                                <button type="submit" className="btn btn-accent btn-sm" disabled={inviteSaving}>
                                  {inviteSaving ? '...' : 'إرسال'}
                                </button>
                                <button type="button" className="btn btn-outline btn-sm" onClick={() => setInviteFor(null)}>×</button>
                              </div>
                              {inviteMsg && (
                                <div style={{ marginTop:6, fontSize:'.83rem', color: inviteMsg.type === 'error' ? '#e53e3e' : '#1a7c40', fontWeight:600 }}>
                                  {inviteMsg.text}
                                </div>
                              )}
                            </form>
                          </div>
                        )}
                      </div>

                      <div className="sc-actions">
                        <div className="action-row">
                          <button onClick={() => copyLink(s)} title="نسخ رابط الغرفة" className="icon-btn"
                            style={{ color: copied === `link-${s.id}` ? '#1a7c40' : 'var(--muted)' }}>
                            {copied === `link-${s.id}` ? '✅' : '🔗'}
                          </button>
                          <button onClick={() => copyMessage(s)} title="نسخ رسالة جاهزة" className="icon-btn"
                            style={{ color: copied === `msg-${s.id}` ? '#1a7c40' : 'var(--muted)' }}>
                            {copied === `msg-${s.id}` ? '✅' : '📋'}
                          </button>
                          <button onClick={() => shareWhatsApp(s)} title="مشاركة عبر واتساب" className="icon-btn">💬</button>
                          <button onClick={() => inviteFor?.id === s.id ? setInviteFor(null) : openInvite(s)}
                            title="دعوة طالب إضافي" className="icon-btn"
                            style={{ color: inviteFor?.id === s.id ? 'var(--primary)' : 'var(--muted)' }}>📨</button>
                          <button onClick={() => openEdit(s)} title="تعديل" className="icon-btn">✏️</button>
                        </div>
                        <div className="action-row" style={{ marginTop:4 }}>
                          {ct.ended ? null : (s.status === 'active' || startedIds.has(s.id)) ? (
                            <button onClick={() => window.open(effectiveLink(s), '_blank', 'noopener')}
                              className="btn btn-sm"
                              style={{ background:'#1a7c40', color:'#fff', border:'none' }}>
                              🟢 الحصة جارية الآن — دخول البث
                            </button>
                          ) : (
                            <button onClick={() => startSession(s)}
                              disabled={startingId === s.id}
                              className="btn btn-accent btn-sm"
                              style={{ opacity: startingId === s.id ? .7 : 1, cursor: startingId === s.id ? 'wait' : 'pointer' }}>
                              {startingId === s.id ? '⏳ جارٍ...' : 'ابدأ الحصة 🎥'}
                            </button>
                          )}
                          <button onClick={() => openComplete(s)}
                            className="btn btn-outline btn-sm" style={{ color:'#1a7c40', borderColor:'#1a7c40' }}>
                            ✅ أنهيت الحصة
                          </button>
                          <button onClick={() => handleCancel(s.id)} disabled={cancelling === s.id}
                            className="btn btn-outline btn-sm" style={{ color:'#e53e3e', borderColor:'#e53e3e' }}>
                            {cancelling === s.id ? '...' : 'إلغاء'}
                          </button>
                        </div>
                        <div className="action-row" style={{ marginTop:4 }}>
                          <button
                            onClick={() => inviteFor?.id === s.id ? setInviteFor(null) : openInvite(s)}
                            className="btn btn-outline btn-sm"
                            style={{ color:'var(--primary)', borderColor:'var(--primary)', fontSize:'.82rem' }}>
                            ➕ إضافة طالب
                          </button>
                        </div>
                      </div>
                    </div>
                  );})}
                </div>
              )
            )}

            {/* ── CALENDAR ── */}
            {activeTab === 'calendar' && (
              <div>
                {/* Week navigation */}
                <div style={{ display:'flex', alignItems:'center', justifyContent:'space-between', marginBottom:16 }}>
                  <button className="btn btn-outline btn-sm" onClick={() => setWeekOffset(w => w - 1)}>← الأسبوع السابق</button>
                  <span style={{ fontWeight:800, fontSize:'.93rem', color:'var(--primary)' }}>
                    {weekOffset === 0 ? 'الأسبوع الحالي' : weekOffset > 0 ? `+${weekOffset} أسابيع` : `${weekOffset} أسابيع`}
                  </span>
                  <button className="btn btn-outline btn-sm" onClick={() => setWeekOffset(w => w + 1)}>الأسبوع القادم ←</button>
                </div>
                <div className="cal-grid">
                  {calWeekDays.map(dateStr => {
                    const daySessions = sessions.filter(s => s.session_date === dateStr && s.status !== 'cancelled');
                    const isToday = dateStr === today;
                    const isPast  = dateStr < today;
                    return (
                      <div key={dateStr} className="cal-day" style={{ opacity: isPast ? .6 : 1 }}>
                        <div className={`cal-day-hdr ${isToday ? 'today' : daySessions.length ? 'has-sessions' : 'empty'}`}>
                          <div>{dayName(dateStr)}</div>
                          <div style={{ fontSize:'.82rem', fontWeight: isToday ? 800 : 600 }}>{fmtDateShort(dateStr)}</div>
                        </div>
                        <div style={{ padding:4 }}>
                          {daySessions.length === 0 ? (
                            <div style={{ fontSize:'.7rem', color:'var(--muted)', textAlign:'center', padding:'8px 4px' }}>—</div>
                          ) : (
                            daySessions.map(s => (
                              <div key={s.id} className="cal-session" title={`${s.student_name} — ${s.start_time?.slice(0,5)}`}>
                                {s.start_time?.slice(0,5)} {s.subject ? `· ${s.subject}` : ''}<br/>
                                <span style={{ opacity:.85, fontWeight:400 }}>👤 {s.student_name}</span>
                              </div>
                            ))
                          )}
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>
            )}

            {/* ── STUDENTS & RESULTS ── */}
            {activeTab === 'students' && (() => {
              if (students.length === 0) return (
                <div className="card" style={{ textAlign:'center', padding:'40px 24px' }}>
                  <div style={{ fontSize:'2.5rem', marginBottom:10 }}>👥</div>
                  <p style={{ color:'var(--muted)' }}>لم تجدول أي حصص بعد</p>
                </div>
              );

              const today = new Date().toISOString().slice(0, 10);
              const sevenDaysAgo = new Date(Date.now() - 7*86400000).toISOString().slice(0, 10);

              // Compute activity score per student
              const scored = students.map(st => {
                const attPct = st.attendanceTotal > 0
                  ? Math.round((st.attendedCount / st.attendanceTotal) * 100)
                  : null;
                const daysSince = st.lastActivity
                  ? Math.floor((Date.now() - new Date(st.lastActivity).getTime()) / 86400000)
                  : null;
                const recencyScore = daysSince === null ? 0
                  : daysSince === 0 ? 100
                  : daysSince <= 3 ? 80
                  : daysSince <= 7 ? 60
                  : daysSince <= 14 ? 30
                  : 10;
                const activityScore = (attPct ?? 50) * 0.6 + recencyScore * 0.4;
                const needsAttention = (attPct !== null && attPct < 60)
                  || (st.lastActivity && st.lastActivity < sevenDaysAgo)
                  || (!st.lastActivity && st.sessions > 0);
                return { ...st, attPct, daysSince, activityScore, needsAttention };
              }).sort((a, b) => b.activityScore - a.activityScore);

              const activeCount   = scored.filter(s => s.lastActivity && s.lastActivity >= sevenDaysAgo).length;
              const attentionList = scored.filter(s => s.needsAttention);

              const rankIcon = i => i === 0 ? '🥇' : i === 1 ? '🥈' : i === 2 ? '🥉' : `${i + 1}`;

              return (
                <div style={{ display:'flex', flexDirection:'column', gap:16 }}>
                  {/* Summary chips */}
                  <div style={{ display:'flex', gap:10, flexWrap:'wrap' }}>
                    <div style={{ background:'#f0f9ff', border:'1.5px solid #bae6fd', borderRadius:12, padding:'10px 18px', display:'flex', flexDirection:'column', alignItems:'center', minWidth:90 }}>
                      <span style={{ fontSize:'1.5rem', fontWeight:900, color:'#0369a1' }}>{students.length}</span>
                      <span style={{ fontSize:'.72rem', color:'#64748b', fontWeight:700 }}>إجمالي الطلاب</span>
                    </div>
                    <div style={{ background:'#f0fdf4', border:'1.5px solid #6ee7b7', borderRadius:12, padding:'10px 18px', display:'flex', flexDirection:'column', alignItems:'center', minWidth:90 }}>
                      <span style={{ fontSize:'1.5rem', fontWeight:900, color:'#047857' }}>{activeCount}</span>
                      <span style={{ fontSize:'.72rem', color:'#64748b', fontWeight:700 }}>نشط (7 أيام)</span>
                    </div>
                    <div style={{ background:'#fff7ed', border:'1.5px solid #fcd34d', borderRadius:12, padding:'10px 18px', display:'flex', flexDirection:'column', alignItems:'center', minWidth:90 }}>
                      <span style={{ fontSize:'1.5rem', fontWeight:900, color:'#b45309' }}>{attentionList.length}</span>
                      <span style={{ fontSize:'.72rem', color:'#64748b', fontWeight:700 }}>يحتاج متابعة</span>
                    </div>
                  </div>

                  {/* Ranked table */}
                  <div className="card" style={{ padding:0, overflow:'hidden' }}>
                    <div style={{ padding:'12px 16px', background:'#f8fafc', borderBottom:'1px solid #e2e8f0', fontWeight:800, fontSize:'.88rem', color:'#334155' }}>
                      🏆 ترتيب الطلاب حسب النشاط
                    </div>
                    <div className="table-scroll-wrapper">
                      <table className="stu-table" style={{ minWidth:640 }}>
                        <thead>
                          <tr>
                            <th style={{ textAlign:'center', width:40 }}>#</th>
                            <th>الطالب</th>
                            <th style={{ textAlign:'center' }}>الحضور</th>
                            <th style={{ textAlign:'center' }}>آخر نشاط</th>
                            <th style={{ textAlign:'center' }}>كلمات محفوظة</th>
                            <th style={{ textAlign:'center' }}>آخر تقييم</th>
                            <th style={{ textAlign:'center' }}>الحالة</th>
                          </tr>
                        </thead>
                        <tbody>
                          {scored.map((st, i) => {
                            const latest = st.assessments?.[0];
                            const attColor = st.attPct === null ? '#94a3b8'
                              : st.attPct >= 80 ? '#047857'
                              : st.attPct >= 60 ? '#b45309'
                              : '#b91c1c';
                            const actLabel = st.daysSince === null ? '—'
                              : st.daysSince === 0 ? 'اليوم'
                              : st.daysSince === 1 ? 'أمس'
                              : `منذ ${st.daysSince} يوم`;
                            const statusBadge = st.needsAttention
                              ? <span style={{ background:'#fff7ed', color:'#b45309', border:'1.5px solid #fcd34d', borderRadius:99, padding:'2px 8px', fontSize:'.68rem', fontWeight:800 }}>⚠️ متابعة</span>
                              : st.lastActivity && st.lastActivity >= sevenDaysAgo
                                ? <span style={{ background:'#f0fdf4', color:'#047857', border:'1.5px solid #6ee7b7', borderRadius:99, padding:'2px 8px', fontSize:'.68rem', fontWeight:800 }}>✅ نشط</span>
                                : <span style={{ background:'#f1f5f9', color:'#64748b', border:'1.5px solid #cbd5e1', borderRadius:99, padding:'2px 8px', fontSize:'.68rem', fontWeight:800 }}>💤 غير نشط</span>;
                            return (
                              <tr key={i} style={{ cursor:'pointer' }} onClick={() => setProfileStudent(st)}>
                                <td style={{ textAlign:'center', fontSize: i < 3 ? '1.2rem' : '.85rem', fontWeight:800, color:'#334155' }}>
                                  {rankIcon(i)}
                                </td>
                                <td>
                                  <div style={{ fontWeight:700, color:'var(--primary)' }}>{st.name}</div>
                                  {st.email && <div style={{ fontSize:'.75rem', color:'var(--muted)', direction:'ltr', textAlign:'right' }}>{st.email}</div>}
                                </td>
                                <td style={{ textAlign:'center' }}>
                                  {st.attendanceTotal > 0 ? (
                                    <div style={{ display:'flex', flexDirection:'column', alignItems:'center', gap:4 }}>
                                      <span style={{ fontWeight:800, fontSize:'.9rem', color: attColor }}>{st.attPct}%</span>
                                      <div style={{ width:60, height:5, background:'#f1f5f9', borderRadius:99, overflow:'hidden' }}>
                                        <div style={{ width:`${st.attPct}%`, height:'100%', background: attColor, borderRadius:99, transition:'width .8s ease' }} />
                                      </div>
                                      <span style={{ fontSize:'.65rem', color:'#94a3b8' }}>{st.attendedCount}/{st.attendanceTotal}</span>
                                    </div>
                                  ) : <span style={{ color:'#94a3b8' }}>—</span>}
                                </td>
                                <td style={{ textAlign:'center', fontSize:'.82rem', color: st.daysSince !== null && st.daysSince <= 3 ? '#047857' : st.daysSince !== null && st.daysSince <= 7 ? '#b45309' : '#94a3b8', fontWeight:700 }}>
                                  {actLabel}
                                </td>
                                <td style={{ textAlign:'center' }}>
                                  {st.masteredWords > 0
                                    ? <span style={{ background:'#ede9fe', color:'#7c3aed', borderRadius:99, padding:'2px 10px', fontWeight:800, fontSize:'.82rem' }}>🧠 {st.masteredWords}</span>
                                    : <span style={{ color:'#94a3b8' }}>—</span>}
                                </td>
                                <td style={{ textAlign:'center' }}>
                                  {latest
                                    ? <div style={{ display:'flex', flexDirection:'column', alignItems:'center', gap:2 }}>
                                        <span className="badge badge-blue" style={{ fontSize:'.7rem' }}>م{latest.level}</span>
                                        <span className={`badge ${(latest.score ?? 0) >= 70 ? 'badge-green' : 'badge-orange'}`} style={{ fontSize:'.7rem' }}>{latest.score ?? 0}%</span>
                                      </div>
                                    : <span style={{ color:'#94a3b8' }}>—</span>}
                                </td>
                                <td style={{ textAlign:'center' }}>{statusBadge}</td>
                              </tr>
                            );
                          })}
                        </tbody>
                      </table>
                    </div>
                  </div>

                  {/* Needs attention section */}
                  {attentionList.length > 0 && (
                    <div style={{ background:'#fff7ed', border:'2px solid #fcd34d', borderRadius:16, padding:'14px 18px' }}>
                      <div style={{ fontWeight:900, fontSize:'.9rem', color:'#92400e', marginBottom:12 }}>
                        ⚠️ يحتاجون متابعة ({attentionList.length})
                      </div>
                      <div style={{ display:'flex', flexDirection:'column', gap:8 }}>
                        {attentionList.map((st, i) => {
                          const reason = st.attPct !== null && st.attPct < 60
                            ? `نسبة الحضور منخفضة (${st.attPct}%)`
                            : st.daysSince !== null && st.daysSince > 7
                              ? `لم يسجّل دخول منذ ${st.daysSince} يوم`
                              : 'لم يستخدم التطبيق بعد';
                          return (
                            <div key={i} style={{ display:'flex', alignItems:'center', gap:10, justifyContent:'space-between', flexWrap:'wrap' }}>
                              <div>
                                <span style={{ fontWeight:700, color:'#78350f' }}>{st.name}</span>
                                <span style={{ fontSize:'.78rem', color:'#b45309', marginRight:8 }}>{reason}</span>
                              </div>
                              {st.email && (
                                <a
                                  href={`mailto:${st.email}?subject=متابعتك في أكاديمية عارم`}
                                  onClick={e => e.stopPropagation()}
                                  style={{ background:'#fff', border:'1.5px solid #fcd34d', borderRadius:8, padding:'4px 12px', fontSize:'.78rem', fontWeight:800, color:'#b45309', textDecoration:'none', whiteSpace:'nowrap' }}
                                >
                                  📧 تواصل
                                </a>
                              )}
                            </div>
                          );
                        })}
                      </div>
                    </div>
                  )}
                </div>
              );
            })()}

            {/* ── PAST SESSIONS ── */}
            {activeTab === 'past' && (
              past.length === 0 ? (
                <div className="card" style={{ textAlign:'center', padding:'40px 24px' }}>
                  <p style={{ color:'var(--muted)' }}>لا توجد حصص سابقة</p>
                </div>
              ) : (
                <div style={{ display:'flex', flexDirection:'column', gap:10 }}>
                  {(() => {
                    const marked  = past.filter(s => s.status !== 'cancelled' && s.attended !== null && s.attended !== undefined);
                    const present = marked.filter(s => s.attended === true).length;
                    return marked.length > 0 && (
                      <div style={{ background:'#f0fdf4', border:'1.5px solid #6ee7b7', borderRadius:12, padding:'10px 16px', display:'flex', gap:18, alignItems:'center', flexWrap:'wrap', marginBottom:4 }}>
                        <span style={{ fontWeight:800, fontSize:'.88rem', color:'#065f46' }}>📊 الحضور</span>
                        <span style={{ fontSize:'.85rem', color:'#047857' }}>✅ حضر: <strong>{present}</strong></span>
                        <span style={{ fontSize:'.85rem', color:'#b91c1c' }}>❌ غاب: <strong>{marked.length - present}</strong></span>
                        <span style={{ fontSize:'.85rem', color:'#64748b' }}>النسبة: <strong>{Math.round((present / marked.length) * 100)}%</strong></span>
                      </div>
                    );
                  })()}
                  {past.slice(0, 20).map(s => (
                    <div key={s.id} className="sc" style={{ opacity: s.status === 'cancelled' ? .6 : 1, borderColor: s.attended === true ? '#6ee7b7' : s.attended === false ? '#fca5a5' : undefined }}>
                      <div style={{ fontSize:'1.6rem', paddingTop:2 }}>{s.status === 'cancelled' ? '❌' : s.attended === true ? '✅' : s.attended === false ? '🔴' : '📋'}</div>
                      <div className="si">
                        <div className="ss">{s.subject || 'حصة عامة'}</div>
                        <div className="sm">
                          <span>👤 {s.student_name}</span>
                          <span>📅 {fmtDate(s.session_date)}</span>
                          <span>⏰ {s.start_time?.slice(0, 5)}</span>
                          <span style={{ color: s.status === 'cancelled' ? '#e53e3e' : '#1a7c40', fontWeight:700 }}>
                            {s.status === 'cancelled' ? 'ملغاة' : 'منتهية'}
                          </span>
                        </div>
                        {s.student_email && <div className="se">✉️ {s.student_email}</div>}

                        {/* Existing notes display */}
                        {s.notes && notesFor !== s.id && (
                          <div style={{ marginTop:8, padding:'8px 12px', background:'#fffbeb', borderRadius:8,
                            fontSize:'.85rem', color:'#92400e', borderRight:'3px solid #f59e0b' }}>
                            📝 {s.notes}
                          </div>
                        )}

                        {/* Notes editor */}
                        {notesFor === s.id && (
                          <div className="notes-box">
                            <div style={{ fontSize:'.85rem', fontWeight:700, color:'#92400e', marginBottom:6 }}>📝 ملاحظات الحصة</div>
                            <textarea
                              className="form-input"
                              value={notesText}
                              onChange={e => setNotesText(e.target.value)}
                              placeholder="ما تم تغطيته، أداء الطالب، التوصيات..."
                              rows={3}
                              style={{ fontSize:'.88rem', resize:'vertical', marginBottom:8 }}
                            />
                            <div style={{ display:'flex', gap:8 }}>
                              <button onClick={saveNotes} className="btn btn-accent btn-sm" disabled={notesSaving}>
                                {notesSaving ? '...' : '💾 حفظ'}
                              </button>
                              <button onClick={() => setNotesFor(null)} className="btn btn-outline btn-sm">إلغاء</button>
                            </div>
                          </div>
                        )}
                      </div>

                      {s.status !== 'cancelled' && (
                        <div style={{ display:'flex', flexDirection:'column', gap:6, flexShrink:0, alignItems:'flex-end' }}>
                          {/* Attendance buttons */}
                          <div style={{ display:'flex', gap:5 }}>
                            <button
                              onClick={async () => {
                                const next = s.attended === true ? null : true;
                                await fetch('/api/teacher/sessions', { method:'PATCH', headers:{'Content-Type':'application/json'}, body: JSON.stringify({ id: s.id, attended: next }) });
                                setSessions(prev => prev.map(x => x.id === s.id ? { ...x, attended: next } : x));
                              }}
                              style={{ padding:'4px 10px', borderRadius:20, border:'none', background: s.attended === true ? '#16a34a' : '#e2e8f0', color: s.attended === true ? '#fff' : '#64748b', fontWeight:700, fontSize:'.75rem', cursor:'pointer', fontFamily:'inherit' }}
                            >✅ حضر</button>
                            <button
                              onClick={async () => {
                                const next = s.attended === false ? null : false;
                                await fetch('/api/teacher/sessions', { method:'PATCH', headers:{'Content-Type':'application/json'}, body: JSON.stringify({ id: s.id, attended: next }) });
                                setSessions(prev => prev.map(x => x.id === s.id ? { ...x, attended: next } : x));
                              }}
                              style={{ padding:'4px 10px', borderRadius:20, border:'none', background: s.attended === false ? '#dc2626' : '#e2e8f0', color: s.attended === false ? '#fff' : '#64748b', fontWeight:700, fontSize:'.75rem', cursor:'pointer', fontFamily:'inherit' }}
                            >❌ غاب</button>
                          </div>
                          {/* Notes button */}
                          <button
                            onClick={() => notesFor === s.id ? setNotesFor(null) : openNotes(s)}
                            title={s.notes ? 'تعديل الملاحظة' : 'إضافة ملاحظة'}
                            className="icon-btn"
                            style={{ color: notesFor === s.id ? 'var(--primary)' : s.notes ? '#f59e0b' : 'var(--muted)' }}>
                            📝
                          </button>
                        </div>
                      )}
                    </div>
                  ))}
                </div>
              )
            )}

            {/* ── MY STUDENT ROSTER ── */}
            {activeTab === 'roster' && (() => {
              // Group by level then section
              const grouped = {};
              for (const s of myStudents) {
                const lvl = s.level ?? 1;
                const sec = s.section ?? 'أ';
                const key = `${lvl}-${sec}`;
                if (!grouped[key]) grouped[key] = { level: lvl, section: sec, students: [] };
                grouped[key].students.push(s);
              }
              const groups = Object.values(grouped).sort((a,b) => a.level - b.level || a.section.localeCompare(b.section));

              async function addStudent(e) {
                e.preventDefault();
                if (!rosterForm.student_name.trim()) return;
                setRosterSaving(true); setRosterMsg(null);
                const res  = await fetch('/api/teacher/my-students', { method:'POST', headers:{'Content-Type':'application/json'}, body: JSON.stringify(rosterForm) });
                const data = await res.json();
                setRosterSaving(false);
                if (res.ok) {
                  setMyStudents(prev => [...prev, data.student].sort((a,b) => a.level - b.level || (a.section||'').localeCompare(b.section||'') || a.student_name.localeCompare(b.student_name)));
                  setRosterForm({ student_name:'', student_email:'', level:'1', section:'أ', age:'' });
                  setRosterMsg({ ok:true, text:'✅ تمت الإضافة' });
                } else setRosterMsg({ ok:false, text: data.error });
                setTimeout(() => setRosterMsg(null), 3000);
              }
              async function removeStudent(id) {
                if (!confirm('حذف هذا الطالب من القائمة؟')) return;
                await fetch('/api/teacher/my-students', { method:'DELETE', headers:{'Content-Type':'application/json'}, body: JSON.stringify({ id }) });
                setMyStudents(prev => prev.filter(s => s.id !== id));
              }

              return (
                <div style={{ display:'flex', flexDirection:'column', gap:20 }}>
                  {/* Add form */}
                  <form onSubmit={addStudent} style={{ background:'#f8fafc', borderRadius:14, padding:'18px 20px', border:'1.5px solid var(--border)' }}>
                    <div style={{ fontWeight:800, fontSize:'.95rem', color:'var(--primary)', marginBottom:14 }}>➕ إضافة طالب للقائمة</div>
                    <div style={{ display:'grid', gridTemplateColumns:'1fr 1fr', gap:10, marginBottom:10 }}>
                      <div>
                        <label className="form-label">المستوى</label>
                        <select className="form-input" value={rosterForm.level} onChange={e => setRosterForm(p=>({...p, level:e.target.value}))}>
                          {[1,2,3,4,5,6,7].map(n => <option key={n} value={n}>المستوى {LEVEL_AR[n]}</option>)}
                        </select>
                      </div>
                      <div>
                        <label className="form-label">الصف</label>
                        <select className="form-input" value={rosterForm.section} onChange={e => setRosterForm(p=>({...p, section:e.target.value}))}>
                          {SECTIONS.map(s => <option key={s} value={s}>الصف {s}</option>)}
                        </select>
                      </div>
                    </div>
                    <div style={{ display:'grid', gridTemplateColumns:'1fr 1fr', gap:10, marginBottom:10 }}>
                      <div>
                        <label className="form-label">اسم الطالب *</label>
                        <input className="form-input" placeholder="محمد أحمد" value={rosterForm.student_name} onChange={e => setRosterForm(p=>({...p, student_name:e.target.value}))} required />
                      </div>
                      <div>
                        <label className="form-label">البريد الإلكتروني</label>
                        <input className="form-input" type="email" dir="ltr" placeholder="student@email.com" value={rosterForm.student_email} onChange={e => setRosterForm(p=>({...p, student_email:e.target.value}))} />
                      </div>
                    </div>
                    <div style={{ marginBottom:12 }}>
                      <label className="form-label">عمر الطالب *</label>
                      <select className="form-input" value={rosterForm.age} onChange={e => setRosterForm(p=>({...p, age:e.target.value}))} required>
                        <option value="">اختر العمر</option>
                        {Array.from({ length: 17 }, (_, i) => i + 4).map(a => (
                          <option key={a} value={a}>{a} سنوات</option>
                        ))}
                      </select>
                    </div>
                    {rosterMsg && <div style={{ fontSize:'.85rem', fontWeight:700, color: rosterMsg.ok ? '#16a34a' : '#dc2626', marginBottom:8 }}>{rosterMsg.text}</div>}
                    <button type="submit" disabled={rosterSaving} className="btn btn-accent" style={{ alignSelf:'flex-start' }}>
                      {rosterSaving ? '...' : '➕ إضافة'}
                    </button>
                  </form>

                  {/* Grouped list */}
                  {groups.length === 0 ? (
                    <div className="card" style={{ textAlign:'center', padding:'40px 24px', color:'var(--muted)' }}>
                      لم تضف طلاباً بعد — ابدأ بإضافة طلابك أعلاه
                    </div>
                  ) : groups.map(g => (
                    <div key={`${g.level}-${g.section}`}>
                      <div style={{ fontWeight:900, fontSize:'.9rem', color:'var(--primary)', background:'#eef5ff', borderRadius:10, padding:'8px 14px', marginBottom:8, display:'flex', alignItems:'center', gap:8 }}>
                        📚 المستوى {LEVEL_AR[g.level]} — الصف {g.section}
                        <span style={{ fontWeight:600, fontSize:'.78rem', color:'#64748b', marginRight:'auto' }}>{g.students.length} طالب</span>
                      </div>
                      <div style={{ display:'flex', flexDirection:'column', gap:6 }}>
                        {g.students.map(s => (
                          <div key={s.id} style={{ background:'#fff', borderRadius:10, border:'1.5px solid var(--border)', padding:'10px 14px', display:'flex', alignItems:'center', gap:12 }}>
                            <span style={{ fontSize:'1.1rem' }}>👤</span>
                            <div style={{ flex:1 }}>
                              <div style={{ fontWeight:700, fontSize:'.9rem' }}>{s.student_name}</div>
                              {s.student_email && <div style={{ fontSize:'.78rem', color:'var(--muted)', direction:'ltr', textAlign:'right' }}>{s.student_email}</div>}
                            </div>
                            <button onClick={() => removeStudent(s.id)} style={{ background:'none', border:'none', color:'#dc2626', cursor:'pointer', fontSize:'.9rem', padding:'4px 6px' }}>🗑️</button>
                          </div>
                        ))}
                      </div>
                    </div>
                  ))}
                </div>
              );
            })()}

            {activeTab === 'space' && (
              <TeacherSpace currentUser={user} />
            )}

            {activeTab === 'simulator' && (
              <LifeSceneSimulator role="teacher" currentUser={user} />
            )}

            {/* ── SETTINGS ── */}
            {activeTab === 'settings' && (
              <div style={{ maxWidth: 520 }}>
                <div style={{ fontWeight:900, fontSize:'1.05rem', color:'var(--primary)', marginBottom:6 }}>
                  ⚙️ الإعدادات
                </div>
                <div style={{ fontSize:'.88rem', color:'var(--muted)', marginBottom:20 }}>
                  اضبط إعداداتك الشخصية للمنصة
                </div>

                {/* Personal Google Meet link */}
                <div style={{ background:'#fff', border:'1.5px solid var(--border)', borderRadius:14, padding:'20px 22px' }}>
                  <div style={{ fontWeight:800, fontSize:'.97rem', marginBottom:6 }}>🎥 رابط Google Meet الشخصي</div>
                  <div style={{ fontSize:'.83rem', color:'var(--muted)', marginBottom:14, lineHeight:1.7 }}>
                    أدخل رابط غرفة Google Meet الخاصة بك (الثابت). سيُستخدم تلقائياً لجميع الحصص التي لا تحتوي على رابط خاص.
                    <br/>يمكنك الحصول على رابطك من <strong>meet.google.com</strong> ← "بدء اجتماع جديد".
                  </div>
                  <div style={{ display:'flex', gap:10 }}>
                    <input
                      type="url"
                      dir="ltr"
                      className="form-input"
                      style={{ flex:1, margin:0, fontSize:'.9rem' }}
                      placeholder="https://meet.google.com/xxx-yyyy-zzz"
                      value={personalMeetLink}
                      onChange={e => { setPersonalMeetLink(e.target.value); setMeetLinkMsg(null); }}
                    />
                    <button
                      onClick={saveMeetLink}
                      disabled={meetLinkSaving}
                      className="btn btn-accent"
                      style={{ whiteSpace:'nowrap', flexShrink:0 }}>
                      {meetLinkSaving ? '...' : '💾 حفظ'}
                    </button>
                  </div>
                  {meetLinkMsg && (
                    <div style={{ marginTop:10, fontSize:'.85rem', fontWeight:700,
                      color: meetLinkMsg.type === 'ok' ? '#1a7c40' : '#e53e3e' }}>
                      {meetLinkMsg.text}
                    </div>
                  )}
                </div>
              </div>
            )}

            {/* ── HOMEWORK ── */}
            {activeTab === 'homework' && (() => {
              const today = new Date().toISOString().slice(0,10);
              async function sendHw(e) {
                e.preventDefault();
                if (!hwForm.title.trim() || !hwForm.student_email.trim()) return;
                setHwSaving(true); setHwMsg(null);
                const res  = await fetch('/api/teacher/homework', { method:'POST', headers:{'Content-Type':'application/json'}, body: JSON.stringify(hwForm) });
                const data = await res.json();
                setHwSaving(false);
                if (res.ok) { setHomework(prev => [data.homework, ...prev]); setHwForm({ title:'', description:'', student_email:'', student_name:'', due_date:'' }); setHwMsg({ ok:true, text:'✅ تم إرسال الواجب' }); }
                else setHwMsg({ ok:false, text: data.error });
                setTimeout(() => setHwMsg(null), 3000);
              }
              async function deleteHw(id) {
                if (!confirm('حذف هذا الواجب؟')) return;
                await fetch('/api/teacher/homework', { method:'DELETE', headers:{'Content-Type':'application/json'}, body: JSON.stringify({ id }) });
                setHomework(prev => prev.filter(h => h.id !== id));
              }
              return (
                <div style={{ display:'flex', flexDirection:'column', gap:18 }}>
                  {/* Send form */}
                  <form onSubmit={sendHw} style={{ background:'#f8fafc', borderRadius:14, padding:'18px 20px', border:'1.5px solid var(--border)', display:'flex', flexDirection:'column', gap:12 }}>
                    <div style={{ fontWeight:800, fontSize:'.95rem', color:'var(--primary)', marginBottom:2 }}>📝 إرسال واجب جديد</div>
                    <div style={{ display:'grid', gridTemplateColumns:'1fr 1fr', gap:10 }}>
                      <div>
                        <label className="form-label">الطالب</label>
                        <select className="form-input" value={hwForm.student_email} onChange={e => { const st = students.find(s => s.email === e.target.value); setHwForm(p => ({ ...p, student_email: e.target.value, student_name: st?.name || '' })); }} required>
                          <option value="">اختر طالباً...</option>
                          {students.map(s => <option key={s.email} value={s.email}>{s.name}</option>)}
                        </select>
                      </div>
                      <div>
                        <label className="form-label">تاريخ التسليم (اختياري)</label>
                        <input className="form-input" type="date" value={hwForm.due_date} onChange={e => setHwForm(p => ({ ...p, due_date: e.target.value }))} min={today}/>
                      </div>
                    </div>
                    <div>
                      <label className="form-label">عنوان الواجب</label>
                      <input className="form-input" placeholder="مثال: اقرأ الدرس الثالث وأجب على الأسئلة" value={hwForm.title} onChange={e => setHwForm(p => ({ ...p, title: e.target.value }))} required/>
                    </div>
                    <div>
                      <label className="form-label">التفاصيل (اختياري)</label>
                      <textarea className="form-input" rows={2} placeholder="تفاصيل إضافية أو تعليمات..." value={hwForm.description} onChange={e => setHwForm(p => ({ ...p, description: e.target.value }))} style={{ resize:'vertical' }}/>
                    </div>
                    {hwMsg && <div style={{ fontSize:'.85rem', fontWeight:700, color: hwMsg.ok ? '#16a34a' : '#dc2626' }}>{hwMsg.text}</div>}
                    <button type="submit" disabled={hwSaving} className="btn btn-accent" style={{ alignSelf:'flex-start' }}>
                      {hwSaving ? '⏳ جارٍ الإرسال...' : '📤 إرسال الواجب'}
                    </button>
                  </form>

                  {/* List */}
                  {homework.length === 0 ? (
                    <div className="card" style={{ textAlign:'center', padding:'40px 24px', color:'var(--muted)' }}>لا توجد واجبات مرسلة بعد</div>
                  ) : (
                    <div style={{ display:'flex', flexDirection:'column', gap:8 }}>
                      {homework.map(h => {
                        const overdue = h.due_date && h.due_date < today && h.status === 'pending';
                        return (
                          <div key={h.id} style={{ background:'#fff', borderRadius:12, border:`1.5px solid ${h.status === 'done' ? '#6ee7b7' : overdue ? '#fca5a5' : 'var(--border)'}`, padding:'12px 16px', display:'flex', alignItems:'flex-start', gap:12 }}>
                            <div style={{ fontSize:'1.4rem', paddingTop:2 }}>{h.status === 'done' ? '✅' : overdue ? '⚠️' : '📝'}</div>
                            <div style={{ flex:1, minWidth:0 }}>
                              <div style={{ fontWeight:800, fontSize:'.93rem', marginBottom:3 }}>{h.title}</div>
                              <div style={{ fontSize:'.8rem', color:'var(--muted)', display:'flex', gap:10, flexWrap:'wrap' }}>
                                <span>👤 {h.student_name || h.student_email}</span>
                                {h.due_date && <span style={{ color: overdue ? '#dc2626' : '#64748b' }}>📅 {h.due_date}</span>}
                                <span style={{ fontWeight:700, color: h.status === 'done' ? '#16a34a' : overdue ? '#dc2626' : '#64748b' }}>
                                  {h.status === 'done' ? 'تم ✓' : overdue ? 'متأخر' : 'معلق'}
                                </span>
                              </div>
                              {h.description && <div style={{ marginTop:5, fontSize:'.82rem', color:'#475569' }}>{h.description}</div>}
                            </div>
                            <button onClick={() => deleteHw(h.id)} style={{ background:'none', border:'none', color:'#e53e3e', cursor:'pointer', fontSize:'.9rem', flexShrink:0, padding:4 }}>🗑️</button>
                          </div>
                        );
                      })}
                    </div>
                  )}
                </div>
              );
            })()}

            {/* ── INVITES TAB ── */}
            {activeTab === 'invites' && (() => {
              const pending  = pendingInvites.filter(i => i.status === 'pending');
              const accepted = pendingInvites.filter(i => i.status === 'accepted');

              async function respond(id, status) {
                setInviteResponding(id);
                const res = await fetch('/api/teacher/teacher-invites', {
                  method: 'PATCH', headers: { 'Content-Type': 'application/json' },
                  body: JSON.stringify({ id, status }),
                });
                const d = await res.json();
                if (res.ok) {
                  setPendingInvites(prev => prev.map(i => i.id === id ? { ...i, status } : i));
                }
                setInviteResponding(null);
              }

              return (
                <div style={{ display:'flex', flexDirection:'column', gap:20 }}>
                  {/* Pending invites */}
                  <div>
                    <div style={{ fontWeight:800, fontSize:'1rem', color:'#7c3aed', marginBottom:12, display:'flex', alignItems:'center', gap:8 }}>
                      ⏳ دعوات معلّقة {pending.length > 0 && <span style={{ background:'#7c3aed', color:'#fff', borderRadius:20, padding:'1px 8px', fontSize:'.76rem' }}>{pending.length}</span>}
                    </div>
                    {pending.length === 0 ? (
                      <div className="card" style={{ textAlign:'center', padding:'28px 16px', color:'var(--muted)' }}>
                        <div style={{ fontSize:'2rem', marginBottom:8 }}>📭</div>
                        لا توجد دعوات معلّقة
                      </div>
                    ) : (
                      <div style={{ display:'flex', flexDirection:'column', gap:10 }}>
                        {pending.map(inv => (
                          <div key={inv.id} className="sc" style={{ border:'1.5px solid #d8b4fe', background:'#faf5ff' }}>
                            <div style={{ fontSize:'1.8rem' }}>👨‍🏫</div>
                            <div className="si">
                              <div className="ss">{inv.session?.subject || 'حصة عامة'}</div>
                              <div className="sm">
                                <span>👨‍🏫 {inv.session?.teacher_name}</span>
                                <span>📅 {fmtDate(inv.session?.session_date)}</span>
                                <span>⏰ {inv.session?.start_time?.slice(0,5)}</span>
                                <span>⏱️ {inv.session?.duration_minutes} دقيقة</span>
                              </div>
                            </div>
                            <div style={{ display:'flex', gap:8, flexShrink:0 }}>
                              <button
                                onClick={() => respond(inv.id, 'accepted')}
                                disabled={inviteResponding === inv.id}
                                className="btn btn-accent btn-sm">
                                {inviteResponding === inv.id ? '...' : '✅ قبول'}
                              </button>
                              <button
                                onClick={() => respond(inv.id, 'declined')}
                                disabled={inviteResponding === inv.id}
                                className="btn btn-outline btn-sm"
                                style={{ color:'#e53e3e', borderColor:'#e53e3e' }}>
                                ❌ اعتذار
                              </button>
                            </div>
                          </div>
                        ))}
                      </div>
                    )}
                  </div>

                  {/* Accepted invites */}
                  {accepted.length > 0 && (
                    <div>
                      <div style={{ fontWeight:800, fontSize:'1rem', color:'#1a7c40', marginBottom:12 }}>✅ حصص قبلتها</div>
                      <div style={{ display:'flex', flexDirection:'column', gap:10 }}>
                        {accepted.map(inv => {
                          const s = inv.session;
                          const link = s?.meet_link ?? null;
                          return (
                            <div key={inv.id} className="sc" style={{ border:'1.5px solid #6ee7b7', background:'#f0fdf4' }}>
                              <div style={{ fontSize:'1.8rem' }}>🎥</div>
                              <div className="si">
                                <div className="ss">{s?.subject || 'حصة عامة'}</div>
                                <div className="sm">
                                  <span>👨‍🏫 {s?.teacher_name}</span>
                                  <span>📅 {fmtDate(s?.session_date)}</span>
                                  <span>⏰ {s?.start_time?.slice(0,5)}</span>
                                </div>
                                <div style={{ fontSize:'.78rem', color:'#059669', fontWeight:700, marginTop:3 }}>✅ قبلت الدعوة</div>
                              </div>
                              {link && (
                                <button onClick={() => window.open(link, '_blank', 'noopener')}
                                  className="btn btn-accent btn-sm">
                                  ابدأ الحصة 🎥
                                </button>
                              )}
                            </div>
                          );
                        })}
                      </div>
                    </div>
                  )}
                </div>
              );
            })()}
          </>
        )}
          </div>{/* tw-content */}
        </div>{/* tw-body */}
      </div>

      {/* ── Session Create/Edit Modal ── */}
      {/* ── نافذة إنهاء الحصة ── */}
      {completeFor && (
        <div className="modal-overlay" onClick={e => e.target === e.currentTarget && setCompleteFor(null)}>
          <div className="modal-box" dir="rtl">
            <h2 style={{ fontSize:'1.15rem', fontWeight:800, marginBottom:6, color:'#1a7c40' }}>✅ إنهاء الحصة</h2>
            <p style={{ fontSize:'.88rem', color:'var(--muted)', marginBottom:20 }}>
              {completeFor.subject || 'حصة عامة'} — {completeFor.student_name}
            </p>

            {/* رابط التسجيل */}
            <div className="form-group">
              <label className="form-label" style={{ color: recordingError ? '#dc2626' : undefined }}>
                رابط تسجيل الحصة
                <span style={{ fontSize:'.75rem', fontWeight:400, color: recordingError ? '#dc2626' : 'var(--muted)', marginRight:6 }}>
                  (مطلوب أو اكتب ملاحظة توضيحية أدناه)
                </span>
              </label>
              <input
                className="form-input"
                type="url"
                dir="ltr"
                placeholder="https://drive.google.com/..."
                value={recordingUrl}
                onChange={e => { setRecordingUrl(e.target.value); if (e.target.value.trim() || completeNotes.trim()) setRecordingError(false); }}
                style={{
                  borderColor: recordingError ? '#dc2626' : undefined,
                  boxShadow:   recordingError ? '0 0 0 3px rgba(220,38,38,.15)' : undefined,
                }}
              />
              {recordingError ? (
                <div style={{ fontSize:'.78rem', color:'#dc2626', fontWeight:700, marginTop:5 }}>
                  ⚠️ يرجى إضافة رابط التسجيل، أو توضيح السبب في خانة الملاحظات أدناه
                </div>
              ) : recordingUrl.trim() ? (
                <div style={{ fontSize:'.75rem', color:'var(--muted)', marginTop:4 }}>
                  يظهر للطالب في سجل حصصه السابقة
                </div>
              ) : null}
            </div>

            {/* ملاحظات الحصة */}
            <div className="form-group" style={{ marginTop:14 }}>
              <label className="form-label">ملاحظات الحصة</label>
              <textarea
                className="form-input"
                rows={3}
                placeholder="أي ملاحظات تتعلق بالحصة: مستوى الطالب، نقاط تحتاج متابعة، ملاحظات تقنية..."
                value={completeNotes}
                onChange={e => { setCompleteNotes(e.target.value); if (e.target.value.trim()) setRecordingError(false); }}
                style={{ resize:'vertical', fontFamily:'inherit', fontSize:'.88rem' }}
              />
            </div>

            {/* تنبيه: سيصل إشعار للإدارة عند غياب الرابط */}
            {!recordingUrl.trim() && completeNotes.trim() && (
              <div style={{ background:'#fffbeb', border:'1px solid #f59e0b', borderRadius:8, padding:'10px 14px', marginTop:10, fontSize:'.8rem', color:'#92400e', fontWeight:600 }}>
                📧 سيصل إشعار فوري للإدارة مع ملاحظاتك — تأكد من توضيح السبب بشكل كافٍ
              </div>
            )}

            <div style={{ display:'flex', gap:10, marginTop:20 }}>
              <button onClick={handleComplete} disabled={completeSaving}
                className="btn btn-accent" style={{ flex:1, justifyContent:'center' }}>
                {completeSaving ? 'جارٍ الحفظ...' : '✅ تأكيد الإنهاء'}
              </button>
              <button onClick={() => setCompleteFor(null)} className="btn btn-outline">إلغاء</button>
            </div>
          </div>
        </div>
      )}

      {/* ── Student Profile Panel ── */}
      {profileStudent && (
        <StudentProfilePanel
          student={profileStudent}
          onClose={() => setProfileStudent(null)}
        />
      )}

      {showModal && (
        <div className="modal-overlay" onClick={e => e.target === e.currentTarget && setShowModal(false)}>
          <div className="modal-box" dir="rtl">
            <h2 style={{ fontSize:'1.2rem', fontWeight:800, marginBottom:20, color:'var(--primary)' }}>
              {editSession ? '✏️ تعديل الحصة' : '📅 جدولة حصة جديدة'}
            </h2>
            <form onSubmit={handleSubmit}>
              {/* Multi-student picker */}
              {myStudents.length > 0 && !editSession && (() => {
                const classes = [...new Map(
                  myStudents.map(s => [`${s.level}-${s.section}`, { level: s.level ?? 1, section: s.section ?? 'أ' }])
                ).values()].sort((a,b) => a.level - b.level || a.section.localeCompare(b.section));
                const classStudents = pickerClass
                  ? myStudents.filter(s => `${s.level}-${s.section}` === pickerClass)
                  : [];
                const remaining = classStudents.filter(s => !selectedStudents.find(x => x.id === s.id));

                return (
                  <div className="form-group" style={{ background:'#f0f7ff', borderRadius:12, padding:'14px 16px', border:'1.5px solid #bcd4f0' }}>
                    <div style={{ fontWeight:800, fontSize:'.88rem', color:'var(--primary)', marginBottom:10 }}>👥 اختر من قائمتي</div>

                    {/* Step 1: Class */}
                    <label className="form-label" style={{ fontSize:'.8rem' }}>① المستوى والصف</label>
                    <select className="form-input" value={pickerClass}
                      onChange={e => { setPickerClass(e.target.value); }}
                      style={{ marginBottom:10 }}>
                      <option value="">— اختر المستوى والصف —</option>
                      {classes.map(c => (
                        <option key={`${c.level}-${c.section}`} value={`${c.level}-${c.section}`}>
                          📚 المستوى {LEVEL_AR[c.level]} — الصف {c.section}
                          {' '}({myStudents.filter(s => s.level===c.level && s.section===c.section).length} طالب)
                        </option>
                      ))}
                    </select>

                    {/* Step 2: Add students one by one */}
                    {pickerClass && remaining.length > 0 && (
                      <>
                        <label className="form-label" style={{ fontSize:'.8rem' }}>② أضف طالباً (يمكنك إضافة أكثر من واحد)</label>
                        <select className="form-input" value=""
                          onChange={e => {
                            const s = myStudents.find(x => x.id === e.target.value);
                            if (s && !selectedStudents.find(x => x.id === s.id))
                              setSelectedStudents(prev => [...prev, { id: s.id, name: s.student_name, email: s.student_email ?? '' }]);
                          }}>
                          <option value="">— اضغط لاختيار طالب —</option>
                          {remaining.map(s => (
                            <option key={s.id} value={s.id}>👤 {s.student_name}</option>
                          ))}
                        </select>
                      </>
                    )}
                    {pickerClass && remaining.length === 0 && (
                      <div style={{ fontSize:'.82rem', color:'#059669', fontWeight:700 }}>✅ تم اختيار جميع طلاب هذا الصف</div>
                    )}

                    {/* Selected students chips */}
                    {selectedStudents.length > 0 && (
                      <div style={{ display:'flex', flexWrap:'wrap', gap:6, marginTop:10 }}>
                        {selectedStudents.map(s => (
                          <span key={s.id} style={{ background:'#185FA5', color:'#fff', borderRadius:20, padding:'5px 12px', fontSize:'.82rem', display:'flex', alignItems:'center', gap:7, fontWeight:700 }}>
                            👤 {s.name}
                            <button type="button"
                              onClick={() => setSelectedStudents(prev => prev.filter(x => x.id !== s.id))}
                              style={{ background:'rgba(255,255,255,.25)', border:'none', color:'#fff', cursor:'pointer', borderRadius:'50%', width:18, height:18, display:'flex', alignItems:'center', justifyContent:'center', fontSize:'.75rem', fontWeight:900, padding:0, lineHeight:1 }}>
                              ×
                            </button>
                          </span>
                        ))}
                      </div>
                    )}
                  </div>
                );
              })()}
              {/* Manual fields — hidden when students selected from picker */}
              {selectedStudents.length === 0 && (
                <>
                  <div className="form-group">
                    <label className="form-label">اسم الطالب *</label>
                    <input className="form-input" type="text" value={form.studentName} onChange={set('studentName')} required={selectedStudents.length === 0} />
                  </div>
                  <div className="form-group">
                    <label className="form-label">بريد الطالب الإلكتروني *</label>
                    <input className="form-input" type="email" value={form.studentEmail} onChange={set('studentEmail')}
                      dir="ltr" required={selectedStudents.length === 0} placeholder="student@example.com" />
                    <div style={{ fontSize:'.76rem', color:'var(--muted)', marginTop:4 }}>
                      📌 مطلوب لكي تظهر الحصة في داشبورد الطالب
                    </div>
                  </div>
                </>
              )}
              {/* ── طالب الدعم (اختياري) ── */}
              {!editSession && myStudents.length > 0 && (() => {
                const classes = [...new Map(
                  myStudents.map(s => [`${s.level}-${s.section}`, { level: s.level ?? 1, section: s.section ?? 'أ' }])
                ).values()].sort((a,b) => a.level - b.level || a.section.localeCompare(b.section));
                const supClassStudents = supportPickerClass
                  ? myStudents.filter(s => `${s.level}-${s.section}` === supportPickerClass)
                  : [];
                const supRemaining = supClassStudents.filter(
                  s => !selectedStudents.find(x => x.id === s.id) && !selectedSupport.find(x => x.id === s.id)
                );
                return (
                  <div className="form-group">
                    <label style={{ display:'flex', alignItems:'center', gap:8, cursor:'pointer', marginBottom: showSupport ? 10 : 0 }}>
                      <input type="checkbox" checked={showSupport} onChange={e => setShowSupport(e.target.checked)}
                        style={{ width:15, height:15, cursor:'pointer' }} />
                      <span style={{ fontWeight:700, fontSize:'.88rem', color:'#059669' }}>👥 إضافة طالب دعم (من أي مستوى)</span>
                    </label>
                    {showSupport && (
                      <div style={{ background:'#f0fdf4', borderRadius:12, padding:'14px 16px', border:'1.5px solid #6ee7b7' }}>
                        <select className="form-input" value={supportPickerClass}
                          onChange={e => setSupportPickerClass(e.target.value)} style={{ marginBottom:8 }}>
                          <option value="">— اختر المستوى والصف —</option>
                          {classes.map(c => (
                            <option key={`${c.level}-${c.section}`} value={`${c.level}-${c.section}`}>
                              📚 المستوى {LEVEL_AR[c.level]} — الصف {c.section}
                            </option>
                          ))}
                        </select>
                        {supportPickerClass && supRemaining.length > 0 && (
                          <select className="form-input" value=""
                            onChange={e => {
                              const s = myStudents.find(x => x.id === e.target.value);
                              if (s) setSelectedSupport(prev => [...prev, { id: s.id, name: s.student_name, email: s.student_email ?? '' }]);
                            }}>
                            <option value="">— اضغط لإضافة طالب دعم —</option>
                            {supRemaining.map(s => <option key={s.id} value={s.id}>👤 {s.student_name}</option>)}
                          </select>
                        )}
                        {selectedSupport.length > 0 && (
                          <div style={{ display:'flex', flexWrap:'wrap', gap:6, marginTop:8 }}>
                            {selectedSupport.map(s => (
                              <span key={s.id} style={{ background:'#059669', color:'#fff', borderRadius:20, padding:'5px 12px', fontSize:'.82rem', display:'flex', alignItems:'center', gap:7, fontWeight:700 }}>
                                👤 {s.name}
                                <button type="button"
                                  onClick={() => setSelectedSupport(prev => prev.filter(x => x.id !== s.id))}
                                  style={{ background:'rgba(255,255,255,.25)', border:'none', color:'#fff', cursor:'pointer', borderRadius:'50%', width:18, height:18, display:'flex', alignItems:'center', justifyContent:'center', fontSize:'.75rem', fontWeight:900, padding:0 }}>
                                  ×
                                </button>
                              </span>
                            ))}
                          </div>
                        )}
                        {selectedSupport.length === 0 && <div style={{ fontSize:'.79rem', color:'var(--muted)', marginTop:4 }}>طلاب الدعم يتلقّون إشعاراً بالحصة ويرونها في داشبورداتهم</div>}
                      </div>
                    )}
                  </div>
                );
              })()}

              {/* ── دعوة زميل (اختياري) ── */}
              {!editSession && (
                <div className="form-group">
                  <label style={{ display:'flex', alignItems:'center', gap:8, cursor:'pointer', marginBottom: showColleague ? 10 : 0 }}>
                    <input type="checkbox" checked={showColleague} onChange={e => setShowColleague(e.target.checked)}
                      style={{ width:15, height:15, cursor:'pointer' }} />
                    <span style={{ fontWeight:700, fontSize:'.88rem', color:'#7c3aed' }}>👨‍🏫 دعوة كادر تعليمي (اختياري)</span>
                  </label>
                  {showColleague && (
                    <div style={{ background:'#faf5ff', borderRadius:12, padding:'14px 16px', border:'1.5px solid #d8b4fe' }}>
                      {!form.sessionDate || !form.startTime ? (
                        <div style={{ fontSize:'.83rem', color:'#7c3aed', fontWeight:600 }}>⚠️ حدّد التاريخ والوقت أولاً لرؤية المعلمين المتاحين</div>
                      ) : colleaguesLoading ? (
                        <div style={{ fontSize:'.83rem', color:'var(--muted)' }}>🔍 جارٍ التحقق من الجداول...</div>
                      ) : colleagues.length === 0 ? (
                        <div style={{ fontSize:'.83rem', color:'var(--muted)' }}>لا يوجد معلمون آخرون مسجّلون</div>
                      ) : (
                        <select className="form-input"
                          value={selectedColleague?.id ?? ''}
                          onChange={e => {
                            const c = colleagues.find(x => x.id === e.target.value);
                            setSelectedColleague(c && c.available ? c : null);
                          }}>
                          <option value="">— اختر زميلاً لدعوته —</option>
                          {colleagues.map(c => (
                            <option key={c.id} value={c.id} disabled={!c.available}>
                              {c.available ? '✅' : '🔴'} {c.name}{!c.available ? ' — غير متاح (تعارض في الموعد)' : ''}
                            </option>
                          ))}
                        </select>
                      )}
                      <div style={{ fontSize:'.76rem', color:'var(--muted)', marginTop:6 }}>
                        المعلم المدعو يتلقى إشعاراً ويختار القبول أو الاعتذار من لوحته
                      </div>
                    </div>
                  )}
                </div>
              )}

              <div className="form-group">
                <label className="form-label">موضوع الحصة (اختياري)</label>
                <input className="form-input" type="text" placeholder="قواعد النحو، القراءة..." value={form.subject} onChange={set('subject')} />
              </div>
              <div style={{ display:'grid', gridTemplateColumns:'1fr 1fr', gap:14 }}>
                <div className="form-group">
                  <label className="form-label">التاريخ *</label>
                  <input className="form-input" type="date" min={today} value={form.sessionDate} onChange={set('sessionDate')} required />
                </div>
                <div className="form-group">
                  <label className="form-label">الوقت *</label>
                  <select className="form-input" value={form.startTime} onChange={set('startTime')} required>
                    <option value="">اختر...</option>
                    {TIME_SLOTS.map(t => <option key={t} value={t}>{t}</option>)}
                  </select>
                </div>
              </div>
              <div className="form-group">
                <label className="form-label">مدة الحصة</label>
                <select className="form-input" value={form.durationMinutes} onChange={set('durationMinutes')}>
                  <option value="30">30 دقيقة</option>
                  <option value="45">45 دقيقة</option>
                  <option value="60">ساعة كاملة</option>
                  <option value="90">ساعة ونصف</option>
                </select>
              </div>
              {msg?.type === 'error' && <div className="alert alert-error" style={{ marginBottom:14 }}>{msg.text}</div>}
              <div style={{ display:'flex', gap:10, marginTop:8 }}>
                <button type="submit" className="btn btn-accent" disabled={saving} style={{ flex:1, justifyContent:'center' }}>
                  {saving ? 'جارٍ الحفظ...' : editSession ? '✅ حفظ التعديلات' : '✅ جدولة الحصة'}
                </button>
                <button type="button" className="btn btn-outline" onClick={() => setShowModal(false)}>إلغاء</button>
              </div>
            </form>
          </div>
        </div>
      )}
    </>
  );
}
