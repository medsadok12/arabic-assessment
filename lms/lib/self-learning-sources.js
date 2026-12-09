import { loadLearningJourneySources } from './learning-journey-sources';
import { buildSelfLearningCatalog, selfLearningHash } from './self-learning-catalog';
import { splitStoryPages } from './story-audio';
import { readStoryLearning } from './story-learning';
import { buildLearningJourneyCatalog } from './learning-journey-catalog';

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

export async function loadSelfLearningCatalog(admin, options = {}) {
  const bundle = await loadLearningJourneySources(admin, options);
  const source = bundle.content.stories?.find(story => story.slug === 'where-is-the-red-ball');
  if (source) {
    const { data, error } = await admin.from('stories').select('id,slug,status,content,updated_at').eq('id', source.id).eq('status', 'published').maybeSingle();
    if (error) bundle.sources.push({ id: 'story-vocabulary', status: 'error', message: 'تعذّر تحميل مفردات القصة.' });
    else {
      bundle.content.storyVocabulary = selfLearningStoryWords(data);
      bundle.sources.push({ id: 'story-vocabulary', status: 'ready', contentVersion: selfLearningHash(bundle.content.storyVocabulary) });
    }
  }
  return { ...buildSelfLearningCatalog(bundle, options), nativeCatalog: buildLearningJourneyCatalog(bundle) };
}
