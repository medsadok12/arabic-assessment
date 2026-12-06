import { notFound } from 'next/navigation';
import { createAdminClient } from '../../../lib/supabase-admin';
import StoryReader from '../../library/stories/[slug]/StoryReader';

export const dynamic='force-dynamic';
export const metadata={title:'معاينة نور والعصفور',robots:{index:false,follow:false}};

export default async function NoorBirdPreview(){
  const admin=createAdminClient();
  let query=admin.from('stories').select('id,slug,title,content,page_audio,accent,points,status')
    .eq('id','f846e029-c0c8-42ab-b699-9601f82c1b86').eq('slug','noor-and-the-bird-level-1');
  // معاينة النشر تختبر هذه القصة وحدها قبل تفعيلها؛ الإنتاج يعرض المنشور فقط.
  if(process.env.VERCEL_ENV!=='preview')query=query.eq('status','published');
  const {data:story,error}=await query.maybeSingle();
  if(error||!story)notFound();
  return <main><StoryReader story={story} alreadyRead={false} isTeacher isPublic /></main>;
}
