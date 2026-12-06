// تجهيز جميع مشاهد سامي؛ لا اتصال بالقاعدة ولا تغيير لنص أو تسجيل محفوظ.
import { readFile } from 'node:fs/promises';
import { createHash } from 'node:crypto';
import { applySamiImageObjectPages } from '../lib/sami-object-layers.js';
import { readStoryLearning } from '../lib/story-learning.js';

const input=process.argv[2];
if(!input)throw new Error('مرّر نسخة القصة الحالية قبل تجهيز التحديث');
const story=JSON.parse(await readFile(input,'utf8'));
if(story.id!=='2eddc112-d20f-4182-95cb-7eaecd719860'||story.slug!=='where-is-the-red-ball')throw new Error('نسخة القصة لا تطابق قصة سامي');
const manifest=JSON.parse(await readFile(new URL('../content/stories/where-is-the-red-ball/image-vocabulary.json',import.meta.url),'utf8'));
const originalPages=story.content.split('<!-- PAGE -->');
if(originalPages.length!==8)throw new Error('تغير عدد صفحات القصة');
const content=applySamiImageObjectPages(story.content,manifest);
const pages=content.split('<!-- PAGE -->');
const activeTargets=pages.reduce((total,html)=>total+readStoryLearning(html).imageVocabulary.items.filter(item=>item.enabled&&item.liftImageUrl).length,0);
if(activeTargets!==20)throw new Error('لم تكتمل مفردات جميع الصفحات');
const withoutSettings=html=>html.replace(/\sdata-sp-learning\s*=\s*"[^"]*"/gi,'');
if(withoutSettings(content)!==withoutSettings(story.content))throw new Error('تغير محتوى خارج إعدادات التعلم');
const md5=value=>createHash('md5').update(value).digest('hex');
console.log(JSON.stringify({id:story.id,slug:story.slug,previousHash:md5(story.content),contentHash:md5(content),content,
  pageAudio:story.page_audio,pages:pages.length,activeTargets,
  changedPages:pages.flatMap((html,index)=>html===originalPages[index]?[]:[index+1])}));
