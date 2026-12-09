import { describe, expect, it } from 'vitest';
import { consumeJourneyEntry, letterJourneyEntry, questJourneyEntry } from './learning-journey-entry';

describe('Directed entry retains native source access',()=>{
  it('selects a live unlocked Picture Quest world without selecting a stage or question',()=>{
    const topics=[{id:'home',unlocked:true},{id:'school',unlocked:false}];
    expect(questJourneyEntry('?topic=home&stage=3&word=reserved',topics)).toEqual({status:'ready',topicId:'home'});
    expect(questJourneyEntry('?topic=school',topics).status).toBe('locked');
    expect(questJourneyEntry('?topic=school',topics,true).status).toBe('ready');
    expect(questJourneyEntry('?topic=unknown',topics).status).toBe('missing');
    expect(questJourneyEntry('?topic=home&topic=school',topics).status).toBe('missing');
  });
  it('resolves canonical Letter Catcher names/keys and preserves full-topic unlock rules',()=>{
    const categories=['الحيوانات','المدرسة','عالم المعلم'];
    expect(letterJourneyEntry('?category=animals',categories,['الحيوانات'])).toEqual({status:'ready',category:'الحيوانات'});
    expect(letterJourneyEntry('?category='+encodeURIComponent('أدوات'),categories,['الحيوانات']).status).toBe('locked');
    expect(letterJourneyEntry('?category=school',categories,[],true)).toEqual({status:'ready',category:'المدرسة'});
    expect(letterJourneyEntry('?category=__all__',categories,['الحيوانات']).status).toBe('missing');
    expect(letterJourneyEntry('?category='+encodeURIComponent('عالم المعلم'),categories,['عالم المعلم']).status).toBe('ready');
    expect(letterJourneyEntry('',categories,[])).toBeNull();
  });
  it('consumes only the entry parameter while preserving router state and return context',()=>{
    const calls=[],state={__NA:true,tree:['original']};
    const win={location:{pathname:'/library/games/letter-catcher',search:'?category=school&journey=run-1',hash:'#word'},history:{state,replaceState:(...args)=>calls.push(args)}};
    consumeJourneyEntry(win,'category');
    expect(calls).toEqual([[state,'','/library/games/letter-catcher?journey=run-1#word']]);
  });
});
