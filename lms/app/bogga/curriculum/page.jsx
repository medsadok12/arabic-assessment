import { redirect } from 'next/navigation';
import { createClient } from '../../../lib/supabase-server';
import { isAdmin, isSuspended } from '../../../lib/auth-role';
import documents from '../../../content/arem-curriculum.json';
import CurriculumReader from './CurriculumReader';

export const dynamic = 'force-dynamic';
export const metadata = { title: 'المرجعية التربوية | أكاديمية عارم', robots: { index: false, follow: false } };

export default async function CurriculumPage() {
  const { data: { user }, error } = await createClient().auth.getUser();
  if (error || !user || isSuspended(user)) redirect('/auth/login?for=teacher');
  if (!isAdmin(user)) redirect('/dashboard');
  if (user.app_metadata?.temp_password) redirect('/auth/update-password');
  if (user.app_metadata?.provider !== 'google' && !user.email_confirmed_at) redirect('/auth/verify-email');
  return <CurriculumReader documents={documents} />;
}
