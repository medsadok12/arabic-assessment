// The repair rounds already grade the first tap and gate completion separately.
// Keep the touched grapheme alongside that grade in the teacher's session only.
// Both views call the same formatter, including when no exercise has been opened.
const measures = String.raw`function repairSummary(session) {
  const rounds = session?.rounds ?? [];
  const total = BaaRepair.words.length;
  const answered = rounds.filter(r => r.first !== null).length;
  const correct = rounds.filter(r => r.first === true).length;
  const completed = rounds.filter(r => r.complete).length;
  const line = (key, label, value) =>
    '<span data-repair-field="' + key + '" style="display:flex;align-items:baseline;justify-content:space-between;gap:.25em .75em;flex-wrap:wrap">' +
    '<span>' + label + '</span> <span style="white-space:nowrap;font-weight:800">' + value + '</span></span>';
  return '<span data-repair-summary dir="rtl" style="display:grid;gap:3px;width:100%;font-size:clamp(13px,1.7vw,16px)">' +
    line('first','الصحيح من أوّل لمسة', answered ? correct + ' من ' + answered : 'لم يُجرَ بعد') +
    line('completed','الكلمات المنجزة', completed + ' من ' + total) +
    line('remaining','الكلمات المتبقّية', total - completed) + '</span>';
}

function repairFirstLetter(round) {
  const letter = round.firstLetter;
  if (!letter) return '—';
  const names = {'ب':'الباء','ن':'النون','ت':'التاء','ص':'الصاد','ا':'الألف','ح':'الحاء',
    'ك':'الكاف','ل':'اللام','و':'الواو','م':'الميم','ة':'التاء المربوطة'};
  const name = names[letter[0]];
  return name ? name + ' (' + letter + ')' : letter;
}

function repairMeasures() {
  return [['أصحّح اللون', repairSummary(repairSession), BaaRepair.words.length]];
}`;

const oldMeasures = /function repairMeasures\(\) \{[^{}]*?return \[\['أصحّح اللون · الباء من أوّل لمسة',[^{}]*?\n\}/;
const oldTotals = /const correct = session\.rounds\.filter\(round => round\.first === true\)\.length;\s*ui\('totals'\)\.textContent = [^;]+;/;
const oldCell = /round\.first === null \? '—' :\s*round\.first \? 'الباء' : 'حرف آخر'/;
const choose = 'const correct = select(session.current, index);';
const record = `const round = session.current;
    const firstTouch = round.first === null;
    const correct = select(round, index);
    if (firstTouch && correct !== null) round.firstLetter = round.word.letters[index];`;

// Match the staff-only report before touching any part of the activity.
// The learner version and the shared repair-rounds.js pass through unchanged.
export function withRepairReport(source) {
  if (!source.includes('function mountBaaRepair(') || !source.includes(choose) ||
      !oldMeasures.test(source) || !oldTotals.test(source) || !oldCell.test(source)) return source;
  return source.replace(oldMeasures, () => measures)
    .replace('تتدرّب هذه الكلمات على الباء في أوّل الكلمة ووسطها وآخرها.</p>',
      'يتدرّب الطفل في هذه الكلمات على تمييز الباء في أوّل الكلمة ووسطها وآخرها.</p>')
    .replace(choose, () => record)
    .replace(oldTotals, "ui('totals').innerHTML = repairSummary(session);")
    .replace(oldCell, 'repairFirstLetter(round)')
    .replace('<th scope="col">الكلمة</th><th scope="col">المحاولة الأولى</th>',
      '<th scope="col">الكلمة</th><th scope="col">أوّل حرف لمسه الطفل</th>')
    .replace('يسجّل الدليل أوّل حرف لمسه الطفل في كلّ كلمة.',
      'يبقى أوّل حرف لمسه الطفل ظاهرًا بعد التصحيح. تُحسب الدقّة من الكلمات التي لمسها، وتُعدّ الكلمة منجزة عند لمس الباء.');
}
