import { cookies } from 'next/headers';
import { ACTIVE_CHILD_COOKIE } from './active-child';
import { isAdmin, isStaff, isSuspended, getRole } from './auth-role';
import { journeyAuth, journeyBody, journeyJson, journeyFailure } from './learning-journey-server';
import { JOURNEY_PREFIX, journeyError, journeyUuid, journeyGrantKey, readJourneyRow, resolveJourneyAccess } from './learning-journey-access';
import { loadSelfContext } from './self-learning-context';
import { SELF_PREFIX, freshSelfState, selfStateKey, selfTrace, validateSelfAction, applySelfAction, moduleAvailable, publicSelfSession, publicPreparedNextSession, selfProgress } from './self-learning-state';

export { journeyJson as selfJson, journeyFailure as selfFailure };
const list = value => Array.isArray(value) ? value : [];
export { loadSelfContext, DEFAULT_SELF_SETTINGS } from './self-learning-context';

async function selfIdentity(auth, req) {
  let cookieChild = null;
  try { cookieChild = cookies().get(ACTIVE_CHILD_COOKIE)?.value || null; } catch {}
  return resolveJourneyAccess(auth.user, auth.admin, req, { cookieChild });
}

function moduleSummary(module, catalog) {
  return { id: module.id, title: module.title || '', imageUrl: module.imageEnabled === false ? '' : module.imageUrl || '',
    topicId: module.topicId || null, sourceTopicId: module.sourceTopicId || module.topicId || null,
    mapImageUrl: module.mapImageEnabled === false ? '' : module.mapImageUrl || '', mapImageEnabled: module.mapImageEnabled !== false,
    imageEnabled: module.imageEnabled !== false, available: moduleAvailable(module, catalog), enabled: module.enabled !== false,
    wordCount: list(module.wordIds).length, stepCount: list(module.stepIds).length, sentenceCount: list(module.sentenceIds).length,
    ...(module.scene ? { scene: module.scene } : {}), ...(module.source?.links ? { source: { links: module.source.links } } : {}) };
}
function nativeActivities(context) {
  return list(context.catalog.nativeCatalog?.activities).map(activity => {
    const override = context.activityOverrides.find(item => item.id === activity.id) || {};
    const allowed = ['title', 'description', 'imageUrl', 'audioUrl', 'imageEnabled', 'audioEnabled'];
    return { ...activity, ...Object.fromEntries(allowed.filter(key => Object.hasOwn(override, key)).map(key => [key, override[key]])),
      enabled: context.settings.enabled && activity.enabled !== false && override.enabled !== false };
  });
}
export function selfEnvelope(identity, row, context) {
  const state = row?.settings || freshSelfState(identity);
  if (state.learnerId !== identity.id || state.preview !== identity.preview) throw journeyError('تعارض في حساب الرحلة.', 409);
  const session = state.sessions.find(session => session.id === state.activeSessionId);
  return { identity: { id: identity.id, name: identity.name, role: identity.role, preview: identity.preview }, settings: context.settings,
    catalog: { modules: context.catalog.modules.map(module => moduleSummary(module, context.catalog)), activities: nativeActivities(context), sources: context.catalog.sources || [], gaps: context.catalog.gaps || [] },
    state: { version: row?.updated_at || null, session: publicSelfSession(session, context.catalog), preparedNext: publicPreparedNextSession(session, context.catalog), progress: selfProgress(state, context.catalog) } };
}

export async function changeSelfState(admin, identity, actorId, body, catalog, initialRow = undefined) {
  const key = selfStateKey(identity);
  for (let attempt = 0; attempt < 6; attempt++) {
    // The first row can be read alongside content; CAS still verifies its exact
    // persisted version and every conflict retry reads a fresh row.
    const row = attempt === 0 && initialRow !== undefined ? initialRow : await readJourneyRow(admin, key);
    const state = row?.settings || freshSelfState(identity);
    if (state.learnerId !== identity.id || state.preview !== identity.preview) throw journeyError('تعارض في حساب المحاولة.', 409);
    const receipt = state.receipts.find(item => item.id === body.requestId);
    if (receipt) {
      if (receipt.actorId !== actorId || receipt.trace !== selfTrace(body)) throw journeyError('هذا التأكيد يخص طلبًا آخر.', 409);
      return row;
    }
    if (Object.hasOwn(body, 'version') && body.version !== (row?.updated_at || null)) throw journeyError('حُفظ تحديث آخر. حدّث الرحلة ثم تابع.', 409);
    const { state: next } = applySelfAction(state, body, { catalog, actorId });
    const updated_at = new Date(Math.max(Date.now(), (Date.parse(row?.updated_at) || 0) + 1)).toISOString();
    const value = { game_id: key, settings: next, updated_by: actorId, updated_at };
    const result = row
      ? await admin.from('game_settings').update(value).eq('game_id', key).eq('updated_at', row.updated_at).select('game_id,settings,updated_at').maybeSingle()
      : await admin.from('game_settings').insert(value).select('game_id,settings,updated_at').single();
    if (result.error?.code === '23505' || !result.error && !result.data) continue;
    if (result.error) throw journeyError('تعذّر الحفظ. أعد المحاولة بنفس الطلب.', 503);
    // Preserve PostgreSQL serialization and trigger-adjusted versions exactly.
    return result.data;
  }
  throw journeyError('هناك عملية حفظ أخرى. أعد المحاولة.', 409);
}

export async function getSelfLearning(req) {
  const auth = await journeyAuth(), identity = await selfIdentity(auth, req);
  const [context, row] = await Promise.all([loadSelfContext(auth.admin, identity), readJourneyRow(auth.admin, selfStateKey(identity))]);
  return selfEnvelope(identity, row, context);
}
export async function postSelfLearning(req) {
  const began = performance.now();
  const auth = await journeyAuth(), authEnd = performance.now(), body = await journeyBody(req);
  validateSelfAction(body);
  const identity = await selfIdentity(auth, req), identityEnd = performance.now();
  const [context, initialRow] = await Promise.all([
    loadSelfContext(auth.admin, identity), readJourneyRow(auth.admin, selfStateKey(identity)),
  ]);
  const contextEnd = performance.now();
  const row = await changeSelfState(auth.admin, identity, auth.user.id, body, context.catalog, initialRow);
  const writeEnd = performance.now(), envelope = selfEnvelope(identity, row, context), ended = performance.now();
  // Durations only: no identities, answers, source content, request IDs or state.
  // This separates actual backend latency from media/rendering delays in QA.
  const ms = value => Math.round(value);
  console.info('self-learning-timing', JSON.stringify({ action: body.action, authMs: ms(authEnd - began), identityMs: ms(identityEnd - authEnd), contextMs: ms(contextEnd - identityEnd), writeMs: ms(writeEnd - contextEnd), envelopeMs: ms(ended - writeEnd), totalMs: ms(ended - began), cache: context.contentRead || 'direct' }));
  return envelope;
}

async function scopedRows(admin, prefix, teacherId) {
  const output = [];
  for (let offset = 0; offset < 20000; offset += 1000) {
    let query = admin.from('game_settings').select('game_id,settings,updated_at').like('game_id', `${prefix}%`).order('game_id').range(offset, offset + 999);
    if (teacherId) query = query.contains('settings', { teacherIds: [teacherId] });
    const { data, error } = await query;
    if (error) throw journeyError('تعذّر قراءة تقدم الرحلات الآن.', 503);
    output.push(...(data || [])); if ((data || []).length < 1000) return output;
  }
  throw journeyError('تعذّر عرض القائمة كاملة الآن.', 503);
}
async function studentName(admin, id) {
  const [{ data: child, error }, auth] = await Promise.all([
    admin.from('students').select('id,full_name,is_active').eq('id', id).maybeSingle(), admin.auth.admin.getUserById(id),
  ]);
  if (error || auth.error) throw journeyError('تعذّر التحقق من اسم المتعلم.', 503);
  const user = auth.data?.user;
  if (!user || getRole(user) !== 'student' || isSuspended(user) || child?.is_active === false) return null;
  return child?.full_name || user.user_metadata?.full_name || user.user_metadata?.name || 'متعلم';
}

export async function getSelfLearningManage() {
  const auth = await journeyAuth();
  if (!isStaff(auth.user)) throw journeyError('متابعة المتعلمين للطاقم المأذون فقط.', 403);
  const context = await loadSelfContext(auth.admin, { id: auth.user.id, preview: true, grade: null });
  let rows;
  if (isAdmin(auth.user)) rows = await scopedRows(auth.admin, `${SELF_PREFIX}state:`);
  else {
    const grants = await scopedRows(auth.admin, `${JOURNEY_PREFIX}grant:`, auth.user.id);
    const ids = [...new Set(grants.filter(row => journeyUuid(row.settings.studentId) && row.game_id === journeyGrantKey(row.settings.studentId) && row.settings.teacherIds?.includes(auth.user.id)).map(row => row.settings.studentId))];
    rows = (await Promise.all(ids.map(id => readJourneyRow(auth.admin, `${SELF_PREFIX}state:${id}`)))).filter(Boolean);
  }
  const students = (await Promise.all(rows.map(async row => {
    const state = row.settings, id = state.learnerId;
    if (!journeyUuid(id) || state.preview !== false || row.game_id !== `${SELF_PREFIX}state:${id}`) return null;
    const name = await studentName(auth.admin, id); if (!name) return null;
    const progress = Object.values(selfProgress(state, context.catalog));
    return { id, name, completedModules: progress.filter(module => module.status === 'completed').length,
      completedSteps: progress.reduce((total, module) => total + module.completedSteps, 0),
      independentResponses: progress.reduce((total, module) => total + module.independentResponses, 0),
      assistedResponses: progress.reduce((total, module) => total + module.assistedResponses, 0), updatedAt: row.updated_at };
  }))).filter(Boolean);
  return { students, catalog: { modules: context.catalog.modules.map(module => moduleSummary(module, context.catalog)), sources: context.catalog.sources || [], gaps: context.catalog.gaps || [], activities: nativeActivities(context) }, settings: context.settings };
}
