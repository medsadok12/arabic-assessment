import dynamic from 'next/dynamic';
import { redirect } from 'next/navigation';
import { createClient } from '../../lib/supabase-server';
import { getRole, isSuspended } from '../../lib/auth-role';
import './self-learning.css';

const SelfLearningApp = dynamic(() => import('./SelfLearningApp'), { loading: () => <div className="sl-root sl-loading" role="status"><img src="/faheem-loading-sm.webp" alt="فهيم"/><span className="sl-loading-dots" aria-label="نستعد للعب"><i/><i/><i/></span></div> });
export const metadata = { title: 'رحلتي التعليمية | أكاديمية عارم' };

export default async function JourneyPage() {
  const { data, error } = await createClient().auth.getUser();
  if (error || !data.user) redirect('/auth/login?next=/journey');
  if (isSuspended(data.user)) redirect('/auth/login?error=suspended');
  if (!getRole(data.user)) redirect('/auth/google-code');
  if (data.user.app_metadata?.temp_password) redirect('/auth/update-password');
  if (data.user.app_metadata?.provider !== 'google' && !data.user.email_confirmed_at) redirect('/auth/verify-email');
  return <SelfLearningApp />;
}
