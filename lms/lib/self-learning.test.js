import { beforeEach, describe, expect, it, vi } from 'vitest';
import { randomUUID } from 'node:crypto';

const db = vi.hoisted(() => ({ user: null, users: {}, tables: {}, catalog: null, writes: [], reads: [], cookie: null, fail: null, conflictOnce: false, configGate: null, sourceReads: 0 }));
const PARENT = '11111111-1111-4111-8111-111111111111', CHILD = '22222222-2222-4222-8222-222222222222', SIBLING = '33333333-3333-4333-8333-333333333333';
const TEACHER = '44444444-4444-4444-8444-444444444444', ADMIN = '55555555-5555-4555-8555-555555555555', FOREIGN = '66666666-6666-4666-8666-666666666666';
vi.mock('next/headers', () => ({ cookies: () => ({ get: () => db.cookie ? { value: db.cookie } : undefined }) }));
vi.mock('./supabase-server', () => ({ createClient: () => ({ auth: { getUser: async () => ({ data: { user: db.user } }) } }) }));
vi.mock('./supabase-admin', () => {
  const field = (row, key) => key.includes('->>') ? String(row[key.split('->>')[0]]?.[key.split('->>')[1]]) : row[key];
  class Query {
    constructor(table) { this.table = table; this.filters = []; this.conditions = []; this.op = 'read'; }
    select(columns) { this.columns = columns?.split(',').map(column => column.trim()); return this; }
    eq(key, value) { this.filters.push(row => field(row, key) === value); this.conditions.push([key, value]); return this; }
    like(key, pattern) { this.filters.push(row => String(row[key]).startsWith(pattern.replace(/%$/, ''))); return this; }
    contains(key, value) { this.filters.push(row => Object.entries(value).every(([name, expected]) => expected.every(item => row[key]?.[name]?.includes(item)))); return this; }
    order() { return this; } range(start, end) { this.page = [start, end]; return this; }
    maybeSingle() { this.one = true; return this; } single() { this.one = true; return this; }
    update(value) { this.op = 'update'; this.value = value; return this; } insert(value) { this.op = 'insert'; this.value = value; return this; }
    then(resolve, reject) { return Promise.resolve().then(async () => {
      if (this.op === 'read') db.reads.push({ table: this.table, columns: this.columns, conditions: this.conditions });
      if (db.configGate && this.conditions.some(([key, value]) => key === 'game_id' && value === 'learning-journey:v1:config')) await db.configGate;
      if (db.fail === `${this.table}:${this.op}`) return { data: null, error: { code: 'FAILED' } };
      const table = db.tables[this.table] ||= []; let rows = table.filter(row => this.filters.every(filter => filter(row)));
      if (this.op !== 'read') {
        const value = structuredClone(this.value);
        value.updated_at = new Date(Date.parse(value.updated_at) + 17).toISOString().replace(/(\.\d{3})Z$/, (_, fraction) => `${fraction}123+00:00`);
        if (this.op === 'insert') {
          if (table.some(row => row.game_id === value.game_id)) return { data: null, error: { code: '23505' } };
          table.push(value); rows = [value];
        } else {
          if (db.conflictOnce) { db.conflictOnce = false; return { data: null, error: null }; }
          rows.forEach(row => Object.assign(row, value));
        }
        if (rows.length) db.writes.push({ table: this.table, ...structuredClone(value) });
      }
      if (this.page) rows = rows.slice(this.page[0], this.page[1] + 1);
      if (this.columns) rows = rows.map(row => Object.fromEntries(this.columns.map(column => {
        const [alias, expression = alias] = column.split(':');
        const [field, child] = expression.split('->');
        return [alias, child ? row[field]?.[child] ?? null : row[field]];
      }).filter(([, value]) => value !== undefined)));
      return { data: structuredClone(this.one ? rows[0] || null : rows), error: null };
    }).then(resolve, reject); }
  }
  const admin = { from: table => new Query(table), auth: { admin: { getUserById: async id => ({ data: { user: db.users[id] || null } }), listUsers: async () => ({ data: { users: Object.values(db.users) } }) } } };
  return { createAdminClient: () => admin, fetchAllUsers: async () => Object.values(db.users) };
});
vi.mock('./self-learning-sources', () => ({ loadSelfLearningSources: async () => { db.sourceReads++; return null; }, selfLearningCatalogFromSources: (_bundle, options) => {
  const catalog = structuredClone(db.catalog);
  if (options.settings.soundEnabled === false || options.settings.imageEnabled === false) catalog.modules.forEach(module => { module.available = false; });
  return catalog;
} }));

import * as api from '../app/api/learning-journey/self/route';
import * as manage from '../app/api/learning-journey/self/manage/route';
import { SELF_PREFIX, selfStateKey, publicPreparedNextSession } from './self-learning-state';
import { journeyGrantKey } from './learning-journey-access';

function fixture() {
  const steps = [
    { id: 'teach-a', kind: 'discover', imageUrl: '/a.png', audioUrl: '/a.mp3', label: 'باب', completionGate: 'audio-ended' },
    { id: 'teach-b', kind: 'discover', imageUrl: '/b.png', audioUrl: '/b.mp3', label: 'نافذة', completionGate: 'audio-ended' },
    { id: 'listen', kind: 'listen-pick', audioUrl: '/a.mp3', choices: [{ id: 'door', label: 'باب', imageUrl: '/a.png', audioUrl: '/a.mp3' }, { id: 'window', label: 'نافذة', imageUrl: '/b.png', audioUrl: '/b.mp3' }], correctChoiceId: 'door', requires: ['teach-a', 'teach-b'], feedback: { label: 'باب', imageUrl: '/a.png', audioUrl: '/a.mp3' } },
    { id: 'teach-letter', kind: 'letter-teach', imageUrl: '/a.png', audioUrl: '/b-letter.mp3', displayWord: 'باب', highlightLetter: 'ب', completionGate: 'audio-ended' },
    { id: 'letter', kind: 'letter-pick', imageUrl: '/a.png', audioUrl: '/b-letter.mp3', displayWord: '_اب', choices: [{ id: 'b', label: 'ب' }, { id: 't', label: 'ت' }], correctChoiceId: 'b', requires: ['teach-letter'], feedback: { label: 'ب', audioUrl: '/b-letter.mp3' } },
    { id: 'teach-sentence', kind: 'sentence-teach', imageUrl: '/a.png', audioUrl: '/this-door.mp3', displayText: 'هذا باب', completionGate: 'audio-ended' },
    { id: 'sentence', kind: 'sentence-build', imageUrl: '/a.png', audioUrl: '/this-door.mp3', tokens: [{ id: 'this', label: 'هذا' }, { id: 'door-1', label: 'باب' }, { id: 'door-2', label: 'باب' }, { id: 'that', label: 'تلك' }], correctTokenIds: ['this', 'door-1'], requires: ['teach-sentence'], feedback: { label: 'هذا باب', imageUrl: '/a.png', audioUrl: '/this-door.mp3' } },
  ].map(step => ({ moduleId: 'home', contentVersion: `${step.id}:v1`, mediaEnabled: { image: true, audio: true }, sourceRefs: [{ app: 'source', id: 'private-source-ref' }], target: { id: 'private-target' }, ...step }));
  return { version: 'v1', modules: [{ id: 'home', title: 'بيتي', wordIds: ['a', 'b'], stepIds: steps.map(step => step.id), contentVersion: 'home:v1', enabled: true, available: true }], steps, sources: [], gaps: [], nativeCatalog: { activities: [{ id: 'source', title: 'مكتبة', kind: 'source', href: '/library', enabled: true }] } };
}
const makeUser = (id, role = 'student') => ({ id, email: `${id}@example.test`, app_metadata: { role }, user_metadata: { full_name: role } });
const command = (action, fields = {}) => ({ action, requestId: randomUUID(), ...fields });
async function call(body, { route = api, method = body ? 'POST' : 'GET', child = 'self' } = {}) {
  const request = new Request(`https://www.aarem.net/api/learning-journey/self?child=${child}`, { method, ...(body ? { body: JSON.stringify(body) } : {}) });
  const response = await route[method](request); return { status: response.status, body: await response.json(), headers: response.headers };
}
async function start(child = 'self') { const result = await call(command('start', { moduleId: 'home', version: null }), { child }); expect(result.status).toBe(200); return result.body; }
async function send(data, action, extra = {}, child = 'self') {
  return call(command(action, { sessionId: data.state.session.id, stepId: data.state.session.currentStep?.id, version: data.state.version, ...extra }), { child });
}
async function advance(data) {
  let result = await send(data, 'audio-ended'); expect(result.status).toBe(200);
  result = await send(result.body, 'next'); expect(result.status).toBe(200); return result.body;
}
async function atListen() { let data = await start(); data = await advance(data); return advance(data); }
const ownState = (id = PARENT, preview = false) => db.tables.game_settings.find(row => row.game_id === selfStateKey({ id, preview }));
beforeEach(() => {
  db.users = Object.fromEntries([makeUser(PARENT), makeUser(CHILD), makeUser(SIBLING), makeUser(FOREIGN), makeUser(TEACHER, 'teacher'), makeUser(ADMIN, 'admin')].map(user => [user.id, user]));
  db.user = db.users[PARENT]; db.catalog = fixture(); db.cookie = null; db.writes = []; db.reads = []; db.fail = null; db.conflictOnce = false; db.configGate = null; db.sourceReads = 0;
  db.tables = { game_settings: [{ game_id: `learning-journey:v1:state:${PARENT}`, settings: { legacyTeacherNote: 'OLD_PRIVATE_TEACHER_RECORD' }, updated_at: '2026-12-09T01:00:00+00:00' }],
    students: [{ id: CHILD, parent_user_id: PARENT, full_name: 'طفل', is_active: true }, { id: SIBLING, parent_user_id: PARENT, full_name: 'أخ', is_active: true }], user_points: [{ user_id: PARENT, total: 90 }], points_log: [], game_results: [] };
});

describe('self learning server-owned journey', () => {
  it('يفحص المسار الجلسة الحالية ويرفض الغائب والمعلق قبل قراءة المحتوى أو الكتابة', async () => {
    db.user = null;
    for (const body of [null, command('start', { moduleId: 'home', version: null })]) expect((await call(body)).status).toBe(401);
    db.user = { ...db.users[PARENT], app_metadata: { role: 'student', suspended: true, status: 'suspended' } };
    for (const body of [null, command('start', { moduleId: 'home', version: null })]) expect((await call(body)).status).toBe(401);
    expect(db.sourceReads).toBe(0);
    expect(db.writes).toHaveLength(0);
  });
  it.each(['discover', 'word-teach', 'letter-teach', 'sentence-teach'])('يحفظ انتهاء نموذج %s والانتقال مرة واحدة في الطلب نفسه', async kind => {
    db.catalog.steps[0].kind = kind;
    const data = await start();
    const body = command('next', { sessionId: data.state.session.id, stepId: data.state.session.currentStep.id, version: data.state.version, audioCompleted: true });
    const before = structuredClone(ownState());
    expect((await send(data, 'next')).status).toBe(409);
    db.fail = 'game_settings:update';
    expect((await call(body)).status).toBe(503);
    expect(ownState()).toEqual(before);
    db.fail = null; db.conflictOnce = true;
    const next = await call(body);
    expect(next.status).toBe(200);
    expect(next.body.state.session).toMatchObject({ stepIndex: 1, currentStep: { id: 'teach-b', audioReady: false } });
    const session = ownState().settings.sessions[0], completed = session.steps[0];
    expect(completed.audioReady).toBe(true);
    expect(completed.completedAt).toBeTruthy();
    expect(completed.exposures.map(item => item.kind)).toEqual(['model-offered', 'model-audio-reported-ended']);
    expect(session.evidence).toHaveLength(0);
    expect(session.events.filter(event => event.action === 'next')).toHaveLength(1);
    const writes = db.writes.length;
    expect((await call(body)).status).toBe(200);
    expect(db.writes).toHaveLength(writes);
    const { audioCompleted: _flag, ...differentBody } = body;
    expect((await call(differentBody)).status).toBe(409);
  });
  it('يرفض انتقال النموذج المدمج عند تغير النسخة أو توقف الوسيط دون تغيير المحاولة', async () => {
    const data = await start(), before = structuredClone(ownState());
    for (const audioCompleted of [false, 'true', 1, null]) expect((await send(data, 'next', { audioCompleted })).status).toBe(400);
    expect((await send(data, 'next', { audioCompleted: true, version: 'stale' })).status).toBe(409);
    expect((await send(data, 'next', { audioCompleted: true, stepId: 'teach-b' })).status).toBe(409);
    db.catalog.steps[0].mediaEnabled.audio = false;
    expect((await send(data, 'next', { audioCompleted: true })).status).toBe(409);
    db.catalog.steps[0].mediaEnabled.audio = true;
    db.catalog.modules[0].contentVersion = 'changed';
    expect((await send(data, 'next', { audioCompleted: true })).status).toBe(409);
    expect(ownState()).toEqual(before);
  });
  it('يجهز شاشة تالية واحدة بلا حفظ أو كشف حل ولا يقبل إجاباتها قبل الانتقال', async () => {
    let data = await start();
    const saved = structuredClone(ownState()), session = ownState().settings.sessions[0];
    const prepared = publicPreparedNextSession(session, db.catalog);
    expect(prepared).toMatchObject({ id: session.id, moduleId: 'home', stepIndex: 1, currentStep: { id: 'teach-b', audioReady: false, canNext: false } });
    expect(prepared.feedback).toBeNull();
    expect(ownState()).toEqual(saved);
    expect((await send(data, 'audio-ended', { stepId: prepared.currentStep.id })).status).toBe(409);
    data = (await send(data, 'next', { audioCompleted: true })).body;
    const choicePreview = publicPreparedNextSession(ownState().settings.sessions[0], db.catalog);
    expect(choicePreview.currentStep.kind).toBe('listen-pick');
    expect(choicePreview.currentStep.choices.every(choice => !choice.label && !choice.audioUrl && !['door', 'window'].includes(choice.id))).toBe(true);
    for (const secret of ['correctChoiceId', 'correctTokenIds', 'private-source-ref', 'private-target']) expect(JSON.stringify(choicePreview)).not.toContain(secret);
    data = (await send(data, 'next', { audioCompleted: true })).body;
    expect(publicPreparedNextSession(ownState().settings.sessions[0], db.catalog)).toBeNull();
    const step = data.state.session.currentStep;
    data = (await send(data, 'answer', { choiceId: step.choices.find(choice => choice.imageUrl === '/b.png').id, audioCompleted: true })).body;
    expect(publicPreparedNextSession(ownState().settings.sessions[0], db.catalog)).toBeNull();
    data = (await send(data, 'help')).body;
    expect(publicPreparedNextSession(ownState().settings.sessions[0], db.catalog)).toBeNull();
    data = (await send(data, 'retry')).body;
    data = (await send(data, 'answer', { choiceId: step.choices.find(choice => choice.imageUrl === '/a.png').id })).body;
    expect(publicPreparedNextSession(ownState().settings.sessions[0], db.catalog)).toMatchObject({ stepIndex: 3, currentStep: { id: 'teach-letter' } });
  });
  it('لا يجهز شاشة من وحدة معطلة أو محتوى قديم أو نهاية غير محفوظة', async () => {
    await start();
    const session = ownState().settings.sessions[0];
    const invalid = structuredClone(db.catalog); invalid.modules[0].contentVersion = 'changed';
    expect(publicPreparedNextSession(session, invalid)).toBeNull();
    invalid.modules[0].contentVersion = session.contentVersion; invalid.steps[1].mediaEnabled.audio = false;
    expect(publicPreparedNextSession(session, invalid)).toBeNull();
    expect(publicPreparedNextSession({ ...session, status: 'completed' }, db.catalog)).toBeNull();
    expect(publicPreparedNextSession({ ...session, stepIndex: db.catalog.modules[0].stepIds.length - 1 }, db.catalog)).toBeNull();
    expect(publicPreparedNextSession(null, db.catalog)).toBeNull();
  });
  it.each([
    ['listen-pick', 'listen'], ['word-pick', 'listen'], ['letter-pick', 'letter'], ['sentence-build', 'sentence'],
  ])('يحفظ تقرير انتهاء الصوت مع إجابة %s دون طلب حفظ منفصل', async (kind, id) => {
    db.catalog.modules[0].stepIds = [id];
    const privateStep = db.catalog.steps.find(step => step.id === id);
    privateStep.kind = kind; privateStep.requires = [];
    const data = await start(), step = data.state.session.currentStep;
    const answer = kind === 'sentence-build'
      ? { tokenIds: ['هذا', 'باب'].map(text => step.tokens.find(token => token.text === text).id) }
      : { choiceId: step.choices.find(choice => kind === 'listen-pick' ? choice.imageUrl === '/a.png' : choice.label === (kind === 'letter-pick' ? 'ب' : 'باب')).id };
    expect(step.audioReady).toBe(false);
    expect((await send(data, 'answer', answer)).status).toBe(409);
    expect(ownState().settings.sessions[0].steps[0].audioReady).toBe(false);
    db.conflictOnce = true;
    const body = command('answer', { sessionId: data.state.session.id, stepId: step.id, version: data.state.version, ...answer, audioCompleted: true });
    const answered = await call(body);
    expect(answered.status).toBe(200);
    expect(answered.body.state.session.currentStep).toMatchObject({ audioReady: true, canNext: true });
    expect(answered.body.state.session.feedback).toMatchObject({ correct: true, assisted: false });
    const record = ownState().settings.sessions[0].steps[0];
    expect(record.exposures).toEqual([expect.objectContaining({ id: body.requestId, kind: 'stimulus-audio-reported-ended' })]);
    expect(record.answers).toHaveLength(1);
    expect(ownState().settings.sessions[0].evidence).toHaveLength(1);
    const writes = db.writes.length;
    expect((await call(body)).status).toBe(200);
    expect(db.writes).toHaveLength(writes);
    const { audioCompleted: _flag, ...changedRetry } = body;
    expect((await call(changedRetry)).status).toBe(409);
    expect(db.writes).toHaveLength(writes);
  });
  it('يرفض تقرير الصوت غير الصالح أو السياق الخاطئ دون حفظ الاستماع أو الإجابة', async () => {
    const data = await atListen();
    const correct = data.state.session.currentStep.choices.find(choice => choice.imageUrl === '/a.png').id;
    const before = structuredClone(ownState()), writes = db.writes.length;
    for (const audioCompleted of [false, 'true', 1, null]) expect((await send(data, 'answer', { choiceId: correct, audioCompleted })).status).toBe(400);
    for (const action of ['next', 'retry', 'audio-ended']) expect((await send(data, action, { audioCompleted: true })).status).toBe(400);
    expect((await call(command('start', { moduleId: 'home', version: data.state.version, audioCompleted: true }))).status).toBe(400);
    expect((await call(command('resume', { sessionId: data.state.session.id, version: data.state.version, audioCompleted: true }))).status).toBe(400);
    expect((await send(data, 'answer', { choiceId: correct, audioCompleted: true, stepId: 'teach-a' })).status).toBe(409);
    expect((await send(data, 'answer', { choiceId: correct, audioCompleted: true, sessionId: FOREIGN })).status).toBe(404);
    expect((await send(data, 'answer', { choiceId: correct, audioCompleted: true, version: 'stale-version' })).status).toBe(409);
    expect((await send(data, 'answer', { choiceId: 'foreign-choice', audioCompleted: true })).status).toBe(400);
    db.catalog.modules[0].contentVersion = 'changed-after-loading';
    expect((await send(data, 'answer', { choiceId: correct, audioCompleted: true })).status).toBe(409);
    expect(ownState()).toEqual(before);
    expect(db.writes).toHaveLength(writes);
  });
  it('يرفض التقرير المدمج في خطوة التعليم ويحافظ على بوابة انتهى الصوت ثم التالي', async () => {
    const data = await start(), before = structuredClone(ownState());
    expect((await send(data, 'help', { audioCompleted: true })).status).toBe(400);
    expect((await send(data, 'answer', { choiceId: 'anything', audioCompleted: true })).status).toBe(400);
    expect((await send(data, 'next')).status).toBe(409);
    expect(ownState()).toEqual(before);
    const heard = await send(data, 'audio-ended');
    expect(heard.status).toBe(200);
    expect((await send(heard.body, 'next')).status).toBe(200);
  });
  it('يجمع انتهاء الصوت والمساعدة ذرّياً وتظل الإجابة مدعومة بعد الخطأ وإعادة المحاولة', async () => {
    let data = await atListen();
    const before = data.state.session.currentStep;
    const correct = before.choices.find(choice => choice.imageUrl === '/a.png').id;
    const wrong = before.choices.find(choice => choice.imageUrl === '/b.png').id;
    data = (await send(data, 'help', { audioCompleted: true })).body;
    expect(data.state.session.currentStep).toMatchObject({ audioReady: true, helpUsed: true, canNext: false });
    expect(data.state.session.feedback).toMatchObject({ kind: 'help', assisted: true });
    const record = ownState().settings.sessions[0].steps.find(step => step.stepId === 'listen');
    expect(record.exposures.map(item => item.kind)).toEqual(['stimulus-audio-reported-ended', 'answer-model-revealed']);
    expect(ownState().settings.sessions[0].evidence).toHaveLength(0);
    data = (await send(data, 'retry')).body;
    data = (await send(data, 'answer', { choiceId: wrong, audioCompleted: true })).body;
    expect(data.state.session.feedback).toMatchObject({ correct: false, assisted: true });
    data = (await send(data, 'retry')).body;
    data = (await send(data, 'answer', { choiceId: correct })).body;
    expect(data.state.session.feedback).toMatchObject({ correct: true, assisted: true });
    expect(ownState().settings.sessions[0].evidence[0]).toMatchObject({ independent: false, assisted: true, scope: 'audio-to-picture-choice' });
  });
  it('يحمّل حالة الطفل والمحتوى بالتوازي مع إعدادات العرض دون انتظار المرجع الكبير', async () => {
    let release;
    db.configGate = new Promise(resolve => { release = resolve; });
    const pending = start();
    try {
      await vi.waitFor(() => expect(db.reads.some(read => read.conditions.some(([key, value]) => key === 'game_id' && value === selfStateKey({ id: PARENT, preview: false })))).toBe(true));
      expect(db.sourceReads).toBe(1);
      expect(db.writes).toHaveLength(0);
    } finally { release(); }
    const data = await pending;
    expect(data.state.session.currentStep.id).toBe('teach-a');
    expect(data.state.version).toBe(ownState().updated_at);
  });
  it('يحفظ إسقاط الإعدادات مفاتيح المعلم وتعديلاته دون تحميل الأهداف المرجعية', async () => {
    const config = { game_id: 'learning-journey:v1:config', settings: { settings: { motionEnabled: false, mascotEnabled: false }, activities: [{ id: 'source', title: 'عنوان المعلم', enabled: false }], goals: [{ teacherOnly: 'PRIVATE_REFERENCE_TEXT' }] } };
    db.tables.game_settings.push(config);
    const first = await call(null);
    expect(first.body.settings).toMatchObject({ enabled: true, motionEnabled: false, mascotEnabled: false });
    expect(first.body.catalog.activities.find(activity => activity.id === 'source')).toMatchObject({ title: 'عنوان المعلم', enabled: false });
    expect(JSON.stringify(first.body)).not.toContain('PRIVATE_REFERENCE_TEXT');
    const projected = db.reads.find(read => read.conditions.some(([key, value]) => key === 'game_id' && value === config.game_id));
    expect(projected.columns).toEqual(['settings:settings->settings', 'activities:settings->activities']);
    config.settings.settings.soundEnabled = false;
    expect((await call(null)).body.settings.soundEnabled).toBe(false);
  });
  it('يتعلم بالصورة والصوت دون قراءة أو معلم، ويمنع التالي قبل انتهاء النموذج', async () => {
    Object.assign(db.catalog.modules[0], { topicId: 'native-home', mapImageUrl: '/native-home.png', mapImageEnabled: true });
    const data = await start();
    expect(data.catalog.modules[0]).toMatchObject({ topicId: 'native-home', sourceTopicId: 'native-home', mapImageUrl: '/native-home.png', mapImageEnabled: true });
    expect(data.state.session.currentStep).toMatchObject({ kind: 'discover', showText: false, audioRequired: true, audioReady: false, canNext: false });
    expect((await send(data, 'next')).status).toBe(409);
    const heard = await send(data, 'audio-ended'); expect(heard.status).toBe(200);
    expect(heard.body.state.session.currentStep.canNext).toBe(true);
    expect(ownState().settings.sessions[0].evidence).toHaveLength(0);
    expect(ownState().settings.sessions[0].steps[0].exposures.map(item => item.kind)).toEqual(['model-offered', 'model-audio-reported-ended']);
    expect(JSON.stringify(data)).not.toContain('OLD_PRIVATE_TEACHER_RECORD');
    expect((await call(command('observe', { sessionId: data.state.session.id, observed: { rating: 'independent' } }))).status).toBe(400);
  });
  it('يقدم شكل كل كلمة بالصورة والصوت قبل اختيار الرسم ولا يحسب التعليم إجابة صحيحة', async () => {
    const steps = [
      { id: 'word-teach-a', kind: 'word-teach', imageUrl: '/a.png', audioUrl: '/a.mp3', displayWord: 'باب', completionGate: 'audio-ended' },
      { id: 'word-teach-b', kind: 'word-teach', imageUrl: '/b.png', audioUrl: '/b.mp3', displayWord: 'نافذة', completionGate: 'audio-ended' },
      { id: 'word-pick', kind: 'word-pick', imageUrl: '/a.png', audioUrl: '/a.mp3', choices: [{ id: 'door', label: 'باب' }, { id: 'window', label: 'نافذة' }], correctChoiceId: 'door', requires: ['word-teach-a', 'word-teach-b'], feedback: { label: 'باب', audioUrl: '/a.mp3', imageUrl: '/a.png' } },
    ].map(step => ({ ...step, moduleId: 'home', contentVersion: `${step.id}:v1`, mediaEnabled: { image: true, audio: true } }));
    db.catalog.steps = steps; db.catalog.modules[0].stepIds = steps.map(step => step.id);
    let data = await start();
    expect(data.state.session.currentStep).toMatchObject({ kind: 'word-teach', displayText: 'باب', showText: true, canNext: false });
    expect((await send(data, 'answer', { choiceId: 'door' })).status).toBe(400);
    data = await advance(data); data = await advance(data);
    expect(ownState().settings.sessions[0].evidence).toHaveLength(0);
    expect(data.state.session.currentStep).toMatchObject({ kind: 'word-pick', audioRequired: true, displayText: '' });
    expect(data.state.session.currentStep.choices.every(choice => !choice.audioUrl && !choice.imageUrl)).toBe(true);
    const choiceId = data.state.session.currentStep.choices.find(choice => choice.label === 'باب').id;
    expect((await send(data, 'answer', { choiceId })).status).toBe(409);
    data = (await send(data, 'audio-ended')).body;
    data = (await send(data, 'answer', { choiceId })).body;
    expect(data.state.session.feedback).toMatchObject({ correct: true, assisted: false });
    expect(ownState().settings.sessions[0].evidence).toEqual([expect.objectContaining({ scope: 'audio-to-written-word-choice', independent: true })]);
  });
  it('يخفي الحل والأسماء وأصوات الاختيارات، والخطأ لا يكشف الصحيح ويظل تدريباً بعد الإعادة', async () => {
    let data = await atListen(); const step = data.state.session.currentStep;
    expect(step.kind).toBe('listen-pick'); expect(step.imageUrl).toBe('');
    expect(step.choices.every(choice => !choice.label && !choice.audioUrl && !['door', 'window'].includes(choice.id))).toBe(true);
    for (const key of ['correctChoiceId', 'correctTokenIds', 'private-source-ref', 'private-target']) expect(JSON.stringify(data)).not.toContain(key);
    const right = step.choices.find(choice => choice.imageUrl === '/a.png').id, wrong = step.choices.find(choice => choice.imageUrl === '/b.png').id;
    expect((await send(data, 'answer', { choiceId: right })).status).toBe(409);
    data = (await send(data, 'audio-ended')).body;
    expect((await send(data, 'answer', { choiceId: 'door' })).status).toBe(400);
    const invalid = await send(data, 'answer', { choiceId: right, correct: true, score: 100 }); expect(invalid.status).toBe(400);
    data = (await send(data, 'answer', { choiceId: wrong })).body;
    expect(data.state.session.feedback).toEqual({ kind: 'try-again', correct: false, assisted: true, choiceId: wrong });
    expect(data.state.session.currentStep.canNext).toBe(false);
    data = (await send(data, 'retry')).body;
    data = (await send(data, 'answer', { choiceId: right })).body;
    expect(data.state.session.feedback).toMatchObject({ kind: 'correct', assisted: true, choiceId: right, label: 'باب', imageUrl: '/a.png', audioUrl: '/a.mp3' });
    expect(ownState().settings.sessions[0].evidence[0]).toMatchObject({ scope: 'audio-to-picture-choice', independent: false, assisted: true });
  });
  it('يحفظ المساعدة قبل كشف النموذج، وتبقى بعد retry/resume', async () => {
    let data = await atListen();
    data = (await send(data, 'help')).body; const right = data.state.session.feedback.choiceId;
    expect(data.state.session.feedback).toMatchObject({ kind: 'help', label: 'باب', assisted: true });
    data = (await send(data, 'retry')).body;
    const resumed = await call(command('resume', { sessionId: data.state.session.id, version: data.state.version })); expect(resumed.status).toBe(200); data = resumed.body;
    expect(data.state.session.currentStep.helpUsed).toBe(true); expect(data.state.session.feedback).toBeNull();
    data = (await send(data, 'audio-ended')).body;
    data = (await send(data, 'answer', { choiceId: right })).body;
    expect(data.state.session.feedback.assisted).toBe(true); expect(data.state.progress.home.independentResponses).toBe(0);
  });
  it('يحفظ النسخة الحقيقية لقاعدة البيانات والتكرار الآمن ويرفض النسخة والحدث القديمين', async () => {
    let data = await atListen(); expect(data.state.version).toMatch(/\d{6}\+00:00$/);
    const oldVersion = data.state.version, oldStep = data.state.session.currentStep.id;
    data = (await send(data, 'audio-ended')).body;
    const correct = data.state.session.currentStep.choices.find(choice => choice.imageUrl === '/a.png').id;
    const body = command('answer', { sessionId: data.state.session.id, stepId: oldStep, choiceId: correct, version: data.state.version });
    db.conflictOnce = true;
    const answered = await call(body); expect(answered.status).toBe(200); data = answered.body;
    expect(data.state.version).toBe(ownState().updated_at); expect(data.state.progress.home.independentResponses).toBe(1);
    const writes = db.writes.length, replay = await call(body); expect(replay.status).toBe(200); expect(db.writes).toHaveLength(writes);
    expect((await call({ ...body, choiceId: 'changed' })).status).toBe(409);
    expect((await send(data, 'next', { version: oldVersion })).status).toBe(409);
    data = (await send(data, 'next')).body;
    expect((await send(data, 'audio-ended', { stepId: oldStep })).status).toBe(409);
    expect(data.state.session.currentStep).toMatchObject({ kind: 'letter-teach', displayText: 'باب', focusLetter: 'ب' });
    data = await advance(data); expect(data.state.session.currentStep.displayText).toBe('_اب');
  });
  it('يتحقق من ترتيب الكلمات مع المشتتات والقطع المتطابقة دون كشف ترتيب الحل', async () => {
    db.catalog.modules[0].stepIds = ['sentence']; db.catalog.steps.find(step => step.id === 'sentence').requires = [];
    let data = await start(); const step = data.state.session.currentStep;
    expect(step.answerLength).toBe(2); expect(step.tokens).toHaveLength(4); expect(step.tokens.every(token => token.text)).toBe(true);
    expect(JSON.stringify(data)).not.toContain('correctTokenIds');
    data = (await send(data, 'audio-ended')).body;
    const thisId = step.tokens.find(token => token.text === 'هذا').id, doors = step.tokens.filter(token => token.text === 'باب');
    expect((await send(data, 'answer', { tokenIds: [thisId, thisId] })).status).toBe(400);
    data = (await send(data, 'answer', { tokenIds: [thisId, doors[1].id] })).body;
    expect(data.state.session.feedback).toMatchObject({ kind: 'correct', correct: true, assisted: false, label: 'هذا باب' });
    expect(ownState().settings.sessions[0].evidence[0].scope).toBe('heard-sentence-reconstruction');
    data = (await send(data, 'next')).body; expect(data.state.session.currentStep).toBeNull(); expect(data.state.progress.home.status).toBe('completed');
    const repeated = await call(command('start', { moduleId: 'home', version: data.state.version })); expect(repeated.status).toBe(200);
    expect(ownState().settings.sessions).toHaveLength(2); expect(repeated.body.state.progress.home.status).toBe('completed');
  });
  it('يعزل الأخوة ويرفض الطفل الأجنبي والدور المزوّر، والمعاينة لا تمس النقاط أو الألعاب', async () => {
    const child = await start(CHILD);
    expect((await call(command('resume', { sessionId: child.state.session.id }), { child: SIBLING })).status).toBe(404);
    expect((await call(null, { child: FOREIGN })).status).toBe(403);
    db.user = { ...db.users[PARENT], app_metadata: {}, user_metadata: { role: 'admin' } }; expect((await call(null)).status).toBe(401);
    db.user = db.users[TEACHER]; const preview = await start(); expect(preview.identity.preview).toBe(true); expect(ownState(TEACHER, true)).toBeTruthy();
    expect(db.writes.every(write => write.table === 'game_settings' && write.game_id.startsWith(SELF_PREFIX))).toBe(true);
    expect(db.tables.user_points).toEqual([{ user_id: PARENT, total: 90 }]); expect(db.tables.points_log).toEqual([]); expect(db.tables.game_results).toEqual([]);
    expect(db.tables.game_settings.find(row => row.game_id === `learning-journey:v1:state:${PARENT}`).settings.legacyTeacherNote).toBe('OLD_PRIVATE_TEACHER_RECORD');
  });
  it('يحفظ المحاولة عند تغير المحتوى أو فشل القراءة، ويحترم تعطيل الرحلة', async () => {
    const data = await start(), oldState = structuredClone(ownState().settings);
    db.fail = 'game_settings:read'; expect((await send(data, 'audio-ended')).status).toBe(503); expect(ownState().settings).toEqual(oldState); db.fail = null;
    db.catalog.modules[0].contentVersion = 'home:v2'; expect((await send(data, 'audio-ended')).status).toBe(409);
    const fresh = await call(command('start', { moduleId: 'home', version: data.state.version })); expect(fresh.status).toBe(200); expect(ownState().settings.sessions).toHaveLength(2);
    db.tables.game_settings.push({ game_id: 'learning-journey:v1:config', settings: { settings: { enabled: false } } });
    expect((await send(fresh.body, 'audio-ended')).status).toBe(409); expect((await call(null)).body.settings.enabled).toBe(false);
  });
  it('متابعة self تقرأ المشاركين الحقيقيين فقط وتقتصر للمعلم على UUID grant', async () => {
    await start(CHILD); db.user = db.users[TEACHER]; await start();
    expect((await call(null, { route: manage })).body.students).toEqual([]);
    db.user = db.users[ADMIN]; const adminView = await call(null, { route: manage }); expect(adminView.status).toBe(200); expect(adminView.body.students.map(student => student.id)).toEqual([CHILD]);
    db.tables.game_settings.push({ game_id: journeyGrantKey(CHILD), settings: { studentId: CHILD, teacherIds: [TEACHER] }, updated_at: '2026-12-09T01:00:00+00:00' });
    db.user = db.users[TEACHER]; expect((await call(null, { route: manage })).body.students.map(student => student.id)).toEqual([CHILD]);
    db.user = db.users[PARENT]; expect((await call(null, { route: manage })).status).toBe(403);
  });
});
