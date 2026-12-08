import {redirect} from 'next/navigation';
import Navbar from '../../../../components/Navbar';
import {createAdminClient} from '../../../../lib/supabase-admin';
import {sentenceUser,loadSentences} from '../../../../lib/sentence-builder-server';
import {publicSentences} from '../../../../lib/sentence-builder';
import {sentenceEnglishPreview} from '../../../../lib/sentence-builder-english';
import Game from './Game';
export const dynamic='force-dynamic';
export const metadata={title:'استمع ورتّب الكلمات — أكاديمية عارم'};
export default async function SentencePage({searchParams}){
 const auth=await sentenceUser();if(auth.error)redirect('/auth/login');
 let initialContent=null;
 try{const live=await loadSentences(createAdminClient());initialContent={...live,config:auth.staff?live.config:publicSentences(live.config)}}catch{}
 const englishPreview=auth.staff&&searchParams?.englishPreview==='1';
 const previewConfig=englishPreview&&initialContent?sentenceEnglishPreview(initialContent.config):null;
 return <><Navbar user={auth.user}/><main className="page-wrap">{englishPreview&&!previewConfig?<p role="status">معاينة الاستماع غير مكتملة؛ افتح تحرير التدريب وأكمل الترجمة والتسجيلين لكل جملة نشطة.</p>:<Game staff={auth.staff} initialContent={initialContent} previewConfig={previewConfig} embedded={false}/>}</main></>;
}
