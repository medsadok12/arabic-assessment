// The original valid()/wrong() calls keep the first result in scores.
// A new checked selection replaces only the retry. The existing lesson
// session clears meRecords and scores together. No durable storage.
const record = String.raw`
function recordBaaWords(correct) {
  if (current.comparison || current.phase !== 2 || current.kind !== 'multi' || current.cue !== 'multi') return;
  const selection = $$('[data-a=toggleB]').map(el => el.getAttribute('aria-pressed') === 'true' ? '1' : '0').join('');
  if (data.checkedBaaWords === selection) return;
  data.checkedBaaWords = selection;
  if (scores.has(pos)) meRecords.set('baaWordsRetry/' + pos, correct);
}
`;

const report = String.raw`
function baaWordsReport() {
  const index = steps.findIndex(s => s.phase === 2 && s.kind === 'multi' && s.cue === 'multi');
  const first = scores.get(index);
  const retry = meRecords.get('baaWordsRetry/' + index);
  const value = (ok, empty) => ok === undefined ? empty : (ok ? '1 من 1' : '0 من 1');
  return '<div data-baa-words dir="rtl" style="flex:2 1 290px;min-width:0">' +
    '<table style="width:100%;table-layout:fixed;border-collapse:collapse;text-align:center;font-size:inherit;color:inherit">' +
    '<caption style="text-align:right;font-weight:750;margin-bottom:.25em">كلمات فيها باء (1)</caption>' +
    '<thead><tr><th scope="col">المحاولة الأولى</th><th scope="col">نتيجة الإعادة</th></tr></thead>' +
    '<tbody><tr><td><b>' + value(first,'لم يُجرَ بعد') + '</b></td>' +
    '<td style="background:#e2f6f0;border-radius:8px"><b style="color:#126457">' +
    value(retry,'لا إعادة بعد') + '</b></td></tr></tbody></table></div>';
}
`;

// Only the teacher scripts have these guide markers. Both the individual
// scripts and the embedded release pass through the same transformation.
export function withBaaWords(source) {
  const hit = 'function hit(el,k,a){';
  const grade = "if(good){$$('[data-a=toggleB][aria-pressed=true]')";
  if (source.includes('function guide(){meetGuide()}') && source.includes(hit) &&
      source.includes(grade) && !source.includes('function recordBaaWords(')) {
    source = source.replace(hit, () => record + hit)
      .replace(grade, () => 'recordBaaWords(good);\n  ' + grade);
  }
  const guide = 'function meetGuide(){';
  const after = '...repairMeasures(),';
  const row = 'measures.map(([what,res,limit])=>';
  const note = 'في «أصحّح اللون» نسجّل اختيار الباء من أوّل لمسة.';
  if (source.includes(guide) && source.includes(after) && source.includes(row) &&
      !source.includes('function baaWordsReport(')) {
    source = source.replace(guide, () => report + guide)
      .replace(after, after + "['كلمات فيها باء'],")
      .replace(row, row + "what==='كلمات فيها باء'?baaWordsReport():")
      .replace(note, note + ' في «كلمات فيها باء» تُحسب المجموعة سؤالًا واحدًا. نعرض أوّل تحقّق وآخر إعادة كلًّا على حدة.');
  }
  return source;
}
