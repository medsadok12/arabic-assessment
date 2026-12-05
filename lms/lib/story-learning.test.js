import { describe, expect, it } from 'vitest';
import { htmlToText } from './html-text';
import { hasStoryVocabulary, normalizeStoryLearning, readableStoryPage, readStoryLearning, writeStoryLearning } from './story-learning';

const image='https://example.test/carrot.webp', audio='https://example.test/carrot.mp3';
const html='<div data-sp-layout="img-top" data-sp-img="https://example.test/page.webp"><img src="https://example.test/page.webp"><div class="sp-text"><p>هَذِهِ جَزَرَةٌ.</p></div></div>';
const settings={readingFont:'naskh',imageEnabled:false,audioEnabled:false,vocabulary:{enabled:true,word:'جَزَرَةٌ',imageUrl:image,imageEnabled:false,audioUrl:audio,audioEnabled:false}};
describe('story page learning metadata',()=>{
  it('round-trips disabled assets without deleting them or adding words to narration',()=>{
    const saved=writeStoryLearning(html,settings);
    expect(readStoryLearning(saved)).toEqual(settings);
    expect(htmlToText(saved)).toBe(htmlToText(html));
    expect(hasStoryVocabulary(readStoryLearning(saved))).toBe(true);
    expect(saved).not.toContain('data:');
  });
  it('hides only the reading illustration and retains the original saved HTML',()=>{
    const saved=writeStoryLearning(html,settings), reading=readableStoryPage(saved);
    expect(reading).not.toContain('<img');
    expect(saved).toContain('<img');
    expect(readStoryLearning(reading).vocabulary.imageUrl).toBe(image);
    expect(htmlToText(reading)).toBe(htmlToText(saved));
  });
  it('keeps the word and recordings attached to their page when reordered',()=>{
    const first=writeStoryLearning(html,settings);
    const second=writeStoryLearning('<div><p>أَرْنَبٌ</p></div>',{vocabulary:{enabled:true,word:'أَرْنَبٌ',audioUrl:'https://example.test/rabbit.mp3'}});
    const reordered=[second,first];
    expect(readStoryLearning(reordered[0]).vocabulary.word).toBe('أَرْنَبٌ');
    expect(readStoryLearning(reordered[1]).vocabulary.audioUrl).toBe(audio);
  });
  it('rejects executable media URLs and tolerates old or malformed pages',()=>{
    expect(normalizeStoryLearning({vocabulary:{imageUrl:'javascript:alert(1)',audioUrl:'data:audio/mpeg;base64,x'}}).vocabulary).toMatchObject({imageUrl:'',audioUrl:''});
    expect(hasStoryVocabulary(readStoryLearning('<p>نص قديم</p>'))).toBe(false);
    expect(readStoryLearning('<div data-sp-learning="%broken">')).toMatchObject({imageEnabled:true,audioEnabled:true});
  });
});
