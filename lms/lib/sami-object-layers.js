import { readStoryLearning, writeStoryLearning } from './story-learning.js';

const visualFields=['enabled','highlightEnabled','liftImageUrl','liftEnabled','liftOriginX','liftOriginY',
  'liftParentId','liftZ','liftScale','liftOutlineEnabled','liftOutlineColor','liftArrowAnchorX','liftArrowAnchorY',
  'x','y','width','height'];
const withoutSettings=html=>String(html).replace(/\sdata-sp-learning\s*=\s*"[^"]*"/gi,'');

// إعدادات بصرية فقط؛ تبقى كلمات النص وأشكالها وتسجيلات المعلم كما هي.
export function applySamiImageObjectPages(content, targets) {
  const pages=String(content).split('<!-- PAGE -->');
  if(!Array.isArray(targets)||pages.length!==targets.length)throw new Error('تغير عدد صفحات القصة؛ راجع مواضع العناصر');
  return pages.map((html,index)=>{
    const target=targets[index];
    if(target.pageNumber!==index+1 || !html.includes(target.imageUrl))throw new Error('تغيرت صورة المشهد المعتمد');
    const learning=readStoryLearning(html),before=learning.imageVocabulary;
    const approved=new Map(target.items.map(item=>[item.id,item]));
    if(before.items.length!==approved.size || before.items.some(item=>!approved.has(item.id)))throw new Error('تغيرت مفردات الصفحة؛ احتفظ بتعديلات المعلم وراجع العناصر');
    const items=before.items.map(item=>{
      const visual=approved.get(item.id),next={...item};
      for(const field of visualFields)if(Object.prototype.hasOwnProperty.call(visual,field))next[field]=visual[field];
      next.highlightEnabled=false;
      return next;
    });
    const imageVocabulary={...before,...target.lift,highlightEnabled:false,items};
    if(items.some(item=>item.enabled && item.word.trim() && !item.liftImageUrl))throw new Error('لم تُجهّز صورة مستقلة لمفردة مفعلة');
    imageVocabulary.enabled=items.some(item=>item.enabled && item.word.trim());
    const next=writeStoryLearning(html,{...learning,imageVocabulary});
    if(withoutSettings(next)!==withoutSettings(html))throw new Error('تغير نص أو صورة أصلية خارج إعدادات التعلم');
    return next;
  }).join('<!-- PAGE -->');
}
