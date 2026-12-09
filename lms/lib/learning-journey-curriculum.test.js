import { describe, it, expect } from 'vitest';
import {
  DEFAULT_JOURNEY_WORLDS, DEFAULT_JOURNEY_GOALS,
  JOURNEY_SOURCE_SYSTEMS, normalizeJourneyCurriculum,
} from './learning-journey-curriculum';

const defaultsById = new Map(DEFAULT_JOURNEY_GOALS.map(goal => [goal.id, goal]));
const get = (id) => defaultsById.get(id);
const normalized = (patch) => normalizeJourneyCurriculum(patch);
const byId = (config, id) => config.goals.find(goal => goal.id === id);
const pIds = [
  '01.a', '01.b', '01.c', '02.a', '02.b', '02.c', '03.a', '03.b', '03.c',
  '04.a', '04.b', '05.a', '05.b1', '05.b2', '05.b3', '05.b4', '05.c',
  '06.a', '06.b', '06.c', '07.a', '07.b', '08.a', '08.b', '08.c',
  '09.a', '09.b', '09.c', '10.a', '10.b', '10.c', '10.d',
].map(value => 'RC-P' + value);

describe('operational curriculum coverage and evidence boundaries', () => {
  it('covers every context, all 28 letters and the 32 phenomenon references', () => {
    expect(DEFAULT_JOURNEY_GOALS).toHaveLength(343);
    expect(new Set(DEFAULT_JOURNEY_GOALS.map(goal => goal.id)).size).toBe(343);
    for (let i = 0; i <= 12; i++) {
      const id = 'T' + String(i).padStart(2, '0');
      expect(DEFAULT_JOURNEY_WORLDS.find(world => world.id === id)).toBeTruthy();
      const contextGoals = DEFAULT_JOURNEY_GOALS.filter(goal => goal.worldId === id);
      expect(contextGoals.some(goal => goal.check.mode === 'oral')).toBe(true);
      expect(contextGoals.some(goal => goal.check.mode === 'action')).toBe(true);
    }
    const letters = DEFAULT_JOURNEY_GOALS.filter(goal => /^RC-L\d\d$/.test(goal.id));
    expect(letters).toHaveLength(28);
    expect(new Set(letters.map(goal => goal.targetLetter)).size).toBe(28);
    const phenomena = DEFAULT_JOURNEY_GOALS.filter(goal => goal.referenceId.startsWith('RC-P'));
    expect(phenomena).toHaveLength(48);
    expect([...new Set(phenomena.map(goal => goal.referenceId))].sort()).toEqual([...pIds].sort());
    for (let level = 0; level <= 5; level++) {
      expect(DEFAULT_JOURNEY_GOALS.some(goal => goal.level === 'R' + level)).toBe(true);
    }
  });

  it('contains actual teaching and teacher checks, with no unresolved key or invented media', () => {
    for (const goal of DEFAULT_JOURNEY_GOALS) {
      expect(goal.childPrompt).toBeTruthy();
      expect(goal.teacherAim).toBeTruthy();
      expect(goal.learning.steps.length).toBeGreaterThan(0);
      expect(goal.learning.example).toBeTruthy();
      expect(goal.learning.teacherInstructions).toBeTruthy();
      expect(goal.check.teacherInstructions).toBeTruthy();
      expect(goal.check.criteria.length).toBeGreaterThan(0);
      expect(goal.help.teacherInstructions).toBeTruthy();
      expect(goal.evidenceType).toBe('teacher-review');
      expect(goal.modality).toBe(goal.check.mode);
      expect(goal.imageUrl).toBe('');
      expect(goal.audioUrl).toBe('');
      expect(goal.sourceSuggestions.every(source => JOURNEY_SOURCE_SYSTEMS.includes(source))).toBe(true);
      expect(JSON.stringify(goal)).not.toMatch(/\{key\}|[٠-٩۰-۹]/);
    }
  });

  it('keeps answers out of learner naming titles and reserves exact sentence examples', () => {
    const naming = get('T06-O01.speak.notebook');
    expect(naming.title).not.toContain('دفتر');
    expect(naming.childPrompt).not.toContain('دفتر');
    for (const [id, heldOutPhrase] of [
      ['H-G-M', 'هذا سرير'], ['H-G-F', 'هذه طاولة'],
      ['T06-O02.speak.masculine', 'هذا دفتر'],
      ['T06-O02.speak.feminine', 'هذه ممحاة'],
    ]) {
      const goal = get(id);
      expect(goal.learning.example).not.toContain(heldOutPhrase);
      expect(goal.learning.teacherInstructions).not.toContain(heldOutPhrase);
      expect(goal.check.teacherInstructions).toContain(heldOutPhrase);
      expect(goal.prerequisiteNotes.join(' ')).toContain('التعرض');
    }
  });

  it('keeps listening, naming, construction and spelling as different evidence', () => {
    expect(get('T06-O01.listen.book').check.mode).toBe('action');
    expect(get('T06-O01.speak.book').check.mode).toBe('oral');
    expect(get('T06-O02.speak.masculine').check.mode).toBe('oral');
    expect(get('T06-O05.speak').track).toBe('language');
    expect(get('T06-O05.write').track).toBe('writing');
    expect(get('T06-O05.write').check.mode).toBe('writing');
    for (const goal of DEFAULT_JOURNEY_GOALS.filter(goal => goal.track === 'language')) {
      expect(goal.prerequisites.every(id => get(id)?.track === 'language')).toBe(true);
    }
  });

  it('gives reading a visible stimulus but never prints a dictation answer', () => {
    for (const goal of DEFAULT_JOURNEY_GOALS) {
      if (goal.check.mode === 'reading') expect(goal.check.displayText).toBeTruthy();
      if (goal.check.mode === 'writing') {
        expect(goal.check.displayText || '').toBe('');
        expect(goal.check.input).toBe('text');
      } else expect(goal.check.input).toBe('teacher-observation');
    }
  });

  it('does not count typed spelling as handwriting, or alif as hamza', () => {
    expect(get('R1-handwriting').check.mode).toBe('action');
    expect(get('R1-handwriting').check.teacherInstructions).toContain('ورقة');
    expect(get('RC-P06.c').check.mode).toBe('writing');
    expect(get('RC-P06.c').check.criteria.join(' ')).toContain('خط اليد');
    expect(get('RC-L04').teacherAim).toContain('ليست همزة');
    expect(get('RC-L04').check.targetForms).toEqual(['ـا']);
    expect(get('RC-L12').teacherAim).toContain('صامت');
    expect(get('RC-L13').teacherAim).toContain('صامت');
    expect(get('RC-P03.b').check.displayText).toContain('سُور');
    expect(get('RC-P03.c').check.displayText).toContain('فِيل');
  });

  it('has a valid graph without a P05/P09 reciprocal lock or an all-world gate', () => {
    expect(normalized().validationIssues).toEqual([]);
    expect(get('RC-P05.c').prerequisites).not.toContain('RC-P09.a');
    expect(get('RC-P09.a').prerequisites).not.toContain('RC-P05.c');
    expect(get('T03-O01.listen.water').prerequisites).toEqual([]);
    expect(get('T12-O01.listen.teacher').prerequisites).toEqual([]);
  });
});

describe('author overrides remain safe and reversible', () => {
  it('merges nested edits and preserves disabled media URLs and teacher instructions', () => {
    const config = normalized({ goals: [{
      id: 'H-G-M', enabled: false, imageUrl: '/assets/house.png', audioUrl: 'https://example.test/model.mp3',
      imageEnabled: false, audioEnabled: false,
      learning: { example: 'هذا كرسي.' }, check: { prompt: 'عرّف الشيء للمعلم.' },
    }] });
    const edited = byId(config, 'H-G-M');
    expect(edited.enabled).toBe(false);
    expect(edited.imageEnabled).toBe(false);
    expect(edited.audioEnabled).toBe(false);
    expect(edited.imageUrl).toBe('/assets/house.png');
    expect(edited.audioUrl).toBe('https://example.test/model.mp3');
    expect(edited.learning.example).toBe('هذا كرسي.');
    expect(edited.learning.teacherInstructions).toBe(get('H-G-M').learning.teacherInstructions);
    expect(edited.check.teacherInstructions).toBe(get('H-G-M').check.teacherInstructions);
    const second = normalized({ goals: [edited] });
    expect(byId(second, 'H-G-M').imageUrl).toBe('/assets/house.png');
    expect(byId(second, 'H-G-M').enabled).toBe(false);
  });

  it('preserves world and goal ordering, icons and independent controls', () => {
    const result = normalized({
      worlds: [{ id: 'T12', order: -1, icon: '🌍', audioEnabled: false }],
      goals: [{ id: 'H-G-M', order: -2 }],
    });
    expect(result.worlds[0].id).toBe('T12');
    expect(result.worlds[0].icon).toBe('🌍');
    expect(result.worlds[0].audioEnabled).toBe(false);
    expect(result.goals[0].id).toBe('H-G-M');
  });

  it('keeps omitted defaults and adds a complete custom task without automatic grading', () => {
    const custom = { ...structuredClone(get('T00-O01.speak')), id: 'custom.greeting',
      prerequisites: [], evidenceType: 'automatic', modality: 'choice' };
    const result = normalized({ goals: [custom] });
    expect(result.goals).toHaveLength(344);
    expect(byId(result, custom.id).enabled).toBe(true);
    expect(byId(result, custom.id).evidenceType).toBe('teacher-review');
    expect(byId(result, custom.id).modality).toBe('oral');
  });

  it('keeps incomplete custom drafts disabled instead of presenting an empty task', () => {
    const result = normalized({ goals: [{ id: 'draft.new', worldId: 'T00', title: 'مسودة', enabled: true }] });
    expect(byId(result, 'draft.new').enabled).toBe(false);
    expect(result.validationIssues).toContainEqual({ kind: 'goal', id: 'draft.new', reason: 'incomplete-goal' });
  });

  it('does not drop a missing prerequisite and accidentally unlock the dependent', () => {
    const result = normalized({ goals: [
      { id: 'H-G-M', prerequisites: ['missing.goal'] },
      { id: 'H-G-F', prerequisites: ['H-G-M'] },
    ] });
    expect(byId(result, 'H-G-M').prerequisites).toEqual(['missing.goal']);
    expect(byId(result, 'H-G-M').enabled).toBe(false);
    expect(byId(result, 'H-G-F').enabled).toBe(false);
    expect(byId(result, 'H-G-F').validationIssues).toContain('invalid-prerequisite');
  });

  it('disables a cycle and its dependent rather than recursing or clearing gates', () => {
    const result = normalized({ goals: [
      { id: 'H-G-M', prerequisites: ['H-G-F'] },
      { id: 'H-G-F', prerequisites: ['H-G-M'] },
      { id: 'H-Q-M', prerequisites: ['H-G-M'] },
    ] });
    expect(byId(result, 'H-G-M').validationIssues).toContain('cyclic-prerequisite');
    expect(byId(result, 'H-G-F').validationIssues).toContain('cyclic-prerequisite');
    expect(byId(result, 'H-Q-M').enabled).toBe(false);
  });

  it('rejects making oral language depend on a reading or writing task', () => {
    const result = normalized({ goals: [{ id: 'H-G-M', prerequisites: ['RC-L01'] }] });
    expect(byId(result, 'H-G-M').enabled).toBe(false);
    expect(byId(result, 'H-G-M').validationIssues).toContain('oral-track-requires-literacy:RC-L01');
  });

  it('rejects malformed IDs, duplicate patches and unsafe media schemes', () => {
    const result = normalized({ goals: [
      { id: 7 }, { id: 'bad id' },
      { id: 'H-G-M', imageUrl: 'javascript:alert(1)', audioUrl: 'data:audio/mp3,x' },
      { id: 'H-G-M', title: 'duplicate' },
    ] });
    expect(result.goals).toHaveLength(343);
    expect(byId(result, 'H-G-M').imageUrl).toBe('');
    expect(byId(result, 'H-G-M').audioUrl).toBe('');
    expect(byId(result, 'H-G-M').enabled).toBe(false);
    expect(result.validationIssues.filter(issue => issue.reason === 'invalid-id')).toHaveLength(2);
  });

  it('does not mutate shared defaults or a later learner configuration', () => {
    const before = JSON.stringify(DEFAULT_JOURNEY_GOALS);
    const one = normalized({ goals: [{ id: 'H-G-M', enabled: false, learning: { steps: ['جرب'] } }] });
    one.goals[0].learning.steps[0] = 'changed locally';
    expect(JSON.stringify(DEFAULT_JOURNEY_GOALS)).toBe(before);
    expect(byId(normalized(), 'H-G-M').enabled).toBe(true);
    expect(Object.isFrozen(DEFAULT_JOURNEY_GOALS[0].check.criteria)).toBe(true);
  });
});

