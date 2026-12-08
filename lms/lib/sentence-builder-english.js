// مثال مسموع قابل للتجربة؛ لا يُعدّل المحتوى المنشور أو تقدم الطالب.
const exampleWords=['هٰذَا','كِتَابِي'];
export function englishExampleFor(item){
 if(item.words?.join(' ')!==exampleWords.join(' '))return null;
 return {english_text:item.english_text||'This is my book.',english_audio_url:item.english_audio_url||'/sentence-builder/listening-en-20261208/this-is-my-book.mp3'};
}
export function sentenceEnglishPreview(config){
 const item=config.lessons.find(l=>l.enabled&&l.audio_url&&englishExampleFor(l));
 if(!item)return null;
 return {...config,enabled:true,lessons:[{...item,...englishExampleFor(item),prompt_language:'en',prompt_audio_enabled:true,answer_audio_enabled:true,show_english_text:false}]};
}
