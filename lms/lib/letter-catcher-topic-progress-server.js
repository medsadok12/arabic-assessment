import { normalizeLcCategory } from './letter-catcher-categories';
import { readLcStageContext } from './letter-catcher-stage-progress-server';
import { verifiedError } from './verified-training';

const prefix = userId => `lc-topic:${userId}:`;
const oldTopicKey = (userId, category) => `${prefix(userId)}${encodeURIComponent(category)}`;
// Revised topics have new word sets, not only display renames. Bind completion
// to the exact current ID set independently of shuffled round order. Existing
// receipts remain stored and preserve access without completing a larger pool.
const contentRevisions = new Map([['الطبيعة', 'nature-v2'], ['الرياضة والألعاب', 'sports-v2']]);
async function topicKey(userId, category, wordIds) {
  const base = oldTopicKey(userId, category);
  const version = contentRevisions.get(category);
  if (!version || !Array.isArray(wordIds)) return base;
  const encoded = new TextEncoder().encode(JSON.stringify(wordIds.map(String).sort()));
  const digest = await globalThis.crypto.subtle.digest('SHA-256', encoded);
  const revision = [...new Uint8Array(digest)].map(byte => byte.toString(16).padStart(2, '0')).join('');
  return `${base}:${version}:${revision}`;
}
const sameIdSet = (left, right) => Array.isArray(left) && Array.isArray(right)
  && new Set(left.map(String)).size === left.length && new Set(right.map(String)).size === right.length
  && sameIds(left.map(String).sort(), right.map(String).sort());
const sameIds = (left, right) => Array.isArray(left) && Array.isArray(right) && left.length === right.length && left.every((id, index) => String(id) === String(right[index]));

async function topicRows(admin, userId) {
  const rows = [];
  for (let offset = 0; offset < 10000; offset += 1000) {
    const { data, error } = await admin.from('game_settings').select('game_id, settings')
      .like('game_id', `${prefix(userId)}%`).order('game_id').range(offset, offset + 999);
    if (error) throw verifiedError('تعذّر عرض عوالمك. جرّب مرة أخرى.', 503);
    rows.push(...(data || []));
    if (!data || data.length < 1000) return rows;
  }
  throw verifiedError('تعذّر عرض عوالمك. جرّب مرة أخرى.', 503);
}

// Old partial-stage results retain their existing access semantics, while a
// newly completed whole topic has its own durable completion receipt. Neither
// an enrollment nor a five-word stage becomes completion of a larger topic.
export async function readLcTopicContext(admin, user, userId, options = {}) {
  const [context, rows] = await Promise.all([
    readLcStageContext(admin, user, userId, options),
    options.preview ? [] : topicRows(admin, userId),
  ]);
  const topicProgress = {}, inherited = new Set();
  const currentSets = new Map(await Promise.all([...contentRevisions.keys()].map(async category => {
    const ids = context.words.filter(word => word.category === category).map(word => String(word.id));
    return [category, { ids, key: ids.length ? await topicKey(userId, category, ids) : null }];
  })));
  for (const row of rows) {
    const saved = row.settings;
    if (!saved || saved.userId !== userId || saved.complete !== true || !saved.category || !Array.isArray(saved.wordIds) || !saved.wordIds.length) continue;
    const category = normalizeLcCategory(saved.category);
    if (contentRevisions.has(category)) {
      const originalKey = oldTopicKey(userId, saved.category);
      if (row.game_id !== originalKey && row.game_id !== await topicKey(userId, category, saved.wordIds)) continue;
      // Verified history does not become completion of the expanded topic.
      inherited.add(category);
      if (category === 'الطبيعة' && row.game_id === originalKey && saved.category === 'الطبيعة') inherited.add('الأسرة');
      const current = currentSets.get(category);
      if (row.game_id !== current.key || !sameIdSet(saved.wordIds, current.ids)) continue;
    } else if (row.game_id !== oldTopicKey(userId, category)) continue;
    topicProgress[category] = {
      category, complete: true, wordIds: saved.wordIds, total: saved.total,
      correct: saved.correct, wrong: saved.wrong, completedAt: saved.completedAt,
    };
  }
  const unlocked = new Set([...context.unlockedCategories, ...inherited]);
  context.categories.forEach((category, index) => {
    if (options.preview || index === 0 || topicProgress[category]?.complete || topicProgress[context.categories[index - 1]]?.complete || inherited.has(context.categories[index - 1])) unlocked.add(category);
  });
  return { ...context, topicProgress, unlockedCategories: context.categories.filter(category => unlocked.has(category)) };
}

export async function completeLcTopic(admin, user, round, summary) {
  const topic = round.lcWorld;
  if (!topic || !round.closed || !summary.complete || summary.done !== summary.total || summary.total !== topic.wordIds?.length || !sameIds(round.questions.map(question => question.id), topic.wordIds)) return { state: 'pending' };
  try {
    const key = await topicKey(round.userId, topic.category, topic.wordIds);
    const { data: existing, error: readError } = await admin.from('game_settings').select('settings').eq('game_id', key).maybeSingle();
    if (readError) return { state: 'pending' };
    if (existing) return { state: existing.settings.userId === round.userId && existing.settings.category === topic.category && existing.settings.complete === true && (!contentRevisions.has(topic.category) || sameIdSet(existing.settings.wordIds, topic.wordIds)) ? 'done' : 'pending' };
    const settings = {
      category: topic.category, userId: round.userId, owner: user.id, wordIds: topic.wordIds,
      total: summary.total, correct: summary.correct, wrong: summary.total - summary.correct,
      complete: true, completedAt: round.completedAt || new Date().toISOString(), roundId: round.id,
    };
    const { error } = await admin.from('game_settings').insert({ game_id: key, settings, updated_by: user.id, updated_at: new Date().toISOString() });
    if (!error) return { state: 'done' };
    if (error.code !== '23505') return { state: 'pending' };
    const { data: raced, error: raceError } = await admin.from('game_settings').select('settings').eq('game_id', key).maybeSingle();
    return { state: !raceError && raced?.settings.userId === round.userId && raced.settings.category === topic.category && raced.settings.complete === true && (!contentRevisions.has(topic.category) || sameIdSet(raced.settings.wordIds, topic.wordIds)) ? 'done' : 'pending' };
  } catch {
    // The marker grants no points and is insert-once, so explicit and ambiguous
    // transport failures are safe to retry using the same completion receipt.
    return { state: 'pending' };
  }
}
