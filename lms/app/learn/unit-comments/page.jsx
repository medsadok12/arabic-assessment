import { redirect, notFound } from 'next/navigation';
import { getUnitCommentAccess } from '../../../lib/unit-comment-auth.mjs';
import Archive from './Archive';

export const dynamic = 'force-dynamic';
export const metadata = { title: 'سجلّ تعليقات الدروس | أكاديمية عارم', robots: { index:false, follow:false } };

export default async function CommentsPage() {
  const actor = await getUnitCommentAccess();
  if (actor.status === 401) redirect('/auth/login?next=/learn/unit-comments');
  if (actor.status === 403) notFound();
  if (actor.status !== 200) return <main lang="ar" dir="rtl"><p>تعذّر التحقّق من الحساب الآن.</p>
    <a href="/learn/unit-comments">إعادة المحاولة</a></main>;
  return <Archive />;
}
