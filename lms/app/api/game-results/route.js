import { NextResponse } from 'next/server';
import { createAdminClient } from '../../../lib/supabase-admin';
import { createClient } from '../../../lib/supabase-server';
import { resolveActiveIdentity } from '../../../lib/active-child';
import { normalizeLcCategory } from '../../../lib/letter-catcher-categories';

export const dynamic = 'force-dynamic';

/* GET /api/game-results?game=letter_catcher
   Returns the latest result per category for the current user */
export async function GET(req) {
  try {
    const supabase = createClient();
    const { data: { user } } = await supabase.auth.getUser();
    if (!user) return NextResponse.json({ results: [] });

    const params = new URL(req.url).searchParams;
    const gameId = params.get('game');
    if (!gameId) return NextResponse.json({ results: [] });

    const admin = createAdminClient();
    const { effectiveUserId } = await resolveActiveIdentity(user, admin, req);
    const { data, error } = await admin
      .from('game_results')
      .select('category, correct, wrong, total, played_at')
      .eq('user_id', effectiveUserId)
      .eq('game_id', gameId)
      .order('played_at', { ascending: false });
    if(error)throw error;

    // Existing callers retain one result per category. Letter Catcher can opt
    // into distinct sports-bank totals so a late 21-word historical round does
    // not hide a result already earned for the current 24-word bank. The child
    // identity and selected result fields remain unchanged.
    const sportsBankHistory = gameId === 'letter_catcher' && params.get('lcBankHistory') === '1';
    const seen    = new Set();
    const results = (data ?? []).filter(r => {
      const key = sportsBankHistory && normalizeLcCategory(r.category) === 'الرياضة والألعاب'
        ? JSON.stringify([r.category, r.total]) : r.category;
      if (seen.has(key)) return false;
      seen.add(key);
      return true;
    });

    return NextResponse.json({ results },{headers:{'Cache-Control':'private, no-store'}});
  } catch {
    return NextResponse.json({ results: [], error:'تعذّر عرض التقرير الآن.' },{status:503,headers:{'Cache-Control':'private, no-store'}});
  }
}

/* حفظ الدرجات العامة من المتصفح أُلغي بعد انتقال جميع الألعاب لمسارات التصحيح.
   القراءة التاريخية أعلاه باقية؛ الدرجة الجديدة تُكتب من الخادم فقط. */
export async function POST() {
  const {data:{user}}=await createClient().auth.getUser();
  return NextResponse.json({error:user?'تُحفظ النتائج من مسار التدريب بعد تصحيح الإجابات.':'سجّل الدخول أولًا.'},{status:user?409:401});
}
