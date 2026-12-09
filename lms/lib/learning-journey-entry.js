import { LC_CATEGORIES, normalizeLcCategory } from './letter-catcher-categories';

function target(search, key) {
  const values = new URLSearchParams(search).getAll(key);
  if (!values.length) return null;
  const value = values.length === 1 ? values[0].trim() : '';
  return { value: value.length <= 160 && !/[\u0000-\u001f\u007f]/.test(value) ? value : '' };
}
export function questJourneyEntry(search, topics, staff = false) {
  const request = target(search, 'topic');
  if (!request) return null;
  const topic = (topics || []).find(topic => topic.id === request.value && topic.enabled !== false);
  if (!topic) return { status: 'missing', message: 'هذا العالم غير متاح الآن. اختر عالماً من القائمة.' };
  if (!staff && topic.unlocked !== true) return { status: 'locked', message: 'هذا العالم لم يُفتح بعد. تابع العالم المتاح لك في المسار.' };
  return { status: 'ready', topicId: topic.id };
}
export function letterJourneyEntry(search, categories, unlockedCategories, staff = false) {
  const request = target(search, 'category');
  if (!request) return null;
  const name = LC_CATEGORIES.find(category => category.key === request.value)?.name || normalizeLcCategory(request.value);
  const category = (categories || []).find(category => normalizeLcCategory(category) === name);
  if (!category || category === '__all__') return { status: 'missing', message: 'هذا الموضوع غير متاح الآن. اختر عالماً من القائمة.' };
  if (!staff && !(unlockedCategories || []).some(item => normalizeLcCategory(item) === category)) return { status: 'locked', message: 'هذا العالم لم يُفتح بعد. تابع العالم المتاح لك في المسار.' };
  return { status: 'ready', category };
}
// Consume only the entry request. Keep the journey return context, hash and
// Next.js history state intact; refresh/back must not launch a second round.
export function consumeJourneyEntry(win, key) {
  const params = new URLSearchParams(win.location.search);
  params.delete(key);
  const query = params.toString();
  win.history.replaceState(win.history.state, '', win.location.pathname + (query ? '?' + query : '') + win.location.hash);
}
