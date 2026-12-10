// Journey-only presentation. Native media, teacher replacements and source IDs
// remain authoritative; no approximate word/qualifier matching is introduced.
const REALISTIC_HOME_IMAGES = Object.freeze({
  بيت: '/learning-journey/realistic-20261210/house.webp',
  سجادة: '/learning-journey/realistic-20261210/rug.webp',
  درج: '/learning-journey/realistic-20261210/stairs.webp',
});

export const isLegacyJourneyPicture = url => /^\/picture-quest\/(?:curriculum-v1|home-learning-v2)\/[^?#]+\.svg(?:[?#].*)?$/.test(String(url || ''));

export function selfLearningWordPicture(candidates, wordKey) {
  const original = candidates.find(source => source.imageUrl);
  // A teacher-uploaded or other current raster picture keeps its priority.
  if (!original || !isLegacyJourneyPicture(original.imageUrl)) return original;
  const shared = candidates.find(source => source.ref?.app === 'letter-catcher' && source.imageUrl && !isLegacyJourneyPicture(source.imageUrl));
  if (shared) return shared;
  const replacement = REALISTIC_HOME_IMAGES[wordKey];
  return replacement ? { ...original, imageUrl: replacement, ref: { ...original.ref, imageVariant: 'journey-realistic-20261210' } } : original;
}

export function selfLearningSentencePicture(lesson, target, wordKey) {
  // Only a simple demonstrative names the same object alone. Ownership/actions
  // need their own meaningful scene; a teacher's custom illustration also wins.
  const words = Array.isArray(lesson.words) ? lesson.words : [];
  const simple = words.length === 2 && ['هذا', 'هذه'].includes(wordKey(words[0])) && wordKey(words[1]) === target?.key;
  return simple && target?.imageUrl && !isLegacyJourneyPicture(target.imageUrl) && isLegacyJourneyPicture(lesson.image_url)
    ? target.imageUrl : lesson.image_url;
}
