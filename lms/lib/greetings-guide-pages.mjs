// The staff guide is served either in the page or in meet.js. Only update
// its two workbook references when the complete old mapping is present.
const pages = "['1 إلى 3','3 و4','5 إلى 7','8 إلى 10'][j]";
const references = "['1 إلى 3 · الأنشطة من 1 إلى 6','4 · الأنشطة من 7 إلى 9','5 إلى 7','8 إلى 10'][j]";
const listening = "['أستمع وأفهم','";
const speaking = "['أتحدّث وأتفاعل','";

export function withGuidePages(source) {
  const start = source.indexOf('function meetGuide(){');
  if (start === -1) return source;
  const end = source.indexOf(pages, start);
  if (end === -1) return source;
  const guide = source.slice(start, end);
  if (!guide.includes(listening) || !guide.includes(speaking) ||
      !guide.includes("modal('دليل المعلّم',") || guide.includes('</script>')) return source;
  const updated = guide
    .replace(listening, listening + '<strong>تُمهّد الأنشطة من 3 إلى 6 في الصفحتين 2 و3 للمحادثة.</strong> ')
    .replace(speaking, speaking + '<strong>ابدأ بالنشاط 7 «لِمَنِ السُّؤَالُ؟» في الصفحة 4 من الكرّاسة.</strong> ');
  return source.slice(0, start) + updated + references + source.slice(end + pages.length);
}
