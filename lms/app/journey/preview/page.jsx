import { redirect } from 'next/navigation';
import { createClient } from '../../../lib/supabase-server';
import { getRole, isSuspended } from '../../../lib/auth-role';
import JourneyPreview from './JourneyPreview';

export const metadata = { title:'معاينة رحلة الطفل | أكاديمية عارم' };
export default async function JourneyPreviewPage() {
  const {data,error} = await createClient().auth.getUser();
  if(error || !data.user) redirect('/auth/login?next=/journey/preview');
  if(isSuspended(data.user) || !['admin','super_admin','teacher','supervisor'].includes(getRole(data.user))) redirect('/journey');
  return <JourneyPreview/>;
}
