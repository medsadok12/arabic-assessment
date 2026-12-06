// تجهيز المشهد المعتمد فقط؛ لا يتصل بقاعدة البيانات ولا يبدل نصًا أو سردًا.
import { readFile } from 'node:fs/promises';
import { createHash } from 'node:crypto';
import { readStoryLearning, writeStoryLearning } from '../lib/story-learning.js';

const input=process.argv[2];
if(!input)throw new Error('مرّر نسخة القصة الحالية قبل تجهيز التحديث');
const story=JSON.parse(await readFile(input,'utf8'));
if(story.id!=='2eddc112-d20f-4182-95cb-7eaecd719860' || story.slug!=='where-is-the-red-ball')throw new Error('نسخة القصة لا تطابق قصة سامي');
const manifest=JSON.parse(await readFile(new URL('../content/stories/where-is-the-red-ball/image-vocabulary.json',import.meta.url),'utf8'));
const target=manifest.find(page=>page.pageNumber===7);
const pages=story.content.split('<!-- PAGE -->');
if(pages.length!==8 || !pages[6].includes(target.imageUrl))throw new Error('تغير المشهد المعتمد؛ يلزم مراجعته قبل التحديث');
const strip=html=>html.replace(/\sdata-sp-learning\s*=\s*"[^"]*"/gi,'');
const previous=pages[6],learning=readStoryLearning(previous);
if(learning.imageVocabulary.items.length!==target.items.length)throw new Error('تغيرت مفردات الصفحة؛ احتفظ بإعدادات المعلم وراجع الفروق');
const configured=learning.imageVocabulary.items.map(item=>{
  const approved=target.items.find(entry=>entry.id===item.id);
  if(!approved)throw new Error('تغيرت هوية مفردة محفوظة');
  if(!approved.liftImageUrl)return item;
  return {...item,liftImageUrl:approved.liftImageUrl,liftEnabled:true,
    liftOriginX:approved.liftOriginX,liftOriginY:approved.liftOriginY,
    x:approved.x,y:approved.y,width:approved.width,height:approved.height};
});
pages[6]=writeStoryLearning(previous,{...learning,imageVocabulary:{...learning.imageVocabulary,...target.lift,items:configured}});
if(strip(pages[6])!==strip(previous))throw new Error('تغير نص أو صورة الصفحة الأصلية خارج إعدادات المشهد');
const content=pages.join('<!-- PAGE -->');
const md5=value=>createHash('md5').update(value).digest('hex');
const before=story.content.split('<!-- PAGE -->');
if(pages.some((html,index)=>index!==6 && html!==before[index]))throw new Error('تغيرت صفحة خارج المشهد المعتمد');
console.log(JSON.stringify({id:story.id,slug:story.slug,previousHash:md5(story.content),contentHash:md5(content),content,
  pageAudio:story.page_audio,pages:pages.length,changedPages:[7]}));
