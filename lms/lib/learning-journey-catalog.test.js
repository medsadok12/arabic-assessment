import { describe, expect, it } from 'vitest';
import { buildLearningJourneyCatalog, journeyMediaUrl } from './learning-journey-catalog';

function fixture() {
  const labels=['كتاب','قلم','دفتر','حقيبة','ممحاة'];
  return {
    pictureQuest:{schema:2,enabled:true,epoch:7,autoChoices:true,settings:{},topics:[{id:'school',title:'المدرسة',enabled:true}],
      words:labels.map((label,index)=>({id:`school-${index}`,topicId:'school',stage:1,level:1,label,enabled:true,image_url:`/items/${index}.webp`,distractors:[labels[(index+1)%5]]})).concat({id:'reserved',label:'SECRET_TRANSFER_WORD',topicId:'school',stage:4,enabled:true,image_url:'/reserved.webp',distractors:['كتاب']})},
    letterWords:[{id:'letter-book',word:'كِتَا_',missing_letter:'بٌ',options:['ب','ت'],category:'أدوات',is_active:true,image_url:'/book.webp',audio_url:'/book.mp3'},
      {id:'inactive',word:'غَيْ_',missing_letter:'م',options:['م','ن'],category:'الطبيعة',is_active:false,image_url:'/cloud.webp'}],
    huroofLetters:[{idx:0,image_url:'/lion.webp',letter_audio_url:'/alif.mp3'}],huroofSettings:{mode:'challenge',epoch:2},
    stories:[{id:'story-1',slug:'قصة-معتمدة',title:'قصة معتمدة',status:'published',level:'2',cover_image_url:'/cover.webp',page_audio:['/page.mp3',null]},
      {id:'draft',slug:'draft',title:'PRIVATE_DRAFT',status:'draft'}],
    scenes:[{id:'scene',title:'في الحديقة',is_active:true,audience:'all',band:'auto',modes:['speak','write'],image_url:'/scene.webp',prompt_audio_url:'/prompt.mp3'},
      {id:'private-scene',title:'PRIVATE_SCENE',is_active:true,audience:'mine',created_by:'other-teacher'}],
    vowelItems:[{id:'vowel',target_text:'ب',correct_option:'SECRET_ANSWER',rule_text:'rule',audio_url:'/vowel.mp3'}],
    matchItems:[{id:'match',word_text:'باب',image_url:'/door.webp'}],
  };
}
describe('Journey catalog: content, not mastery',()=>{
  it('uses current content IDs and real directed routes, without exposing reserved targets or answer keys',()=>{
    const catalog=buildLearningJourneyCatalog(fixture());
    const pq=catalog.activities.find(item=>item.source.app==='picture-quest');
    expect(pq.source.itemIds).toEqual(['school-0','school-1','school-2','school-3','school-4']);
    expect(pq).toMatchObject({href:'/library/games/picture-quest/topics?topic=school',source:{epoch:7},launch:{kind:'topic',respectsSourceLocks:true},evidence:{kind:'written-match'}});
    const lc=catalog.activities.find(item=>item.source.app==='letter-catcher');
    expect(lc.id).toBe('letter-catcher:topic:school');
    expect(lc.source.category).toBe('المدرسة');
    expect(lc.launch.wholeTopic).toBe(true);
    expect(lc.source.itemIds).toEqual(['letter-book']);
    expect(JSON.stringify(catalog)).not.toMatch(/SECRET_ANSWER|SECRET_TRANSFER_WORD|PRIVATE_DRAFT|PRIVATE_SCENE/);
    expect(catalog.activities.every(item=>item.evidence.grantsOnLaunch===false&&item.evidence.automaticMastery===false)).toBe(true);
  });
  it('honors disabled content/media and rejects unsafe or oversized inline media',()=>{
    const content=fixture();
    content.pictureQuest.words.forEach(word=>word.mediaEnabled={image_url:false,answer_audio:false});
    content.pictureQuest.words[0].answer_audio='/teacher-disabled.mp3';
    const pq=buildLearningJourneyCatalog(content).activities.find(item=>item.source.app==='picture-quest');
    expect(pq.imageUrl).toBe('');expect(pq.imageEnabled).toBe(false);expect(pq.media.images).toBe(0);expect(pq.media.audio).toBe(0);
    content.pictureQuest.topics[0].enabled=false;
    expect(buildLearningJourneyCatalog(content).activities.some(item=>item.source.app==='picture-quest')).toBe(false);
    for(const value of ['data:image/png;base64,abc','javascript:alert(1)','//foreign.example/x','https://user:pass@example.com/a','/../x'])expect(journeyMediaUrl(value)).toBe('');
    expect(journeyMediaUrl('/current.webp?v=2')).toBe('/current.webp?v=2');
  });
  it('keeps a failed source unavailable instead of promoting stale content or fabricated defaults',()=>{
    const catalog=buildLearningJourneyCatalog({content:fixture(),sources:[{id:'letter-catcher',status:'error'},{id:'stories',status:'ready'}]});
    expect(catalog.activities.some(item=>item.source.app==='letter-catcher')).toBe(false);
    expect(catalog.activities.some(item=>item.source.app==='stories')).toBe(true);
    expect(catalog.summary.unavailableSources).toEqual(['letter-catcher']);
  });
  it('does not relabel a spelling challenge as basic letter recognition or a source level as L/R',()=>{
    const content=fixture();let catalog=buildLearningJourneyCatalog(content);
    expect(catalog.activities.find(item=>item.source.app==='huroof').evidence.kind).toBe('spelling-response');
    expect(catalog.activities.find(item=>item.source.app==='stories')).toMatchObject({sourceLevel:'2',goalIds:[],worldId:null,evidence:{kind:'story-completion'}});
    content.huroofSettings.mode='explore';catalog=buildLearningJourneyCatalog(content);
    expect(catalog.activities.find(item=>item.source.app==='huroof').evidence.kind).toBe('exploration');
  });
  it('reflects added stories and changed media without hardcoding the current inventory',()=>{
    const content=fixture();const first=buildLearningJourneyCatalog(content);
    content.stories.push({id:'new',slug:'new-story',title:'قصة جديدة',status:'published',cover_image_url:'/new.webp'});
    const second=buildLearningJourneyCatalog(content);
    expect(second.summary.activities).toBe(first.summary.activities+1);
    expect(second.activities.find(item=>item.source.itemId==='new').href).toBe('/library/stories/new-story');
  });
});
