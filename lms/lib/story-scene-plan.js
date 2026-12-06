import { normalizeStoryScene } from './story-scene.js';

// خطة كاملة للقصة المختارة فقط. النص والتسجيلات والبيانات غير المعروفة تبقى كما هي.
export function applyStoryScenePlan(story, plan) {
  if (!story || story.id !== plan?.storyId || story.slug !== plan?.slug) throw new Error('Story plan does not match the selected story');
  const pages=String(story.content||'').split('<!-- PAGE -->');
  if(!Array.isArray(plan.pages)||plan.pages.length!==pages.length)throw new Error('The scene plan must cover every story page');
  const numbers=new Set(plan.pages.map(page=>page.number));
  if(numbers.size!==pages.length||pages.some((_,index)=>!numbers.has(index+1)))throw new Error('Missing or repeated scene page');
  const content=pages.map((html,index)=>{
    const config=normalizeStoryScene(plan.pages.find(page=>page.number===index+1).config);
    if(!config.enabled||!config.items.length||config.items.some(item=>!item.word.trim()||!item.imageUrl||!item.audioUrl))throw new Error(`Incomplete scene assets on page ${index+1}`);
    const attribute=/\bdata-sp-learning\s*=\s*"([^"]*)"/i.exec(html);
    if(!attribute)throw new Error(`Missing page settings on page ${index+1}`);
    const current=JSON.parse(decodeURIComponent(attribute[1]));
    const value=encodeURIComponent(JSON.stringify({...current,imageScene:config})).replace(/'/g,'%27');
    return html.replace(attribute[0],`data-sp-learning="${value}"`);
  }).join('<!-- PAGE -->');
  return {...story,content};
}
