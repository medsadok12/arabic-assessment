import { notFound } from 'next/navigation';
import { createAdminClient } from '../../../lib/supabase-admin';
import { applySamiImageObjectPages } from '../../../lib/sami-object-layers';
import targets from '../../../content/stories/where-is-the-red-ball/image-vocabulary.json';
import StoryReader from '../../library/stories/[slug]/StoryReader';

export const dynamic='force-dynamic';
export const metadata={title:'معاينة عناصر قصة سامي',robots:{index:false,follow:false}};

// معاينة المشاهد قبل اعتماد إعداداتها على القصة؛ لا حساب طفل ولا نقاط.
export default async function SamiImageObjectsPreview() {
  const admin=createAdminClient();
  const {data:story,error}=await admin.from('stories')
    .select('id,slug,title,content,page_audio,accent,points,status')
    .eq('id','2eddc112-d20f-4182-95cb-7eaecd719860')
    .eq('slug','where-is-the-red-ball').eq('status','published').maybeSingle();
  if(error||!story)notFound();
  const preview={...story,content:applySamiImageObjectPages(story.content,targets)};
  return <main><StoryReader story={preview} alreadyRead={false} isTeacher isPublic /></main>;
}
