// The catalog is a directory. It never reads or writes student results.
export const sessionNames = ['الأولى', 'الثانية', 'الثالثة', 'الرابعة'];

export function normalizeTerm(value) {
  return String(value ?? '').normalize('NFKD')
    .replace(/[\u0640\u064B-\u065F\u0670]/g, '')
    .replace(/ى/g, 'ي')
    .replace(/[٠-٩]/g, n => String(n.charCodeAt(0) - 1632))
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
  return session.number ?? sessionNames[index] ?? (index + 1);
}

function validUnit(unit) {
  const safePath = path => typeof path === 'string' &&
    /^[\w-][\w/-]*(?:\.(?:pdf|html)(?:\?lesson=\d+)?)?$/.test(path);
  return /^https:\/\/[a-z0-9-]+\.glossyhill18\.chatgpt\.site\/$/.test(unit.site_url) &&
    Array.isArray(unit.lessons) && unit.lessons.length > 0 && unit.lessons.every(l =>
      Number.isInteger(l.id) && safePath(l.path) && safePath(l.sheet) &&
      Array.isArray(l.sessions) && l.sessions.length >= 1 && l.sessions.length <= 4 && l.sessions.every(s =>
        (s.number == null || (Number.isInteger(s.number) && s.number >= 1 && s.number <= 80)) &&
        Array.isArray(s.items) && s.items.length && s.items.every(a =>
          typeof a.title === 'string' && (a.hash === null || /^#[a-z0-9/-]+$/i.test(a.hash)))));
}

export function readCatalog(rows) {
  return (rows || []).filter(validUnit).map(({unit_no, title, site_url, restricted, cover_webp, lessons}) => ({
    id: unit_no, title, url: site_url, restricted, cover: 'data:image/webp;base64,' + cover_webp,
    lessons: lessons.map(l => ({...l, url: site_url + l.path, paper: site_url + l.sheet})),
  }));
}

// A single letter searches the target letter, not every word containing it.
export function searchCatalog(units, query) {
  const q = normalizeTerm(query);
  if (!q) return units;
  const ordinal = ordinals.indexOf(q.replace(/^(?:الدرس|درس) /, '')) + 1;
  const byNumber = q.match(/^(?:(?:درس|الدرس) )?(\d+)$/);
  const byLetter = q.replace(/^حرف /, '').replace(/^ال(?=.{2})/, '');
  const matches = text => normalizeTerm(text).includes(q);
  return units.map(unit => {
    const lessons = unit.lessons.flatMap(l => {
      if (byNumber || ordinal) return l.id === (ordinal || Number(byNumber[1])) ? [l] : [];
      const letter = normalizeTerm(l.letterName).split(' ')[0].replace(/^ال/, '');
      if (q.length === 1) return normalizeTerm(l.letter) === q ? [l] : [];
      if (byLetter === letter || matches(unit.title) || matches(l.title)) return [l];
      const results = l.sessions.flatMap((session, index) =>
        session.items.filter(a => matches(session.title) || matches(a.title))
          .map(item => ({...item, session:index})));
      return results.length ? [{...l, results}] : [];
    });
    return {...unit, lessons};
  }).filter(u => u.lessons.length);
}
