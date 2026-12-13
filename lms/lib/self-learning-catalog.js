import { buildBaaFoundation } from './baa-foundation';
import { createHash } from 'node:crypto';
import { canonicalLcWord, lcCategoryKey, normalizeLcCategory } from './letter-catcher-categories';
import { journeyMediaUrl } from './learning-journey-catalog';
import { isLegacyJourneyPicture, selfLearningSentencePicture, selfLearningWordPicture } from './self-learning-images';

// Pure server-side projection: current content in, reusable child steps out.
// No progress reads, speech generation, points, edits, or learner/teacher tasks.
export const SELF_LEARNING_SCHEMA = 1;
export const SELF_LEARNING_KINDS = ['discover', 'listen-pick', 'word-teach', 'word-pick', 'letter-teach', 'letter-pick', 'sentence-teach', 'sentence-build', 'baa-practice', 'baa-touch', 'baa-match'];
const list = value => Array.isArray(value) ? value : [];
const stable = value => Array.isArray(value) ? value.map(stable) : value && typeof value === 'object' ? Object.fromEntries(Object.keys(value).sort().map(key => [key, stable(value[key])])) : value;
export const selfLearningHash = value => createHash('sha256').update(JSON.stringify(stable(value))).digest('hex');
// Preserve qualifiers, hamza, ta marbuta, and word boundaries. This is exact
// orthographic matching after display marks, never stemming/synonym guessing.
export const selfLearningWordKey = value => String(value || '').normalize('NFC').replace(/[\u064b-\u065f\u0670\u0640\u08f1]/g, '').replace(/\s+/g, ' ').trim();
const media = value => journeyMediaUrl(value) || '';
const fullLetterWord = row => String(row.word || '').replace('_', row.missing_letter || '');
const bareLetter = value => selfLearningWordKey(value).replace(/\s/g, '');
const markCount = text => (String(text).match(/[\u064b-\u065f\u0670]/g) || []).length;
function vocalizationConflicts(left, right) {
  const pattern = value => { const marks = new Map(); let position = -1; for (const char of String(value).normalize('NFC')) { if (/[\u064b-\u065f\u0670\u0640\u08f1]/.test(char)) { if (/[\u064e-\u0650\u0652]/.test(char)) marks.set(position, char); } else position++; } return marks; };
  const a = pattern(left), b = pattern(right);
  return [...a].some(([position, mark]) => b.has(position) && b.get(position) !== mark);
}
const idFor = key => `word-${selfLearningHash(key).slice(0, 20)}`;
const compactRef = (app, id, label, extra = {}) => ({ app, id: String(id), label, ...extra });
const journeyNounRecordings = new Map([
  ['fruit-apple', 'تُفَّاحَةٌ'],
  ['transport-car', 'سَيَّارَةٌ'],
]);

function reviewedJourneyNoun(sources) {
  for (const source of sources) {
    if (source.ref.app !== 'picture-quest') continue;
    const spoken = journeyNounRecordings.get(source.ref.id);
    if (!spoken || selfLearningWordKey(source.ref.label) !== selfLearningWordKey(spoken)) continue;
    // A native label can omit marks. Every mark it does specify must agree
    // with the recording, including shadda and word-final case/tanween.
    const letters = text => text.normalize('NFC').replaceAll('ـ', '').trim().match(/[^\p{M}]\p{M}*/gu) || [];
    const expected = letters(spoken);
    const agrees = candidate => letters(candidate.ref.label).every((letter, i) => [...letter].every(char => expected[i]?.includes(char)));
    if (!sources.every(agrees)) continue;
    return {
      wordAudioUrl: `/learning-journey/word-audio-20261211/${source.ref.id}.mp3`,
      audioEnabled: source.audioEnabled,
      ref: { ...source.ref, audioVariant: 'journey-isolated-word-20261211', spokenText: spoken },
    };
  }
  return null;
}

// Reading sequence (READING.md), with the introductory ب in the home unit.
// أ is an independent hamza example, never a substitute for the long vowel ا.
const LETTER_ORDER = [...'مبلادرسنفكتويجحقعهشزخطصثذغضظأ'];

function reviewExample(pool, model, letter) {
  // An already introduced word can illustrate the same letter even when the
  // native game asks about a different one. Keep its own image and spelling.
  const examples = pool.filter(word => word !== model && !word.key.includes(' ') &&
    word.key.split(letter).length === 2);
  const modelIndex = pool.indexOf(model);
  return examples.find(word => pool.indexOf(word) > modelIndex) || examples[0] || model;
}

function maskLetter(label, target) {
  const letters = label.normalize('NFC').match(/[^\p{M}]\p{M}*/gu) || [];
  const index = letters.findIndex(letter => bareLetter(letter) === target);
  if (index < 0) return '';
  letters[index] = '_';
  return letters.join('');
}

const HOME_ORDER = ['باب', 'نافذة', 'كرسي', 'طاولة', 'بيت', 'كرة'];
const FOUNDATION_ORDER = ['hadha', 'hadhihi', 'demonstratives-review', 'my-object'];
const HOME_SCENE = { portraitUrl: '/picture-quest/home-story-portrait-v1.webp', landscapeUrl: '/picture-quest/home-story-wide-v1.webp', openPortraitUrl: '/picture-quest/home-story-open-portrait-v1.webp', openLandscapeUrl: '/picture-quest/home-story-open-wide-v1.webp', source: 'picture-quest' };
const SCHOOL_SCENE = { portraitUrl: '/picture-quest/school-scene-v1.webp', landscapeUrl: '/picture-quest/school-scene-wide-v1.webp', source: 'picture-quest' };

export function buildSelfLearningCatalog(bundle = {}, options = {}) {
  const content = bundle.content || {}, bank = content.pictureQuest || {}, sentenceConfig = content.sentenceConfig || {};
  const records = new Map(), topicMap = new Map(), topicByName = new Map(), gaps = [], steps = [], modules = [];
  const stepVersions = new Map();
  const overrides = new Map(list(options.activities).map(activity => [activity.id, activity]));
  const override = id => overrides.get(id) || {};
  const globalImage = options.settings?.imageEnabled !== false;
  const globalAudio = options.settings?.soundEnabled !== false;
  const globallyEnabled = options.settings?.enabled !== false;
  const sourceFailed = id => list(bundle.sources).some(source => source.id === id && source.status === 'error');
  const addGap = (code, fields) => gaps.push({ code, ...fields });
  const ensureTopic = (id, title, extras = {}) => {
    if (!topicMap.has(id)) topicMap.set(id, { id, title, sourceOrder: topicMap.size, ...extras });
    return topicMap.get(id);
  };
  for (const topic of list(bank.topics)) {
    const patch = override(`picture-quest:topic:${topic.id}`);
    ensureTopic(topic.id, topic.title, { enabled: globallyEnabled && bank.enabled !== false && topic.enabled !== false && patch.enabled !== false, imageUrl: media(patch.imageUrl || topic.map_image_url), imageEnabled: globalImage && topic.mapImageEnabled !== false && patch.imageEnabled !== false, nativeTopicId: topic.id });
    topicByName.set(lcCategoryKey(topic.title), topic.id);
  }
  const topicForLc = row => {
    const name = normalizeLcCategory(row.category || row.topic || ''), key = lcCategoryKey(name);
    const id = topicByName.get(key) || `lc-${key}`;
    const category = list(content.letterCategories).find(item => normalizeLcCategory(item.name) === name);
    const patch = override(`letter-catcher:topic:${key}`);
    ensureTopic(id, name || 'كلمات', { enabled: globallyEnabled && patch.enabled !== false, imageEnabled: globalImage && patch.imageEnabled !== false, imageUrl: media(patch.imageUrl || category?.image_url), nativeCategory: name });
    return id;
  };
  const addWord = (label, source) => {
    const key = selfLearningWordKey(label);
    if (!key || key.includes('_')) return null;
    if (!records.has(key)) records.set(key, { id: idFor(key), key, label, candidates: [], topicIds: [] });
    const word = records.get(key);
    if (markCount(label) > markCount(word.label)) word.label = label;
    if (source.topicId && !word.topicIds.includes(source.topicId)) word.topicIds.push(source.topicId);
    word.candidates.push(source);
    return word;
  };
  if (!sourceFailed('picture-quest')) for (const word of list(bank.words)) {
    if (word.curriculumExcluded || word.stage === 4) continue; // Reserved transfer items stay reserved.
    const topic = topicMap.get(word.topicId);
    if (!topic || !topic.enabled || word.enabled === false) continue;
    const patch = override(`picture-quest:topic:${word.topicId}`);
    // Picture Quest answer_audio can include praise and a complete sentence.
    // Its media switch still applies, but the recording is not a noun prompt.
    addWord(word.label, { rank: 0, order: word.curriculumOrder || 0, topicId: word.topicId, imageUrl: media(word.image_url), imageEnabled: globalImage && word.mediaEnabled?.image_url !== false && patch.imageEnabled !== false, audioEnabled: globalAudio && word.mediaEnabled?.answer_audio !== false && patch.audioEnabled !== false, ref: compactRef('picture-quest', word.id, word.label, { topicId: word.topicId, epoch: bank.epoch ?? null }) });
  }
  if (!sourceFailed('letter-catcher')) for (const raw of list(content.letterWords)) {
    const word = canonicalLcWord(raw);
    if (word.is_active === false) continue;
    const patch = override(`letter-catcher:topic:${lcCategoryKey(word.category || word.topic)}`);
    if (!globallyEnabled || patch.enabled === false) continue;
    const label = fullLetterWord(word), topicId = topicForLc(word);
    addWord(label, { rank: 1, topicId, imageUrl: media(word.image_url), wordAudioUrl: media(word.audio_url), imageEnabled: globalImage && patch.imageEnabled !== false, audioEnabled: globalAudio && patch.audioEnabled !== false, letter: { missingLetter: word.missing_letter, maskedWord: word.word, options: list(word.options) }, ref: compactRef('letter-catcher', word.id, label, { category: word.category || word.topic }) });
  }
  // These are extracted from current published story content by the new loader.
  // A local historical manifest is never substituted for a failed live read.
  if (!sourceFailed('story-vocabulary')) for (const word of list(content.storyVocabulary)) {
    const patch = override(`stories:story:${word.storyId}`);
    if (word.enabled === false || word.audioEnabled === false || patch.enabled === false || patch.audioEnabled === false || !records.has(selfLearningWordKey(word.word))) continue;
    addWord(word.word, { rank: 2, imageUrl: media(word.imageUrl), wordAudioUrl: media(word.audioUrl), imageEnabled: word.imageEnabled !== false, audioEnabled: word.audioEnabled !== false, ref: compactRef('stories', `${word.storyId}:${word.page}:${word.id}`, word.word, { storyId: word.storyId, page: word.page, itemId: word.id }) });
  }
  const words = [...records.values()].map(record => {
    const candidates = record.candidates.sort((a, b) => a.rank - b.rank || (a.order || 0) - (b.order || 0));
    const primary = candidates[0], picture = selfLearningWordPicture(candidates, record.key);
    const audio = candidates.find(source => source.wordAudioUrl) || reviewedJourneyNoun(candidates);
    const imageEnabled = globalImage && primary.imageEnabled !== false && picture?.imageEnabled !== false;
    const audioEnabled = globalAudio && primary.audioEnabled !== false && audio?.audioEnabled !== false;
    const sourceRefs = candidates.map(source => source.ref).filter((ref, index, all) => all.findIndex(other => other.app === ref.app && other.id === ref.id) === index);
    const ambiguous = candidates.some((source, index) => candidates.slice(index + 1).some(other => vocalizationConflicts(source.ref.label, other.ref.label)));
    const out = { id: record.id, key: record.key, label: record.label, topicIds: record.topicIds, imageUrl: picture?.imageUrl || '', audioUrl: audio?.wordAudioUrl || '', imageEnabled, audioEnabled, mediaEnabled: { image: imageEnabled, audio: audioEnabled }, sourceRefs, imageSource: picture?.ref || null, audioSource: audio?.ref || null, audioText: audio?.ref.spokenText || audio?.ref.label || '', letter: candidates.find(source => source.letter)?.letter || null };
    const pictureReady = !!out.imageUrl && !isLegacyJourneyPicture(out.imageUrl);
    out.ready = !!(pictureReady && out.audioUrl && imageEnabled && audioEnabled && !ambiguous);
    if (!out.ready) addGap(ambiguous ? 'ambiguous-vocalized-forms' : !imageEnabled || !audioEnabled ? 'word-media-disabled' : !out.imageUrl ? 'word-image-missing' : !out.audioUrl ? 'word-audio-missing' : 'word-realistic-image-missing', { wordId: out.id, label: out.label, moduleIds: out.topicIds });
    return out;
  });
  const byId = new Map(words.map(word => [word.id, word]));
  const byQuestId = new Map(words.flatMap(word => word.sourceRefs.filter(ref => ref.app === 'picture-quest').map(ref => [ref.id, word])));
  const letters = !sourceFailed('huroof') && override('huroof:course:main').enabled !== false ? list(content.huroofLetters).map(letter => ({ id: `letter-${letter.idx}`, label: letter.l, key: bareLetter(letter.l), name: letter.name, audioUrl: media(letter.letter_audio_url), audioEnabled: globalAudio && letter.letterAudioEnabled !== false && override('huroof:course:main').audioEnabled !== false, sourceRef: compactRef('huroof', letter.idx, letter.name || letter.l), audioMeaning: 'letter-name' })).filter(letter => letter.key.length === 1) : [];
  const letterByKey = new Map(letters.map(letter => [letter.key, letter]));
  const sentenceAssets = [], readyLessons = [];
  const sentencePatch = override('sentence-builder:course:main');
  if (!sourceFailed('sentence-builder') && sentencePatch.enabled !== false && sentenceConfig.enabled !== false && sentenceConfig.learning?.enabled !== false) for (const lesson of list(sentenceConfig.lessons)) {
    if (lesson.enabled === false || !lesson.learning?.unit || !list(lesson.words).length) continue;
    const references = list(lesson.learning.vocabulary), vocabulary = references.map(ref => byQuestId.get(ref.questId));
    const target = byQuestId.get(lesson.learning.target);
    const linksCurrent = !!target && references.length > 0 && references.every((ref, index) => vocabulary[index] && vocabulary[index].sourceRefs.some(source => source.app === 'picture-quest' && source.id === ref.questId && selfLearningWordKey(source.label) === selfLearningWordKey(ref.questLabel)));
    const imageUrl = media(selfLearningSentencePicture(lesson, target, selfLearningWordKey)), audioUrl = media(lesson.audio_url), imageEnabled = globalImage && sentencePatch.imageEnabled !== false && lesson.imageEnabled !== false && lesson.mediaEnabled?.image_url !== false, audioEnabled = globalAudio && sentencePatch.audioEnabled !== false && lesson.answer_audio_enabled !== false && lesson.audioEnabled !== false;
    const asset = { id: `sentence-${lesson.id}`, lessonId: lesson.id, unitId: lesson.learning.unit, targetWordId: target?.id || null, wordIds: vocabulary.filter(Boolean).map(word => word.id), text: lesson.words.join(' ') + (lesson.end || ''), words: [...lesson.words], bank: [...list(lesson.bank)], imageUrl, audioUrl, imageEnabled, audioEnabled, sourceRefs: [compactRef('sentence-builder', lesson.id, lesson.words.join(' '), { unitId: lesson.learning.unit, epoch: sentenceConfig.epoch ?? null })], ready: !!(linksCurrent && imageUrl && audioUrl && imageEnabled && audioEnabled && vocabulary.every(word => word?.ready)) };
    sentenceAssets.push(asset);
    if (asset.ready) readyLessons.push(asset);
    else addGap(!linksCurrent ? 'sentence-source-links-stale' : !vocabulary.every(word => word?.ready) ? 'sentence-vocabulary-not-ready' : 'sentence-media-missing-or-disabled', { sentenceId: asset.id, sourceId: lesson.id });
  }
  // One existing ball can be explored in the home scene, then reused in toys.
  const home = topicMap.get('home'), ball = words.find(word => word.key === 'كرة' && word.ready);
  if (home?.enabled && ball && !ball.topicIds.includes('home')) ball.topicIds.push('home');
  const sourceRefsFor = word => word.sourceRefs.map(ref => ({ ...ref }));
  const feedbackFor = word => ({ label: word.label, imageUrl: word.imageUrl, audioUrl: word.audioUrl });
  const topics = [...topicMap.values()].sort((a, b) => Number(b.id === 'home') - Number(a.id === 'home') || a.sourceOrder - b.sourceOrder);
  for (const topic of topics) {
    const module = { id: topic.id, topicId: topic.nativeTopicId || null, title: topic.title, mapImageUrl: topic.imageUrl || '', mapImageEnabled: topic.imageEnabled !== false, imageUrl: topic.imageEnabled !== false ? topic.imageUrl || '' : '', imageEnabled: topic.imageEnabled !== false, wordIds: [], sharedWordIds: [], sentenceIds: [], stepIds: [], available: false, enabled: topic.enabled !== false, sourceRefs: [], ...(topic.imageEnabled !== false && topic.id === 'home' ? { scene: { ...HOME_SCENE } } : topic.imageEnabled !== false && topic.id === 'school' ? { scene: { ...SCHOOL_SCENE } } : {}) };
    const pool = words.filter(word => word.ready && word.topicIds.includes(topic.id));
    pool.sort((a, b) => topic.id === 'home' ? (HOME_ORDER.indexOf(a.key) < 0 ? 100 : HOME_ORDER.indexOf(a.key)) - (HOME_ORDER.indexOf(b.key) < 0 ? 100 : HOME_ORDER.indexOf(b.key)) : Number(readyLessons.some(lesson => lesson.targetWordId === b.id)) - Number(readyLessons.some(lesson => lesson.targetWordId === a.id)));
    if (module.imageEnabled && isLegacyJourneyPicture(module.mapImageUrl)) {
      module.mapImageUrl = pool[0]?.imageUrl || '';
      module.imageUrl = module.mapImageUrl;
    }
    module.wordIds = pool.map(word => word.id); module.sharedWordIds = pool.filter(word => word.topicIds.length > 1).map(word => word.id);
    if (!module.imageUrl && module.imageEnabled) module.imageUrl = pool[0]?.imageUrl || '';
    const taught = new Map(), writtenModels = new Map(), wordChecks = new Map();
    const registerStep = value => {
      const step = { moduleId: module.id, prompt: '', mediaEnabled: { image: true, audio: true }, assistance: { replay: true, model: true }, ...value };
      step.contentVersion = selfLearningHash(step); steps.push(step);
      if (!stepVersions.has(step.id)) stepVersions.set(step.id, step.contentVersion);
      return step.id;
    };
    const addStep = value => {
      const id = registerStep(value);
      module.stepIds.push(id);
      return id;
    };
    const discover = word => {
      if (taught.has(word.id)) return taught.get(word.id);
      const id = addStep({ id: `${module.id}:${word.id}:discover`, kind: 'discover', imageUrl: word.imageUrl, audioUrl: word.audioUrl, promptAudioUrl: word.audioUrl, target: { id: word.id, modality: 'exposure' }, sourceRefs: sourceRefsFor(word), requires: [], completionGate: 'audio-ended', evidenceKind: 'word-exposure', feedback: feedbackFor(word) });
      taught.set(word.id, id); return id;
    };
    const showWord = word => {
      if (writtenModels.has(word.id)) return writtenModels.get(word.id);
      const id = addStep({ id: `${module.id}:${word.id}:word-teach`, kind: 'word-teach', label: word.label, displayWord: word.label, displayText: word.label, imageUrl: word.imageUrl, audioUrl: word.audioUrl, promptAudioUrl: word.audioUrl, target: { id: word.id, modality: 'written-word-exposure' }, sourceRefs: sourceRefsFor(word), requires: [taught.get(word.id)], completionGate: 'audio-ended', evidenceKind: 'written-word-exposure', feedback: feedbackFor(word) });
      writtenModels.set(word.id, id); return id;
    };
    // A first spoken label is paired with one picture; discrimination starts
    // only after both alternatives have been introduced. No reading prerequisite.
    if (pool.length) discover(pool[0]);
    if (pool.length > 1) discover(pool[1]);
    const lessons = readyLessons.filter(lesson => byId.get(lesson.targetWordId)?.topicIds.includes(topic.id));
    lessons.sort((a, b) => FOUNDATION_ORDER.indexOf(a.unitId) - FOUNDATION_ORDER.indexOf(b.unitId));
    const sentenceWordIds = new Set(lessons.flatMap(lesson => lesson.wordIds));
    const sentenceStartAfter = Math.max(-1, ...pool.map((word, index) => sentenceWordIds.has(word.id) ? index : -1)) + 1;
    let sentencePhaseAdded = false;
    for (let index = 0; index < pool.length; index++) {
      // Teach a construction as soon as its own nouns are ready; unrelated
      // school vocabulary must not become an accidental sentence prerequisite.
      if (index === sentenceStartAfter) appendSentenceSteps();
      const word = pool[index]; discover(word);
      const count = Math.min(4, Math.max(2, index + 1), pool.length);
      const candidates = [word, ...pool.slice(0, Math.max(2, index + 1)).filter(other => other.id !== word.id)].slice(0, count);
      candidates.forEach(discover);
      let listeningId;
      if (candidates.length >= 2) listeningId = addStep({ id: `${module.id}:${word.id}:listen`, kind: 'listen-pick', imageUrl: '', audioUrl: word.audioUrl, promptAudioUrl: word.audioUrl, choices: candidates.map(other => ({ id: other.id, imageUrl: other.imageUrl, label: other.label, audioUrl: other.audioUrl })), correctChoiceId: word.id, target: { id: word.id, modality: 'listening' }, sourceRefs: sourceRefsFor(word), requires: candidates.map(other => taught.get(other.id)), completionGate: 'answer', evidenceKind: 'audio-picture-choice', feedback: feedbackFor(word) });
      else addGap('need-two-ready-picture-choices', { moduleId: module.id, wordId: word.id });
      candidates.forEach(showWord);
      if (listeningId) wordChecks.set(word.id, addStep({ id: `${module.id}:${word.id}:word`, kind: 'word-pick', imageUrl: word.imageUrl, audioUrl: word.audioUrl, promptAudioUrl: word.audioUrl, choices: candidates.map(other => ({ id: other.id, label: other.label, imageUrl: '' })), correctChoiceId: word.id, target: { id: word.id, modality: 'written-word-recognition' }, sourceRefs: sourceRefsFor(word), requires: [listeningId, ...candidates.map(other => writtenModels.get(other.id))], completionGate: 'answer', evidenceKind: 'picture-written-word-choice', feedback: feedbackFor(word) }));
    }
    appendSentenceSteps();
    function appendSentenceSteps() {
    if (sentencePhaseAdded) return;
    sentencePhaseAdded = true;
    const unitChecks = new Map();
    for (const sentence of lessons) {
      if (sentence.wordIds.some(id => !taught.has(id))) continue;
      const unit = list(sentenceConfig.learning?.units).find(item => item.id === sentence.unitId);
      const requiredUnits = list(unit?.requires);
      if (requiredUnits.some(id => !unitChecks.get(id)?.length)) { addGap('sentence-prerequisite-unit-not-ready', { moduleId: module.id, sentenceId: sentence.id, unitIds: requiredUnits }); continue; }
      const requirements = [...sentence.wordIds.map(id => wordChecks.get(id) || writtenModels.get(id)), ...requiredUnits.flatMap(id => unitChecks.get(id) || [])];
      const teachId = addStep({ id: `${module.id}:${sentence.id}:teach`, kind: 'sentence-teach', imageUrl: sentence.imageUrl, audioUrl: sentence.audioUrl, promptAudioUrl: sentence.audioUrl, label: sentence.text, displayText: sentence.text, tokens: sentence.words.map((label, index) => ({ id: `model-${index}`, label })), target: { id: sentence.id, modality: 'sentence-exposure' }, sourceRefs: sentence.sourceRefs, requires: requirements, completionGate: 'audio-ended', evidenceKind: 'sentence-exposure', feedback: { label: sentence.text, imageUrl: sentence.imageUrl, audioUrl: sentence.audioUrl } });
      const tokens = sentence.bank.map((label, index) => ({ id: `token-${index}`, label })), used = new Set();
      const correctTokenIds = sentence.words.map(word => { const token = tokens.find(item => item.label === word && !used.has(item.id)); if (!token) return null; used.add(token.id); return token.id; });
      if (correctTokenIds.some(id => !id)) { addGap('sentence-token-bank-invalid', { sentenceId: sentence.id }); continue; }
      const checkId = addStep({ id: `${module.id}:${sentence.id}:build`, kind: 'sentence-build', imageUrl: sentence.imageUrl, audioUrl: sentence.audioUrl, promptAudioUrl: sentence.audioUrl, tokens, slots: sentence.words.length, correctTokenIds, target: { id: sentence.id, modality: 'sentence-reconstruction' }, sourceRefs: sentence.sourceRefs, requires: [teachId], completionGate: 'answer', evidenceKind: 'modelled-sentence-reconstruction', feedback: { label: sentence.text, imageUrl: sentence.imageUrl, audioUrl: sentence.audioUrl } });
      if (!unitChecks.has(sentence.unitId)) unitChecks.set(sentence.unitId, []); unitChecks.get(sentence.unitId).push(checkId); module.sentenceIds.push(sentence.id);
    }
    }
    // The shared catalog contains the alternatives. A child follows just one
    // path for the entire session. Each path adds the same number of steps.
    const order = topic.id === 'home' ? ['ب', ...LETTER_ORDER.filter(key => key !== 'ب')] : LETTER_ORDER;
    const plans = [];
    for (const key of order) {
      const word = pool.find(item => bareLetter(item.letter?.missingLetter) === key &&
        list(item.letter?.options).some(value => bareLetter(value).length === 1 && bareLetter(value) !== key));
      if (!word) continue;
      const letter = letterByKey.get(key);
      if (!letter?.audioUrl || !letter.audioEnabled) {
        addGap('letter-name-audio-missing', { moduleId: module.id, wordId: word.id, letter: key });
        continue;
      }
      const choices = [...new Set([key, ...list(word.letter.options).map(bareLetter)])]
        .filter(value => value.length === 1).slice(0, 3)
        .map(value => ({ id: 'letter:' + value, label: value, imageUrl: '' }));
      // Leave a retrieval gap even for the very last word. Its written model
      // has already been heard, so the word check can sit between the trials.
      const check = wordChecks.get(word.id);
      const prerequisite = check && check !== module.stepIds.at(-1) ? check : writtenModels.get(word.id);
      const example = reviewExample(pool, word, key);
      const audio = { audioUrl: letter.audioUrl, promptAudioUrl: letter.audioUrl, audioMeaning: 'letter-name' };
      const teach = registerStep({
        id: module.id + ':' + word.id + ':letter-teach', kind: 'letter-teach', ...audio,
        label: word.label, displayWord: word.label, highlightLetter: key, letter: key,
        imageUrl: word.imageUrl, wordAudioUrl: word.audioUrl,
        target: { id: letter.id, wordId: word.id, modality: 'letter-exposure' },
        sourceRefs: [...sourceRefsFor(word), letter.sourceRef], requires: [prerequisite],
        completionGate: 'audio-ended', evidenceKind: 'letter-name-exposure',
        feedback: { label: key, imageUrl: word.imageUrl, audioUrl: letter.audioUrl },
      });
      const addChoice = (item, suffix, displayWord, requires) => registerStep({
        id: module.id + ':' + word.id + suffix, kind: 'letter-pick', ...audio,
        imageUrl: item.imageUrl, displayWord, choices, correctChoiceId: 'letter:' + key,
        target: { id: letter.id, wordId: item.id, modality: 'letter-recognition' },
        sourceRefs: [...sourceRefsFor(item), letter.sourceRef], requires,
        completionGate: 'answer', evidenceKind: 'letter-choice',
        feedback: { label: key, imageUrl: item.imageUrl, audioUrl: letter.audioUrl },
      });
      const pick = addChoice(word, ':letter', word.letter.maskedWord.includes('_') ? word.letter.maskedWord : '', [teach]);
      const path = [...module.stepIds];
      const position = path.indexOf(prerequisite) + 1;
      path.splice(position, 0, teach, pick);
      const exampleId = wordChecks.get(example.id) || writtenModels.get(example.id);
      const review = addChoice(example, ':letter-review', maskLetter(example.label, key), [pick, exampleId]);
      path.splice(Math.max(position + 5, path.indexOf(exampleId) + 1), 0, review);
      plans.push({ key, stepIds: path, review });
    }
    if (plans.length) {
      module.letterPlans = plans;
      module.stepIds = plans[0].stepIds;
    }
    module.available = module.enabled && module.stepIds.length > 0;
    module.stepCount = module.stepIds.length;
    const versionedIds = new Set(plans.length ? plans.flatMap(plan => plan.stepIds) : module.stepIds);
    module.contentVersion = selfLearningHash({ ...module, steps: [...versionedIds].map(id => stepVersions.get(id)) });
    modules.push(module);
  }
  if (topicMap.has('home')) addGap('action-recording-unavailable', { moduleId: 'home', label: 'افتح الباب', detail: 'No current standalone action recording is supplied; no command comprehension step is claimed.' });
  // Prepend a separate unit so that active topic sessions keep their version.
  if (globallyEnabled && globalImage && globalAudio && home?.enabled) {
    const foundation = buildBaaFoundation({
      words, letter:letterByKey.get('ب'), hash:selfLearningHash,
      withSentences: !sourceFailed('sentence-builder') && sentencePatch.enabled !== false &&
        sentencePatch.audioEnabled !== false && sentencePatch.imageEnabled !== false &&
        sentenceConfig.enabled !== false && sentenceConfig.learning?.enabled !== false,
    });
    if (foundation) { modules.unshift(foundation.module); steps.push(...foundation.steps); }
    else addGap('foundation-baa-media-unavailable', { moduleId:'foundation-baa' });
  }
  const assets = { words, letters, sentences: sentenceAssets };
  const sources = list(bundle.sources).map(source => ({ ...source }));
  // Preserve the first occurrence and its exact shape without serializing every
  // pair of gaps again on each answer/Next request.
  const seenGaps = new Set();
  const uniqueGaps = gaps.filter(gap => {
    const key = JSON.stringify(gap);
    if (seenGaps.has(key)) return false;
    seenGaps.add(key);
    return true;
  });
  return { schemaVersion: SELF_LEARNING_SCHEMA, version: selfLearningHash({ modules, steps }), modules, steps, assets, gaps: uniqueGaps, sources, summary: { modules: modules.filter(module => module.available).length, steps: modules.reduce((sum, module) => sum + module.stepCount, 0), readyWords: words.filter(word => word.ready).length, words: words.length, sentences: sentenceAssets.filter(sentence => sentence.ready).length, gaps: uniqueGaps.length } };
}
