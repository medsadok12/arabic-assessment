// Split only the reviewed final Zaqzouq page; preserve all teacher settings.
import {createHash} from 'node:crypto';
import {htmlToText} from '../lib/html-text.js';
export const ZAQZOUQ_RETURN_ID='0c81ec56-3e59-4fac-8cc3-1679df195c1b';
export const ZAQZOUQ_RETURN_SLUG='قطتي-mq3w0tbq';
export const ZAQZOUQ_RETURN_TEXTS=[
  'عَادَ زَقْزُوقُ إِلَى عُشِّهِ سَعِيدًا، وَأَخْبَرَ أُمَّهُ بِمَا حَدَثَ.',
  'ابْتَسَمَتْ أُمُّهُ وَقَالَتْ: «يَا صَغِيرِي، إِنَّ مُسَاعَدَةَ الْآخَرِينَ تَجْعَلُ الْعَالَمَ أَجْمَلَ».',
];
export const ZAQZOUQ_RETURN_ASSETS='/story-vocabulary/zaqzouq-return-20261213/';
export const zaqzouqReturnMD5=value=>createHash('md5').update(value).digest('hex');
const assert=(condition,message)=>{if(!condition)throw Error(message);};
const learning=page=>{
  const match=page.match(/data-sp-learning="([^"]+)"/);
  assert(match,'Missing editable scene settings');
  return {encoded:match[1],value:JSON.parse(decodeURIComponent(match[1]))};
};
export function splitZaqzouqReturn(row,manifest){
  assert(row?.id===ZAQZOUQ_RETURN_ID && row.slug===ZAQZOUQ_RETURN_SLUG && row.status==='published','Unexpected published Zaqzouq story');
  assert(row.updated_at==='2026-12-10 09:43:36.5+00' && zaqzouqReturnMD5(row.content)==='761229703b2edcdee0cc1cbd333357cd','Teacher story changed since reviewed snapshot');
  const pages=row.content.split('<!-- PAGE -->');
  assert(pages.length===6 && row.page_audio?.length===6,'Expected six current Zaqzouq pages');
  assert(htmlToText(pages[5])===ZAQZOUQ_RETURN_TEXTS.join(' '),'Final-page wording changed');
  assert(row.page_audio[5]===manifest.source.audioUrl,'Original teacher narration changed');
  assert(manifest.storyId===ZAQZOUQ_RETURN_ID && manifest.pages===7 && manifest.assets?.length===2,'Unexpected reviewed split manifest');
  const beforePage=pages[5], original=learning(beforePage);
  const scene=manifest.scene;
  assert(scene?.imageUrl?.startsWith(ZAQZOUQ_RETURN_ASSETS) && scene.imageUrl.endsWith('.webp'),'Unexpected revised scene image');
  assert(Object.keys(scene.characters||{}).sort().join(',')==='baby,mother','Only two character poses may change');
  const changed=structuredClone(original.value);
  const items=changed.imageVocabulary?.items;
  assert(items?.length===10 && items.every(item=>item.enabled && item.liftEnabled && !item.recognitionOnly),'Expected all ten independent scene objects');
  const geometry=['x','y','width','height','liftOriginX','liftOriginY','liftArrowAnchorX','liftArrowAnchorY'];
  for(const id of ['baby','mother']){
    const target=items.find(item=>item.id===id), pose=scene.characters[id];
    assert(target && pose.liftImageUrl?.startsWith(ZAQZOUQ_RETURN_ASSETS),'Missing reviewed character pose');
    assert(geometry.every(key=>Number.isFinite(pose[key]) && pose[key]>=0 && pose[key]<=100),'Invalid reviewed character geometry');
    assert(pose.width>0 && pose.height>0,'Empty character target');
    for(const key of geometry)target[key]=pose[key];
    target.liftImageUrl=pose.liftImageUrl;
  }
  const text=ZAQZOUQ_RETURN_TEXTS.join(' ');
  assert(beforePage.split(text).length===2,'Expected one final-page paragraph');
  const first=beforePage.replace(text,ZAQZOUQ_RETURN_TEXTS[0]);
  let second=beforePage.replace(text,ZAQZOUQ_RETURN_TEXTS[1]);
  second=second.replace(`data-sp-learning="${original.encoded}"`,`data-sp-learning="${encodeURIComponent(JSON.stringify(changed)).replaceAll("'",'%27')}"`);
  const originalImage=beforePage.match(/<img[^>]*src="([^"]+)"/)?.[1];
  assert(originalImage && beforePage.includes(`data-sp-img="${originalImage}"`),'Original scene source changed');
  second=second.replace(`data-sp-img="${originalImage}"`,`data-sp-img="${scene.imageUrl}"`).replace(`src="${originalImage}"`,`src="${scene.imageUrl}"`);
  assert(htmlToText(first)===ZAQZOUQ_RETURN_TEXTS[0] && htmlToText(second)===ZAQZOUQ_RETURN_TEXTS[1],'Split changed story wording');
  assert(learning(first).encoded===original.encoded,'Returning page settings changed');
  const audio=manifest.assets.map((asset,index)=>{
    assert(asset.pageNumber===index+6 && asset.text===ZAQZOUQ_RETURN_TEXTS[index]
      && asset.audio.url.startsWith('https://uqspozzkzyytwwidojxv.supabase.co/storage/v1/object/public/media/stories/audio/zaqzouq-return-20261213/'),'Unexpected split recording');
    return asset.audio.url;
  });
  return {id:row.id,slug:row.slug,title:row.title,status:row.status,
    content:[...pages.slice(0,5),first,second].join('<!-- PAGE -->'),page_audio:[...row.page_audio.slice(0,5),...audio],audio_url:row.audio_url,
    before:{updatedAt:row.updated_at,title:row.title,contentMD5:zaqzouqReturnMD5(row.content),pageAudio:row.page_audio,audioUrl:row.audio_url}};
}
const sqlText=value=>value===null?'NULL':`'${String(value).replaceAll("'","''")}'`;
export function zaqzouqReturnSQL(update){
  assert(update.id===ZAQZOUQ_RETURN_ID && update.slug===ZAQZOUQ_RETURN_SLUG,'Unexpected Zaqzouq row');
  const before=update.before;
  const body=`DECLARE matched integer; changed integer;\nBEGIN\nPERFORM id FROM public.stories WHERE id=${sqlText(update.id)}::uuid FOR UPDATE;\nSELECT count(*) INTO matched FROM public.stories WHERE id=${sqlText(update.id)}::uuid AND slug=${sqlText(update.slug)} AND status='published' AND updated_at=${sqlText(before.updatedAt)}::timestamptz AND title=${sqlText(before.title)} AND md5(content)=${sqlText(before.contentMD5)} AND page_audio=${sqlText(JSON.stringify(before.pageAudio))}::jsonb AND audio_url IS NOT DISTINCT FROM ${sqlText(before.audioUrl)};\nIF matched<>1 THEN RAISE EXCEPTION 'Zaqzouq story changed: no split applied'; END IF;\nUPDATE public.stories SET content=${sqlText(update.content)},page_audio=${sqlText(JSON.stringify(update.page_audio))}::jsonb,updated_at=now() WHERE id=${sqlText(update.id)}::uuid;\nGET DIAGNOSTICS changed=ROW_COUNT;\nIF changed<>1 THEN RAISE EXCEPTION 'Incomplete Zaqzouq split'; END IF;\nEND;`;
  const delimiter=`$zaqzouq_${createHash('sha256').update(body).digest('hex').slice(0,24)}$`;
  assert(!body.includes(delimiter),'SQL delimiter collision');
  return `BEGIN;\nDO ${delimiter}\n${body}\n${delimiter};\nSELECT id,title,slug,status,md5(content) AS content_md5,jsonb_array_length(page_audio) AS pages,updated_at FROM public.stories WHERE id=${sqlText(update.id)}::uuid;\nCOMMIT;\n`;
}
