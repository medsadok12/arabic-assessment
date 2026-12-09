import dynamic from 'next/dynamic';
import { redirect } from 'next/navigation';
import Navbar from '../../../components/Navbar';
import { createClient } from '../../../lib/supabase-server';
import { getRole, isSuspended } from '../../../lib/auth-role';
import '../journey.css';

const JourneyManager = dynamic(() => import('./JourneyManager'), { loading: () => <div className="jr-loading">جارٍ تحميل متابعة الرحلة…</div> });
export const metadata = { title: 'إدارة الرحلة التعليمية | أكاديمية عارم' };
export default async function JourneyManagePage() {
  const { data, error } = await createClient().auth.getUser();
  if (error || !data.user) redirect('/auth/login?for=teacher&next=/journey/manage');
  if (isSuspended(data.user)) redirect('/auth/login?error=suspended');
  if (data.user.app_metadata?.temp_password) redirect('/auth/update-password');
  if (data.user.app_metadata?.provider !== 'google' && !data.user.email_confirmed_at) redirect('/auth/verify-email');
  const role = getRole(data.user);
  if (!['admin', 'super_admin', 'teacher', 'supervisor'].includes(role)) redirect('/journey');
  return <><Navbar user={data.user}/><JourneyManager role={role}/></>;
}
