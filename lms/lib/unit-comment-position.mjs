// Keep this function standalone: each HTML response receives just its own catalogue row.
export function resolveCommentPosition(entry, kind, hash = '', observedStep) {
  const { unit, lesson, title, parts, steps } = entry;
  const base = { unit, lesson, kind, part: 0, exercise: 0, step: 0, title };
  if (kind === 'paper') {
    const page = /^#[1-4]$/.test(hash) ? Number(hash.slice(1)) : 1;
    return { ...base, step: page, label: 'ورقة الكتابة · الصفحة ' + page };
  }
  if (kind === 'practice') {
    // Unit 1 keeps the current step in its view, even when its initial query still
    // points to a different step. Units 2-4 and 5-9 use different hash formats.
    const step = unit === 1 ? observedStep :
      unit <= 4 ? Number(/^#(\d+)(?:\/|$)/.exec(hash)?.[1] || 1) :
      Number(new RegExp('^#' + lesson + '/s1/t([0-9]+)(?:/|$)').exec(hash)?.[1] || 1);
    const n = Number.isInteger(step) && step > 0 && step <= steps ? step : lesson > 13 ? 1 : 0;
    return { ...base, step: n, label: n ? 'الخطوة ' + n : 'حصيلة التطبيق',
      title: n ? 'أجرّب ما تعلّمت' : title };
  }
  if (kind !== 'lesson') return null;
  let key = hash.split('/').slice(0, 3).join('/');
  if (entry.aliases && Object.hasOwn(entry.aliases, key)) key = entry.aliases[key];
  if (lesson >= 8 && lesson <= 12) {
    key = key.replace('/p', '/s');
    if (/^#\d+\/s[1-4]$/.test(key)) key += '/t1';
  }
  for (let p = 0; p < parts.length; p++) {
    // Never infer the visible number from tN; the writing activities of lesson 13
    // in particular are displayed out of source order.
    const i = parts[p].findIndex(row => row[0] === key);
    if (i !== -1) return { ...base, kind: 'exercise', part: p + 1, exercise: i + 1,
      label: 'التدريب ' + (i + 1), title: parts[p][i][1] };
  }
  const part = Number(/^#p([1-4])$/.exec(key)?.[1]);
  if (unit === 1 && part) return { ...base, kind: 'exercise', part, exercise: 1, label: 'التدريب 1', title: parts[part-1][0][1] };
  return { ...base, label: 'صفحة الدرس' };
}

export function commentUrl(entry, target) {
  const {unit,lesson} = entry;
  const base = '/learn/units/' + unit + '/';
  if (target.kind === 'paper') return base + 'lesson' + lesson + '/' + ({5:'dal',6:'taa',7:'kaf'})[lesson] + '-paper.html#' + (target.step || 1);
  if (target.kind === 'practice') {
    const step = target.step || (lesson <= 13 ? entry.steps + 1 : 0);
    if (unit === 1) return base + 'try.html?lesson=' + lesson + (step ? '&step=' + step : '');
    return base + 'lesson' + lesson + '/try.html' + (step ? unit <= 4 ? '#' + step : '#' + lesson + '/s1/t' + step : '');
  }
  const start = base + entry.path;
  if (target.kind === 'exercise') return start + entry.parts[target.part-1][target.exercise-1][0];
  return start;
}

export function commentPageFor(name, query, entries) {
  const practice = name.endsWith('/try.html');
  const paper = name.endsWith('-paper.html');
  const entry = entries.find(({unit,lesson,path}) => {
    if (unit === 1 && (name === '1/try.html' || name === '1/lesson.html')) {
      const requested = query.get('lesson');
      const active = practice ? ([1,2,3,4].includes(Number(requested)) ? Number(requested) : 1)
        : requested === '4' ? 4 : 3;
      return active === lesson;
    }
    if (practice) return unit > 1 && name === unit + '/lesson' + lesson + '/try.html';
    if (paper) return unit === 2 && name === '2/lesson' + lesson + '/' + ({5:'dal',6:'taa',7:'kaf'})[lesson] + '-paper.html';
    return unit + '/' + path === name;
  });
  if (!entry) return null;
  return { entry, kind: practice ? 'practice' : paper ? 'paper' : 'lesson' };
}
