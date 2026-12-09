// Server content loaders. Deliberately no learner/progress queries, session
// creation, reward settlement, publication, or edits to source settings.
import { createHash } from 'node:crypto';
import { loadQuestBank } from './picture-quest-bank-server';
import { loadSentences } from './sentence-builder-server';
import { loadScrabble } from './scrabble-server';
import { loadDiscover } from './discover-objects-server';
import { loadHuroofLetters } from './huroof-server';
import { normalizeHuroofSettings } from './huroof';
import { normalizeGlobalConfig, wheelForPlay, defaultChallengeRows } from './word-wheel';
import { normalizeLcCategoryMeta } from './letter-catcher-categories';
import { buildLearningJourneyCatalog } from './learning-journey-catalog';

const hash = value => createHash('sha256').update(JSON.stringify(value)).digest('hex');
async function readSetting(admin,id) {
  const {data,error}=await admin.from('game_settings').select('settings').eq('game_id',id).maybeSingle();
  if(error)throw error;return data?.settings;
}
async function paged(admin,table,columns,filter=query=>query,orderKey='id'){
  const rows=[];
  for(let start=0;start<20000;start+=1000){
    const {data,error}=await filter(admin.from(table).select(columns)).order(orderKey).range(start,start+999);
    if(error)throw error;rows.push(...(data||[]));if((data||[]).length<1000)return rows;
  }
  throw new Error('Content catalog is too large to read safely.');
}
export async function loadLearningJourneySources(admin,options={}){
  const content={},sources=[],versions={};
  const jobs=[
    ['picture-quest',async()=>({pictureQuest:(await loadQuestBank(admin)).config})],
    ['letter-catcher',async()=>{const[words,categories]=await Promise.all([paged(admin,'letter_catcher_words','id,word,missing_letter,options,emoji,image_url,audio_url,category,topic,grade_level,is_active'),paged(admin,'lc_category_meta','name,emoji,image_url',query=>query,'name')]);return{letterWords:words,letterCategories:normalizeLcCategoryMeta(categories)}}],
    ['sentence-builder',async()=>({sentenceConfig:(await loadSentences(admin)).config})],
    ['huroof',async()=>{const [letters,settings]=await Promise.all([loadHuroofLetters(admin),readSetting(admin,'huroof')]);return{huroofLetters:letters,huroofSettings:normalizeHuroofSettings(settings)}}],
    ['scrabble',async()=>({scrabbleConfig:(await loadScrabble(admin)).config})],
    ['stories',async()=>({stories:await paged(admin,'stories','id,title,slug,level,length,cover_image_url,page_audio,status,updated_at',query=>query.eq('status','published'))})],
    // Only generally published scene content. Teacher-specific audience needs
    // its existing membership-aware route and is not exposed by this catalog.
    ['scenes',async()=>({scenes:await paged(admin,'scenes','id,title,image_url,prompt,prompt_audio_url,modes,band,audience,is_active,publish_at,updated_at',query=>query.eq('is_active',true).eq('audience','all'))})],
    ['discover-objects',async()=>({discoverConfig:(await loadDiscover(admin)).config})],
    ['vowel-balloon',async()=>({vowelItems:await paged(admin,'vowel_balloon_games','id,target_text,correct_option,audio_url,rule_text,topic,grade_level')})],
    ['word-scramble',async()=>({scrambleItems:await paged(admin,'word_scramble_words','id,word,emoji,image_url,audio_url,topic,grade_level')})],
    ['word-smash',async()=>({syllableItems:await paged(admin,'syllable_games','id,word_text,correct_segments,wrong_options,rule_text,topic,grade_level,image_url')})],
    ['word-image-match',async()=>({matchItems:await paged(admin,'word_image_matches','id,word_text,audio_url,image_url,topic,grade_level')})],
    ['word-wheel',async()=>{const[settings,configs,words]=await Promise.all([readSetting(admin,'word-wheel'),paged(admin,'word_wheel_configs','id,name,center_letter,outer_letters,valid_words,time_seconds,is_active,mode,level,sort_order,theme,settings'),paged(admin,'word_wheel_words','id,word,vocalized,emoji,image_url,audio_url,definition,hint')]);const global=normalizeGlobalConfig(settings);let wheels=configs.filter(row=>row.is_active).map(row=>wheelForPlay(row,global)).filter(Boolean);if(!wheels.some(wheel=>wheel.mode==='challenge'))wheels=wheels.concat(defaultChallengeRows().map(row=>wheelForPlay(row,global)).filter(Boolean));return{wheels,wheelWords:words}}],
  ];
  const results=await Promise.allSettled(jobs.map(([,read])=>read()));
  results.forEach((result,index)=>{
    const id=jobs[index][0];
    if(result.status==='fulfilled'){
      Object.assign(content,result.value);versions[id]=hash(result.value);
      sources.push({id,status:'ready',contentVersion:versions[id]});
    }else sources.push({id,status:'error',contentVersion:null,message:'تعذّر تحميل هذا المصدر. أعد المحاولة.'});
  });
  return {content,sources,versions,loadedAt:new Date().toISOString(),viewer:{grade:options.grade??null,now:options.now??Date.now()}};
}

// learnerId is accepted for the journey server's adapter signature, but is
// deliberately not used here. Trusted learner evidence has a separate reader.
export async function loadJourneyCatalog(admin,_learnerId,options={}){
  return buildLearningJourneyCatalog(await loadLearningJourneySources(admin,options));
}
