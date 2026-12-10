import { describe, expect, it } from 'vitest';
import { buildSelfLearningCatalog, selfLearningWordKey } from './self-learning-catalog';
import { selfLearningStoryWords } from './self-learning-sources';
import { writeStoryLearning } from './story-learning';

const picture = (id, label, topicId = 'home', extra = {}) => ({ id, label, topicId, stage: 1, enabled: true, image_url: `/${id}.webp`, answer_audio: '', mediaEnabled: { image_url: true, answer_audio: true }, ...extra });
const bundle = () => ({ content: {
  pictureQuest: { enabled: true, epoch: 3, topics: [{ id: 'home', title: 'البيت', enabled: true }, { id: 'school', title: 'المدرسة', enabled: true }], words: [picture('door', 'باب'), picture('window', 'نافذة'), picture('chair', 'كرسي'), picture('table', 'طاولة'), picture('bed', 'سرير'), picture('book', 'كتاب', 'school', { answer_audio: '/book.mp3' }), picture('eraser', 'ممحاة', 'school', { answer_audio: '/eraser.mp3' })] },
  letterWords: [{ id: 'lc-door', word: 'بَا_', missing_letter: 'بٌ', options: ['بٌ', 'تٌ', 'ثٌ'], category: 'البيت', image_url: '/lc-door.webp', audio_url: null }, { id: 'lc-book', word: 'كِتَا_', missing_letter: 'بٌ', options: ['بٌ', 'تٌ'], category: 'المدرسة', image_url: '/lc-book.webp', audio_url: '/lc-book.mp3' }],
  huroofLetters: [{ idx: 1, l: 'ب', name: 'باء', letter_audio_url: '/baa.mp3' }],
  storyVocabulary: ['باب', 'نافذة', 'كرسي', 'طاولة'].map((word, index) => ({ id: `noun-${index}`, storyId: 'story', page: 0, word, enabled: true, audioEnabled: true, imageEnabled: true, imageUrl: `/story-${index}.webp`, audioUrl: `/noun-${index}.mp3` })),
}, sources: [{ id: 'picture-quest', status: 'ready' }, { id: 'letter-catcher', status: 'ready' }, { id: 'story-vocabulary', status: 'ready' }] });
const lesson = (id, unit, target, targetLabel, words, bank, requires = []) => ({ id, enabled: true, words, bank, end: '.', image_url: `/${id}.webp`, audio_url: `/${id}.mp3`, answer_audio_enabled: true, learning: { unit, target, vocabulary: [{ questId: target, questLabel: targetLabel }] } });

describe('self learning content projection', () => {
  it('reuses exact current Letter Catcher pictures across the whole journey, keeping speech and teacher replacements', () => {
    const input = bundle();
    input.content.pictureQuest.words[0].image_url = '/picture-quest/home-learning-v2/01.svg';
    input.content.pictureQuest.words[5].image_url = '/picture-quest/curriculum-v1/school-01.svg';
    const before = structuredClone(input), result = buildSelfLearningCatalog(input);
    expect(input).toEqual(before);
    const door = result.assets.words.find(word => word.key === 'باب'), book = result.assets.words.find(word => word.key === 'كتاب');
    expect(door).toMatchObject({ ready: true, imageUrl: '/lc-door.webp', audioUrl: '/noun-0.mp3', imageSource: { app: 'letter-catcher', id: 'lc-door' } });
    expect(book).toMatchObject({ ready: true, imageUrl: '/lc-book.webp', audioUrl: '/book.mp3' });
    for (const step of result.steps.filter(step => step.target?.id === door.id || step.target?.wordId === door.id)) {
      if (step.imageUrl) expect(step.imageUrl).toBe('/lc-door.webp');
      if (step.feedback?.imageUrl) expect(step.feedback.imageUrl).toBe('/lc-door.webp');
    }
    for (const step of result.steps.filter(step => step.kind === 'listen-pick')) for (const choice of step.choices) {
      if (choice.id === door.id) expect(choice.imageUrl).toBe('/lc-door.webp');
    }
    input.content.letterWords[0].image_url = '/teacher-updated-door.webp';
    const refreshed = buildSelfLearningCatalog(input);
    expect(refreshed.assets.words.find(word => word.key === 'باب').imageUrl).toBe('/teacher-updated-door.webp');
    expect(refreshed.version).not.toBe(result.version);
    input.content.pictureQuest.words[0].image_url = '/my-uploaded-door.webp';
    expect(buildSelfLearningCatalog(input).assets.words.find(word => word.key === 'باب').imageUrl).toBe('/my-uploaded-door.webp');
    input.content.pictureQuest.words[0].mediaEnabled.image_url = false;
    expect(buildSelfLearningCatalog(input).assets.words.find(word => word.key === 'باب')).toMatchObject({ imageUrl: '/my-uploaded-door.webp', ready: false, imageEnabled: false });
  });

  it('adds realistic home-only pictures without creating new words, borrowing qualified meanings or changing source records', () => {
    const input = bundle();
    for (const [index, label] of ['بيت', 'سجادة', 'درج'].entries()) input.content.pictureQuest.words.push(picture('home-'+index, label, 'home', { image_url: '/picture-quest/home-learning-v2/'+(index+20)+'.svg', answer_audio: '/home-'+index+'.mp3' }));
    input.content.pictureQuest.words.push(picture('plain-pen', 'قلم', 'school', { image_url: '/picture-quest/curriculum-v1/school-02.svg', answer_audio: '/plain-pen.mp3' }));
    input.content.letterWords.push({ id: 'qualified-pen', word: 'قَلَمٌ جَافٌّ', missing_letter: 'ق', options: ['ق', 'ك'], image_url: '/qualified-pen.webp', audio_url: '/qualified-pen.mp3', category: 'المدرسة' });
    const before = structuredClone(input), result = buildSelfLearningCatalog(input);
    expect(input).toEqual(before);
    for (const [index, key] of ['بيت', 'سجادة', 'درج'].entries()) {
      const word = result.assets.words.find(word => word.key === key);
      expect(word.ready).toBe(true);
      expect(word.imageUrl).toMatch(/^\/learning-journey\/realistic-20261210\/.+\.webp$/);
      expect(word.audioUrl).toBe('/home-'+index+'.mp3');
      expect(word.sourceRefs).toHaveLength(1);
      expect(word.sourceRefs[0]).toMatchObject({ app: 'picture-quest', id: 'home-'+index });
    }
    expect(result.assets.words.find(word => word.key === 'قلم')).toMatchObject({ ready: false, audioUrl: '/plain-pen.mp3' });
    expect(result.gaps).toContainEqual(expect.objectContaining({ code: 'word-realistic-image-missing' }));
  });

  it('shares noun pictures with simple sentence models and checks, preserving ownership scenes, custom media and switches', () => {
    const input = bundle();
    input.content.pictureQuest.words[5].image_url = '/picture-quest/curriculum-v1/school-01.svg';
    input.content.sentenceConfig = { enabled: true, learning: { enabled: true, units: [{ id: 'hadha', requires: [] }] }, lessons: [
      { ...lesson('this-book', 'hadha', 'book', 'كتاب', ['هَذَا', 'كِتَابٌ'], ['كِتَابٌ', 'هَذَا']), image_url: '/picture-quest/curriculum-v1/school-01.svg' },
      { ...lesson('my-book', 'hadha', 'book', 'كتاب', ['هَذَا', 'كِتَابِي'], ['كِتَابِي', 'هَذَا']), image_url: '/boy-holding-his-book.webp' },
      { ...lesson('custom-book', 'hadha', 'book', 'كتاب', ['هَذَا', 'كِتَابٌ'], ['كِتَابٌ', 'هَذَا']), image_url: '/teachers-book.webp' },
    ] };
    const result = buildSelfLearningCatalog(input);
    expect(result.assets.sentences.find(item => item.lessonId === 'this-book').imageUrl).toBe('/lc-book.webp');
    for (const step of result.steps.filter(step => step.target?.id === 'sentence-this-book')) expect([step.imageUrl, step.feedback.imageUrl]).toEqual(['/lc-book.webp', '/lc-book.webp']);
    expect(result.assets.sentences.find(item => item.lessonId === 'my-book').imageUrl).toBe('/boy-holding-his-book.webp');
    expect(result.assets.sentences.find(item => item.lessonId === 'custom-book').imageUrl).toBe('/teachers-book.webp');
    input.content.sentenceConfig.lessons[0].imageEnabled = false;
    expect(buildSelfLearningCatalog(input).assets.sentences.find(item => item.lessonId === 'this-book')).toMatchObject({ imageUrl: '/lc-book.webp', imageEnabled: false, ready: false });
  });

  it('applies the same picture rule to later additions and never revives disabled or failed source media', () => {
    const input = bundle();
    input.content.pictureQuest.words.push(picture('new-cup', 'كوب', 'home', { image_url: '/picture-quest/home-learning-v2/33.svg', answer_audio: '/cup.mp3' }));
    input.content.letterWords.push({ id: 'new-lc-cup', word: 'كُوبٌ', missing_letter: 'ك', options: ['ك', 'ق'], image_url: '/real-cup.webp', category: 'البيت' });
    const first = buildSelfLearningCatalog(input);
    expect(first.assets.words.find(word => word.key === 'كوب')).toMatchObject({ imageUrl: '/real-cup.webp', ready: true });
    const disabled = buildSelfLearningCatalog(input, { activities: [{ id: 'letter-catcher:topic:home', imageEnabled: false }] });
    expect(disabled.assets.words.find(word => word.key === 'كوب')).toMatchObject({ imageUrl: '/real-cup.webp', imageEnabled: false, ready: false });
    input.sources.find(source => source.id === 'letter-catcher').status = 'error';
    expect(buildSelfLearningCatalog(input).assets.words.find(word => word.key === 'كوب').ready).toBe(false);
  });

  it('starts at home with current reused speech, preserves missing assets, and teaches before testing', () => {
    const input = bundle(), before = structuredClone(input), result = buildSelfLearningCatalog(input);
    expect(input).toEqual(before);
    expect(result.modules[0].id).toBe('home');
    const home = result.modules.find(module => module.id === 'home'), steps = result.steps.filter(step => step.moduleId === 'home');
    expect(steps.slice(0, 2).map(step => step.kind)).toEqual(['discover', 'discover']);
    expect(steps[0].label).toBeUndefined(); expect(steps[0].displayText).toBeUndefined();
    expect(steps.filter(step => step.kind === 'listen-pick').map(step => step.choices.length)).toEqual([2, 2, 3, 4]);
    expect(steps.filter(step => step.kind === 'word-pick').map(step => step.choices.length)).toEqual([2, 2, 3, 4]);
    for (const check of steps.filter(step => step.kind === 'word-pick')) for (const choice of check.choices) expect(steps.findIndex(step => step.kind === 'word-teach' && step.target.id === choice.id)).toBeLessThan(steps.indexOf(check));
    for (const step of steps) for (const required of step.requires) expect(home.stepIds.indexOf(required)).toBeLessThan(home.stepIds.indexOf(step.id));
    expect(steps.find(step => step.kind === 'letter-pick').requires).toEqual([steps.find(step => step.kind === 'letter-teach').id]);
    expect(steps.find(step => step.kind === 'letter-teach')).toMatchObject({ displayWord: 'بَابٌ', highlightLetter: 'ب', audioMeaning: 'letter-name', audioUrl: '/baa.mp3' });
    expect(result.assets.words.find(word => word.key === 'سرير')).toMatchObject({ imageUrl: '/bed.webp', audioUrl: '', ready: false });
    expect(result.gaps.some(gap => gap.code === 'word-audio-missing' && gap.label === 'سرير')).toBe(true);
    expect(result.steps.some(step => step.prompt.includes('معلم'))).toBe(false);
  });

  it('deduplicates exact words without borrowing qualified recordings or reserved transfer nouns', () => {
    const input = bundle();
    input.content.pictureQuest.words.push(picture('pen', 'قلم', 'school'), picture('reserved', 'باب آخر', 'home', { stage: 4, answer_audio: '/reserved.mp3' }));
    input.content.letterWords.push({ id: 'lc-pen', word: 'قَلَمٌ جَافٌّ', missing_letter: 'ق', options: ['ق', 'ك'], category: 'المدرسة', image_url: '/pen.webp', audio_url: '/ballpoint-pen.mp3' });
    const result = buildSelfLearningCatalog(input), doors = result.assets.words.filter(word => word.key === 'باب');
    expect(doors).toHaveLength(1); expect(doors[0].sourceRefs.map(ref => ref.app)).toEqual(['picture-quest', 'letter-catcher', 'stories']);
    expect(result.assets.words.find(word => word.key === 'قلم')).toMatchObject({ ready: false, audioUrl: '' });
    expect(result.assets.words.find(word => word.key === 'قلم جاف')).toMatchObject({ ready: true, audioUrl: '/ballpoint-pen.mp3' });
    expect(result.assets.words.some(word => word.key === 'باب آخر')).toBe(false);
    expect(selfLearningWordKey('قَلَمٌ جَافٌّ')).toBe('قلم جاف');
  });

  it('preserves URLs while respecting per-media and global disabling, without speech fallback', () => {
    const input = bundle(); input.content.pictureQuest.words[0].mediaEnabled.answer_audio = false;
    let result = buildSelfLearningCatalog(input), door = result.assets.words.find(word => word.key === 'باب');
    expect(door.audioUrl).toBe('/noun-0.mp3'); expect(door.ready).toBe(false);
    expect(result.steps.some(step => step.target.wordId === door.id || step.target.id === door.id)).toBe(false);
    for (const settings of [{ soundEnabled: false }, { imageEnabled: false }]) {
      result = buildSelfLearningCatalog(bundle(), { settings });
      expect(result.steps).toHaveLength(0); expect(result.assets.words.some(word => word.audioUrl)).toBe(true);
    }
    result = buildSelfLearningCatalog(bundle(), { activities: [{ id: 'letter-catcher:topic:home', enabled: false }] });
    expect(result.steps.filter(step => step.moduleId === 'home').some(step => step.kind === 'letter-pick')).toBe(false);
    result = buildSelfLearningCatalog(bundle(), { activities: [{ id: 'picture-quest:topic:home', enabled: false }, { id: 'letter-catcher:topic:home', enabled: false }] });
    expect(result.modules.find(module => module.id === 'home').available).toBe(false);
  });

  it('models full existing Arabic sentences before reconstruction and puts ownership after demonstratives', () => {
    const input = bundle();
    input.content.pictureQuest.words.push(picture('unrelated', 'مكتبة', 'school', { answer_audio: '/library.mp3' }));
    input.content.sentenceConfig = { enabled: true, epoch: 1, learning: { enabled: true, units: [{ id: 'hadha', requires: [] }, { id: 'hadhihi', requires: ['hadha'] }, { id: 'my-object', requires: ['hadhihi'] }] }, lessons: [
      lesson('my-book', 'my-object', 'book', 'كتاب', ['هَذَا', 'كِتَابِي'], ['كِتَابِي', 'هَذَا', 'كِتَابٌ']),
      lesson('this-eraser', 'hadhihi', 'eraser', 'ممحاة', ['هَذِهِ', 'مِمْحَاةٌ'], ['مِمْحَاةٌ', 'هَذِهِ']),
      lesson('this-book', 'hadha', 'book', 'كتاب', ['هَذَا', 'كِتَابٌ'], ['كِتَابٌ', 'هَذَا']),
    ] };
    const result = buildSelfLearningCatalog(input), builds = result.steps.filter(step => step.kind === 'sentence-build');
    expect(builds.map(step => step.target.id)).toEqual(['sentence-this-book', 'sentence-this-eraser', 'sentence-my-book']);
    for (const build of builds) { expect(result.steps.find(step => step.id === build.requires[0]).kind).toBe('sentence-teach'); expect(build.correctTokenIds).toHaveLength(2); expect(build.evidenceKind).toBe('modelled-sentence-reconstruction'); }
    expect(builds[0].audioUrl).toBe('/this-book.mp3');
    const unrelatedId = result.assets.words.find(word => word.key === 'مكتبة').id;
    expect(result.steps.indexOf(builds[0])).toBeLessThan(result.steps.findIndex(step => step.kind === 'discover' && step.target.id === unrelatedId));
    const disabled = buildSelfLearningCatalog(input, { activities: [{ id: 'sentence-builder:course:main', enabled: false }] });
    expect(disabled.steps.some(step => step.kind.startsWith('sentence-'))).toBe(false);
  });

  it('changes content versions with live recordings and never claims missing source audio', () => {
    const input = bundle(), first = buildSelfLearningCatalog(input), again = buildSelfLearningCatalog(structuredClone(input));
    expect(first.version).toBe(again.version);
    input.content.storyVocabulary[0].audioUrl = '/replacement.mp3';
    expect(buildSelfLearningCatalog(input).version).not.toBe(first.version);
    input.sources.find(source => source.id === 'story-vocabulary').status = 'error';
    expect(buildSelfLearningCatalog(input).assets.words.find(word => word.key === 'باب').ready).toBe(false);
  });

  it('does not mark conflicting vocalized homographs ready', () => {
    const input = bundle(); input.content.pictureQuest.words.push(picture('foot', 'رِجْل', 'home'));
    input.content.letterWords.push({ id: 'man', word: 'رَجُلٌ', missing_letter: 'ر', options: ['ر', 'ز'], category: 'البيت', image_url: '/man.webp', audio_url: '/man.mp3' });
    const result = buildSelfLearningCatalog(input), word = result.assets.words.find(item => item.key === 'رجل');
    expect(word.ready).toBe(false);
    expect(result.gaps.some(gap => gap.wordId === word.id && gap.code === 'ambiguous-vocalized-forms')).toBe(true);
  });

  it('keeps the current topic artwork and its independent display switch', () => {
    const input = bundle(); Object.assign(input.content.pictureQuest.topics[0], { map_image_url: '/custom-home.webp', mapImageEnabled: false });
    const home = buildSelfLearningCatalog(input).modules.find(module => module.id === 'home');
    expect(home).toMatchObject({ topicId: 'home', mapImageUrl: '/custom-home.webp', mapImageEnabled: false });
    expect(home.scene).toBeUndefined();
  });

  it('shows a realistic world-card picture instead of a legacy default while preserving custom artwork and disabling', () => {
    const input = bundle();
    input.content.pictureQuest.topics[0].map_image_url = '/picture-quest/curriculum-v1/home-01.svg';
    input.content.pictureQuest.words[0].image_url = '/picture-quest/home-learning-v2/01.svg';
    const before = structuredClone(input);
    expect(buildSelfLearningCatalog(input).modules.find(module => module.id === 'home')).toMatchObject({ mapImageUrl: '/lc-door.webp', imageUrl: '/lc-door.webp' });
    expect(input).toEqual(before);
    input.content.pictureQuest.topics[0].mapImageEnabled = false;
    expect(buildSelfLearningCatalog(input).modules.find(module => module.id === 'home')).toMatchObject({ mapImageUrl: '/picture-quest/curriculum-v1/home-01.svg', imageEnabled: false });
    input.content.pictureQuest.topics[0].mapImageEnabled = true;
    input.content.pictureQuest.topics[0].map_image_url = '/teacher-world-art.webp';
    expect(buildSelfLearningCatalog(input).modules.find(module => module.id === 'home').mapImageUrl).toBe('/teacher-world-art.webp');
  });

  it('extracts only enabled word media from current published story settings', () => {
    const content = writeStoryLearning('<p>قصة</p>', { imageEnabled: true, imageVocabulary: { enabled: true, audioEnabled: true, liftEnabled: true, items: [{ id: 'door', enabled: true, word: 'بابٌ', audioEnabled: true, audioUrl: '/door.mp3', liftEnabled: true, liftImageUrl: '/door.webp' }] } });
    expect(selfLearningStoryWords({ id: 's', status: 'published', content })).toMatchObject([{ id: 'door', word: 'بابٌ', audioUrl: '/door.mp3', imageUrl: '/door.webp' }]);
    expect(selfLearningStoryWords({ id: 's', status: 'draft', content })).toEqual([]);
    const disabled = writeStoryLearning(content, { imageEnabled: true, imageVocabulary: { enabled: true, audioEnabled: false, items: [] } });
    expect(selfLearningStoryWords({ id: 's', status: 'published', content: disabled })).toEqual([]);
  });
});
