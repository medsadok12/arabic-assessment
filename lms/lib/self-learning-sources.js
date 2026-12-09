import { buildSelfLearningCatalog, selfLearningHash } from './self-learning-catalog';
import { splitStoryPages } from './story-audio';
import { readStoryLearning } from './story-learning';
import { buildLearningJourneyCatalog } from './learning-journey-catalog';
import { loadQuestBank } from './picture-quest-bank-server';
import { loadSentences } from './sentence-builder-server';
import { loadHuroofLetters } from './huroof-server';
import { normalizeHuroofSettings } from './huroof';
import { normalizeLcCategoryMeta } from './letter-catcher-categories';

// Read current published story vocabulary, preserving independent switches and
// uploaded replacements. The original story reader and its gates are untouched.
export function selfLearningStoryWords(story) {
  if (!story || story.status !== 'published') return [];
  return splitStoryPages(story.content).flatMap((html, page) => {
    const learning = readStoryLearning(html), vocabulary = learning.imageVocabulary;
    if (!learning.imageEnabled || !vocabulary?.enabled || !vocabulary.audioEnabled) return [];
    return vocabulary.items.filter(item => item.enabled && item.audioEnabled).map(item => ({ id: item.id, word: item.word, storyId: story.id, page, enabled: true, imageUrl: item.liftImageUrl || '', imageEnabled: vocabulary.liftEnabled && item.liftEnabled, audioUrl: item.audioUrl || '', audioEnabled: true }));
  });
}

async function pagedContent(admin, table, columns, orderKey = 'id') {
  const rows = [];
  for (let start = 0; start < 20000; start += 1000) {
    const { data, error } = await admin.from(table).select(columns).order(orderKey).range(start, start + 999);
    if (error) throw error;
    rows.push(...(data || []));
    if ((data || []).length < 1000) return rows;
  }
  throw new Error('Self-learning content is too large to read safely.');
}

/**
 * Every tap needs current media switches and content versions, but it does not
 * need the eight unrelated legacy game catalogs. Read just the five sources
 * used by this journey, in parallel, without a stale cross-request cache.
 */
export async function loadSelfLearningSources(admin, options = {}) {
  const content = {}, sources = [], versions = {};
  const jobs = [
    ['picture-quest', async () => ({ pictureQuest: (await loadQuestBank(admin)).config })],
    ['letter-catcher', async () => {
      const [words, categories] = await Promise.all([
        pagedContent(admin, 'letter_catcher_words', 'id,word,missing_letter,options,emoji,image_url,audio_url,category,topic,grade_level,is_active'),
        pagedContent(admin, 'lc_category_meta', 'name,emoji,image_url', 'name'),
      ]);
      return { letterWords: words, letterCategories: normalizeLcCategoryMeta(categories) };
    }],
    ['sentence-builder', async () => ({ sentenceConfig: (await loadSentences(admin)).config })],
    ['huroof', async () => {
      const [letters, result] = await Promise.all([
        loadHuroofLetters(admin),
        admin.from('game_settings').select('settings').eq('game_id', 'huroof').maybeSingle(),
      ]);
      if (result.error) throw result.error;
      return { huroofLetters: letters, huroofSettings: normalizeHuroofSettings(result.data?.settings) };
    }],
    ['stories', async () => {
      // Fetch the approved published source directly, rather than first loading
      // the entire library and then making a second dependent story request.
      const { data, error } = await admin.from('stories')
        .select('id,title,slug,level,length,cover_image_url,page_audio,status,content,updated_at')
        .eq('slug', 'where-is-the-red-ball').eq('status', 'published').maybeSingle();
      if (error) throw error;
      const { content: _html, ...metadata } = data || {};
      return { stories: data ? [metadata] : [], storyVocabulary: selfLearningStoryWords(data) };
    }],
  ];
  const results = await Promise.allSettled(jobs.map(([, read]) => read()));
  results.forEach((result, index) => {
    const id = jobs[index][0];
    if (result.status === 'fulfilled') {
      Object.assign(content, result.value);
      versions[id] = selfLearningHash(result.value);
      sources.push({ id, status: 'ready', contentVersion: versions[id] });
    } else sources.push({ id, status: 'error', contentVersion: null, message: 'تعذّر تحميل هذا المصدر. أعد المحاولة.' });
  });
  const storyReady = sources.find(source => source.id === 'stories')?.status === 'ready';
  sources.push(storyReady
    ? { id: 'story-vocabulary', status: 'ready', contentVersion: selfLearningHash(content.storyVocabulary || []) }
    : { id: 'story-vocabulary', status: 'error', contentVersion: null, message: 'تعذّر تحميل مفردات القصة.' });
  return { content, sources, versions, loadedAt: new Date().toISOString(), viewer: { grade: options.grade ?? null, now: options.now ?? Date.now() } };
}

export function selfLearningCatalogFromSources(bundle, options = {}) {
  return { ...buildSelfLearningCatalog(bundle, options), nativeCatalog: buildLearningJourneyCatalog(bundle) };
}

export async function loadSelfLearningCatalog(admin, options = {}) {
  return selfLearningCatalogFromSources(await loadSelfLearningSources(admin, options), options);
}
