export const TRACKS = [
  { id: 'language', title: 'لغتي', icon: '💬', description: 'أفهم وأتحدث في مواقف من حياتي' },
  { id: 'reading', title: 'قراءتي', icon: '📖', description: 'أتعرف الحروف وأقرأ خطوة خطوة' },
  { id: 'writing', title: 'كتابتي', icon: '✍️', description: 'أكوّن الكلمات وأعبّر بالكتابة' },
];
export const RATINGS = [
  { id: 'independent', title: 'أنجز باستقلال', color: 'success' },
  { id: 'supported', title: 'أنجز بمساعدة', color: 'help' },
  { id: 'needs-practice', title: 'يحتاج تدريباً', color: 'practice' },
  { id: 'unclear', title: 'الدليل غير كافٍ', color: 'neutral' },
];
export const STATUSES = {
  'not-started': 'لم أبدأ بعد', 'in-progress': 'بدأت هذا الهدف',
  'awaiting-teacher': 'بانتظار ملاحظة المعلم', 'pending-review': 'بانتظار المراجعة',
  'observed-independent': 'أنجزت باستقلال', 'observed-supported': 'أنجزت بمساعدة',
  'needs-practice': 'أحتاج تدريباً', unclear: 'نحتاج فرصة أخرى للملاحظة',
  'content-changed': 'تحدّث محتوى الهدف', completed: 'اكتمل النشاط', deferred: 'أكمل لاحقاً',
};
export const statusLabel = value => STATUSES[value] || 'لم أبدأ بعد';
export function statusTone(value) {
  if (['observed-independent', 'completed', 'independent'].includes(value)) return 'success';
  if (['observed-supported', 'supported'].includes(value)) return 'help';
  if (['pending-review', 'awaiting-teacher', 'in-progress'].includes(value)) return 'waiting';
  return 'neutral';
}
export function journeyDate(value) {
  if (!value || Number.isNaN(new Date(value).getTime())) return '';
  return new Intl.DateTimeFormat('en-GB', { dateStyle: 'short', timeStyle: 'short', timeZone: 'Asia/Qatar', numberingSystem: 'latn' }).format(new Date(value));
}
export const asList = value => Array.isArray(value) ? value : [];
export const textOf = value => typeof value === 'string' ? value : value?.text || value?.title || '';
export function safeSourceHref(value) {
  return typeof value === 'string' && /^\/library(?:\/|\?|$)/.test(value) && !value.includes('\\') && !value.includes('..') ? value : '';
}
