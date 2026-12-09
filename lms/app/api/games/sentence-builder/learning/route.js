import {createAdminClient} from '../../../../../lib/supabase-admin';
import {resolveActiveIdentity} from '../../../../../lib/active-child';
import {sentenceJson as json,sentenceUser,loadSentences} from '../../../../../lib/sentence-builder-server';
import {readSentenceVocabulary,sentenceVocabularyCatalog} from '../../../../../lib/sentence-learning-server';
export const dynamic='force-dynamic';
export async function GET(req){
 const auth=await sentenceUser();if(auth.error)return auth.error;
 try{const admin=createAdminClient();if(new URL(req.url).searchParams.get('manage')==='1'){if(!auth.staff)return json({error:'الربط للمعلمين والإدارة فقط.'},403);return json(await sentenceVocabularyCatalog(admin));}
  const {effectiveUserId}=await resolveActiveIdentity(auth.user,admin,req),{config}=await loadSentences(admin);
  return json({vocabulary:await readSentenceVocabulary(admin,effectiveUserId,config)});
 }catch(e){return json({error:e.status?e.message:'تعذّر قراءة مسارك. أعد المحاولة.'},e.status||503)}
}
