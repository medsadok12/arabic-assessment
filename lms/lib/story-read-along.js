import { htmlToText } from './html-text.js';

/* Display indexes belong to the original text, never the recognizer's spelling.
   Offsets are UTF-16 offsets, matching DOM text nodes and Range APIs. */
export function normalizeReadAlongWord(value) {
  return String(value ?? '')
    .normalize('NFKC')
    .replace(/[\u0610-\u061a\u064b-\u065f\u0670\u06d6-\u06ed\u0640]/gu, '')
    .replace(/[أإآٱ]/gu, 'ا')
    .replace(/ى/gu, 'ي')
    .replace(/[\u0660-\u0669]/gu, digit => String(digit.charCodeAt(0) - 0x660))
    .replace(/[\u06f0-\u06f9]/gu, digit => String(digit.charCodeAt(0) - 0x6f0))
    .replace(/[^\p{L}\p{N}]/gu, '')
    .toLowerCase();
}

export function readAlongWords(plainText) {
  const text = String(plainText ?? '');
  const words = [];
  for (const match of text.matchAll(/\S+/gu)) {
    if (!normalizeReadAlongWord(match[0])) continue;
    words.push({ index: words.length, text: match[0], start: match.index, end: match.index + match[0].length });
  }
  return words;
}

function recognizedWords(transcription) {
  if (!Array.isArray(transcription?.phrases)) return null;
  const result = [];
  let previousStart = -1;
  for (const phrase of transcription.phrases) {
    if (!Array.isArray(phrase?.words)) return null;
    for (const word of phrase.words) {
      const normalized = normalizeReadAlongWord(word?.text);
      if (!normalized) continue;
      const start = word?.offsetMilliseconds;
      const duration = word?.durationMilliseconds;
      if (typeof start !== 'number' || typeof duration !== 'number'
        || !Number.isFinite(start) || !Number.isFinite(duration) || !Number.isFinite(start + duration)
        || start < 0 || duration < 0 || start < previousStart) return null;
      previousStart = start;
      result.push({ normalized, start: start / 1000, end: (start + duration) / 1000 });
    }
  }
  return result;
}

/** Align real Azure word boundaries to the original page. No duration estimates.
 * A recognizer may split one written word (e.g. وَعائِلَتي → و / عائلتي):
 * that word uses the observed first start and last end. If Azure merges several
 * written words, there is no evidence of their individual boundaries: those
 * words are omitted rather than assigning fabricated times to them.
 * Poorly matching/malformed recognition disables highlighting for this page.
 */
export function alignReadAlongWords(html, transcription) {
  let expected;
  try { expected = readAlongWords(htmlToText(html)); } catch { return []; }
  const recognized = recognizedWords(transcription);
  if (!expected.length || !recognized?.length || expected.length > 1200 || recognized.length > 2400) return [];
  const a = expected.map(word => normalizeReadAlongWord(word.text));
  const b = recognized.map(word => word.normalized);
  const columns = b.length + 1;
  const size = (a.length + 1) * columns;
  const cost = new Uint32Array(size);
  const move = new Uint8Array(size);
  for (let i = 1; i <= a.length; i++) { cost[i * columns] = i * 100; move[i * columns] = 1; }
  for (let j = 1; j <= b.length; j++) { cost[j] = j * 100; move[j] = 2; }
  for (let i = 1; i <= a.length; i++) {
    for (let j = 1; j <= b.length; j++) {
      const at = i * columns + j;
      let best = cost[(i - 1) * columns + j] + 100;
      let step = 1; // omitted written word
      const extra = cost[at - 1] + 100;
      if (extra < best) { best = extra; step = 2; } // extra spoken word
      const substitution = cost[(i - 1) * columns + j - 1] + 150;
      if (substitution < best) { best = substitution; step = 3; }
      let joined = '';
      for (let count = 1; count <= Math.min(3, j); count++) {
        joined = b[j - count] + joined;
        if (joined !== a[i - 1]) continue;
        const matched = cost[(i - 1) * columns + j - count] + (count - 1) * 5;
        if (matched <= best) { best = matched; step = count + 3; }
      }
      cost[at] = best;
      move[at] = step;
    }
  }
  const timings = [];
  let i = a.length, j = b.length;
  while (i > 0 || j > 0) {
    const step = move[i * columns + j];
    if (step >= 4) {
      const count = step - 3;
      timings.push({ index: i - 1, start: recognized[j - count].start,
        end: Math.max(...recognized.slice(j - count, j).map(word => word.end)) });
      i--; j -= count;
    } else if (step === 1) i--;
    else if (step === 2) j--;
    else if (step === 3) { i--; j--; }
    else return [];
  }
  if (timings.length / expected.length < 0.8) return [];
  return timings.reverse();
}

/** Keep a word highlighted through a normal pause until the next word starts.
 * Do not hold it over an unmatched written word or trailing silence. */
export function readAlongActiveWord(timings, currentTime) {
  if (!Array.isArray(timings) || !timings.length || !Number.isFinite(currentTime) || currentTime < 0) return -1;
  for (let i = 0; i < timings.length; i++) {
    const word = timings[i], previous = timings[i - 1];
    if (!Number.isInteger(word?.index) || word.index < 0
      || !Number.isFinite(word?.start) || !Number.isFinite(word?.end)
      || word.start < 0 || word.end < word.start
      || (previous && (word.start < previous.start || word.index <= previous.index))) return -1;
  }
  let low = 0, high = timings.length - 1, active = -1;
  while (low <= high) {
    const middle = (low + high) >>> 1;
    if (timings[middle].start <= currentTime) { active = middle; low = middle + 1; }
    else high = middle - 1;
  }
  if (active < 0) return -1;
  const word = timings[active], next = timings[active + 1];
  if ((!next || next.index !== word.index + 1) && currentTime > word.end + 0.18) return -1;
  return word.index;
}
