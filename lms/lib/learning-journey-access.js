import { getRole, isAdmin, isStaff, isSuspended } from './auth-role';
import { resolveActiveIdentity } from './active-child';

export const JOURNEY_PREFIX = 'learning-journey:v1:';
export const journeyUuid = value => typeof value === 'string' && /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(value);
export const journeyError = (message, status = 400) => Object.assign(new Error(message), { status });
export const journeyStateKey = identity => `${JOURNEY_PREFIX}${identity.preview ? 'preview' : 'state'}:${identity.id}`;
export const journeyGrantKey = id => `${JOURNEY_PREFIX}grant:${id}`;

export function requireJourneyUser(user, adminOnly = false) {
  if (!user || !journeyUuid(user.id) || isSuspended(user) || !(getRole(user) === 'student' || isStaff(user))) throw journeyError('سجّل الدخول بحساب نشط أولًا.', 401);
  if (adminOnly && !isAdmin(user)) throw journeyError('هذه الإعدادات للمدير فقط.', 403);
  return user;
}

export async function readJourneyRow(admin, key) {
  const { data, error } = await admin.from('game_settings').select('game_id,settings,updated_at').eq('game_id', key).maybeSingle();
  if (error) throw journeyError('تعذّر قراءة الرحلة الآن. أعد المحاولة.', 503);
  return data;
}

export function hasJourneyGrant(user, studentId, row) {
  return isAdmin(user) || (isStaff(user) && row?.settings?.studentId === studentId && Array.isArray(row.settings.teacherIds) && row.settings.teacherIds.includes(user.id));
}

function checkedLearnerIdentity(id, learner, child) {
  if (!learner || learner.id !== id || isSuspended(learner) || getRole(learner) !== 'student') throw journeyError('هذا الحساب غير متاح للرحلة.', 404);
  if (child?.is_active === false) throw journeyError('هذا الحساب غير متاح للرحلة.', 403);
  return { id, name: child?.full_name || learner.user_metadata?.full_name || learner.user_metadata?.name || 'متعلم', role: 'student', preview: false, grade: child?.grade ?? null };
}

async function learnerIdentity(admin, id) {
  const [auth, result] = await Promise.all([
    admin.auth.admin.getUserById(id),
    admin.from('students').select('id,full_name,is_active,grade,age').eq('id', id).maybeSingle(),
  ]);
  if (auth.error) throw journeyError('هذا الحساب غير متاح للرحلة.', 404);
  if (result.error) throw journeyError('تعذّر التحقق من حساب المتعلم.', 503);
  return checkedLearnerIdentity(id, auth.data?.user, result.data);
}

/** Authenticated actor and effective learner are distinct. Never infer grants from names/email. */
export async function resolveJourneyAccess(user, admin, req, { studentId, review = false, cookieChild = null } = {}) {
  requireJourneyUser(user);
  if (studentId) {
    if (!isStaff(user)) throw journeyError('لا يمكنك فتح رحلة حساب آخر.', 403);
    if (!journeyUuid(studentId)) throw journeyError('معرّف المتعلم غير صالح.');
    if (studentId === user.id) return { id: user.id, name: user.user_metadata?.full_name || user.user_metadata?.name || 'معاينة المعلم', role: getRole(user), preview: true, grade: null };
    const grant = isAdmin(user) ? null : await readJourneyRow(admin, journeyGrantKey(studentId));
    if (!hasJourneyGrant(user, studentId, grant)) throw journeyError('لم يُمنح حسابك متابعة هذا المتعلم.', 403);
    return learnerIdentity(admin, studentId);
  }
  if (review && !isStaff(user)) throw journeyError('مراجعة الأداء للمعلم المأذون فقط.', 403);
  if (isStaff(user)) return { id: user.id, name: user.user_metadata?.full_name || user.user_metadata?.name || 'معاينة المعلم', role: getRole(user), preview: true, grade: null };
  let requested = cookieChild;
  try { requested = new URL(req.url).searchParams.get('child') || cookieChild; } catch {}
  if (requested && requested !== 'self' && !journeyUuid(requested)) throw journeyError('اختر حساب المتعلم مجددًا.', 403);
  const selected = await resolveActiveIdentity(user, admin, req, { includeVerification: true });
  // The shared helper intentionally falls back for old routes. A journey write
  // must instead fail closed, avoiding a foreign/stale child's write to the parent.
  if (requested && requested !== 'self' && selected.effectiveUserId !== requested) throw journeyError('تغيّر حساب المتعلم. اختره مجددًا.', 403);
  if (selected.effectiveUserId !== user.id) return checkedLearnerIdentity(selected.effectiveUserId, selected.verifiedUser, selected.viewingChild);
  return { id: user.id, name: user.user_metadata?.full_name || user.user_metadata?.name || 'متعلم', role: 'student', preview: false, grade: null };
}
