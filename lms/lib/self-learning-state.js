import { createHash, randomUUID } from 'node:crypto';
import { journeyError, journeyUuid } from './learning-journey-access';

export const SELF_PREFIX = 'self-learning:v1:';
export const SELF_KINDS = ['discover', 'listen-pick', 'word-teach', 'word-pick', 'letter-teach', 'letter-pick', 'sentence-teach', 'sentence-build', 'baa-practice', 'baa-touch', 'baa-match'];
const TEACH_KINDS = new Set(['discover', 'word-teach', 'letter-teach', 'sentence-teach', 'baa-practice']);
const INTERACTIVE_KINDS = new Set(['listen-pick', 'word-pick', 'letter-pick', 'sentence-build', 'baa-touch', 'baa-match']);
const ACTIONS = ['start', 'resume', 'audio-ended', 'answer', 'next', 'help', 'retry'];
const list = value => Array.isArray(value) ? value : [];
const stable = value => Array.isArray(value) ? value.map(stable) : value && typeof value === 'object' ? Object.fromEntries(Object.keys(value).sort().map(key => [key, stable(value[key])])) : value;
export const selfHash = value => createHash('sha256').update(JSON.stringify(stable(value))).digest('hex');
export const selfStateKey = identity => `${SELF_PREFIX}${identity.preview ? 'preview' : 'state'}:${identity.id}`;
export function selfTrace(body) { const { requestId, version, ...action } = body; return selfHash(action); }
export const selfStep = (catalog, id) => list(catalog.steps).find(step => step.id === id);
export const selfModule = (catalog, id) => list(catalog.modules).find(module => module.id === id);
export const isTeachingStep = step => TEACH_KINDS.has(step.kind);
export function selfAudioRequired(step) { return step.completionGate === 'audio-ended' || step.kind === 'listen-pick' || Boolean(step.audioUrl) && ['word-pick', 'letter-pick', 'sentence-build'].includes(step.kind) || step.audioRequired === true; }
export function moduleAvailable(module, catalog) {
  return Boolean(module && module.enabled !== false && module.available !== false && list(module.stepIds).length && module.stepIds.every(id => {
    const step = selfStep(catalog, id);
    return step && SELF_KINDS.includes(step.kind) && step.enabled !== false && (!selfAudioRequired(step) || step.mediaEnabled?.audio !== false && step.audioUrl);
  }));
}
export function freshSelfState(identity) { return { schemaVersion: 1, learnerId: identity.id, preview: identity.preview, activeSessionId: null, sessions: [], receipts: [], updatedAt: null }; }

export function validateSelfAction(body) {
  if (!body || typeof body !== 'object' || !ACTIONS.includes(body.action) || !journeyUuid(body.requestId)) throw journeyError('أعد المحاولة من النشاط.');
  const fields = { start: ['moduleId'], resume: ['sessionId'], 'audio-ended': ['sessionId', 'stepId'], answer: ['sessionId', 'stepId', 'choiceId', 'tokenIds', 'audioCompleted'], next: ['sessionId', 'stepId', 'audioCompleted'], help: ['sessionId', 'stepId', 'audioCompleted'], retry: ['sessionId', 'stepId'] }[body.action];
  if (Object.keys(body).some(key => !['action', 'requestId', 'version', ...fields].includes(key))) throw journeyError('نتيجة النشاط يحفظها الخادم من إجابتك فقط.');
  if (Object.hasOwn(body, 'audioCompleted') && body.audioCompleted !== true) throw journeyError('تأكيد انتهاء التسجيل غير صالح.');
  if (body.version !== undefined && body.version !== null && (typeof body.version !== 'string' || body.version.length > 80)) throw journeyError('نسخة الحفظ غير صالحة.');
  if (body.action === 'start' && (typeof body.moduleId !== 'string' || !body.moduleId || body.moduleId.length > 200)) throw journeyError('اختر رحلة متاحة.');
  if (body.sessionId !== undefined && !journeyUuid(body.sessionId)) throw journeyError('افتح النشاط مجددًا.');
  if (!['start', 'resume'].includes(body.action) && (!journeyUuid(body.sessionId) || typeof body.stepId !== 'string' || !body.stepId || body.stepId.length > 300)) throw journeyError('افتح الخطوة الحالية مجددًا.');
  if (body.action === 'answer') {
    const choice = typeof body.choiceId === 'string' && body.choiceId.length > 0 && body.choiceId.length <= 100;
    const tokens = Array.isArray(body.tokenIds) && body.tokenIds.length > 0 && body.tokenIds.length <= 30 && body.tokenIds.every(id => typeof id === 'string' && id.length > 0 && id.length <= 100);
    if (choice === tokens || Object.hasOwn(body, 'choiceId') && !choice || Object.hasOwn(body, 'tokenIds') && !tokens) throw journeyError('اختر إجابة من النشاط نفسه.');
  }
}

function optionId(session, step, kind, id) { return selfHash([session.id, step.id, step.contentVersion, kind, id]).slice(0, 24); }
function options(session, step, kind) {
  const input = list(kind === 'token' ? step.tokens : step.choices);
  const masked = input.map(item => ({ ...item, privateId: item.id, id: optionId(session, step, kind, item.id) }));
  // Preserve Arabic reading order, and keep repeated letters independently selectable.
  if (step.kind === 'baa-touch') return masked;
  return masked
    .sort((a, b) => selfHash([session.id, step.id, 'position', a.id]).localeCompare(selfHash([session.id, step.id, 'position', b.id])));
}
function stepRecord(session, step) { return session.steps.find(record => record.stepId === step.id); }
function beginStep(session, step, now) {
  let record = stepRecord(session, step);
  if (!record) {
    record = { stepId: step.id, contentVersion: step.contentVersion, kind: step.kind, startedAt: now, audioReady: false, helpUsed: false, wrongAttempts: 0, answers: [], exposures: [], correct: false, feedback: null, completedAt: null };
    if (isTeachingStep(step)) record.exposures.push({ kind: 'model-offered', at: now, sourceRefs: step.sourceRefs || [] });
    session.steps.push(record);
  }
  return record;
}
function nextLetterPlan(state, module) {
  const plans = module.letterPlans;
  if (!plans?.length) return null;
  const last = state.sessions.findLast(item => item.moduleId === module.id &&
    item.contentVersion === module.contentVersion && item.status === 'completed');
  if (!last) return plans[0];
  const index = plans.findIndex(plan => plan.key === last.focusLetter);
  if (index < 0) return plans[0];
  const independent = last.evidence.some(item => item.stepId === plans[index].review && item.independent)
    && !last.evidence.some(item => item.kind === 'letter-pick' && item.assisted);
  return independent ? plans[(index + 1) % plans.length] : plans[index];
}

function currentPrivateStep(session, catalog) {
  const module = selfModule(catalog, session.moduleId);
  if (!module) return null;
  const plan = module.letterPlans?.find(item => item.key === session.focusLetter);
  return selfStep(catalog, (plan || module).stepIds[session.stepIndex]);
}
function canNext(step, record) { return isTeachingStep(step) ? !selfAudioRequired(step) || record.audioReady : record.correct; }
function responseScope(step) {
  if (step.baa && step.scope) return step.scope;
  if (step.kind === 'listen-pick') return 'audio-to-picture-choice';
  if (step.kind === 'word-pick') return step.audioUrl ? 'audio-to-written-word-choice' : 'picture-to-written-word-choice';
  if (step.kind === 'letter-pick' && step.audioMeaning === 'letter-name') return 'letter-name-to-symbol-choice';
  if (step.kind === 'letter-pick') return step.audioUrl ? 'letter-sound-to-symbol-choice' : 'constrained-letter-choice';
  return step.audioUrl ? 'heard-sentence-reconstruction' : 'given-token-sentence-construction';
}
function assertRequirements(session, step) {
  if (list(step.requires).some(id => !session.steps.some(record => record.stepId === id && record.completedAt))) throw journeyError('أكمل الخطوة السابقة ثم تابع.', 409);
}
function recordAudioCompletion(record, step, requestId, now) {
  if (!step.audioUrl || step.mediaEnabled?.audio === false) throw journeyError('لا يوجد تسجيل متاح لهذه الخطوة.');
  record.audioReady = true;
  record.exposures.push({ id: requestId, kind: record.correct || record.helpUsed ? 'feedback-audio-reported-ended' : isTeachingStep(step) ? 'model-audio-reported-ended' : 'stimulus-audio-reported-ended', at: now });
}

/** Pure server-owned transitions; only a server match can create answer evidence. */
export function applySelfAction(input, body, { catalog, actorId, now = new Date().toISOString() }) {
  const previous = input.receipts.find(receipt => receipt.id === body.requestId);
  if (previous) {
    if (previous.trace !== selfTrace(body) || previous.actorId !== actorId) throw journeyError('هذا الطلب يخص محاولة أخرى.', 409);
    return { state: input, duplicate: true };
  }
  const state = structuredClone(input);
  let session;
  if (body.action === 'start') {
    const module = selfModule(catalog, body.moduleId);
    if (!moduleAvailable(module, catalog)) throw journeyError('هذه الرحلة غير جاهزة الآن. اختر رحلة متاحة.', 409);
    session = [...state.sessions].reverse().find(item => item.moduleId === module.id && item.contentVersion === module.contentVersion && item.status === 'active');
    if (!session) {
      session = { id: randomUUID(), moduleId: module.id, contentVersion: module.contentVersion, stepIndex: 0, total: module.stepIds.length, status: 'active', steps: [], events: [], evidence: [], startedAt: now, updatedAt: now };
      const plan = nextLetterPlan(state, module);
      if (plan) session.focusLetter = plan.key;
      const first = currentPrivateStep(session, catalog); assertRequirements(session, first); beginStep(session, first, now);
      state.sessions.push(session);
    }
    state.activeSessionId = session.id;
  } else {
    session = state.sessions.find(item => item.id === (body.sessionId || state.activeSessionId));
    if (!session) throw journeyError('هذه المحاولة غير موجودة لهذا الحساب.', 404);
    state.activeSessionId = session.id;
    if (body.action !== 'resume') {
      const module = selfModule(catalog, session.moduleId);
      if (session.status !== 'active') throw journeyError('انتهت الرحلة. يمكنك بدء محاولة جديدة.', 409);
      if (!moduleAvailable(module, catalog) || module.contentVersion !== session.contentVersion) throw journeyError('تغيّر النشاط. افتحه من قائمة الرحلات؛ محاولتك السابقة محفوظة.', 409);
      const step = currentPrivateStep(session, catalog);
      if (!step || step.id !== body.stepId) throw journeyError('تغيّرت الخطوة. تابع الخطوة الحالية.', 409);
      assertRequirements(session, step);
      const record = stepRecord(session, step);
      if (!record || record.contentVersion !== step.contentVersion) throw journeyError('تغيّر محتوى الخطوة. افتح الرحلة مجددًا.', 409);
      if (Object.hasOwn(body, 'audioCompleted')) {
        const responseReport = ['answer', 'help'].includes(body.action) && INTERACTIVE_KINDS.has(step.kind);
        const teachingReport = body.action === 'next' && isTeachingStep(step);
        if (body.audioCompleted !== true || !responseReport && !teachingReport) throw journeyError('تأكيد التسجيل متاح مع محاولة النشاط أو متابعة النموذج فقط.');
        // The same player report as audio-ended, committed atomically with the
        // response/help or teaching transition. Report only natural playback ending;
        // correctness remains server-owned, and any later failure saves neither.
        recordAudioCompletion(record, step, body.requestId, now);
      }
      if (body.action === 'audio-ended') {
        recordAudioCompletion(record, step, body.requestId, now);
      } else if (body.action === 'answer') {
        if (isTeachingStep(step)) throw journeyError('هذه خطوة تعلّم؛ تابع بعد التسجيل.');
        if (record.correct) throw journeyError('حُفظت إجابتك. اضغط التالي.', 409);
        if (selfAudioRequired(step) && !record.audioReady) throw journeyError('استمع إلى التسجيل أولًا.', 409);
        let right, answer;
        if (['sentence-build','baa-touch','baa-match'].includes(step.kind)) {
          if (!Array.isArray(body.tokenIds) || body.choiceId !== undefined || new Set(body.tokenIds).size !== body.tokenIds.length) throw journeyError('رتّب كلمات النشاط دون تكرار القطعة نفسها.');
          const tokens = options(session, step, 'token'), selected = body.tokenIds.map(id => tokens.find(token => token.id === id));
          if (selected.some(item => !item)) throw journeyError('اختر كلمات هذه الخطوة.');
          const expected = list(step.correctTokenIds).map(id => list(step.tokens).find(token => token.id === id));
          if (!expected.length || expected.some(item => !item)) throw journeyError('هذه الخطوة قيد التجهيز.', 503);
          const label = item => item.text ?? item.label;
          right = selected.length === expected.length && selected.every((item, index) => {
            if (step.kind === 'baa-touch') return step.correctTokenIds.includes(item.privateId);
            if (step.kind === 'baa-match') return item.privateId === expected[index].id;
            return label(item) === label(expected[index]);
          });
          answer = { tokenIds: selected.map(token => token.privateId) };
        } else {
          const selected = options(session, step, 'choice').find(choice => choice.id === body.choiceId);
          if (!selected || body.tokenIds !== undefined) throw journeyError('اختر من صور أو كلمات هذه الخطوة.');
          right = selected.privateId === step.correctChoiceId; answer = { choiceId: selected.privateId };
        }
        const assisted = record.helpUsed || record.wrongAttempts > 0;
        record.answers.push({ id: body.requestId, ...answer, correct: right, assisted, at: now });
        if (right) {
          record.correct = true;
          session.evidence.push({ id: body.requestId, stepId: step.id, contentVersion: step.contentVersion, kind: step.kind, scope: responseScope(step), independent: !assisted, assisted, target: step.target || null, sourceRefs: step.sourceRefs || [], at: now });
        } else record.wrongAttempts++;
        record.feedback = { kind: right ? 'correct' : 'try-again', correct: right, assisted: right ? assisted : record.helpUsed || record.wrongAttempts > 0, answer };
      } else if (body.action === 'help') {
        if (record.correct) throw journeyError('إجابتك محفوظة. يمكنك سماعها ثم المتابعة.', 409);
        record.helpUsed = true;
        record.exposures.push({ id: body.requestId, kind: 'answer-model-revealed', at: now });
        record.feedback = { kind: 'help', correct: false, assisted: true };
      } else if (body.action === 'retry') {
        if (record.correct) throw journeyError('حُفظت الإجابة. اضغط التالي.', 409);
        record.feedback = null;
      } else if (body.action === 'next') {
        if (!canNext(step, record)) throw journeyError(isTeachingStep(step) ? 'استمع ثم اضغط التالي.' : 'جرّب الإجابة أو اطلب المساعدة أولًا.', 409);
        record.completedAt = now;
        session.stepIndex++;
        if (session.stepIndex === module.stepIds.length) { session.status = 'completed'; session.completedAt = now; }
        else { const next = currentPrivateStep(session, catalog); assertRequirements(session, next); beginStep(session, next, now); }
      }
    }
  }
  session.updatedAt = now;
  session.events.push({ id: body.requestId, action: body.action, stepId: body.stepId || null, at: now });
  state.updatedAt = now;
  state.receipts.push({ id: body.requestId, trace: selfTrace(body), actorId, sessionId: session.id, at: now });
  return { state, duplicate: false };
}

function publicFeedback(session, step, record) {
  if (!record.feedback) return null;
  const { kind, correct, assisted } = record.feedback;
  const output = { kind, correct, assisted };
  if (kind === 'try-again') {
    if (record.feedback.answer.choiceId) output.choiceId = optionId(session, step, 'choice', record.feedback.answer.choiceId);
    if (record.feedback.answer.tokenIds) output.tokenIds = record.feedback.answer.tokenIds.map(id => optionId(session, step, 'token', id));
    return output;
  }
  const answer = list(step.choices).find(choice => choice.id === step.correctChoiceId);
  const feedback = step.feedback || {};
  if (step.correctChoiceId) output.choiceId = optionId(session, step, 'choice', step.correctChoiceId);
  if (step.correctTokenIds) output.tokenIds = step.correctTokenIds.map(id => optionId(session, step, 'token', id));
  output.label = feedback.label || answer?.label || step.displayText || '';
  output.imageUrl = step.mediaEnabled?.image === false ? '' : feedback.imageUrl || answer?.imageUrl || step.imageUrl || '';
  output.audioUrl = step.mediaEnabled?.audio === false ? '' : feedback.audioUrl || answer?.audioUrl || step.audioUrl || '';
  return output;
}

export function publicSelfSession(session, catalog) {
  if (!session) return null;
  const module = selfModule(catalog, session.moduleId);
  const available = moduleAvailable(module, catalog) && module.contentVersion === session.contentVersion;
  const step = available && session.status === 'active' ? currentPrivateStep(session, catalog) : null;
  const record = step && stepRecord(session, step);
  let currentStep = null, feedback = null;
  if (step && record) {
    const teaching = isTeachingStep(step), listening = step.kind === 'listen-pick';
    const maskedWord = step.kind === 'letter-pick' ? step.displayText || step.displayWord || '' : '';
    currentStep = { id: step.id, kind: step.kind, prompt: step.prompt || '',
      imageUrl: listening || step.mediaEnabled?.image === false ? '' : step.imageUrl || '',
      promptAudioUrl: step.mediaEnabled?.audio === false ? '' : step.promptAudioUrl || '', audioUrl: step.mediaEnabled?.audio === false ? '' : step.audioUrl || '',
      showText: step.kind === 'discover' ? step.showText === true : teaching && step.showText !== false,
      displayText: teaching ? step.displayText || step.displayWord || step.label || '' : maskedWord.includes('_') ? maskedWord : '', focusLetter: teaching ? step.focusLetter || step.highlightLetter || step.letter || '' : '',
      audioReady: record.audioReady, audioRequired: selfAudioRequired(step), helpUsed: record.helpUsed, canNext: canNext(step, record) };
    if (step.baa) currentStep.baa = step.baa;
    if (step.choices) currentStep.choices = options(session, step, 'choice').map(choice => ({ id: choice.id, ...(step.mediaEnabled?.image !== false && choice.imageUrl ? { imageUrl: choice.imageUrl } : {}), ...(step.baa && choice.audioUrl ? { audioUrl: choice.audioUrl } : {}), ...(!listening && choice.label ? { label: choice.label } : {}) }));
    if (['sentence-build','baa-touch','baa-match'].includes(step.kind)) {
      currentStep.tokens = options(session, step, 'token').map(token => ({ id: token.id, text: token.text ?? token.label,
        ...(step.baa && token.audioUrl ? {audioUrl:token.audioUrl} : {}),
        ...(step.baa && token.imageUrl ? {imageUrl:token.imageUrl} : {}) }));
      currentStep.answerLength = list(step.correctTokenIds).length;
    }
    if (step.source?.links) currentStep.source = { links: step.source.links };
    feedback = publicFeedback(session, step, record);
  }
  return { id: session.id, moduleId: session.moduleId, contentVersion: session.contentVersion, stepIndex: session.stepIndex, total: session.total,
    status: session.status, unavailable: !available, needsRestart: !available, currentStep, feedback, startedAt: session.startedAt, updatedAt: session.updatedAt };
}

/**
 * Prepare only the immediately following public screen. This is presentation
 * data, never a saved cursor, exposure or permission to submit its answers.
 * Teaching models already disclose their target. Questions disclose no future
 * screen until their current answer has been graded correct by the server.
 */
export function publicPreparedNextSession(session, catalog) {
  if (!session || session.status !== 'active') return null;
  const module = selfModule(catalog, session.moduleId);
  if (!moduleAvailable(module, catalog) || module.contentVersion !== session.contentVersion) return null;
  if (session.stepIndex + 1 >= module.stepIds.length) return null;
  const step = currentPrivateStep(session, catalog), record = step && stepRecord(session, step);
  if (!record || record.contentVersion !== step.contentVersion || !isTeachingStep(step) && !record.correct) return null;
  // Clone the records before satisfying the next screen's prerequisites. The
  // actual next command repeats all live-content and CAS checks before saving.
  const projected = { ...session, stepIndex: session.stepIndex + 1,
    steps: session.steps.map(item => item === record ? { ...item, completedAt: item.completedAt || session.updatedAt || session.startedAt } : item) };
  const next = currentPrivateStep(projected, catalog);
  if (!next) return null;
  try { assertRequirements(projected, next); } catch { return null; }
  beginStep(projected, next, session.updatedAt || session.startedAt);
  return publicSelfSession(projected, catalog);
}

export function selfProgress(state, catalog) {
  return Object.fromEntries(list(catalog.modules).map(module => {
    const sessions = state.sessions.filter(item => item.moduleId === module.id && item.contentVersion === module.contentVersion), latest = sessions.at(-1);
    const completed = sessions.some(session => session.status === 'completed');
    return [module.id, { status: completed ? 'completed' : latest?.status || 'not-started', completedSteps: Math.max(0, ...sessions.map(session => session.steps.filter(record => record.completedAt).length)),
      totalSteps: module.stepIds.length, independentResponses: sessions.reduce((total, session) => total + session.evidence.filter(item => item.independent).length, 0),
      assistedResponses: sessions.reduce((total, session) => total + session.evidence.filter(item => item.assisted).length, 0), updatedAt: latest?.updatedAt || null }];
  }));
}
