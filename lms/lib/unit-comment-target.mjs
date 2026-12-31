import { commentLessons } from './unit-comment-catalog.mjs';

const keys = ['unit','lesson','kind','part','exercise','step'];
function index(v) {
  if (typeof v === 'string' && /^(0|[1-9]\d{0,2})$/.test(v)) return Number(v);
  return Number.isSafeInteger(v) && v >= 0 ? v : -1;
}

export function validateTarget(value) {
  if (!value || typeof value !== 'object' || Array.isArray(value) ||
      Object.keys(value).length !== keys.length || !keys.every(k => Object.hasOwn(value, k))) return null;
  const [unit,lesson,kind,part,exercise,step] = keys.map(k => k === 'kind' ? value[k] : index(value[k]));
  const entry = commentLessons.find(x => x.unit === unit && x.lesson === lesson);
  if (!entry || Math.min(part, exercise, step) < 0) return null;
  let valid = false;
  if (kind === 'exercise') valid = !!entry.parts[part - 1]?.[exercise - 1] && step === 0;
  if (kind === 'lesson') valid = !(part || exercise || step);
  if (kind === 'paper') valid = unit === 2 && !(part || exercise) && step >= 1 && step <= 4;
  if (kind === 'practice') valid = !(part || exercise) && step <= entry.steps && (step > 0 || lesson <= 13);
  return valid ? {unit, lesson, kind, part, exercise, step} : null;
}
