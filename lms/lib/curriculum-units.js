import { greetingsCatalogTitle } from './greetings-repeat-title.mjs';

// The catalog is a directory. It never reads or writes student results.
// The stored key stays "sessions". Its entries describe the four parts of one lesson.
export const partTitles = ['أستمع وأفهم', 'أتحدّث وأتفاعل', 'أميّز الحرف وأقرأ', 'أكتب وأطبّق'];
const partOrdinals = ['الأوّل', 'الثاني', 'الثالث', 'الرابع'];

// Standardize presentation and search without rewriting IDs or link destinations.
export function displayDigits(value) {
  if (typeof value !== 'string') return value;
  return value.replace(/[\u0660-\u0669\u06f0-\u06f9]/g, digit =>
    String(digit.charCodeAt(0) - (digit.charCodeAt(0) < 0x06f0 ? 0x0660 : 0x06f0)));
}

export function normalizeTerm(value) {
  return displayDigits(String(value ?? '')).normalize('NFKD')
    .replace(/[\u0640\u064B-\u065F\u0670]/g, '')
    .replace(/ى/g, 'ي')
    .replace(/[^\p{Letter}\p{Number}]+/gu, ' ').trim().toLowerCase();
}

const ordinals = [
  'الأول','الثاني','الثالث','الرابع','الخامس','السادس','السابع','الثامن','التاسع','العاشر',
  'الحادي عشر','الثاني عشر','الثالث عشر','الرابع عشر','الخامس عشر','السادس عشر',
  'السابع عشر','الثامن عشر','التاسع عشر','العشرون','الحادي والعشرون','الثاني والعشرون',
  'الثالث والعشرون','الرابع والعشرون','الخامس والعشرون','السادس والعشرون',
  'السابع والعشرون','الثامن والعشرون',
].map(normalizeTerm);

export function sessionLabel(session, index) {
  return partOrdinals[session.number == null ? index : session.number - 1];
}

function validUnit(unit) {
  const safePath = path => typeof path === 'string' &&
    /^[\w-][\w/-]*(?:\.(?:pdf|html)(?:\?lesson=\d+)?)?$/.test(path);
  return Number.isInteger(unit?.unit_no) && unit.unit_no >= 1 && unit.unit_no <= 9 &&
    Array.isArray(unit.lessons) && unit.lessons.length > 0 && unit.lessons.every(l =>
      Number.isInteger(l?.id) && safePath(l.path) && safePath(l.sheet) &&
      Array.isArray(l.sessions) && l.sessions.length === partTitles.length && l.sessions.every((s, index) =>
        (s?.number == null || s.number === index + 1) &&
        normalizeTerm(s?.title) === normalizeTerm(partTitles[index]) &&
        Array.isArray(s.items) && s.items.length && s.items.every(a =>
          typeof a?.title === 'string' && (a.hash === null || (typeof a.hash === 'string' && /^#[a-z0-9/-]+$/i.test(a.hash))))));
}

// Build every destination from the academy unit number. The source row may
// contain older publishing metadata. It must never choose the visitor's origin.
export function readCatalog(rows) {
  return (rows || []).filter(validUnit).map(({unit_no, title, cover_webp, lessons}) => {
    const url = '/learn/units/' + unit_no + '/';
    return {
      id: unit_no, title: displayDigits(title), url, cover: 'data:image/webp;base64,' + cover_webp,
      lessons: lessons.map(l => ({
        id: l.id, letter: l.letter, title: displayDigits(l.title), letterName: displayDigits(l.letterName),
        url: url + l.path, paper: url + l.sheet,
        sessions: l.sessions.map((part, index) => ({
          number: index + 1, title: partTitles[index],
          items: part.items.map(({title, number, hash}) => ({
            title: displayDigits(greetingsCatalogTitle(unit_no, l, index, hash, title)),
            hash, number: displayDigits(number),
          })),
        })),
      })),
    };
  });
}

// A single letter searches the target letter, not every word containing it.
export function searchCatalog(units, query) {
  const q = normalizeTerm(query);
  if (!q) return units;
  const ordinal = ordinals.indexOf(q.replace(/^(?:الدرس|درس) /, '')) + 1;
  const byNumber = q.match(/^(?:(?:درس|الدرس) )?(\d+)$/);
  const partQuery = q.match(/^(?:الجزء|جزء) (.+)$/)?.[1];
  const byLetter = q.replace(/^حرف /, '').replace(/^ال(?=.{2})/, '');
  const matches = text => normalizeTerm(text).includes(q);
  return units.map(unit => {
    const lessons = unit.lessons.flatMap(l => {
      if (byNumber || ordinal) return l.id === (ordinal || Number(byNumber[1])) ? [l] : [];
      const letter = normalizeTerm(l.letterName).split(' ')[0].replace(/^ال/, '');
      if (q.length === 1) return normalizeTerm(l.letter) === q ? [l] : [];
      if (byLetter === letter || matches(unit.title) || matches(l.title)) return [l];
      const results = l.sessions.flatMap((part, index) => {
        const showPart = matches(part.title) || partQuery === String(index + 1) ||
          partQuery === normalizeTerm(sessionLabel(part, index));
        return part.items.filter(a => showPart || matches(a.title))
          .map(item => ({...item, session:index}));
      });
      return results.length ? [{...l, results}] : [];
    });
    return {...unit, lessons};
  }).filter(u => u.lessons.length);
}
