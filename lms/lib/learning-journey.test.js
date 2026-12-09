import { beforeEach, describe, expect, it, vi } from 'vitest';
import { randomUUID } from 'node:crypto';

const db = vi.hoisted(() => ({ tables: {}, users: {}, user: null, cookie: null, fail: null, writes: [], seq: 0, conflictOnce: false, timestampMode: null }));
const STUDENT = '11111111-1111-4111-8111-111111111111';
const SIBLING = '22222222-2222-4222-8222-222222222222';
const CHILD = '33333333-3333-4333-8333-333333333333';
const TEACHER = '44444444-4444-4444-8444-444444444444';
const ADMIN = '55555555-5555-4555-8555-555555555555';
vi.mock('next/headers', () => ({ cookies: () => ({ get: () => db.cookie ? { value: db.cookie } : undefined }) }));
vi.mock('./supabase-server', () => ({ createClient: () => ({ auth: { getUser: async () => ({ data: { user: db.user } }) } }) }));
vi.mock('./supabase-admin', () => {
  const field = (row, key) => key.includes('->>') ? String(row[key.split('->>')[0]]?.[key.split('->>')[1]]) : row[key];
  const persisted = value => {
    const row = structuredClone(value);
    if (row.updated_at && db.timestampMode === 'postgres') row.updated_at = row.updated_at.replace(/Z$/, '+00:00');
    if (row.updated_at && db.timestampMode === 'trigger') row.updated_at = new Date(Date.parse(row.updated_at) + 17).toISOString().replace(/(\.\d{3})Z$/, (_, fraction) => `${fraction}123+00:00`);
    return row;
  };
  class Query {
    constructor(table) { this.table = table; this.filters = []; this.op = 'read'; }
    select(columns) { this.columns = columns && columns !== '*' ? columns.split(',').map(column => column.trim()) : null; return this; } eq(key, value) { this.filters.push(row => field(row, key) === value); return this; }
    like(key, pattern) { const regex = new RegExp('^' + pattern.replace(/[.*+?^${}()|[\]\\]/g, '\\$&').replace(/%/g, '.*').replace(/_/g, '.') + '$'); this.filters.push(row => regex.test(row[key])); return this; }
    contains(key, value) { this.filters.push(row => Object.entries(value).every(([name, expected]) => Array.isArray(expected) ? expected.every(item => row[key]?.[name]?.includes(item)) : row[key]?.[name] === expected)); return this; }
    order() { return this; } range(start, end) { this.page = [start, end]; return this; } limit(limit) { this.page = [0, limit - 1]; return this; }
    maybeSingle() { this.one = true; return this; } single() { this.one = true; return this; }
    insert(value) { this.op = 'insert'; this.value = value; return this; } update(value) { this.op = 'update'; this.value = value; return this; }
    then(ok, fail) {
      return Promise.resolve().then(() => {
        if (db.fail === `${this.table}:${this.op}`) return { data: null, error: { code: 'FAILED' } };
        const table = db.tables[this.table] ||= []; let matched = table.filter(row => this.filters.every(filter => filter(row)));
        if (this.op === 'insert') {
          if (table.some(row => row.game_id === this.value.game_id)) return { data: null, error: { code: '23505' } };
          const added = { id: String(++db.seq), ...persisted(this.value) }; table.push(added); matched = [added]; db.writes.push({ table: this.table, ...structuredClone(this.value) });
        } else if (this.op === 'update') {
          if (db.conflictOnce) { db.conflictOnce = false; return { data: null, error: null }; }
          matched.forEach(row => Object.assign(row, persisted(this.value))); if (matched.length) db.writes.push({ table: this.table, ...structuredClone(this.value) });
        }
        if (this.page) matched = matched.slice(this.page[0], this.page[1] + 1);
        if (this.columns) matched = matched.map(row => Object.fromEntries(this.columns.filter(column => Object.hasOwn(row, column)).map(column => [column, row[column]])));
        return { data: structuredClone(this.one ? matched[0] || null : matched), error: null };
      }).then(ok, fail);
    }
  }
  const admin = { from: table => new Query(table), auth: { admin: { getUserById: async id => ({ data: { user: db.users[id] || null } }), listUsers: async () => ({ data: { users: Object.values(db.users) } }) } } };
  return { createAdminClient: () => admin, fetchAllUsers: async () => Object.values(db.users) };
});
vi.mock('./learning-journey-curriculum', () => {
  const worlds = [{ id: 'T01', title: 'المدرسة', enabled: true }];
  const goals = ['oral', 'writing'].map(mode => ({ id: `T01-${mode}`, worldId: 'T01', title: mode, childPrompt: 'أجب', teacherAim: 'ألاحظ', enabled: true, prerequisites: [], learning: { steps: ['تعلم'], example: 'مثال', teacherInstructions: 'تفصيل تعليم المعلم' }, check: { mode, prompt: 'أجب', teacherInstructions: 'تعليمة خاصة بالمعلم' }, help: { steps: ['نموذج'], teacherInstructions: 'تفصيل دعم المعلم' }, imageUrl: '/book.png', audioUrl: '/book.mp3', imageEnabled: true, audioEnabled: true }));
  return { normalizeJourneyCurriculum: config => ({ worlds: worlds.map(world => ({ ...world, ...config.worlds?.find(item => item.id === world.id) })), goals: goals.map(goal => ({ ...goal, ...config.goals?.find(item => item.id === goal.id) })), validationIssues: [] }) };
});
vi.mock('./learning-journey-sources', () => ({ loadLearningJourneySources: async () => ({ content: { pictureQuest: { epoch: 1, words: [{ id: 'book', label: 'كِتابٌ', topicId: 'school', stage: 1, enabled: true }] } }, sources: [{ id: 'picture-quest', status: 'ready' }], versions: { 'picture-quest': 'source-v1' } }) }));
vi.mock('./learning-journey-catalog', () => ({
  journeyMediaUrl: value => typeof value === 'string' && (/^\/(?!\/)/.test(value) || /^https:\/\//.test(value)) ? value : '',
  buildLearningJourneyCatalog: () => ({ sources: [], summary: {}, activities: [{ id: 'picture-quest:topic:school', title: 'المدرسة', kind: 'source', enabled: true, goalIds: [], source: { app: 'picture-quest', itemId: 'school', topicId: 'school', itemIds: ['book'], contentVersion: 'source-v1', href: '/library/game' }, evidence: { kind: 'written-match', limits: 'مطابقة كلمة مكتوبة؛ ليست نطقاً' } }] }),
}));

import { freshJourneyState, applyJourneyAction, validateJourneyAction, journeyGoalProgress } from './learning-journey-state';
import { createAdminClient } from './supabase-admin';
import { resolveJourneyAccess, journeyStateKey, journeyGrantKey } from './learning-journey-access';
import { changeJourneyState, composeJourneyCatalog, validateJourneyConfig } from './learning-journey-server';
import { pictureJourneyEvidence, letterJourneyEvidence, sentenceJourneyEvidence } from './learning-journey-evidence';
import { sentenceContentStamp } from './sentence-learning';
import { journeyUploadType } from './learning-journey-upload';
import * as api from '../app/api/learning-journey/route';
import * as reviews from '../app/api/learning-journey/reviews/route';
import * as manage from '../app/api/learning-journey/manage/route';

const user = (id, role = 'student') => ({ id, email: `${id}@example.test`, app_metadata: { role }, user_metadata: { full_name: role } });
const identity = { id: STUDENT, role: 'student', preview: false };
const activity = (mode = 'oral') => ({ id: `goal:T01-${mode}`, goalId: `T01-${mode}`, goalIds: [`T01-${mode}`], kind: 'goal', enabled: true, title: 'أتعلم', modality: mode, contentVersion: 'v1', check: { mode }, help: { steps: ['نموذج'] } });
const action = (type, data = {}) => ({ action: type, requestId: randomUUID(), ...data });
const request = (body, method = 'POST', suffix = '') => new Request(`https://www.aarem.net/api/learning-journey${suffix}`, { method, ...(body ? { body: JSON.stringify(body) } : {}) });
async function call(body, route = api, method = 'POST', suffix = '?child=self') { const response = await route[method](request(body, method, suffix)); return { status: response.status, body: await response.json(), headers: response.headers }; }
async function start(mode = 'oral') { const result = await call(action('start', { activityId: `goal:T01-${mode}` })); expect(result.status).toBe(200); return result.body; }
const stateRow = id => db.tables.game_settings.find(row => row.game_id === `learning-journey:v1:state:${id}`);
beforeEach(() => {
  db.users = Object.fromEntries([user(STUDENT), user(SIBLING), user(CHILD), user(TEACHER, 'teacher'), user(ADMIN, 'admin')].map(item => [item.id, item]));
  db.user = db.users[STUDENT]; db.cookie = null; db.fail = null; db.writes = []; db.seq = 0; db.conflictOnce = false; db.timestampMode = null;
  db.tables = { game_settings: [], students: [{ id: CHILD, parent_user_id: STUDENT, full_name: 'طفل', is_active: true }], user_points: [{ user_id: STUDENT, total: 90 }], game_results: [], points_log: [] };
});

describe('journey evidence and review state', () => {
  it('يحفظ النص والموضع والمساعدة عند الاستئناف، ولا يصحّح الكتابة من زر الإرسال', () => {
    let state = freshJourneyState(identity); const task = activity('writing');
    state = applyJourneyAction(state, action('start', { activityId: task.id }), { activity: task, actorId: STUDENT }).state;
    const attemptId = state.activeAttemptId;
    state = applyJourneyAction(state, action('save-draft', { attemptId, draftText: 'هذا كتاب', step: 'check' }), { actorId: STUDENT }).state;
    state = applyJourneyAction(state, action('help', { attemptId }), { activity: task, actorId: STUDENT }).state;
    state = applyJourneyAction(state, action('resume', { attemptId }), { actorId: STUDENT }).state;
    expect(state.attempts[0]).toMatchObject({ draftText: 'هذا كتاب', helpUsed: true, step: 'check' });
    state = applyJourneyAction(state, action('submit', { attemptId }), { activity: task, actorId: STUDENT }).state;
    expect(state.attempts[0]).toMatchObject({ status: 'pending-review', submission: { mode: 'typed-writing', text: 'هذا كتاب' }, observation: null });
    state = applyJourneyAction(state, action('observe', { attemptId, observed: { rating: 'independent', note: 'شهدت العمل' } }), { actorId: TEACHER }).state;
    expect(state.attempts[0].observation).toMatchObject({ requestedRating: 'independent', rating: 'supported', reviewerId: TEACHER });
    state = applyJourneyAction(state, action('start', { activityId: task.id }), { activity: task, actorId: STUDENT }).state;
    expect(state.attempts).toHaveLength(2); expect(state.observations).toHaveLength(1);
  });
  it('الإنجاز الشفهي ينتظر المعلم، والغموض ليس حكماً بالفشل، ولا يقبل grade من الطالب', async () => {
    const initial = await start(); const attemptId = initial.state.activeAttempt.id;
    const forged = await call(action('submit', { attemptId, grade: 'independent' })); expect(forged.status).toBe(400);
    const submitted = await call(action('submit', { attemptId })); expect(submitted.body.state.activeAttempt.status).toBe('awaiting-teacher');
    expect((await call(action('observe', { attemptId, observed: { rating: 'independent' } }))).status).toBe(403);
    db.user = db.users[ADMIN];
    const reviewed = await call(action('observe', { studentId: STUDENT, attemptId, observed: { rating: 'unclear' } }));
    expect(reviewed.status).toBe(200); expect(reviewed.body.state.goalProgress['T01-oral'].status).toBe('unclear');
    expect(reviewed.body.state.activeAttempt.observation.rating).toBe('unclear');
  });
  it('الفتح والسجل السابق لا يكملان الزيارة؛ الدليل الجديد يبقى محصوراً بالمصدر', () => {
    const source = { id: 'source', kind: 'source', enabled: true, contentVersion: 'v1', goalIds: ['T01-oral'], evidence: { kind: 'written-match' } };
    let state = applyJourneyAction(freshJourneyState(identity), action('start', { activityId: source.id, goalId: 'T01-oral' }), { activity: source, sourceSnapshot: { status: 'available', records: [{ key: 'old' }] }, actorId: STUDENT }).state;
    const attemptId = state.activeAttemptId;
    expect(state.attempts[0].status).toBe('in-progress');
    state = applyJourneyAction(state, action('refresh-source', { attemptId }), { activity: source, sourceSnapshot: { status: 'available', records: [{ key: 'old', independent: true }] }, actorId: STUDENT }).state;
    expect(state.attempts[0]).toMatchObject({ status: 'in-progress', sourceEvidence: { status: 'previous-records-only', independentCount: 0 } });
    state = applyJourneyAction(state, action('refresh-source', { attemptId }), { activity: source, sourceSnapshot: { status: 'available', records: [{ key: 'old' }, { key: 'new', independent: true }] }, actorId: STUDENT }).state;
    expect(state.attempts[0].status).toBe('completed'); expect(state.attempts[0].sourceEvidence.independentCount).toBe(1);
    expect(journeyGoalProgress(state, [activity()])['T01-oral'].status).toBe('not-started');
  });
  it('يحتفظ بالعمل القديم عند تبديل المحتوى ويمنع إرساله كتحقق النسخة الجديدة', () => {
    const task = activity(); const started = applyJourneyAction(freshJourneyState(identity), action('start', { activityId: task.id }), { activity: task, actorId: STUDENT }).state;
    expect(() => applyJourneyAction(started, action('submit', { attemptId: started.activeAttemptId }), { activity: { ...task, contentVersion: 'v2' }, actorId: STUDENT })).toThrow(/تغيّر/);
    expect(started.attempts[0].status).toBe('in-progress');
    expect(journeyGoalProgress(started, [{ ...task, contentVersion: 'v2' }])['T01-oral'].status).toBe('content-changed');
  });
});

describe('journey authorization, atomic writes, and API', () => {
  it.each(['postgres', 'trigger'])('returns persisted versions through consecutive preview writes (%s), preserving replay and stale-version guards', async timestampMode => {
    db.timestampMode = timestampMode; db.user = db.users[TEACHER];
    const key = journeyStateKey({ id: TEACHER, preview: true });
    const persistedRow = () => db.tables.game_settings.find(row => row.game_id === key);
    const started = await call(action('start', { activityId: 'goal:T01-oral', version: null }));
    expect(started.status).toBe(200);
    expect(started.body.state.version).toBe(persistedRow().updated_at);
    expect(started.body.state.version).not.toBe(db.writes.at(-1).updated_at);
    const attemptId = started.body.state.activeAttempt.id;
    const ready = await call(action('save-draft', { attemptId, step: 'check', version: started.body.state.version }));
    expect(ready.status).toBe(200); expect(ready.body.state.version).toBe(persistedRow().updated_at);
    const help = action('help', { attemptId, version: ready.body.state.version });
    const helped = await call(help);
    expect(helped.status).toBe(200); expect(helped.body.state.version).toBe(persistedRow().updated_at);
    const writes = db.writes.length;
    const repeated = await call(help);
    expect(repeated.status).toBe(200); expect(repeated.body.state.version).toBe(helped.body.state.version);
    expect(repeated.body.state.activeAttempt.assistance).toHaveLength(1); expect(db.writes).toHaveLength(writes);
    expect((await call(action('submit', { attemptId, version: ready.body.state.version }))).status).toBe(409);
    const submitted = await call(action('submit', { attemptId, version: helped.body.state.version }));
    expect(submitted.status).toBe(200); expect(submitted.body.state.version).toBe(persistedRow().updated_at);
    const reviewed = await call(action('observe', { studentId: TEACHER, attemptId, observed: { rating: 'independent' }, version: submitted.body.state.version }));
    expect(reviewed.status).toBe(200); expect(reviewed.body.state.version).toBe(persistedRow().updated_at);
    expect(reviewed.body.state.activeAttempt.observation.rating).toBe('supported');
    expect(persistedRow().settings.observations).toHaveLength(1);
  });
  it('يرفض الدور المزوّر والحساب الموقوف، ويعزل الطفل الصريح والكوكي القديم', async () => {
    db.user = { ...user(STUDENT), app_metadata: {}, user_metadata: { role: 'admin' } };
    expect((await call(null, api, 'GET')).status).toBe(401);
    db.user = { ...user(STUDENT), app_metadata: { role: 'student', status: 'suspended' } };
    expect((await call(null, api, 'GET')).status).toBe(401); db.user = db.users[STUDENT];
    expect((await call(null, api, 'GET', `?child=${SIBLING}`)).status).toBe(403);
    db.cookie = SIBLING; expect((await call(null, api, 'GET', '')).status).toBe(403);
    const child = await call(action('start', { activityId: 'goal:T01-oral' }), api, 'POST', `?child=${CHILD}`);
    expect(child.body.identity.id).toBe(CHILD); expect(stateRow(STUDENT)).toBeUndefined();
    expect((await call(action('resume', { attemptId: child.body.state.activeAttempt.id }))).status).toBe(404);
    db.users[CHILD].app_metadata.status = 'suspended'; expect((await call(null, api, 'GET', `?child=${CHILD}`)).status).toBe(404);
  });
  it('لا تمنح أسماء المعلم أو البريد حق المراجعة؛ UUID grant فقط، والإلغاء فوري', async () => {
    await start(); db.user = db.users[TEACHER];
    expect((await call(null, reviews, 'GET', `?studentId=${STUDENT}`)).status).toBe(403);
    db.tables.game_settings.push({ game_id: journeyGrantKey(STUDENT), settings: { studentId: STUDENT, teacherIds: [TEACHER] }, updated_at: '2026-12-09T01:00:00Z' });
    const granted = await call(null, reviews, 'GET', `?studentId=${STUDENT}`); expect(granted.status).toBe(200);
    expect(granted.body.catalog.goals[0].check.teacherInstructions).toBeTruthy();
    expect(granted.body.catalog.goals[0].learning.teacherInstructions).toBeTruthy();
    expect(granted.body.catalog.goals[0].help.teacherInstructions).toBeTruthy();
    expect((await call(null, reviews, 'GET')).body.students.map(item => item.id)).toEqual([STUDENT]);
    db.tables.game_settings.find(row => row.game_id === journeyGrantKey(STUDENT)).settings.teacherIds = [];
    expect((await call(null, reviews, 'GET', `?studentId=${STUDENT}`)).status).toBe(403);
    expect((await call(null, manage, 'GET')).status).toBe(403);
  });
  it('إعادة الطلب لا تكرر المحاولة أو الحكم والتعارض لا يمس السجل', async () => {
    const body = action('start', { activityId: 'goal:T01-oral', version: null });
    const first = await call(body); const again = await call(body);
    expect(first.status).toBe(200); expect(again.status).toBe(200); expect(again.body.state.attempts).toHaveLength(1);
    expect((await call({ ...body, activityId: 'goal:T01-writing' })).status).toBe(409);
    expect((await call(action('help', { attemptId: first.body.state.activeAttempt.id, version: null }))).status).toBe(409);
    expect(stateRow(STUDENT).settings.attempts[0].helpUsed).toBe(false);
    db.conflictOnce = true;
    const helped = await call(action('help', { attemptId: first.body.state.activeAttempt.id })); expect(helped.status).toBe(200);
    expect(helped.body.state.activeAttempt.assistance).toHaveLength(1);
  });
  it('لا تكشف تعليمات التحقق للطالب ولا تكتب نقاطاً أو جداول الألعاب، والمعاينة منفصلة', async () => {
    const initial = await start(); expect(initial.headers).toBeUndefined();
    expect(initial.catalog.goals[0].check.teacherInstructions).toBeUndefined();
    for (const section of ['learning', 'help']) {
      expect(initial.catalog.goals[0][section].teacherInstructions).toBeUndefined();
      expect(initial.state.activeAttempt.snapshot[section].teacherInstructions).toBeUndefined();
    }
    const get = await call(null, api, 'GET'); expect(get.headers.get('cache-control')).toContain('private, no-store');
    db.user = db.users[TEACHER]; const preview = await start();
    expect(preview.identity.preview).toBe(true); expect(db.tables.game_settings.some(row => row.game_id === journeyStateKey({ id: TEACHER, preview: true }))).toBe(true);
    expect(db.tables.user_points).toEqual([{ user_id: STUDENT, total: 90 }]); expect(db.tables.game_results).toEqual([]); expect(db.tables.points_log).toEqual([]);
    expect(db.writes.every(write => write.table === 'game_settings' && write.game_id.startsWith('learning-journey:v1:'))).toBe(true);
  });
  it('فشل قراءة سجل مصدر لا يبدأ محاولة صفرية ولا يطمس المحاولة القائمة', async () => {
    const body = action('start', { activityId: 'picture-quest:topic:school' });
    db.fail = 'game_settings:read'; expect((await call(body)).status).toBe(503); expect(db.writes).toHaveLength(0);
    db.fail = null; const opened = await call(body); expect(opened.status).toBe(200);
    const before = structuredClone(stateRow(STUDENT).settings);
    db.fail = 'game_settings:read'; expect((await call(action('refresh-source', { attemptId: opened.body.state.activeAttempt.id }))).status).toBe(503);
    expect(stateRow(STUDENT).settings).toEqual(before);
  });
  it('يحافظ تعطيل العالم على مفاتيح الهدف وملفات الوسائط ونسخة حفظ الإدارة', async () => {
    db.user = db.users[ADMIN]; const initial = await call(null, manage, 'GET'); expect(initial.status).toBe(200); expect(initial.body.reviewers.some(item => item.id === TEACHER)).toBe(true);
    const config = initial.body.config; config.worlds[0].enabled = false; config.goals[0].imageEnabled = false; config.goals[0].audioEnabled = false;
    const saved = await call({ action: 'save-config', version: initial.body.version, config }, manage, 'PUT'); expect(saved.status).toBe(200);
    expect(saved.body.config.goals[0]).toMatchObject({ enabled: true, imageUrl: '/book.png', audioUrl: '/book.mp3', imageEnabled: false, audioEnabled: false });
    expect(saved.body.catalog.activities.find(item => item.id === 'goal:T01-oral').enabled).toBe(false);
    expect((await call({ action: 'save-config', version: initial.body.version, config }, manage, 'PUT')).status).toBe(409);
  });
});

describe('source evidence boundaries and upload validation', () => {
  it('يفصل خطأ/مساعدة المصدر ويطابق الهوية والنص الحالي والحرف، ولا يثبت النطق', () => {
    const bank = { words: [{ id: 'book', label: 'كتاب', enabled: true, topicId: 'school', stage: 1 }] }, task = { source: { topicId: 'school' } };
    const source = { events: [{ id: 'e', roundId: 'r', wordId: 'book', word: 'كتاب', right: true, assisted: true, trace: 'verified', selection: { topicId: 'school', stage: 1 } }], attempts: { first: { id: 'r', completed: [{ id: 'book', word: 'كتاب', right: true, assisted: true }] } } };
    expect(pictureJourneyEvidence(bank, source, task)).toEqual([{ key: 'r:book', itemId: 'book', independent: false, kind: 'written-match' }]);
    const stableKey = pictureJourneyEvidence(bank, { ...source, events: [] }, task)[0].key; expect(stableKey).toBe('r:book');
    expect(pictureJourneyEvidence({ words: [{ ...bank.words[0], label: 'قلم' }] }, source, task)).toEqual([]);
    const words = [{ id: 'w1', word: 'ك_اب', missing_letter: 'ت', category: 'المدرسة', is_active: true }];
    const round = { id: 'r', userId: STUDENT, game: 'letter_catcher', preview: false, category: 'المدرسة', items: words, questions: [{ id: 'w1', expected: 'ت' }], answers: [{ done: true, right: true, wrong: 0, hints: 0, status: 'solved' }] };
    expect(letterJourneyEvidence(words, [round], STUDENT, { source: { category: 'المدرسة' } })[0].independent).toBe(true);
    expect(letterJourneyEvidence(words, [{ ...round, userId: SIBLING }], STUDENT, { source: { category: 'المدرسة' } })).toEqual([]);
    expect(letterJourneyEvidence([{ ...words[0], missing_letter: 'ق' }], [round], STUDENT, { source: { category: 'المدرسة' } })).toEqual([]);
  });
  it('تغيّر الجملة يبطل مطابقة سجلها، وانقطاع نافذة الأحداث لا يصنع إنجازاً جديداً', () => {
    const item = { id: 's1', words: ['هذا', 'كتاب'], bank: ['هذا', 'كتاب'], enabled: true };
    const mark = { id: item.id, stamp: sentenceContentStamp(item), at: 10, independent: true };
    expect(sentenceJourneyEvidence({ lessons: [item] }, { completed: [mark] })).toHaveLength(1);
    expect(sentenceJourneyEvidence({ lessons: [{ ...item, words: ['هذه', 'حقيبة'] }] }, { completed: [mark] })).toEqual([]);
  });
  it('يرفض SVG/ملفاً متنكرًا ويقبل توقيع صورة وصوت مثبتين', () => {
    expect(() => journeyUploadType({ type: 'image/svg+xml', name: 'x.svg' }, 'image', new Uint8Array(30))).toThrow();
    expect(() => journeyUploadType({ type: 'image/png', name: 'x.png' }, 'image', new Uint8Array(30))).toThrow();
    const png = Uint8Array.from([137,80,78,71,13,10,26,10,0,0,0,0]); expect(journeyUploadType({ type: 'image/png' }, 'image', png).ext).toBe('png');
    const mp3 = Uint8Array.from([73,68,51,0,0,0,0,0,0,0,0,0]); expect(journeyUploadType({ type: 'audio/mpeg', name: 'x.mp3' }, 'audio', mp3).ext).toBe('mp3');
    expect(() => journeyUploadType({ type: 'audio/mpeg', name: 'x.mp3' }, 'audio', png)).toThrow();
  });
});
