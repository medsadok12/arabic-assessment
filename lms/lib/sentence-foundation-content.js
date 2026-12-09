// Curated links between existing words, not a second vocabulary course.
// The qualified forms below are explicit equivalents reviewed for this pack;
// do not infer arbitrary synonyms or strip qualifiers from future additions.
export const FOUNDATION_ROOT='/sentence-builder/foundation-20261209/';
export const FOUNDATION_WORDS=[
 {key:'book',label:'كِتاب',word:'كِتَابٌ',owned:'كِتَابِي',english:'a book',questId:'school-book',questLabel:'كِتاب',letterId:'f8fd1a37-9968-42f5-b9d7-dd459e2289c3',letterLabel:'كِتَابٌ'},
 {key:'pen',label:'قَلَم',word:'قَلَمٌ',owned:'قَلَمِي',english:'a pen',questId:'school-pen',questLabel:'قَلَم',letterId:'a8262ec6-a14c-4475-8af0-c1842fbec670',letterLabel:'قَلَمٌ جَافٌّ'},
 {key:'notebook',label:'دَفْتَر',word:'دَفْتَرٌ',owned:'دَفْتَرِي',english:'a notebook',questId:'school-notebook',questLabel:'دَفْتَر',letterId:'ab9326e6-b936-41a6-b66d-b9b5b8032d2e',letterLabel:'دَفْتَرٌ'},
 {key:'bag',label:'حَقِيبَة',word:'حَقِيبَةٌ',english:'a bag',questId:'school-bag',questLabel:'حَقِيبَة',letterId:'83ef151f-f6a1-474a-91c8-6fa6e1516ccc',letterLabel:'حَقِيبَةٌ مَدْرَسِيَّةٌ'},
 {key:'eraser',label:'مِمْحاة',word:'مِمْحَاةٌ',english:'an eraser',questId:'school-eraser',questLabel:'مِمْحاة',letterId:'a8f05f16-19d5-410d-9de2-364813b796d3',letterLabel:'مِمْحَاةٌ'},
];
const reference=word=>Object.fromEntries(['questId','questLabel','letterId','letterLabel'].map(key=>[key,word[key]]));
export function buildSentenceFoundation(previous,sourceWords){
 const byKey=Object.fromEntries(FOUNDATION_WORDS.map(word=>[word.key,word]));
 for(const word of FOUNDATION_WORDS)if(!sourceWords.some(source=>source.id===word.questId&&source.image_url))throw Error('Missing live source picture: '+word.key);
 const originalBook=previous.lessons.find(item=>item.id==='book');
 if(!originalBook?.audio_url||!originalBook.english_audio_url)throw Error('Keep the approved Arabic and English book recordings');
 const picture=word=>sourceWords.find(source=>source.id===word.questId).image_url;
 const sound=(word,owned=false,lang='ar')=>owned&&word.key==='book'?(lang==='ar'?originalBook.audio_url:originalBook.english_audio_url):FOUNDATION_ROOT+lang+'-'+(owned?'my-':'this-')+word.key+'.mp3';
 const image=(word,owned=false)=>owned?FOUNDATION_ROOT+'my-'+word.key+'.webp':picture(word);
 const line=(key,owned=false)=>{const word=byKey[key];return{text:(key==='bag'||key==='eraser'?'هَذِهِ':'هَذَا')+' '+(owned?word.owned:word.word)+'.',gloss:'This is '+(owned?'my '+key:word.english)+'.',audio_url:sound(word,owned),image_url:image(word,owned),audioEnabled:true,imageEnabled:true}};
 const units=[
  {id:'hadha',title:'هذا مع أسماء نعرفها',requires:[],introduction:{enabled:true,explanation:'',lines:[line('book')]}},
  {id:'hadhihi',title:'هذه مع أسماء نعرفها',requires:['hadha'],introduction:{enabled:true,explanation:'',lines:[line('bag')]}},
  {id:'demonstratives-review',title:'مراجعة هذا وهذه',requires:['hadha','hadhihi']},
  {id:'my-object',title:'الياء: الشيء يخص المتكلّم',requires:['demonstratives-review'],introduction:{enabled:true,explanation:'ـي = my',lines:[line('book'),line('book',true)]}},
 ];
 const make=(unit,key,owned=false,review=false)=>{
  const word=byKey[key],start=['bag','eraser'].includes(key)?'هَذِهِ':'هَذَا',words=[start,owned?word.owned:word.word];
  let bank=['pen','bag'].includes(key)?[words[0],words[1]]:[words[1],words[0]],vocabulary=[reference(word)];
  if(review){const other=byKey[key==='book'?'pen':key==='pen'?'notebook':key==='notebook'?'book':key==='bag'?'eraser':'bag'];bank=key==='pen'?[word.word,'هَذَا',other.word,'هَذِهِ']:key==='bag'?['هَذَا',other.word,'هَذِهِ',word.word]:key==='eraser'?[word.word,other.word,'هَذِهِ','هَذَا']:[other.word,'هَذِهِ',word.word,'هَذَا'];vocabulary.push(reference(other));}
  if(owned)bank=key==='pen'?[word.word,word.owned,'هَذَا']:key==='notebook'?['هَذَا',word.word,word.owned]:[word.owned,'هَذَا',word.word];
  return{id:'foundation-'+unit+'-'+key,enabled:true,topic:units.find(item=>item.id===unit).title,level:units.findIndex(item=>item.id===unit)+1,emoji:owned?'👦':'📚',alt:owned?'متكلّم يشير إلى نفسه ويحمل '+word.label:word.label,words,bank,end:'.',image_url:image(word,owned),audio_url:sound(word,owned),prompt_language:'en',english_text:line(key,owned).gloss,english_audio_url:sound(word,owned,'en'),prompt_audio_enabled:true,answer_audio_enabled:true,show_english_text:false,learning:{unit,target:word.questId,vocabulary}};
 };
 const lessons=[...['book','pen','notebook'].map(key=>make('hadha',key)),...['bag','eraser'].map(key=>make('hadhihi',key)),...['pen','bag','book','eraser','notebook'].map(key=>make('demonstratives-review',key,false,true)),...['book','pen','notebook'].map(key=>make('my-object',key,true))];
 return{...structuredClone(previous),learning:{enabled:true,vocabularyEnabled:true,introductionsEnabled:true,independenceEnabled:true,units},lessons:[...lessons,...previous.lessons.map(item=>({...item,enabled:false}))]};
}
