import { redirect } from 'next/navigation';
import { createClient } from '../../../lib/supabase-server';
import { isAdmin, isSuspended } from '../../../lib/auth-role';
import documents from '../../../content/arem-curriculum.json';
import CurriculumReader from './CurriculumReader';
import CurriculumGreeting from './CurriculumGreeting';
import UnitLibrary from './UnitLibrary';
import { loadUnitDirectory } from '../../../lib/curriculum-directory';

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
  const units = await loadUnitDirectory();
  return (
    <main>
      {units.length > 0 && <CurriculumGreeting />}
      <UnitLibrary units={units} failed={!units.length} audience="admin" withReference />
      <CurriculumReader documents={documents} />
    </main>
  );
}
