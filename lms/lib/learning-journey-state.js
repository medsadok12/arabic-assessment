import { createHash, randomUUID } from 'node:crypto';
import { journeyError, journeyUuid } from './learning-journey-access';

export const TEACHER_RATINGS = ['independent', 'supported', 'needs-practice', 'unclear'];
export const JOURNEY_ACTIONS = ['start', 'resume', 'save-draft', 'help', 'submit', 'refresh-source', 'observe'];
const pending = attempt => ['pending-review', 'awaiting-teacher'].includes(attempt.status);
const editable = attempt => attempt.status === 'in-progress';
const stable = value => Array.isArray(value) ? value.map(stable) : value && typeof value === 'object' ? Object.fromEntries(Object.keys(value).sort().map(key => [key, stable(value[key])])) : value;
export const journeyHash = value => createHash('sha256').update(JSON.stringify(stable(value))).digest('hex');
export function journeyRequestTrace(body) { const { requestId, version, ...action } = body; return journeyHash(action); }
export function freshJourneyState(identity) { return { schemaVersion: 1, learnerId: identity.id, preview: identity.preview, activeAttemptId: null, attempts: [], observations: [], receipts: [], sourceProgress: {} }; }

export function validateJourneyAction(body, canObserve) {
  if (!body || typeof body !== 'object' || !JOURNEY_ACTIONS.includes(body.action)) throw journeyError('إجراء الرحلة غير صالح.');
  if (!journeyUuid(body.requestId)) throw journeyError('أعد إرسال الطلب بمعرّف محاولة صالح.');
  const allowed = {
    start: ['activityId', 'goalId'], resume: ['attemptId'], 'save-draft': ['attemptId', 'step', 'draftText'],
    help: ['attemptId'], submit: ['attemptId', 'text', 'defer'], 'refresh-source': ['attemptId'], observe: ['studentId', 'attemptId', 'observed'],
  }[body.action];
  if (Object.keys(body).some(key => !['action', 'requestId', 'version', ...allowed].includes(key))) throw journeyError('لا يُقبل تقييم أو نتيجة من جهاز المتعلم.');
  if (body.action === 'observe' && !canObserve) throw journeyError('التقييم للمعلم المأذون فقط.', 403);
  if (body.action === 'start' && (typeof body.activityId !== 'string' || body.activityId.length > 300)) throw journeyError('اختر نشاطًا متاحًا.');
  if (body.attemptId !== undefined && !journeyUuid(body.attemptId)) throw journeyError('معرّف المحاولة غير صالح.');
  if (!['start', 'resume'].includes(body.action) && !journeyUuid(body.attemptId)) throw journeyError('اختر المحاولة أولًا.');
  for (const key of ['text', 'draftText']) if (body[key] !== undefined && (typeof body[key] !== 'string' || body[key].length > 12000)) throw journeyError('النص أطول من الحد المتاح.', 413);
  if (body.step !== undefined && !['learning', 'check'].includes(body.step)) throw journeyError('موضع المتابعة غير صالح.');
  if (body.defer !== undefined && typeof body.defer !== 'boolean') throw journeyError('طلب التأجيل غير صالح.');
  if (body.action === 'observe') {
    const observed = body.observed;
    if (!observed || Object.keys(observed).some(key => !['rating', 'note'].includes(key)) || !TEACHER_RATINGS.includes(observed.rating) || observed.note !== undefined && (typeof observed.note !== 'string' || observed.note.length > 3000)) throw journeyError('اختر ملاحظة تربوية صالحة.');
  }
}

export function applyJourneyAction(input, body, context) {
  const state = structuredClone(input);
  const { activity, sourceSnapshot, now = new Date().toISOString(), actorId } = context;
  const oldReceipt = state.receipts.find(receipt => receipt.id === body.requestId);
  if (oldReceipt) {
    if (oldReceipt.trace !== journeyRequestTrace(body) || oldReceipt.actorId !== actorId) throw journeyError('استُخدم تأكيد الطلب في إجراء آخر.', 409);
    return { state: input, duplicate: true };
  }
  let attempt;
  if (body.action === 'start') {
    if (!activity || activity.enabled === false) throw journeyError('هذا النشاط غير متاح الآن.', 409);
    if (body.goalId && !(activity.goalIds || []).includes(body.goalId)) throw journeyError('هذا النشاط غير مرتبط بالهدف المختار.');
    // Resumption never discards help, source baseline, work, or the original version.
    attempt = state.attempts.find(item => item.activityId === activity.id && item.contentVersion === activity.contentVersion && editable(item));
    if (!attempt) {
      const snapshot = { title: activity.title, childPrompt: activity.childPrompt || activity.check?.prompt || '', teacherAim: activity.teacherAim || '', check: activity.check || null, learning: activity.learning || null, help: activity.help || null, evidence: activity.evidence || null,
        imageUrl: activity.imageUrl || '', audioUrl: activity.audioUrl || '', imageEnabled: activity.imageEnabled !== false, audioEnabled: activity.audioEnabled !== false };
      attempt = { id: randomUUID(), activityId: activity.id, goalId: body.goalId || activity.goalId || null,
        kind: activity.kind, modality: activity.modality || 'source', contentVersion: activity.contentVersion,
        status: 'in-progress', step: 'learning', draftText: '', submission: null, helpUsed: false, assistance: [],
        startedAt: now, updatedAt: now, sourceBaseline: sourceSnapshot ? { status: sourceSnapshot.status, keys: (sourceSnapshot.records || []).map(record => record.key) } : null, sourceEvidence: null, observation: null, snapshot };
      state.attempts.push(attempt);
    }
    state.activeAttemptId = attempt.id;
  } else {
    attempt = state.attempts.find(item => item.id === (body.attemptId || state.activeAttemptId));
    if (!attempt) throw journeyError('لم تُعثر على هذه المحاولة لهذا المتعلم.', 404);
    if (body.action === 'resume') state.activeAttemptId = attempt.id;
    else if (body.action === 'save-draft') {
      if (!editable(attempt)) throw journeyError('أُرسلت هذه المحاولة للمراجعة. ابدأ محاولة جديدة بعد المراجعة.', 409);
      if (body.draftText !== undefined && attempt.modality !== 'writing') throw journeyError('هذا النشاط ليس استجابة كتابية.');
      if (body.draftText !== undefined) attempt.draftText = body.draftText;
      if (body.step) attempt.step = body.step;
    } else if (body.action === 'help') {
      if (!editable(attempt)) throw journeyError('انتهت مرحلة المساعدة لهذه المحاولة.', 409);
      if (activity?.help?.enabled === false) throw journeyError('المساعدة متوقفة لهذا النشاط.', 409);
      attempt.helpUsed = true;
      attempt.assistance.push({ id: body.requestId, kind: 'model-or-help', at: now, step: attempt.step });
    } else if (body.action === 'submit') {
      if (!editable(attempt)) throw journeyError('أُرسلت هذه المحاولة بالفعل.', 409);
      if (body.defer === true) { attempt.status = 'deferred'; attempt.submission = { deferredAt: now }; }
      else {
        if (!activity || activity.enabled === false || attempt.contentVersion !== activity.contentVersion) throw journeyError('تغيّر محتوى النشاط. احتفظنا بمحاولتك؛ افتح النشاط الحالي.', 409);
        if (attempt.modality === 'writing') {
          const text = body.text === undefined ? attempt.draftText : body.text;
          if (!text.trim()) throw journeyError('اكتب إجابتك قبل إرسالها للمعلم.');
          attempt.draftText = text;
          attempt.submission = { mode: 'typed-writing', text, submittedAt: now };
          attempt.status = 'pending-review';
        } else {
          if (body.text !== undefined) throw journeyError('لا ترسل نصًا بوصفه أداءً شفهيًا.');
          attempt.submission = { mode: attempt.kind === 'source' ? 'source-return' : 'teacher-witness', submittedAt: now };
          attempt.status = 'awaiting-teacher';
        }
        attempt.step = 'check';
      }
    } else if (body.action === 'refresh-source') {
      if (attempt.kind !== 'source') throw journeyError('هذا النشاط ليس مصدر لعبة.');
      if (!activity || activity.contentVersion !== attempt.contentVersion) throw journeyError('تغيّر محتوى المصدر؛ ابدأ زيارة جديدة مع الاحتفاظ بالسجل.', 409);
      if (!sourceSnapshot) throw journeyError('تعذّر قراءة دليل المصدر.', 503);
      const before = new Set(attempt.sourceBaseline?.keys || []);
      const all = sourceSnapshot.records || [];
      const fresh = all.filter(record => !before.has(record.key));
      const limits = activity.evidence?.limits || 'دليل محدود بما سجّله المصدر؛ لا يثبت الهدف اللغوي كله.';
      attempt.sourceEvidence = { checkedAt: now, status: sourceSnapshot.status === 'unsupported' ? 'teacher-needed' : fresh.length ? 'recorded' : all.length ? 'previous-records-only' : 'no-new-records',
        kind: activity.evidence?.kind || 'source-record', limits, records: fresh, previousCount: all.length - fresh.length,
        independentCount: fresh.filter(record => record.independent === true).length, doesNotGrantGoal: true };
      state.sourceProgress[attempt.activityId] = { ...attempt.sourceEvidence, attemptId: attempt.id, contentVersion: attempt.contentVersion };
      // A recorded source performance completes the visit, never the language goal.
      if (fresh.length && attempt.status === 'in-progress') attempt.status = 'completed';
    } else if (body.action === 'observe') {
      if (!pending(attempt) && attempt.status !== 'completed') throw journeyError('يُرسل العمل أولًا ثم يراجعه المعلم.', 409);
      const requestedRating = body.observed.rating;
      const rating = requestedRating === 'independent' && attempt.helpUsed ? 'supported' : requestedRating;
      const observation = { id: randomUUID(), attemptId: attempt.id, goalId: attempt.goalId, activityId: attempt.activityId, modality: attempt.modality,
        contentVersion: attempt.contentVersion, requestedRating, rating, note: body.observed.note || '', reviewerId: actorId, at: now,
        assistanceRecorded: attempt.helpUsed, basis: state.preview ? 'staff-preview' : 'teacher-observation' };
      state.observations.push(observation); attempt.observation = observation; attempt.status = 'completed';
    }
    attempt.updatedAt = now;
  }
  state.updatedAt = now;
  state.receipts.push({ id: body.requestId, trace: journeyRequestTrace(body), actorId, attemptId: attempt.id, at: now });
  return { state, duplicate: false };
}

export function journeyGoalProgress(state, activities) {
  const result = {};
  for (const activity of activities.filter(item => item.kind === 'goal')) {
    const attempts = state.attempts.filter(item => item.goalId === activity.goalId && item.kind === 'goal');
    const attempt = attempts.at(-1);
    let status = attempt?.status || 'not-started';
    if (attempt && attempt.contentVersion !== activity.contentVersion) status = 'content-changed';
    else if (attempt?.observation) status = ['independent', 'supported'].includes(attempt.observation.rating) ? `observed-${attempt.observation.rating}` : attempt.observation.rating;
    result[activity.goalId] = { status, lastAttemptId: attempt?.id || null, rating: attempt?.observation?.rating || null, updatedAt: attempt?.updatedAt || null, attempts: attempts.length };
  }
  return result;
}

export function journeyRecommendations(state, catalog) {
  const progress = journeyGoalProgress(state, catalog.activities);
  const active = state.attempts.find(attempt => attempt.id === state.activeAttemptId);
  const recommendations = [];
  if (active?.status === 'in-progress' && catalog.activities.some(activity => activity.id === active.activityId && activity.enabled !== false && activity.contentVersion === active.contentVersion)) recommendations.push({ activityId: active.activityId, goalId: active.goalId, attemptId: active.id, reason: 'resume' });
  for (const goal of catalog.goals.filter(goal => goal.enabled !== false)) {
    const activity = catalog.activities.find(item => item.goalId === goal.id && item.kind === 'goal' && item.enabled !== false);
    if (!activity || recommendations.some(item => item.activityId === activity.id)) continue;
    const current = progress[goal.id]?.status;
    if (['pending-review', 'awaiting-teacher', 'observed-independent'].includes(current)) continue;
    // Prerequisites guide recommendations; a teacher may diagnose directly.
    if ((goal.prerequisites || []).some(id => !['observed-independent', 'observed-supported'].includes(progress[typeof id === 'string' ? id : id.goalId]?.status))) continue;
    recommendations.push({ activityId: activity.id, goalId: goal.id, reason: current === 'not-started' ? 'next-goal' : 'practice-with-teacher' });
    if (recommendations.length >= 4) break;
  }
  return recommendations;
}
