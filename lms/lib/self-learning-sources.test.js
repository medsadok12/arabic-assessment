import { beforeEach, describe, expect, it, vi } from 'vitest';

const state = vi.hoisted(() => ({ tables: {}, failures: new Set(), queries: [], bytes: 0 }));
vi.mock('./picture-quest-bank-server', () => ({ loadQuestBank: async admin => {
  const { data, error } = await admin.from('game_settings').select('settings').eq('game_id', 'picture-quest-word-bank-v1').maybeSingle();
  if (error) throw error;
  return { config: data?.settings || { enabled: false, topics: [], words: [] } };
} }));
vi.mock('./sentence-builder-server', () => ({ loadSentences: async admin => {
  const { data, error } = await admin.from('game_settings').select('settings').eq('game_id', 'sentence-builder').maybeSingle();
  if (error) throw error;
  return { config: data?.settings || { enabled: false, lessons: [] } };
} }));
vi.mock('./huroof-server', () => ({ loadHuroofLetters: async admin => {
  const { data, error } = await admin.from('huroof_letters').select('idx,l,name,letter_audio_url,letterAudioEnabled').order('idx');
  if (error) throw error;
  return data || [];
} }));

import { loadSelfLearningSources, loadSelfLearningCatalog, selfLearningStoryWords } from './self-learning-sources';
import { loadLearningJourneySources } from './learning-journey-sources';
import { buildSelfLearningCatalog } from './self-learning-catalog';
import { writeStoryLearning } from './story-learning';

class Query {
  constructor(table) { this.table = table; this.filters = []; }
  select(columns) { this.columns = columns; return this; }
  eq(key, value) { this.filters.push([key, value]); return this; }
  order() { return this; }
  range(start, end) { this.bounds = [start, end + 1]; return this; }
  maybeSingle() { this.one = true; return this; }
  then(resolve, reject) { return Promise.resolve().then(() => {
    state.queries.push({ table: this.table, columns: this.columns, filters: this.filters });
    if (state.failures.has(this.table)) return { data: null, error: { message: 'read failed' } };
    let rows = (state.tables[this.table] || []).filter(row => this.filters.every(([key, value]) => row[key] === value));
    if (this.bounds) rows = rows.slice(...this.bounds);
    if (this.columns) rows = rows.map(row => Object.fromEntries(this.columns.split(',').map(key => key.trim()).filter(key => Object.hasOwn(row, key)).map(key => [key, row[key]])));
    const data = structuredClone(this.one ? rows[0] || null : rows);
    state.bytes += Buffer.byteLength(JSON.stringify(data));
    return { data, error: null };
  }).then(resolve, reject); }
}
const admin = { from: table => new Query(table) };
const storyContent = (audioEnabled = true, audioUrl = '/door.mp3') => writeStoryLearning('<p>قصة</p>', {
  imageEnabled: true, imageVocabulary: { enabled: true, audioEnabled, liftEnabled: true, items: [
    { id: 'door', enabled: true, word: 'بَابٌ', audioEnabled: true, audioUrl, liftEnabled: true, liftImageUrl: '/door.webp' },
  ] },
});
beforeEach(() => {
  state.queries = []; state.failures = new Set(); state.bytes = 0;
  state.tables = {
    game_settings: [
      { game_id: 'picture-quest-word-bank-v1', settings: { schema: 2, enabled: true, topics: [{ id: 'home', title: 'البيت', enabled: true }], words: [{ id: 'door', label: 'بَابٌ', topicId: 'home', enabled: true, stage: 1, image_url: '/door.webp', answer_audio: '', distractors: [] }] } },
      { game_id: 'sentence-builder', settings: { enabled: false, lessons: [] } },
      { game_id: 'huroof', settings: {} },
    ],
    letter_catcher_words: [{ id: 'lc-door', word: 'بَا_', missing_letter: 'بٌ', category: 'البيت', options: ['بٌ', 'تٌ'], image_url: '/door.webp', audio_url: null, is_active: true }],
    lc_category_meta: [{ name: 'البيت', image_url: '/home.webp' }],
    huroof_letters: [{ idx: 1, l: 'ب', name: 'باء', letter_audio_url: '/baa.mp3', letterAudioEnabled: true }],
    stories: [
      { id: 'sami', slug: 'where-is-the-red-ball', status: 'published', content: storyContent() },
      { id: 'unrelated', slug: 'another-story', status: 'published', content: 'UNRELATED_HTML' },
      { id: 'draft', slug: 'private-story', status: 'draft', content: 'PRIVATE_DRAFT' },
    ],
  };
});

describe('self journey current-content fast path', () => {
  it('reads seven content queries instead of the entire legacy game library and preserves the generated steps', async () => {
    const previousBundle = await loadLearningJourneySources(admin);
    const fullSourceCount = state.queries.length;
    const { data } = await admin.from('stories').select('id,slug,status,content,updated_at').eq('id', 'sami').eq('status', 'published').maybeSingle();
    previousBundle.content.storyVocabulary = selfLearningStoryWords(data);
    previousBundle.sources.push({ id: 'story-vocabulary', status: 'ready' });
    const previous = buildSelfLearningCatalog(previousBundle);
    state.queries = [];
    const result = await loadSelfLearningCatalog(admin);
    expect(fullSourceCount + 1).toBe(18);
    expect(state.queries).toHaveLength(7);
    expect(result.steps).toEqual(previous.steps);
    expect(result.modules).toEqual(previous.modules);
    expect(result.version).toBe(previous.version);
    expect(new Set(state.queries.map(query => query.table))).toEqual(new Set(['game_settings', 'letter_catcher_words', 'lc_category_meta', 'huroof_letters', 'stories']));
    expect(state.queries.find(query => query.table === 'stories').filters).toEqual([['slug', 'where-is-the-red-ball'], ['status', 'published']]);
    expect(JSON.stringify(result)).not.toMatch(/UNRELATED_HTML|PRIVATE_DRAFT|correctChoiceId.*private/i);
  });

  it('reads replacements and media switches afresh on the very next request', async () => {
    const first = await loadSelfLearningCatalog(admin);
    const firstVersion = first.version;
    expect(first.assets.words.find(word => word.key === 'باب')).toMatchObject({ ready: true, audioUrl: '/door.mp3' });
    state.tables.stories[0].content = storyContent(true, '/teacher-replacement.mp3');
    const replaced = await loadSelfLearningCatalog(admin);
    expect(replaced.assets.words.find(word => word.key === 'باب')).toMatchObject({ ready: true, audioUrl: '/teacher-replacement.mp3' });
    expect(replaced.version).not.toBe(firstVersion);
    state.tables.stories[0].content = storyContent(false);
    const disabled = await loadSelfLearningCatalog(admin);
    expect(disabled.assets.words.find(word => word.key === 'باب').ready).toBe(false);
    expect(disabled.modules.find(module => module.id === 'home').available).toBe(false);
    state.tables.stories[0].content = storyContent();
    state.tables.stories[0].status = 'draft';
    expect((await loadSelfLearningCatalog(admin)).assets.words.find(word => word.key === 'باب').ready).toBe(false);
  });

  it('fails a source closed after a previously successful read and respects source disable controls', async () => {
    await loadSelfLearningCatalog(admin);
    state.failures.add('stories');
    const failed = await loadSelfLearningCatalog(admin);
    expect(failed.sources.find(source => source.id === 'story-vocabulary').status).toBe('error');
    expect(failed.assets.words.find(word => word.key === 'باب').ready).toBe(false);
    state.failures.clear();
    const muted = await loadSelfLearningCatalog(admin, { activities: [{ id: 'stories:story:sami', audioEnabled: false }] });
    expect(muted.assets.words.find(word => word.key === 'باب').ready).toBe(false);
    const imagesOff = await loadSelfLearningCatalog(admin, { settings: { imageEnabled: false } });
    expect(imagesOff.steps).toHaveLength(0);
  });

  it('paginates the current word bank without loading learner data or unrelated story bodies', async () => {
    state.tables.letter_catcher_words = Array.from({ length: 1001 }, (_, index) => ({ ...state.tables.letter_catcher_words[0], id: `word-${index}` }));
    const bundle = await loadSelfLearningSources(admin);
    expect(bundle.content.letterWords).toHaveLength(1001);
    expect(bundle.content.stories.map(story => story.id)).toEqual(['sami']);
    expect(bundle.content.stories[0]).not.toHaveProperty('content');
    expect(state.queries.filter(query => query.table === 'letter_catcher_words')).toHaveLength(2);
    expect(state.queries.every(query => !/(students|points|progress|results)/.test(query.table))).toBe(true);
  });
});
