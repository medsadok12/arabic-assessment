import { cookies } from 'next/headers';
import { NextResponse } from 'next/server';
import { createClient } from './supabase-server';
import { createAdminClient, fetchAllUsers } from './supabase-admin';
import { getRole, isAdmin, isStaff, isSuspended } from './auth-role';
import { ACTIVE_CHILD_COOKIE } from './active-child';
import { JOURNEY_PREFIX, journeyError, journeyUuid, journeyStateKey, journeyGrantKey, readJourneyRow, requireJourneyUser, resolveJourneyAccess } from './learning-journey-access';
import { freshJourneyState, applyJourneyAction, journeyHash, journeyRequestTrace, journeyGoalProgress, journeyRecommendations, validateJourneyAction } from './learning-journey-state';
import { normalizeJourneyCurriculum } from './learning-journey-curriculum';
import { loadLearningJourneySources } from './learning-journey-sources';
import { buildLearningJourneyCatalog, journeyMediaUrl } from './learning-journey-catalog';
import { readJourneySourceEvidence } from './learning-journey-evidence';

export const JOURNEY_CONFIG_KEY = `${JOURNEY_PREFIX}config`;
export const DEFAULT_JOURNEY_SETTINGS = { enabled: true, title: 'رحلتي التعليمية', description: 'أتعلّم، وأجرّب، ثم أراجع عملي مع معلمي.', soundEnabled: true, motionEnabled: true, imageEnabled: true, mascotEnabled: true };
const NO_STORE = { 'Cache-Control': 'private, no-store, max-age=0' };
export const journeyJson = (body, status = 200) => NextResponse.json(body, { status, headers: NO_STORE });
export const journeyFailure = error => journeyJson({ error: error?.status ? error.message : 'تعذّر إكمال طلب الرحلة. أعد المحاولة.' }, error?.status || 503);
const list = value => Array.isArray(value) ? value : [];
const object = value => value && typeof value === 'object' && !Array.isArray(value);
const cleanText = (value, maximum = 2000) => typeof value === 'string' && value.length <= maximum;

export async function journeyAuth(adminOnly = false) {
  const { data, error } = await createClient().auth.getUser();
  if (error) throw journeyError('انتهت جلسة الدخول؛ سجّل الدخول مجددًا.', 401);
  const user = requireJourneyUser(data?.user, adminOnly);
  return { user, admin: createAdminClient() };
}
export async function journeyBody(req, maximum = 100000) {
  const origin = req.headers.get('origin');
  if (origin && origin !== new URL(req.url).origin) throw journeyError('مصدر الطلب غير مسموح.', 403);
  if (Number(req.headers.get('content-length')) > maximum) throw journeyError('الطلب أكبر من الحد المتاح.', 413);
  const raw = await req.text();
  if (Buffer.byteLength(raw) > maximum) throw journeyError('الطلب أكبر من الحد المتاح.', 413);
  try { const body = JSON.parse(raw); if (!object(body)) throw new Error(); return body; } catch { throw journeyError('بيانات الطلب غير صالحة.'); }
}
async function identityFor(auth, req, options = {}) {
  let cookieChild = null;
  try { cookieChild = cookies().get(ACTIVE_CHILD_COOKIE)?.value || null; } catch {}
  return resolveJourneyAccess(auth.user, auth.admin, req, { cookieChild, ...options });
}

function settingsFor(raw = {}) {
  const out = { ...DEFAULT_JOURNEY_SETTINGS };
  for (const key of ['enabled', 'soundEnabled', 'motionEnabled', 'imageEnabled', 'mascotEnabled']) if (typeof raw[key] === 'boolean') out[key] = raw[key];
  for (const key of ['title', 'description']) if (cleanText(raw[key])) out[key] = raw[key];
  return out;
}

export function validateJourneyConfig(raw) {
  if (!object(raw) || Object.keys(raw).some(key => !['settings', 'worlds', 'goals', 'activities', 'version'].includes(key))) throw journeyError('إعدادات الرحلة غير صالحة.');
  if (raw.settings !== undefined && !object(raw.settings)) throw journeyError('راجع إعدادات العرض.');
  for (const key of ['enabled', 'soundEnabled', 'motionEnabled', 'imageEnabled', 'mascotEnabled']) if (raw.settings?.[key] !== undefined && typeof raw.settings[key] !== 'boolean') throw journeyError('مفاتيح العرض يجب أن تكون تشغيلًا أو إيقافًا.');
  for (const key of ['title', 'description']) if (raw.settings?.[key] !== undefined && !cleanText(raw.settings[key])) throw journeyError('راجع عنوان الرحلة ووصفها.');
  for (const key of ['worlds', 'goals', 'activities']) {
    if (raw[key] !== undefined && (!Array.isArray(raw[key]) || raw[key].length > 600)) throw journeyError('عدد عناصر المنهج غير صالح.');
    const seen = new Set();
    for (const item of list(raw[key])) {
      if (!object(item) || !cleanText(item.id, 300) || !item.id || seen.has(item.id) || ['__proto__', 'constructor', 'prototype'].includes(item.id)) throw journeyError('كل عنصر يحتاج معرّفًا فريدًا صالحًا.');
      seen.add(item.id);
      for (const name of ['enabled', 'imageEnabled', 'audioEnabled']) if (item[name] !== undefined && typeof item[name] !== 'boolean') throw journeyError('راجع مفاتيح تشغيل المحتوى والوسائط.');
      for (const name of ['imageUrl', 'audioUrl']) if (item[name] !== undefined && (typeof item[name] !== 'string' || item[name] && !journeyMediaUrl(item[name]))) throw journeyError('رابط الصورة أو الصوت غير صالح.');
    }
  }
  const curriculum = normalizeJourneyCurriculum(raw);
  const blocked = (curriculum.validationIssues || []).filter(issue => {
    const collection = issue.kind === 'world' ? raw.worlds : raw.goals;
    return !list(collection).some(item => item.id === issue.id && item.enabled === false);
  });
  if (blocked.length) throw journeyError(`راجع ترابط الأهداف قبل الحفظ: ${blocked.slice(0, 3).map(issue => typeof issue === 'string' ? issue : `${issue.id || 'هدف'} (${issue.reason || issue.message || 'غير صالح'})`).join('، ')}`);
  if (curriculum.goals.length > 1000 || curriculum.worlds.length > 100) throw journeyError('عدد عناصر المنهج يتجاوز الحد المتاح.', 413);
  const activities = list(raw.activities).map(item => {
    if (item.id.startsWith('goal:')) return null; // Goal tasks always derive from their single editable goal.
    const out = { id: item.id };
    for (const key of ['title', 'description']) if (item[key] !== undefined) {
      if (!cleanText(item[key])) throw journeyError('راجع نص بطاقة النشاط.'); out[key] = item[key];
    }
    for (const key of ['enabled', 'imageEnabled', 'audioEnabled', 'imageUrl', 'audioUrl']) if (item[key] !== undefined) out[key] = item[key];
    if (item.worldId !== undefined) { if (item.worldId !== null && !curriculum.worlds.some(world => world.id === item.worldId)) throw journeyError('اربط النشاط بعالم معروف.'); out.worldId = item.worldId; }
    if (item.goalIds !== undefined) { if (!Array.isArray(item.goalIds) || item.goalIds.some(id => !curriculum.goals.some(goal => goal.id === id))) throw journeyError('اربط النشاط بأهداف معروفة.'); out.goalIds = [...new Set(item.goalIds)]; }
    return out;
  }).filter(Boolean);
  return { settings: settingsFor(raw.settings), worlds: curriculum.worlds, goals: curriculum.goals, activities };
}

export function composeJourneyCatalog(raw = {}, sources) {
  const curriculum = normalizeJourneyCurriculum(raw);
  const settings = settingsFor(raw.settings);
  const worlds = curriculum.worlds, goals = curriculum.goals;
  const worldEnabled = id => !id || worlds.find(world => world.id === id)?.enabled !== false;
  const activities = [
    ...sources.activities,
    ...goals.map(goal => ({ id: `goal:${goal.id}`, kind: 'goal', goalId: goal.id, goalIds: [goal.id], worldId: goal.worldId,
      title: goal.title, description: goal.teacherAim || goal.description || '', childPrompt: goal.childPrompt, teacherAim: goal.teacherAim,
      modality: goal.check?.mode || goal.modality || 'oral', enabled: goal.enabled !== false,
      learning: goal.learning, check: goal.check, help: goal.help, imageUrl: goal.imageUrl || '', audioUrl: goal.audioUrl || '',
      imageEnabled: goal.imageEnabled !== false, audioEnabled: goal.audioEnabled !== false,
      evidence: { kind: 'teacher-review', limits: 'ملاحظة خاصة بالأداء وطريقة الاستجابة والمساعدة المسجلة؛ ليست نسبة إتقان عامة.', automaticMastery: false } })),
  ].map(base => {
    const patch = base.kind === 'goal' ? {} : list(raw.activities).find(item => item.id === base.id) || {};
    const allow = ['title', 'description', 'enabled', 'imageUrl', 'audioUrl', 'imageEnabled', 'audioEnabled', 'worldId', 'goalIds'];
    const activity = { ...base, ...Object.fromEntries(allow.filter(key => Object.hasOwn(patch, key)).map(key => [key, patch[key]])) };
    activity.enabled = settings.enabled && activity.enabled !== false && worldEnabled(activity.worldId);
    activity.contentVersion = journeyHash({ ...activity, enabled: undefined });
    return activity;
  });
  return { settings, catalog: { worlds, goals: goals.map(goal => ({ ...goal, enabled: settings.enabled && goal.enabled !== false && worldEnabled(goal.worldId) })), activities, sources: sources.sources, summary: { ...sources.summary, goals: goals.length, worlds: worlds.length } } };
}

export async function loadJourneyContext(admin, identity) {
  const [configRow, bundle] = await Promise.all([readJourneyRow(admin, JOURNEY_CONFIG_KEY), loadLearningJourneySources(admin, { grade: identity.grade })]);
  const rawConfig = configRow?.settings || {};
  return { ...composeJourneyCatalog(rawConfig, buildLearningJourneyCatalog(bundle)), bundle, rawConfig, configRow };
}
function publicInstruction(value, staff) {
  if (staff || !value) return value;
  const copy = structuredClone(value);
  if (copy.learning) copy.learning = Object.fromEntries(['prompt', 'steps', 'example'].filter(key => Object.hasOwn(copy.learning, key)).map(key => [key, copy.learning[key]]));
  if (copy.help) copy.help = Object.fromEntries(['enabled', 'prompt', 'steps'].filter(key => Object.hasOwn(copy.help, key)).map(key => [key, copy.help[key]]));
  if (copy.check || copy.kind === 'goal') {
    for (const key of ['targetWord', 'targetKey', 'teacherAim', 'description', 'prerequisiteNotes', 'targetForms', 'criteria', 'answer', 'correctAnswer']) delete copy[key];
    if (copy.check) copy.check = Object.fromEntries(['mode', 'prompt', 'input', 'displayText'].filter(key => Object.hasOwn(copy.check, key)).map(key => [key, copy.check[key]]));
  }
  return copy;
}
export function journeyEnvelope(identity, row, context, staff = false) {
  const internal = row?.settings || freshJourneyState(identity);
  if (internal.learnerId !== identity.id || internal.preview !== identity.preview) throw journeyError('تعارض في هوية سجل الرحلة.', 409);
  const attempts = internal.attempts.map(attempt => {
    const { sourceBaseline, ...item } = attempt;
    return { ...item, snapshot: publicInstruction(item.snapshot, staff) };
  });
  const catalog = { ...context.catalog, goals: context.catalog.goals.map(goal => publicInstruction(goal, staff)), activities: context.catalog.activities.map(activity => publicInstruction(activity, staff)) };
  return { identity: { id: identity.id, name: identity.name, role: identity.role, preview: identity.preview }, settings: context.settings,
    catalog, state: { version: row?.updated_at || null, activeAttempt: attempts.find(attempt => attempt.id === internal.activeAttemptId) || null,
      attempts, observations: internal.observations, goalProgress: journeyGoalProgress(internal, context.catalog.activities), sourceProgress: internal.sourceProgress || {} },
    recommendations: journeyRecommendations(internal, context.catalog) };
}

/** Atomic state and receipt; retries never repeat an observation or erase assistance. */
export async function changeJourneyState(admin, identity, actorId, body, context) {
  const key = journeyStateKey(identity);
  for (let retry = 0; retry < 6; retry++) {
    const row = await readJourneyRow(admin, key);
    const state = row?.settings || freshJourneyState(identity);
    if (state.learnerId !== identity.id || state.preview !== identity.preview) throw journeyError('تعارض في هوية السجل.', 409);
    const receipt = state.receipts.find(item => item.id === body.requestId);
    if (receipt) {
      if (receipt.trace !== journeyRequestTrace(body) || receipt.actorId !== actorId) throw journeyError('تأكيد الطلب يخص إجراءً آخر.', 409);
      return row;
    }
    if (Object.hasOwn(body, 'version') && body.version !== (row?.updated_at || null)) throw journeyError('حُفظ تحديث آخر للرحلة. حدّث الصفحة ثم أعد المحاولة.', 409);
    const { state: next } = applyJourneyAction(state, body, { ...context, actorId });
    const updated_at = new Date(Math.max(Date.now(), (Date.parse(row?.updated_at) || 0) + 1)).toISOString();
    const value = { game_id: key, settings: next, updated_by: actorId, updated_at };
    const result = row ? await admin.from('game_settings').update(value).eq('game_id', key).eq('updated_at', row.updated_at).select('game_id,settings,updated_at').maybeSingle() : await admin.from('game_settings').insert(value).select('game_id,settings,updated_at').single();
    if (result.error?.code === '23505' || !result.error && !result.data) continue;
    if (result.error) throw journeyError('تعذّر حفظ محاولتك. أعد المحاولة بنفس الطلب.', 503);
    // PostgreSQL serializes timestamptz and may rewrite it in a trigger. The
    // next CAS must use the exact persisted version, never the submitted ISO.
    return result.data;
  }
  throw journeyError('توجد عملية حفظ أخرى. أعد المحاولة.', 409);
}

export async function getJourney(req, auth = null, studentId = null) {
  auth ||= await journeyAuth();
  const target = studentId || new URL(req.url).searchParams.get('studentId');
  const identity = await identityFor(auth, req, { studentId: target });
  const [context, row] = await Promise.all([loadJourneyContext(auth.admin, identity), readJourneyRow(auth.admin, journeyStateKey(identity))]);
  return journeyEnvelope(identity, row, context, isStaff(auth.user));
}

export async function postJourney(req) {
  const auth = await journeyAuth(), body = await journeyBody(req);
  validateJourneyAction(body, isStaff(auth.user));
  const identity = await identityFor(auth, req, { studentId: body.action === 'observe' ? body.studentId : null, review: body.action === 'observe' });
  if (body.action === 'observe' && !body.studentId && !identity.preview) throw journeyError('اختر المتعلم الذي تراجعه.');
  const context = await loadJourneyContext(auth.admin, identity);
  const row = await readJourneyRow(auth.admin, journeyStateKey(identity));
  const state = row?.settings || freshJourneyState(identity);
  const original = state.attempts.find(attempt => attempt.id === body.attemptId);
  const activity = context.catalog.activities.find(item => item.id === (body.action === 'start' ? body.activityId : original?.activityId));
  let sourceSnapshot;
  const duplicate = state.receipts.some(receipt => receipt.id === body.requestId);
  if (!duplicate && ['start', 'refresh-source'].includes(body.action) && activity?.kind === 'source') sourceSnapshot = await readJourneySourceEvidence(auth.admin, identity, activity, context.bundle);
  if (body.action === 'start' && !context.settings.enabled) throw journeyError('الرحلة متوقفة الآن.', 409);
  const saved = await changeJourneyState(auth.admin, identity, auth.user.id, body, { activity, sourceSnapshot });
  return journeyEnvelope(identity, saved, context, isStaff(auth.user));
}

async function scanJourneyRows(admin, kind, teacherId) {
  const output = [];
  for (let offset = 0; offset < 20000; offset += 1000) {
    let query = admin.from('game_settings').select('game_id,settings,updated_at').like('game_id', `${JOURNEY_PREFIX}${kind}:%`).order('game_id').range(offset, offset + 999);
    if (teacherId) query = query.contains('settings', { teacherIds: [teacherId] });
    const { data, error } = await query;
    if (error) throw journeyError('تعذّر قراءة قائمة المتابعة.', 503);
    output.push(...(data || [])); if ((data || []).length < 1000) return output;
  }
  throw journeyError('قائمة المتابعة كبيرة؛ أعد المحاولة لاحقًا.', 503);
}
async function nameFor(admin, id) {
  const [{ data: child, error }, auth] = await Promise.all([admin.from('students').select('id,full_name,is_active').eq('id', id).maybeSingle(), admin.auth.admin.getUserById(id)]);
  if (error || auth.error) throw journeyError('تعذّر قراءة اسم المتعلم.', 503);
  if (!auth.data?.user || child?.is_active === false || isSuspended(auth.data.user)) return null;
  return child?.full_name || auth.data.user.user_metadata?.full_name || auth.data.user.user_metadata?.name || 'متعلم';
}
export async function journeySummaries(auth, withGrants = false) {
  if (!isStaff(auth.user)) throw journeyError('المتابعة للمعلم المأذون فقط.', 403);
  const grants = await scanJourneyRows(auth.admin, 'grant', isAdmin(auth.user) ? null : auth.user.id);
  let stateRows;
  if (isAdmin(auth.user)) stateRows = await scanJourneyRows(auth.admin, 'state');
  else stateRows = (await Promise.all(grants.filter(row => row.settings.teacherIds?.includes(auth.user.id) && journeyUuid(row.settings.studentId)).map(row => readJourneyRow(auth.admin, `${JOURNEY_PREFIX}state:${row.settings.studentId}`)))).filter(Boolean);
  const ids = [...new Set([...stateRows.map(row => row.settings.learnerId), ...grants.map(row => row.settings.studentId)].filter(journeyUuid))];
  const students = (await Promise.all(ids.map(async id => {
    const name = await nameFor(auth.admin, id); if (!name) return null;
    const row = stateRows.find(item => item.settings.learnerId === id), state = row?.settings || { attempts: [], observations: [] };
    return { id, name, pendingCount: state.attempts.filter(attempt => ['pending-review', 'awaiting-teacher'].includes(attempt.status)).length,
      attemptsCount: state.attempts.length, observedCount: state.observations.length, updatedAt: row?.updated_at || null };
  }))).filter(Boolean);
  return { students, ...(withGrants ? { grants: grants.map(row => ({ studentId: row.settings.studentId, teacherIds: row.settings.teacherIds || [], version: row.updated_at })) } : {}) };
}

export async function getJourneyReviews(req) {
  const auth = await journeyAuth();
  if (!isStaff(auth.user)) throw journeyError('المتابعة للمعلم المأذون فقط.', 403);
  const studentId = new URL(req.url).searchParams.get('studentId');
  return studentId ? getJourney(req, auth, studentId) : journeySummaries(auth);
}
export async function getJourneyManage(req, auth = null) {
  auth ||= await journeyAuth(true);
  requireJourneyUser(auth.user, true);
  const identity = { id: auth.user.id, role: getRole(auth.user), preview: true, grade: null };
  const [context, summaries, users] = await Promise.all([loadJourneyContext(auth.admin, identity), journeySummaries(auth, true), fetchAllUsers(auth.admin)]);
  const reviewers = users.filter(user => isStaff(user) && !isSuspended(user)).map(user => ({ id: user.id, name: user.user_metadata?.full_name || user.user_metadata?.name || 'معلم', role: getRole(user) }));
  const curriculum = normalizeJourneyCurriculum(context.rawConfig);
  return { version: context.configRow?.updated_at || null, settings: context.settings,
    config: { settings: context.settings, worlds: curriculum.worlds, goals: curriculum.goals, activities: context.catalog.activities.filter(activity => activity.kind === 'source').map(({ id, title, description, worldId, goalIds, imageUrl, audioUrl, imageEnabled, audioEnabled }) => ({ id, enabled: context.rawConfig.activities?.find(item => item.id === id)?.enabled !== false, title, description, worldId, goalIds, imageUrl, audioUrl, imageEnabled, audioEnabled })) },
    catalog: context.catalog, ...summaries, reviewers, validationIssues: curriculum.validationIssues || [] };
}

async function replaceJourneyRow(admin, key, settings, actorId, expectedVersion) {
  const current = await readJourneyRow(admin, key);
  if ((current?.updated_at || null) !== expectedVersion) throw journeyError('حفظ شخص آخر تعديلًا أحدث. حدّث الصفحة قبل الحفظ.', 409);
  const updated_at = new Date(Math.max(Date.now(), (Date.parse(current?.updated_at) || 0) + 1)).toISOString();
  const value = { game_id: key, settings, updated_by: actorId, updated_at };
  const result = current ? await admin.from('game_settings').update(value).eq('game_id', key).eq('updated_at', current.updated_at).select('game_id,settings,updated_at').maybeSingle() : await admin.from('game_settings').insert(value).select('game_id,settings,updated_at').single();
  if (result.error?.code === '23505' || !result.error && !result.data) throw journeyError('تزامن حفظ آخر. حدّث الصفحة قبل الحفظ.', 409);
  if (result.error) throw journeyError('تعذّر حفظ الإعدادات.', 503);
  return result.data;
}
export async function putJourneyManage(req) {
  const auth = await journeyAuth(true), body = await journeyBody(req, 3000000);
  if (body.action === 'save-config') {
    if (!Object.hasOwn(body, 'version')) throw journeyError('حدّث إعدادات الرحلة قبل الحفظ.', 409);
    await replaceJourneyRow(auth.admin, JOURNEY_CONFIG_KEY, validateJourneyConfig(body.config), auth.user.id, body.version);
  } else if (body.action === 'grant') {
    if (!journeyUuid(body.studentId) || !Array.isArray(body.teacherIds) || body.teacherIds.length > 30 || body.teacherIds.some(id => !journeyUuid(id))) throw journeyError('اختر متعلمًا ومعلمين بمعرّفات صحيحة.');
    await resolveJourneyAccess(auth.user, auth.admin, req, { studentId: body.studentId });
    if (body.studentId === auth.user.id) throw journeyError('المعاينة لا تحتاج تفويض متابعة.');
    const teacherIds = [...new Set(body.teacherIds)];
    for (const id of teacherIds) {
      const { data, error } = await auth.admin.auth.admin.getUserById(id);
      if (error || !data?.user || !isStaff(data.user) || isSuspended(data.user)) throw journeyError('أحد حسابات المراجعين غير نشط أو ليس من الطاقم.');
    }
    const key = journeyGrantKey(body.studentId), existing = await readJourneyRow(auth.admin, key);
    await replaceJourneyRow(auth.admin, key, { studentId: body.studentId, teacherIds, grantedBy: auth.user.id, updatedAt: new Date().toISOString() }, auth.user.id, Object.hasOwn(body, 'version') ? body.version : existing?.updated_at || null);
  } else throw journeyError('إجراء الإدارة غير صالح.');
  return getJourneyManage(req, auth);
}
