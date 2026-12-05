// تجهيز تعديل إعدادات الكلمات فقط؛ لا يغيّر صور القصة أو نصها أو تسجيل صفحاتها.
// مرّر تصدير صف stories الحالي. لا يتصل هذا البرنامج بقاعدة البيانات.
import { readFile } from 'node:fs/promises';
import { createHash } from 'node:crypto';
import { readStoryLearning, writeStoryLearning } from '../lib/story-learning.js';

const source=process.argv[2];
if(!source)throw new Error('يلزم ملف القصة الحالية للتحقق من التعديل');
const story=JSON.parse(await readFile(source,'utf8'));
if(story.slug!=='where-is-the-red-ball')throw new Error('القصة لا تطابق قصة سامي المعتمدة');
const targets=JSON.parse(await readFile(new URL('../content/stories/where-is-the-red-ball/image-vocabulary.json',import.meta.url),'utf8'));
const parts=story.content.split('<!-- PAGE -->');
if(parts.length!==targets.length)throw new Error('تغير عدد الصفحات؛ يلزم مراجعة مواضع الكلمات');
const withoutSettings=html=>html.replace(/\sdata-sp-learning\s*=\s*"[^"]*"/gi,'');
const content=parts.map((html,index)=>{
  const target=targets[index];
  if(target.pageNumber!==index+1 || !html.includes(target.imageUrl))throw new Error('تغيرت صورة الصفحة؛ يلزم مراجعة موضع الدائرة');
  const learning=readStoryLearning(html);
  // لا يستبدل إعدادات يحفظها المعلم بعد اعتماد الميزة.
  if(learning.imageVocabulary.enabled || learning.imageVocabulary.items.length)throw new Error('للصفحة إعدادات كلمات محفوظة؛ عدّلها من الإدارة');
  const next=writeStoryLearning(html,{...learning,imageVocabulary:{
    enabled:target.items.length>0,handEnabled:true,handImageUrl:'/story-vocabulary/hand-point-down.webp',
    highlightEnabled:true,audioEnabled:true,items:target.items,
  }});
  if(withoutSettings(next)!==withoutSettings(html))throw new Error('تغير محتوى الصفحة خارج إعداداتها');
  return next;
}).join('<!-- PAGE -->');
const hash=value=>createHash('md5').update(value).digest('hex');
console.log(JSON.stringify({id:story.id,slug:story.slug,previousHash:hash(story.content),contentHash:hash(content),content,
  pageAudio:story.page_audio,pages:parts.length,targets:targets.reduce((total,page)=>total+page.items.length,0)}));
