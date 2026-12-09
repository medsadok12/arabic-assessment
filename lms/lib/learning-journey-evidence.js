// Read-only adapters. No source session creation, score, reward, or progress writes.
import { journeyError, readJourneyRow } from './learning-journey-access';
import { journeyHash } from './learning-journey-state';
import { learningWordKey, completeLetterWord, sentenceContentStamp } from './sentence-learning';
import { readScrabbleJourney } from './scrabble-journey-server';
import { loadDiscoverSolved } from './discover-objects-server';
import { normalizeLcCategory } from './letter-catcher-categories';

const list = value => Array.isArray(value) ? value : [];
async function rows(query) { const { data, error } = await query; if (error) throw journeyError('تعذّر قراءة تقدم المصدر. أعد المحاولة دون فقد محاولتك.', 503); return data || []; }
async function paged(makeQuery) {
  const all = [];
  for (let offset = 0; offset < 20000; offset += 1000) {
    const page = await rows(makeQuery().range(offset, offset + 999)); all.push(...page);
    if (page.length < 1000) return all;
  }
  throw journeyError('تعذّر تجميع تقدم المصدر الآن. أعد المحاولة.', 503);
}
const snapshot = records => ({ status: 'available', records });
const record = (key, itemId, independent, extra = {}) => ({ key, itemId: String(itemId), independent, ...extra });

export function pictureJourneyEvidence(bank, state, activity) {
  const words = list(bank?.words).filter(word => word.enabled && !word.curriculumExcluded && word.stage !== 4 && word.topicId === activity.source.topicId);
  const current = new Map(words.map(word => [word.id, word]));
  const valid = item => current.has(item.wordId || item.id) && learningWordKey(item.word) === learningWordKey(current.get(item.wordId || item.id).label) && item.right === true;
  const events = list(state?.events).filter(event => valid(event) && event.selection?.stage !== 4 && (event.selection?.topicId === activity.source.topicId || !event.selection));
  const output = events.map(event => record(`${event.roundId || event.id}:${event.wordId}`, event.wordId, event.assisted !== true && event.timedOut !== true && Object.hasOwn(event, 'trace'), { kind: 'written-match' }));
  for (const attempt of [...Object.values(state?.attempts || {}), state?.round].filter(Boolean)) {
    for (const item of list(attempt.completed).filter(valid)) {
      if (events.some(event => event.roundId === attempt.id && event.wordId === item.id)) continue;
      output.push(record(`${attempt.id}:${item.id}`, item.id, item.independent === true && item.assisted !== true && item.timedOut !== true, { kind: 'written-match' }));
    }
  }
  return [...new Map(output.map(item => [item.key, item])).values()];
}

export function letterJourneyEvidence(words, rounds, userId, activity) {
  const current = new Map(list(words).filter(word => word.is_active !== false && normalizeLcCategory(word.category) === activity.source.category).map(word => [String(word.id), word]));
  const output = [];
  for (const round of rounds) {
    if (round.userId !== userId || round.preview !== false || round.game !== 'letter_catcher' || normalizeLcCategory(round.category) !== activity.source.category) continue;
    list(round.questions).forEach((question, index) => {
      const item = current.get(String(question.id)), original = list(round.items).find(word => String(word.id) === String(question.id)), answer = round.answers?.[index];
      if (!item || !original || answer?.done !== true || answer.right !== true || answer.status !== 'solved' || learningWordKey(completeLetterWord(item)) !== learningWordKey(completeLetterWord(original)) || learningWordKey(question.expected) !== learningWordKey(item.missing_letter)) return;
      output.push(record(`${round.id}:${question.id}:${journeyHash(answer)}`, question.id, answer.wrong === 0 && answer.hints === 0, { kind: 'letter-choice' }));
    });
  }
  return output;
}

export function sentenceJourneyEvidence(config, state) {
  const valid = new Map(list(config?.lessons).filter(item => item.enabled).map(item => [item.id, sentenceContentStamp(item)]));
  const records = [];
  for (const [mode, marks] of [['course', state?.completed], ['review', state?.review?.completed]]) {
    for (const mark of list(marks)) if (valid.get(mark.id) === mark.stamp) records.push(record(`${mode}:${mark.id}:${mark.at}:${journeyHash(mark.stamp)}`, mark.id, mark.independent === true, { kind: 'constrained-sentence' }));
  }
  return records;
}

/** Exposes bounded claims from trusted records, never answer keys or raw rounds. */
export async function readJourneySourceEvidence(admin, identity, activity, bundle) {
  if (identity.preview) return { status: 'unsupported', records: [], reason: 'staff-preview' };
  const { id: userId } = identity, app = activity.source.app, content = bundle.content || {};
  if (bundle.sources?.find(source => source.id === app)?.status === 'error') throw journeyError('المصدر غير متاح الآن. أعد المحاولة.', 503);
  if (app === 'picture-quest') {
    const row = await readJourneyRow(admin, `picture-quest-word-bank-v1:progress:${userId}:${content.pictureQuest.epoch}`);
    return snapshot(pictureJourneyEvidence(content.pictureQuest, row?.settings, activity));
  }
  if (app === 'letter-catcher') {
    const rounds = await paged(() => admin.from('game_settings').select('settings').like('game_id', 'verified:round:letter_catcher:%').eq('settings->>userId', userId).eq('settings->>game', 'letter_catcher').eq('settings->>preview', 'false').order('game_id'));
    return snapshot(letterJourneyEvidence(content.letterWords, rounds.map(row => row.settings), userId, activity));
  }
  if (app === 'sentence-builder') {
    const row = await readJourneyRow(admin, `sentence-builder:progress:${userId}:${content.sentenceConfig.epoch}`);
    return snapshot(sentenceJourneyEvidence(content.sentenceConfig, row?.settings));
  }
  if (app === 'scrabble') {
    const { completed } = await readScrabbleJourney(admin, userId, content.scrabbleConfig);
    return snapshot(completed.map(mark => record(`${mark.boardId}:${mark.stamp}:${mark.at}`, mark.boardId, null, { kind: 'board-completion', at: mark.at })));
  }
  if (app === 'stories') {
    const reads = await rows(admin.from('story_reads').select('id,story_id,read_at').eq('user_id', userId).eq('story_id', activity.source.itemId));
    return snapshot(reads.map(read => record(String(read.id), read.story_id, null, { kind: 'reader-completion-reported', at: read.read_at })));
  }
  if (app === 'scenes') {
    const responses = await rows(admin.from('scene_responses').select('id,scene_id,status,created_at,updated_at').eq('student_id', userId).eq('scene_id', activity.source.itemId));
    return snapshot(responses.map(response => record(`${response.id}:${response.updated_at}`, response.scene_id, null, { kind: 'expression-submitted', status: response.status, at: response.created_at })));
  }
  if (app === 'huroof') {
    if (content.huroofSettings?.mode === 'explore') return { status: 'unsupported', records: [] };
    const solved = await rows(admin.from('huroof_progress').select('idx,solved_at').eq('user_id', userId).eq('epoch', content.huroofSettings.epoch));
    return snapshot(solved.map(item => record(`${item.idx}:${item.solved_at}`, item.idx, null, { kind: 'letter-card-unlocked', at: item.solved_at })));
  }
  if (app === 'discover-objects') {
    const solved = await loadDiscoverSolved(admin, userId, content.discoverConfig);
    return snapshot(solved.map(id => record(String(id), id, null, { kind: 'multistep-completion' })));
  }
  if (app === 'word-scramble') {
    const rounds = await paged(() => admin.from('game_settings').select('settings').like('game_id', 'word_scramble:round:%').eq('settings->>userId', userId).eq('settings->>preview', 'false').order('game_id'));
    const current = new Map(list(content.scrambleItems).map(item => [String(item.id), item])), records = [];
    for (const { settings: round } of rounds) {
      if (round.userId !== userId || round.preview !== false) continue;
      list(round.words).forEach((item, index) => {
        const live = current.get(String(item.id)), answer = round.answers?.[index];
        if (live && live.word === item.word && answer?.solved === true) records.push(record(`${round.id}:${item.id}`, item.id, null, { kind: 'letter-arrangement' }));
      });
    }
    return snapshot(records);
  }
  // The verified game receipts support constrained successes, not free language.
  const game = { 'vowel-balloon': 'vowel_balloon', 'word-smash': 'word_smash', 'word-image-match': 'word_image_match', 'word-wheel': 'word_wheel' }[app];
  if (game) {
    const rounds = await paged(() => admin.from('game_settings').select('settings').like('game_id', `verified:round:${game}:%`).eq('settings->>userId', userId).eq('settings->>game', game).eq('settings->>preview', 'false').order('game_id'));
    const ids = new Set(activity.source.itemIds), records = [];
    for (const { settings: round } of rounds) {
      if (round.userId !== userId || round.game !== game || round.preview !== false) continue;
      list(round.questions).forEach((question, index) => {
        const answer = round.answers?.[index];
        // Without per-item historical content stamps, only report a recorded
        // practice response and do not claim its independence/current mastery.
        if ((ids.has(String(question.id)) || app === 'word-wheel' && ids.has(String(round.wheel?.id))) && answer?.done && answer.right && answer.status === 'solved') records.push(record(`${round.id}:${question.id}:${journeyHash(answer)}`, question.id, null, { kind: 'source-practice-record' }));
      });
    }
    return snapshot(records);
  }
  return { status: 'unsupported', records: [] };
}
