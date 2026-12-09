import {loadQuestBank,bankProgressKey} from './picture-quest-bank-server';
import {completeLetterWord,learningWordKey,vocabularyEvidence} from './sentence-learning';

const failure = message => Object.assign(new Error(message),{status:503});
const uniqueRefs = config => [...new Map(config.lessons.filter(item=>item.enabled).flatMap(item=>item.learning?.vocabulary||[]).map(ref=>[ref.questId,ref])).values()];
async function row(admin,key) {
 const {data,error}=await admin.from('game_settings').select('settings').eq('game_id',key).maybeSingle();
 if(error)throw failure('تعذّر قراءة ما تعلّمته. أعد المحاولة.');return data?.settings||{};
}
async function letterSources(admin,ids) {
 const batches=[];for(let i=0;i<ids.length;i+=100)batches.push(ids.slice(i,i+100));
 const results=await Promise.all(batches.map(batch=>admin.from('letter_catcher_words').select('id,word,missing_letter,is_active,category').in('id',batch)));
 if(results.some(result=>result.error))throw failure('تعذّر قراءة كلمات صياد الحروف.');return results.flatMap(result=>result.data||[]);
}
export async function readSentenceVocabulary(admin,userId,config) {
 if(!config.learning?.enabled||config.learning.vocabularyEnabled===false)return {};
 const refs=uniqueRefs(config);if(!refs.length)return {};
 const [{config:bank},letters]=await Promise.all([loadQuestBank(admin),letterSources(admin,[...new Set(refs.map(ref=>ref.letterId))])]);
 const picture=await row(admin,bankProgressKey(userId,bank.epoch)),rounds=[];
 for(let offset=0;offset<10000;offset+=1000){
  const {data,error}=await admin.from('game_settings').select('settings').like('game_id','verified:round:letter_catcher:%').eq('settings->>userId',userId).eq('settings->>game','letter_catcher').eq('settings->>preview','false').order('game_id').range(offset,offset+999);
  if(error)throw failure('تعذّر قراءة محاولاتك السابقة. أعد المحاولة.');rounds.push(...(data||[]).map(record=>record.settings));
  if((data||[]).length<1000)return vocabularyEvidence(refs,bank,picture,letters,rounds,userId);
 }
 throw failure('تعذّر تجميع تقدّمك الآن. أعد المحاولة.');
}
export async function sentenceVocabularyCatalog(admin) {
 const [{config:bank},letters]=await Promise.all([loadQuestBank(admin),(async()=>{const rows=[];for(let offset=0;offset<10000;offset+=1000){const{data,error}=await admin.from('letter_catcher_words').select('id,word,missing_letter,is_active,category').order('id').range(offset,offset+999);if(error)throw failure('تعذّر قراءة الكلمات المشتركة.');rows.push(...(data||[]));if((data||[]).length<1000)return rows}throw failure('تعذّر عرض كل الكلمات الآن. أعد المحاولة.');})()]);
 return {picture:bank.words.filter(word=>word.enabled&&!word.curriculumExcluded&&bank.topics.some(topic=>topic.id===word.topicId&&topic.enabled)).map(word=>({id:word.id,label:word.label,topic:word.topicId,gender:word.gender,image_url:word.image_url})),letter:letters.filter(word=>word.is_active!==false).map(word=>({id:String(word.id),label:completeLetterWord(word),topic:word.category}))};
}
export async function validateSentenceSources(admin,config) {
 if(!config.learning?.enabled||config.learning.vocabularyEnabled===false)return;
 const refs=uniqueRefs(config),catalog=await sentenceVocabularyCatalog(admin);
 for(const ref of refs){
  if(!catalog.picture.some(word=>word.id===ref.questId&&learningWordKey(word.label)===learningWordKey(ref.questLabel))||!catalog.letter.some(word=>word.id===ref.letterId&&learningWordKey(word.label)===learningWordKey(ref.letterLabel)))throw Object.assign(new Error('تغيّرت إحدى الكلمات المرتبطة. اختر مصدرها الحالي في اللعبتين قبل النشر.'),{status:400});
 }
}
