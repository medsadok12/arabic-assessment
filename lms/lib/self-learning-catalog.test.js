import { randomUUID } from 'node:crypto';
import { applySelfAction, freshSelfState, publicSelfSession, publicPreparedNextSession } from './self-learning-state';
import { describe, expect, it } from 'vitest';
import { buildSelfLearningCatalog, selfLearningWordKey } from './self-learning-catalog';
import { selfLearningStoryWords } from './self-learning-sources';
import { writeStoryLearning } from './story-learning';

const picture = (id, label, topicId = 'home', extra = {}) => ({ id, label, topicId, stage: 1, enabled: true, image_url: `/${id}.webp`, answer_audio: '', mediaEnabled: { image_url: true, answer_audio: true }, ...extra });
const storyWord = (word, audioUrl, id = word) => ({ id, storyId: 'story', page: 0, word, enabled: true, audioEnabled: true, audioUrl });
const bundle = () => ({ content: {
  pictureQuest: { enabled: true, epoch: 3, topics: [{ id: 'home', title: 'البيت', enabled: true }, { id: 'school', title: 'المدرسة', enabled: true }], words: [picture('door', 'باب'), picture('window', 'نافذة'), picture('chair', 'كرسي'), picture('table', 'طاولة'), picture('bed', 'سرير'), picture('book', 'كتاب', 'school', { answer_audio: '/well-done-this-is-a-book.mp3' }), picture('eraser', 'ممحاة', 'school', { answer_audio: '/correct-this-is-an-eraser.mp3' })] },
  letterWords: [{ id: 'lc-door', word: 'بَا_', missing_letter: 'بٌ', options: ['بٌ', 'تٌ', 'ثٌ'], category: 'البيت', image_url: '/lc-door.webp', audio_url: null }, { id: 'lc-book', word: 'كِتَا_', missing_letter: 'بٌ', options: ['بٌ', 'تٌ'], category: 'المدرسة', image_url: '/lc-book.webp', audio_url: '/lc-book.mp3' }],
  huroofLetters: [{ idx: 1, l: 'ب', name: 'باء', letter_audio_url: '/baa.mp3' }],
  storyVocabulary: ['باب', 'نافذة', 'كرسي', 'طاولة'].map((word, index) => ({ id: `noun-${index}`, storyId: 'story', page: 0, word, enabled: true, audioEnabled: true, imageEnabled: true, imageUrl: `/story-${index}.webp`, audioUrl: `/noun-${index}.mp3` })).concat(storyWord('ممحاة', '/eraser.mp3')),
}, sources: [{ id: 'picture-quest', status: 'ready' }, { id: 'letter-catcher', status: 'ready' }, { id: 'story-vocabulary', status: 'ready' }] });
const lesson = (id, unit, target, targetLabel, words, bank, requires = []) => ({ id, enabled: true, words, bank, end: '.', image_url: `/${id}.webp`, audio_url: `/${id}.mp3`, answer_audio_enabled: true, learning: { unit, target, vocabulary: [{ questId: target, questLabel: targetLabel }] } });

describe('self learning content projection', () => {
  it('uses standalone noun audio for teaching, listening, replay and feedback', () => {
    const input = bundle(), before = structuredClone(input);
    const result = buildSelfLearningCatalog(input);
    const book = result.assets.words.find(word => word.key === 'كتاب');
    expect(book).toMatchObject({ ready: true, audioUrl: '/lc-book.mp3', audioSource: { app: 'letter-catcher', id: 'lc-book' } });
    const steps = result.steps.filter(step => step.moduleId === 'school');
    const bookSteps = steps.filter(step => step.target.id === book.id && ['discover', 'listen-pick', 'word-teach', 'word-pick'].includes(step.kind));
    expect(bookSteps.map(step => step.kind)).toEqual(['discover', 'listen-pick', 'word-teach', 'word-pick']);
    for (const step of bookSteps) expect(step).toMatchObject({
      audioUrl: '/lc-book.mp3', promptAudioUrl: '/lc-book.mp3', assistance: { replay: true }, feedback: { audioUrl: '/lc-book.mp3' },
    });
    expect(steps[2]).toMatchObject({ kind: 'listen-pick', target: { id: book.id } });
    expect(steps[2].choices.map(choice => choice.audioUrl)).toEqual(['/lc-book.mp3', '/eraser.mp3']);
    expect(JSON.stringify(steps)).not.toContain('/well-done-this-is-a-book.mp3');
    expect(input).toEqual(before);
    input.content.pictureQuest.words.find(word => word.id === 'book').mediaEnabled.answer_audio = false;
    const muted = buildSelfLearningCatalog(input);
    expect(muted.assets.words.find(word => word.id === book.id)).toMatchObject({ ready: false, audioEnabled: false, audioUrl: '/lc-book.mp3' });
    expect(muted.steps.some(step => step.target.id === book.id)).toBe(false);
  });

  it('marks a word missing its noun recording even when Picture Quest has question, hint and success speech', () => {
    const input = bundle();
    const phraseOnly = picture('plane', 'طائرة', 'school', {
      audio_url: '/question.mp3', hint_audio: '/hint.mp3', answer_audio: '/correct-this-is-a-plane.mp3',
    });
    input.content.pictureQuest.words.push(phraseOnly);
    const result = buildSelfLearningCatalog(input);
    const plane = result.assets.words.find(word => word.key === 'طائرة');
    expect(plane).toMatchObject({ ready: false, audioUrl: '', audioSource: null });
    expect(result.gaps).toContainEqual(expect.objectContaining({ wordId: plane.id, code: 'word-audio-missing' }));
    expect(result.steps.some(step => step.target.id === plane.id || step.choices?.some(choice => choice.id === plane.id))).toBe(false);
    input.content.storyVocabulary.push(storyWord('طائرة', '/plane-noun.mp3'));
    const updated = buildSelfLearningCatalog(input);
    expect(updated.assets.words.find(word => word.id === plane.id)).toMatchObject({
      ready: true, audioUrl: '/plane-noun.mp3', audioSource: { app: 'stories' },
    });
    expect(updated.version).not.toBe(result.version);
  });

  it('uses the two reviewed journey recordings only for their matching live words and prefers current native pronunciations', () => {
    const input = bundle();
    const apple = picture('fruit-apple', 'تُفّاحَة', 'school', { answer_audio: '/great-this-is-an-apple.mp3' });
    const car = picture('transport-car', 'سَيّارَة', 'school');
    input.content.pictureQuest.words.push(apple, car);
    const catalog = () => buildSelfLearningCatalog(input);
    const result = catalog();
    for (const [word, text] of [[apple, 'تُفَّاحَةٌ'], [car, 'سَيَّارَةٌ']]) {
      const asset = result.assets.words.find(item => item.label === word.label);
      const url = '/learning-journey/word-audio-20261211/' + word.id + '.mp3';
      expect(asset).toMatchObject({
        ready: true, audioUrl: url, audioText: text,
        audioSource: { app: 'picture-quest', id: word.id, label: word.label, audioVariant: 'journey-isolated-word-20261211' },
      });
      expect(result.steps.find(step => step.kind === 'listen-pick' && step.target.id === asset.id)).toMatchObject({ promptAudioUrl: url, feedback: { audioUrl: url } });
    }
    input.content.storyVocabulary.push(storyWord(car.label, '/new-car-pronunciation.mp3'));
    expect(catalog().assets.words.find(word => word.key === 'سيارة')).toMatchObject({ audioUrl: '/new-car-pronunciation.mp3', audioSource: { app: 'stories' } });
    input.content.letterWords.push({ id: 'lc-car', word: 'سَيَّارَةٌ', missing_letter: 'س', category: 'المدرسة', audio_url: '/teachers-car.mp3' });
    expect(catalog().assets.words.find(word => word.key === 'سيارة')).toMatchObject({ audioUrl: '/teachers-car.mp3', audioSource: { app: 'letter-catcher' } });
    apple.mediaEnabled.answer_audio = false;
    expect(catalog().assets.words.find(word => word.key === 'تفاحة')).toMatchObject({ ready: false, audioEnabled: false });
  });

  it('drops the reviewed audio when its source is renamed, re-vocalized, disabled or removed', () => {
    const input = bundle();
    const row = picture('fruit-apple', 'تفاحة', 'school');
    input.content.pictureQuest.words.push(row);
    for (const label of ['تفاحة خضراء', 'تَفّاحة', 'تفاحةٍ']) {
      row.label = label;
      const result = buildSelfLearningCatalog(input), word = result.assets.words.find(item => item.label === label);
      expect(word).toMatchObject({ ready: false, audioUrl: '' });
      expect(result.gaps).toContainEqual(expect.objectContaining({ wordId: word.id, code: 'word-audio-missing' }));
    }
    row.label = 'تفاحة'; row.enabled = false;
    expect(buildSelfLearningCatalog(input).assets.words.some(word => word.key === 'تفاحة')).toBe(false);
    input.content.pictureQuest.words.pop();
    input.content.pictureQuest.words.push(picture('another-apple', 'تفاحة', 'school'));
    expect(buildSelfLearningCatalog(input).assets.words.find(word => word.key === 'تفاحة')).toMatchObject({ ready: false, audioSource: null });
  });

  it('reuses exact current Letter Catcher pictures across the whole journey, keeping speech and teacher replacements', () => {
    const input = bundle();
    input.content.pictureQuest.words[0].image_url = '/picture-quest/home-learning-v2/01.svg';
    input.content.pictureQuest.words[5].image_url = '/picture-quest/curriculum-v1/school-01.svg';
    const before = structuredClone(input), result = buildSelfLearningCatalog(input);
    expect(input).toEqual(before);
    const door = result.assets.words.find(word => word.key === 'باب'), book = result.assets.words.find(word => word.key === 'كتاب');
    expect(door).toMatchObject({ ready: true, imageUrl: '/lc-door.webp', audioUrl: '/noun-0.mp3', imageSource: { app: 'letter-catcher', id: 'lc-door' } });
    expect(book).toMatchObject({ ready: true, imageUrl: '/lc-book.webp', audioUrl: '/lc-book.mp3' });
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
    for (const [index, label] of ['بيت', 'سجادة', 'درج'].entries()) {
      input.content.pictureQuest.words.push(picture('home-'+index, label, 'home', { image_url: '/picture-quest/home-learning-v2/'+(index+20)+'.svg' }));
      input.content.storyVocabulary.push(storyWord(label, '/home-'+index+'.mp3'));
    }
    input.content.pictureQuest.words.push(picture('plain-pen', 'قلم', 'school', { image_url: '/picture-quest/curriculum-v1/school-02.svg' }));
    input.content.storyVocabulary.push(storyWord('قلم', '/plain-pen.mp3'));
    input.content.letterWords.push({ id: 'qualified-pen', word: 'قَلَمٌ جَافٌّ', missing_letter: 'ق', options: ['ق', 'ك'], image_url: '/qualified-pen.webp', audio_url: '/qualified-pen.mp3', category: 'المدرسة' });
    const before = structuredClone(input), result = buildSelfLearningCatalog(input);
    expect(input).toEqual(before);
    for (const [index, key] of ['بيت', 'سجادة', 'درج'].entries()) {
      const word = result.assets.words.find(word => word.key === key);
      expect(word.ready).toBe(true);
      expect(word.imageUrl).toMatch(/^\/learning-journey\/realistic-20261210\/.+\.webp$/);
      expect(word.audioUrl).toBe('/home-'+index+'.mp3');
      expect(word.sourceRefs).toHaveLength(2);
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
    input.content.pictureQuest.words.push(picture('new-cup', 'كوب', 'home', { image_url: '/picture-quest/home-learning-v2/33.svg' }));
    input.content.letterWords.push({ id: 'new-lc-cup', word: 'كُوبٌ', missing_letter: 'ك', options: ['ك', 'ق'], image_url: '/real-cup.webp', audio_url: '/cup.mp3', category: 'البيت' });
    const first = buildSelfLearningCatalog(input);
    expect(first.assets.words.find(word => word.key === 'كوب')).toMatchObject({ imageUrl: '/real-cup.webp', ready: true });
    const disabled = buildSelfLearningCatalog(input, { activities: [{ id: 'letter-catcher:topic:home', imageEnabled: false }] });
    expect(disabled.assets.words.find(word => word.key === 'كوب')).toMatchObject({ imageUrl: '/real-cup.webp', imageEnabled: false, ready: false });
    input.sources.find(source => source.id === 'letter-catcher').status = 'error';
    expect(buildSelfLearningCatalog(input).assets.words.find(word => word.key === 'كوب').ready).toBe(false);
  });

  it('holds a single letter across lessons, retries, resume and the delayed check before advancing', () => {
    const input = bundle();
    input.content.pictureQuest.words.push(picture('house', 'بَيْتٌ'));
    input.content.storyVocabulary.push(storyWord('بَيْتٌ', '/house.mp3'));
    input.content.letterWords.push(
      { id: 'lc-window', word: 'نَا_ذَةٌ', missing_letter: 'فِ', options: ['ف', 'ق'], category: 'البيت' },
      { id: 'lc-chair', word: 'كُرْ_يٌّ', missing_letter: 'سِ', options: ['س', 'ش'], category: 'البيت' },
    );
    input.content.huroofLetters.push(
      { idx: 2, l: 'ف', letter_audio_url: '/faa.mp3' },
      { idx: 3, l: 'س', letter_audio_url: '/seen.mp3' },
    );
    const catalog = buildSelfLearningCatalog(input);
    const home = catalog.modules.find(module => module.id === 'home');
    expect(home.letterPlans.map(plan => plan.key)).toEqual(['ب', 'س', 'ف']);
    const actorId = randomUUID();
    let state = freshSelfState({ id: actorId, preview: false });
    const send = body => {
      state = applySelfAction(state, { ...body, requestId: randomUUID() }, { catalog, actorId }).state;
      return state.sessions.at(-1);
    };
    const start = () => send({ action: 'start', moduleId: 'home' });
    for (const [target, help] of [['ب', true], ['ب', false], ['س', false]]) {
      let session = start();
      expect(session.focusLetter).toBe(target);
      const letters = [];
      for (let i = 0; i < home.stepCount; i++) {
        const step = publicSelfSession(session, catalog).currentStep;
        const command = { sessionId: session.id, stepId: step.id };
        const model = catalog.steps.find(item => item.id === step.id);
        if (step.kind.startsWith('letter-')) {
          expect(start().id).toBe(session.id);
          letters.push({ index: i, step });
          expect(step.focusLetter || model.feedback.label).toBe(target);
          if (help && letters.length === 3) {
            send({ ...command, action: 'help', audioCompleted: true });
            send({ ...command, action: 'retry' });
          }
        }
        if (step.choices) {
          const answer = model.choices.find(choice => choice.id === model.correctChoiceId);
          const match = step.choices.find(choice => choice.label ? choice.label === answer.label : choice.imageUrl === answer.imageUrl);
          session = send({ ...command, action: 'answer', choiceId: match.id, audioCompleted: true });
        }
        const prepared = publicPreparedNextSession(session, catalog);
        session = send({ ...command, action: 'next', ...(!step.choices && { audioCompleted: true }) });
        expect(publicSelfSession(session, catalog).currentStep?.id).toBe(prepared?.currentStep.id);
      }
      expect(session.status).toBe('completed');
      expect(letters).toHaveLength(3);
      expect(letters[2].index).toBeGreaterThan(letters[1].index + 1);
      if (target === 'ب') expect(letters[2].step.displayText).toBe('_يْتٌ');
    }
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
    input.content.pictureQuest.words.push(picture('unrelated', 'مكتبة', 'school'));
    input.content.storyVocabulary.push(storyWord('مكتبة', '/library.mp3'));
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
