// One label for the Academy directory, the lesson menu and the exercise.
// Only adapt the known title in this private release. Leave later titles alone.
const previous = 'أَقْرَأُ الْحِوَارَ وَأُرَدِّدُ';
const revised = 'أَسْتَمِعُ وَأُشِيرُ وَأُرَدِّدُ';

export const talkTitle = 'أَتَحَدَّثُ مَعَ سَامِي وَمَرْيَمَ';

export function greetingsCatalogTitle(unit, lesson, partIndex, hash, title) {
  if (unit !== 1 || lesson.id !== 1 || lesson.path !== 'greetings/') return title;
  if (partIndex === 1 && hash === '#p2-t6' &&
      title.replace(/[\u0640\u064B-\u065F\u0670]/g, '') === 'أتحدث مع الحاسوب') return talkTitle;
  return partIndex === 0 && hash === '#p1-t3' && title === previous ? revised : title;
}

export function withRepeatTitle(source) {
  return source
    .replace("<h1>" + previous + "</h1>", "<h1>" + revised + "</h1>")
    .replace("stage(0,'" + previous + "','story',null)", "stage(0,'" + revised + "','story',null)");
}
