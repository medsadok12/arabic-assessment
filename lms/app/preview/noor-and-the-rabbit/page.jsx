import { notFound } from 'next/navigation';
import { createAdminClient } from '../../../lib/supabase-admin';
import StoryReader from '../../library/stories/[slug]/StoryReader';
import scenePlan from '../../../content/stories/noor-and-the-rabbit-level-1/scene-pages.json';
import { applyStoryScenePlan } from '../../../lib/story-scene-plan';

export const dynamic='force-dynamic';
export const metadata={title:'معاينة نور والأرنب',robots:{index:false,follow:false}};

// معاينة القصة المنشورة نفسها فقط، بلا حساب طفل أو منح نقاط.
export default async function NoorScenePreview() {
  const admin=createAdminClient();
  const {data:story,error}=await admin.from('stories')
    .select('id,slug,title,content,page_audio,accent,points,status')
    .eq('id','82640465-8936-430a-b459-80fe0cf147cd')
    .eq('slug','noor-and-the-rabbit-level-1').eq('status','published').maybeSingle();
  if(error||!story)notFound();
  // نسخة المعاينة تختبر الخطة قبل تفعيلها؛ الإنتاج يحترم إعدادات المعلم الحية.
  const previewStory=process.env.VERCEL_ENV==='preview' ? applyStoryScenePlan(story,scenePlan) : story;
  return <main><StoryReader story={previewStory} alreadyRead={false} isTeacher isPublic /></main>;
}
