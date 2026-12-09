import { redirect } from 'next/navigation';
import Link from 'next/link';
import QuestTopicsLink from '../../components/QuestTopicsLink';
import { createClient }      from '../../lib/supabase-server';
import { createAdminClient } from '../../lib/supabase-admin';
import Navbar       from '../../components/Navbar';
import LibraryGrid  from './LibraryGrid';
import { getRole } from '../../lib/auth-role';
import { isDataImage, moveCardImageToStorage } from '../../lib/library-card-image';

export default async function LibraryPage() {
  let user;
  try {
    const supabase = createClient();
    const { data, error } = await supabase.auth.getUser();
    if (error || !data.user) redirect('/auth/login');
    user = data.user;
  } catch {
    redirect('/auth/login');
  }

  const role      = getRole(user) ?? '';
  const isTeacher = ['super_admin', 'admin', 'teacher'].includes(role);

  const admin = createAdminClient();

  // fetch card customizations
  let initialMeta = {};
  try {
    const { data } = await admin.from('library_card_meta').select('*');
    (data || []).forEach(c => { initialMeta[c.card_key] = c; });
    // إصلاح ذاتي لمرة واحدة: صورة بطاقة قديمة محفوظة base64 تُنقل إلى Storage
    // (وإلا حُمِّلت كاملة مع الصفحة لكل طالب). عند أي فشل تبقى كما هي.
    for (const c of (data || []).filter(c => isDataImage(c.image_url))) {
      const url = await moveCardImageToStorage(admin, c.card_key, c.image_url);
      if (!url) continue;
      const { error } = await admin.from('library_card_meta').update({ image_url: url }).eq('card_key', c.card_key);
      if (!error) initialMeta[c.card_key] = { ...c, image_url: url };
    }
  } catch {}

  // fetch published stories
  let initialStories = [];
  try {
    const { data } = await admin
      .from('stories')
      .select('id, slug, title, icon, cover_image_url, level, length, status, points, accent, bg, border_color')
      .eq('status', 'published')
      .order('created_at', { ascending: true });
    initialStories = data || [];
  } catch {}

  // التقدّم يُقرأ في العميل عبر childFetch: هوية الطفل خاصة بكل تبويب.

  return (
    <>
      <Navbar user={user} />
      <main className="page-wrap">
        <div className="container">
          <div style={{ textAlign:'center', padding:'8px 0 10px' }}>
            <h1 style={{ fontSize:'1.9rem', fontWeight:900, color:'#1e3a5f', margin:0 }}>
              المكتبة التعليمية 📚
            </h1>
            {isTeacher && (
              <p style={{ margin:'8px 0 0' }}>
                <span style={{ background:'#f0fdf4', color:'#15803d', borderRadius:20, padding:'2px 10px', fontSize:'.78rem', fontWeight:700, border:'1px solid #86efac' }}>
                  ✏️ حرّك الماوس فوق أي بطاقة للتعديل
                </span>
              </p>
            )}
          </div>
          <div style={{display:'flex',justifyContent:'center',gap:12,flexWrap:'wrap',margin:'10px 0 20px'}}><Link href="/journey" style={{display:'inline-flex',alignItems:'center',minHeight:48,padding:'10px 20px',borderRadius:14,background:'#E8B84B',color:'#1A2B4A',fontWeight:800,textDecoration:'none'}}>🧭 رحلتي التعليمية — أكمل خطوتي التالية</Link><QuestTopicsLink href="/library/games/picture-quest/topics" style={{display:'inline-flex',alignItems:'center',minHeight:48,padding:'10px 18px',borderRadius:14,background:'#fff',border:'1px solid #dce2eb',color:'#1A2B4A',fontWeight:800,textDecoration:'none'}}>✦ مغامرات الكلمات حسب الموضوع</QuestTopicsLink></div>
          <LibraryGrid
            initialMeta={initialMeta}
            isTeacher={isTeacher}
            initialStories={initialStories}
            ownerId={user.id}
          />
        </div>
      </main>
    </>
  );
}
