import { redirect } from 'next/navigation';
import { createClient } from '../../../lib/supabase-server';
import { isAdmin, isSuspended } from '../../../lib/auth-role';
import documents from '../../../content/arem-curriculum.json';
import CurriculumReader from './CurriculumReader';
import CurriculumGreeting from './CurriculumGreeting';
import UnitLibrary from './UnitLibrary';
import { createAdminClient } from '../../../lib/supabase-admin';
import { readCatalog } from '../../../lib/curriculum-units';

export const dynamic = 'force-dynamic';
export const metadata = { title: 'المرجعية التربوية | أكاديمية عارم', robots: { index: false, follow: false } };

export default async function CurriculumPage() {
  const { data: { user }, error } = await createClient().auth.getUser();
  if (error || !user || isSuspended(user)) redirect('/auth/login?for=teacher');
  if (!isAdmin(user)) redirect('/dashboard');
  if (user.app_metadata?.temp_password) redirect('/auth/update-password');
  if (user.app_metadata?.provider !== 'google' && !user.email_confirmed_at) redirect('/auth/verify-email');
  // Only load the directory after the existing administrator checks.
  // If it is temporarily unavailable, the reference and PDF tools still work.
  let units = [];
  try {
    const { data, error: failure } = await createAdminClient()
      .from('admin_curriculum_units')
      .select('unit_no,title,site_url,restricted,cover_webp,lessons')
      .eq('level_no', 1).order('unit_no');
    if (failure) throw failure;
    units = readCatalog(data);
  } catch {
    console.error('Curriculum directory unavailable');
  }
  return (
    <main>
      {units.length > 0 && <CurriculumGreeting />}
      <UnitLibrary units={units} failed={!units.length} />
      <CurriculumReader documents={documents} />
    </main>
  );
}
