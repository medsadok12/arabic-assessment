// التسجيلات مرتبطة بنص الجملة وعلامتها، لا برقم السؤال أو الصورة.
const recordings=[
 [['هٰذَا','كِتَابِي'],'.','This is my book.','book'],
 [['هٰذِهِ','قِطَّةٌ'],'.','This is a cat.','cat'],
 [['أَقْرَأُ','كِتَابًا'],'.','I am reading a book.','read'],
 [['أَلْعَبُ','فِي','الْحَدِيقَةِ'],'.','I play in the garden.','garden'],
 [['هَلْ','هٰذَا','كِتَابُكَ'],'؟','Is this your book?','question-book'],
 [['أَيْنَ','بَيْتِي'],'؟','Where is my house?','question-house'],
];
export const sentenceListeningOptions={prompt_language:'en',prompt_audio_enabled:true,answer_audio_enabled:true,show_english_text:false};
export function englishExampleFor(item){
 const entry=recordings.find(([words,end])=>item.words?.join(' ')===words.join(' ')&&item.end===end);
 if(!entry)return null;
 return {english_text:item.english_text||entry[2],english_audio_url:item.english_audio_url||`/sentence-builder/listening-20261208/en/${entry[3]}.mp3`};
}
export function sentenceListeningDefaults(item){
 const entry=recordings.find(([words,end])=>item.words?.join(' ')===words.join(' ')&&item.end===end);
 if(!entry)return null;
 return {...sentenceListeningOptions,...englishExampleFor(item),audio_url:item.audio_url||`/sentence-builder/listening-20261208/ar/${entry[3]}.mp3`};
}
export function sentenceEnglishPreview(config){
 const lessons=config.lessons.filter(l=>l.enabled).map(item=>({...sentenceListeningOptions,...item,...englishExampleFor(item),prompt_language:'en'}));
 if(!lessons.length||lessons.some(item=>!item.english_text||item.prompt_audio_enabled&&!item.english_audio_url||item.answer_audio_enabled&&!item.audio_url))return null;
 return {...config,enabled:true,lessons};
}
