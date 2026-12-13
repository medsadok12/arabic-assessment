import { randomUUID } from 'node:crypto';
import { describe, expect, it } from 'vitest';
import { BAA_ID, buildBaaFoundation } from './baa-foundation';
import { buildSelfLearningCatalog, selfLearningHash } from './self-learning-catalog';
import {
  applySelfAction, freshSelfState, moduleAvailable, publicPreparedNextSession,
  publicSelfSession, selfProgress, validateSelfAction,
} from './self-learning-state';

const words = ['بَيْتٌ','جَبَلٌ','كَلْبٌ','بَابٌ','بَحْرٌ','قَمَرٌ','حَبْلٌ','عِنَبٌ','كِتَابٌ'].map((label, i) => ({
  label, key: label.replace(/\p{M}/gu, ''), id: 'w' + i, ready: true,
  imageUrl: '/' + i + '.webp', audioUrl: '/' + i + '.mp3', sourceRefs: [{ app: 'picture-quest', id: 'p' + i }],
}));
const letter = { id: 'letter-1', audioEnabled: true, audioUrl: '/letter.mp3', sourceRef: { app: 'huroof', id: '1' } };
const unit = options => buildBaaFoundation({ words, letter, hash: selfLearningHash, ...options });
const bundle = { content: {
  pictureQuest: { topics: [{ id: 'home', title: 'البيت' }], words: words.map(w => ({
    id: w.id, topicId: 'home', label: w.label, image_url: w.imageUrl, stage: 1,
  })) },
  storyVocabulary: words.map(w => ({ id: w.id, storyId: 'story', page: 0, word: w.label, audioUrl: w.audioUrl })),
  huroofLetters: [{ idx: 1, l: 'ب', name: 'باء', letter_audio_url: letter.audioUrl }],
} };

// Submit only public, per-session option IDs. No correct IDs travel to the player.
function player(options) {
  const { module, steps } = unit(options);
  const catalog = { modules: [module], steps };
  const actorId = randomUUID();
  let state = freshSelfState({ id: actorId, preview: true });
  const session = () => state.sessions[0];
  const view = () => publicSelfSession(session(), catalog);
  const current = () => view().currentStep;
  const submit = body => {
    validateSelfAction(body);
    const result = applySelfAction(state, body, { catalog, actorId });
    state = result.state;
    return result.duplicate;
  };
  const act = (action, extra = {}) => submit({
    action, requestId: randomUUID(), sessionId: session().id,
    ...(action === 'resume' ? {} : { stepId: current().id }), ...extra,
  });
  const start = () => submit({ action: 'start', moduleId: BAA_ID, requestId: randomUUID() });
  start();
  function answer() {
    const s = current();
    if (s.kind === 'baa-touch') return { tokenIds: s.tokens.filter(t => t.text.startsWith('ب')).map(t => t.id) };
    if (s.kind === 'baa-match') return { tokenIds: words.slice(0, 3).map(w => s.tokens.find(t => t.text === w.label).id) };
    if (s.kind === 'sentence-build') {
      const object = words.find(w => w.imageUrl === s.imageUrl);
      return { tokenIds: ['هَذَا', object.label].map(text => s.tokens.find(t => t.text === text).id) };
    }
    const choice = s.choices.find(c => {
      if (s.kind === 'letter-pick') return c.label === (s.audioUrl === letter.audioUrl ? 'ب' : 'بَ');
      if (s.baa.mode === 'complete') return c.label === words[0].label;
      return c.imageUrl === (s.baa.mode === 'listen' ? words[4] : words[2]).imageUrl;
    });
    return { choiceId: choice.id };
  }
  function advance() {
    if (current().kind === 'baa-practice') return act('next', { audioCompleted: true });
    act('answer', { ...answer(), audioCompleted: true });
    expect(view().feedback.correct).toBe(true);
    return act('next');
  }
  function seek(condition) {
    while (current() && !condition(current())) advance();
    expect(current()).toBeTruthy();
    return current();
  }
  return { current, view, session, act, answer, advance, start, seek, catalog, progress: () => selfProgress(state, catalog)[BAA_ID] };
}

describe('baa foundation in the self-learning catalog', () => {
  it('honours media availability, hidden lessons and teacher switches without changing existing topic versions', () => {
    expect(unit({ letter: { ...letter, audioEnabled: false } })).toBeNull();
    expect(unit({ words: words.map(w => w.key === 'جبل' ? { ...w, ready: false } : w) })).toBeNull();
    const full = buildSelfLearningCatalog(bundle);
    expect(full.modules[0].id).toBe(BAA_ID);
    expect(moduleAvailable(full.modules[0], full)).toBe(true);
    for (const settings of [{ enabled: false }, { imageEnabled: false }, { soundEnabled: false }]) {
      expect(buildSelfLearningCatalog(bundle, { settings }).modules.some(m => m.id === BAA_ID)).toBe(false);
    }
    const restricted = buildSelfLearningCatalog(bundle, { activities: [{ id: 'sentence-builder:course:main', enabled: false }] });
    expect(restricted.modules[0].id).toBe(BAA_ID);
    expect(restricted.modules[0].contentVersion).not.toBe(full.modules[0].contentVersion);
    expect(restricted.modules.slice(1)).toEqual(full.modules.slice(1));
    expect(restricted.steps.filter(s => s.moduleId === BAA_ID).some(s => s.kind === 'sentence-build')).toBe(false);
  });

  it.each([true, false])('finishes all enabled steps, never awards speech or writing mastery (sentences %s)', withSentences => {
    const p = player({ withSentences });
    const { steps } = p.catalog;
    expect(steps.some(s => s.kind === 'sentence-build')).toBe(withSentences);
    const scored = steps.filter(s => s.kind !== 'baa-practice');
    expect(steps.filter(s => ['demo','paint','dot','guided','trace','write','say'].includes(s.baa.mode)).every(s => s.kind === 'baa-practice')).toBe(true);
    for (const step of steps) {
      const screen = p.current();
      expect(screen).toMatchObject({ id: step.id, audioRequired: true, canNext: false });
      expect(screen).not.toHaveProperty('correctChoiceId');
      expect(screen).not.toHaveProperty('correctTokenIds');
      if (screen.kind !== 'baa-practice') expect(publicPreparedNextSession(p.session(), p.catalog)).toBeNull();
      p.advance();
    }
    expect(p.view()).toMatchObject({ status: 'completed', currentStep: null, stepIndex: steps.length });
    expect(p.session().evidence.map(e => [e.stepId, e.scope])).toEqual(scored.map(s => [s.id, s.scope]));
    expect(p.progress()).toMatchObject({ completedSteps: steps.length, independentResponses: scored.length, assistedResponses: 0 });
  });
});

describe('baa server validation and saved attempts', () => {
  it('requires audio, preserves help on resume and treats a retried submission as assisted exactly once', () => {
    const p = player();
    expect(() => p.act('next')).toThrow();
    const s = p.seek(step => step.kind === 'baa-touch');
    const correct = p.answer();
    expect(() => p.act('answer', correct)).toThrow();
    p.act('help', { audioCompleted: true });
    expect(p.view().feedback).toMatchObject({ kind: 'help', ...correct });
    const before = p.view();
    p.start();
    p.act('resume');
    expect(p.view().currentStep).toEqual(before.currentStep);
    expect(p.view().feedback).toEqual(before.feedback);
    expect(() => p.act('next')).toThrow();
    p.act('retry');
    const requestId = randomUUID();
    expect(p.act('answer', { requestId, ...correct })).toBe(false);
    expect(p.act('answer', { requestId, ...correct })).toBe(true);
    expect(p.session().evidence.filter(e => e.stepId === s.id)).toEqual([
      expect.objectContaining({ independent: false, assisted: true, scope: 'locate-letter-in-word' }),
    ]);
  });

  it('keeps the two baa occurrences in بَابٌ distinct and accepts either tap order only once per occurrence', () => {
    const p = player();
    const s = p.seek(step => step.kind === 'baa-touch' && step.answerLength === 2);
    expect(s.tokens.map(t => t.text)).toEqual(['بَ','ا','بٌ']);
    const [first, second] = p.answer().tokenIds;
    expect(first).not.toBe(second);
    p.act('audio-ended');
    for (const tokenIds of [[first, first], ['0', '2']]) expect(() => p.act('answer', { tokenIds })).toThrow();
    p.act('answer', { tokenIds: [first] });
    expect(p.view().feedback.kind).toBe('try-again');
    p.act('retry');
    p.act('answer', { tokenIds: [second, first] });
    expect(p.view().feedback).toMatchObject({ correct: true, assisted: true });
    const prepared = publicPreparedNextSession(p.session(), p.catalog);
    p.act('next');
    expect(p.current()).toEqual(prepared.currentStep);
  });

  it.each(['baa-match','sentence-build'])('rejects reversed %s order and allows correction after retry', kind => {
    const p = player();
    p.seek(step => step.kind === kind);
    const correct = p.answer();
    p.act('answer', { tokenIds: [...correct.tokenIds].reverse(), audioCompleted: true });
    expect(p.view().feedback.kind).toBe('try-again');
    expect(() => p.act('next')).toThrow();
    p.act('retry');
    p.act('answer', correct);
    expect(p.view().feedback).toMatchObject({ correct: true, assisted: true });
    expect(p.progress().assistedResponses).toBe(1);
  });
});
