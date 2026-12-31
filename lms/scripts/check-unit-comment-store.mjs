// Node 22.15+ with @electric-sql/pglite 0.6.4 installed for this check only.
// node --test scripts/check-unit-comment-store.mjs
// Real route, Supabase clients, role helpers, catalog and PostgreSQL. In this
// isolated test process only the cookie jar and remote HTTP responses are faked.
import { after, before, test } from 'node:test';
import assert from 'node:assert/strict';
import { randomUUID, createHash } from 'node:crypto';
import { registerHooks } from 'node:module';
import { mkdtemp, readFile, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { PGlite } from '@electric-sql/pglite';
import { commentLessons } from '../lib/unit-comment-catalog.mjs';

const base = 'https://academy.test';
const lesson = { unit: 1, lesson: 1, kind: 'lesson', part: 0, exercise: 0, step: 0 };
const exercise = { ...lesson, kind: 'exercise', part: 1, exercise: 1 };
const makePost = (body = 'ملاحظة تجريبية', target = exercise) => ({ target, body, requestId: randomUUID() });
const account = (role, full_name) => ({
  id: randomUUID(), app_metadata: { role, full_name }, email_confirmed_at: '2026-01-01',
  user_metadata: { role: 'super_admin', full_name: 'اسم عرض' },
});
const teacher = account('teacher', 'ليلى');
const other = account('teacher', 'ندى');
const manager = account('admin', 'الإدارة');
let db, directory, user, authError, dbError;
let calls = 0;

async function rpc(name, args) {
  calls++;
  if (dbError) return { error: dbError };
  assert.ok(['unit_comments_append', 'unit_comments_page'].includes(name));
  const keys = Object.keys(args);
  assert.ok(keys.every(key => /^p_[a-z_]+$/.test(key)));
  const fields = keys.map((key, index) => key + ' => $' + (index + 1));
  const sql = 'select public.' + name + '(' + fields.join(',') + ') as data';
  try {
    const { rows } = await db.query(sql, Object.values(args));
    return { data: rows[0].data };
  } catch (error) {
    return { error };
  }
}

const endpoint = 'https://fixture.test';
Object.assign(process.env, {
  NEXT_PUBLIC_SUPABASE_URL: endpoint,
  NEXT_PUBLIC_SUPABASE_ANON_KEY: 'fixture-anon',
  SUPABASE_SERVICE_ROLE_KEY: 'fixture-service',
});
// The cookie claims admin for every test. Only the result from getUser counts.
const token = 'base64-' + Buffer.from(JSON.stringify({
  user: manager, access_token: 'fixture-session', refresh_token: 'fixture-refresh',
  expires_at: Math.floor(Date.now() / 1000) + 3600,
})).toString('base64url');
globalThis.unitCommentsCookieJar = {
  getAll: () => user ? [{ name: 'sb-fixture-auth-token', value: token }] : [],
  set() {},
};
const originalFetch = globalThis.fetch;
globalThis.fetch = async (input, init) => {
  const req = new Request(input, init);
  const url = new URL(req.url);
  assert.equal(url.origin, endpoint);
  if (url.pathname === '/auth/v1/user') {
    assert.equal(req.method, 'GET');
    assert.equal(req.headers.get('authorization'), 'Bearer fixture-session');
    assert.equal(req.headers.get('apikey'), 'fixture-anon');
    return authError ? Response.json(authError, { status: authError.status }) : Response.json(user);
  }
  assert.equal(req.method, 'POST');
  assert.equal(req.cache, 'no-store');
  assert.equal(req.headers.get('authorization'), 'Bearer fixture-service');
  assert.match(url.pathname, /^\/rest\/v1\/rpc\/unit_comments_(append|page)$/);
  const { data, error } = await rpc(url.pathname.split('/').at(-1), await req.json());
  if (error) return Response.json({ code: error.code, message: error.message }, { status: 400 });
  return Response.json(data);
};
const stubs = new Map([
  ['server-only', 'export {}'],
  ['next/headers', 'export function cookies(){ return globalThis.unitCommentsCookieJar }'],
]);
const hooks = registerHooks({
  resolve(name, context, next) {
    if (['./auth-role', './active-child', './learning-journey-access', './supabase-server', './supabase-admin'].includes(name)) name += '.js';
    if (stubs.has(name)) return { url: 'data:text/javascript,' + encodeURIComponent(stubs.get(name)), shortCircuit: true };
    return next(name, context);
  },
});
const { GET, POST } = await import('../app/api/unit-comments/route.js');
const { getUnitAccess } = await import('../lib/unit-access.js');
const { getUnitCommentAccess } = await import('../lib/unit-comment-auth.mjs');
hooks.deregister();

before(async () => {
  directory = await mkdtemp(join(tmpdir(), 'academy-comments-'));
  db = new PGlite(directory);
  await db.exec('create role anon; create role authenticated; create role service_role bypassrls;' +
    'alter default privileges grant all on tables to anon, authenticated, service_role;' +
    'alter default privileges grant all on functions to anon, authenticated, service_role;');
  const schema = await readFile(new URL('../supabase/unit_comments.sql', import.meta.url), 'utf8');
  await db.exec(schema);
  await db.exec(schema);
  await db.exec('set role service_role');
});
after(async () => {
  globalThis.fetch = originalFetch;
  delete globalThis.unitCommentsCookieJar;
  await db?.close();
  if (directory) await rm(directory, { recursive: true, force: true });
});

const viewer = actor => createHash('sha256')
  .update('unit-feedback:' + actor?.id + ':' + ['admin','super_admin'].includes(actor?.app_metadata?.role)).digest('hex');
async function request(actor, payload, status, { query, headers } = {}) {
  user = actor;
  const write = payload !== undefined;
  const url = base + '/api/unit-comments' + (query ? '?' + new URLSearchParams(query) : '');
  const init = write ? {
    method: 'POST', body: typeof payload === 'string' ? payload : JSON.stringify(payload),
    headers: { origin: base, 'x-unit-viewer': viewer(actor), 'content-type': 'application/json; charset=utf-8', ...headers },
  } : { headers };
  const response = await (write ? POST : GET)(new Request(url, init));
  assert.match(response.headers.get('cache-control'), /private, no-store/);
  assert.equal(response.headers.get('cross-origin-resource-policy'), 'same-origin');
  const result = await response.json();
  assert.equal(response.status, status, JSON.stringify(result));
  if (status >= 400) {
    assert.deepEqual(Object.keys(result), ['error']);
    assert.doesNotMatch(result.error, /sensitive/);
  }
  return result;
}
const list = (actor, query, status = 200) => request(actor, undefined, status, { query });
const send = (actor, payload, status = 201, headers) => request(actor, payload, status, { headers });

test('RLS, no direct table privileges, no anonymous or authenticated RPC access', async () => {
  await db.exec('reset role');
  const { rows } = await db.query("select relrowsecurity from pg_class where oid = 'public.unit_comments'::regclass");
  assert.equal(rows[0].relrowsecurity, true);
  for (const role of ['anon', 'authenticated', 'service_role']) {
    await db.exec('set role ' + role);
    for (const sql of ['select * from public.unit_comments', 'insert into public.unit_comments default values',
      "update public.unit_comments set body = 'x'", 'delete from public.unit_comments']) {
      await assert.rejects(db.query(sql), { code: '42501' });
    }
    if (role !== 'service_role') {
      await assert.rejects(db.query("select public.unit_comments_page(gen_random_uuid(),true,null,null,null,null,null,null,'',null,26)"), { code: '42501' });
      await assert.rejects(db.query("select public.unit_comments_append(gen_random_uuid(),'X',gen_random_uuid(),1,1,'lesson',0,0,0,'X')"), { code: '42501' });
    }
  }
});

test('only active verified teachers and admins reach storage, ignoring editable roles', async () => {
  const start = calls;
  for (const [actor, status] of [
    [null, 401], [{ ...teacher, id: 'bad' }, 401], [account('student'), 403],
    [account('supervisor'), 403], [account('parent'), 403], [account(null), 403],
    [{ ...teacher, email_confirmed_at: null }, 403],
    [{ ...manager, app_metadata: { role: 'admin', status: 'suspended' } }, 403],
    [{ ...teacher, app_metadata: { role: 'teacher', temp_password: true } }, 403],
  ]) {
    await list(actor, null, status);
    await send(actor, makePost(), status);
  }
  authError = { status: 429, message: 'sensitive' };
  await list(teacher, null, 503);
  authError = null;
  assert.equal(calls, start);
  const google = { ...teacher, app_metadata: { role: 'teacher', provider: 'google' }, email_confirmed_at: null };
  assert.deepEqual(await list(google), { comments: [], nextCursor: null, admin: false, viewer:viewer(google) });
});

test('the existing lesson gate and the comment gate agree for staff accounts', async () => {
  for (const actor of [
    teacher, manager, account('super_admin'), account('supervisor'), null,
    { ...teacher, email_confirmed_at: null },
    { ...teacher, email_confirmed_at: null, app_metadata: { provider: 'google', role: 'teacher' } },
    { ...manager, app_metadata: { role: 'admin', temp_password: true } },
    { ...teacher, app_metadata: { role: 'teacher', status: 'suspended' } },
  ]) {
    user = actor;
    const lessonAccess = await getUnitAccess();
    const commentAccess = await getUnitCommentAccess();
    assert.equal(commentAccess.status, lessonAccess.status);
    if (commentAccess.status === 200) {
      assert.equal(commentAccess.admin ? 'admin' : 'teacher', lessonAccess.audience);
      assert.equal(commentAccess.id, actor.id);
    }
  }
});

test('same-origin JSON, bounded stream, plain text, strict filters and target validation', async () => {
  const start = calls;
  for (const headers of [{ origin: '' }, { origin: 'https://other.test' }, { 'sec-fetch-site': 'cross-site' }]) {
    await send(teacher, makePost(), 403, headers);
  }
  await send(teacher, makePost(), 415, { 'content-type': 'text/plain' });
  await send(teacher, makePost(), 413, { 'content-length': '16385' });
  await send(teacher, makePost('أ'.repeat(9000)), 413);
  await send(teacher, '{"bad":', 400);
  for (const body of ['  ', '\u200b', '<b>تعليق</b>', 'a\u0000b', 'a\u202eb', 'أ'.repeat(2001), null, []]) {
    await send(teacher, makePost(body), 400);
  }
  for (const changed of [{ unit: 2 }, { lesson: 29 }, { lesson: '1' }, { part: 5 }, { step: 1 }, { kind: 'x' },
    { exercise: 9999 }, { exercise: 1.5 }, { kind: ['exercise'] }, { admin: true }]) {
    await send(teacher, makePost('تجربة', { ...exercise, ...changed }), 400);
  }
  for (const changed of [{ requestId: 'bad' }, { author: 'إدارة' }, { admin: true }, { author_id: other.id }]) {
    await send(teacher, { ...makePost(), ...changed }, 400);
  }
  for (const query of ['unit=2&lesson=1', 'unit=1&unit=2', 'lesson=0', 'step=1', 'kind=lesson',
    'admin=true', 'cursor=bad', 'lesson=1e0', 'q=' + 'a'.repeat(121)]) await list(teacher, query, 400);
  assert.equal(calls, start);
});

test('Next proxy accepts the academy origin and rejects foreign, missing and forwarded-only origins', async () => {
  user = null;
  const expected = { host: 'www.aarem.net', origin: 'https://www.aarem.net' };
  for (const [headers, status] of [
    [expected, 401], [{ host: 'www.aarem.net' }, 403],
    [{ ...expected, origin: 'https://aarem.net' }, 403],
    [{ ...expected, origin: 'https://other.test', 'x-forwarded-host': 'other.test' }, 403],
    [{ ...expected, host: 'other.test' }, 403],
    [{ ...expected, 'sec-fetch-site': 'cross-site' }, 403],
  ]) {
    const req = new Request('http://localhost:3000/api/unit-comments', { method: 'POST', headers });
    assert.equal((await POST(req)).status, status);
  }
});

test('retry after a lost response, scoped ownership, SQL reads after closing and reopening disk', async () => {
  const item = makePost('  توضيح السؤال\nفي السطر 2  ');
  const { comment } = await send(teacher, item);
  assert.equal(comment.author, 'ليلى');
  assert.equal(comment.body, item.body.trim());
  assert.ok(Number.isFinite(Date.parse(comment.createdAt)));
  assert.deepEqual(Object.keys(comment).sort(), ['author','body','createdAt','exercise','id','kind','lesson','part','step','unit']);
  assert.deepEqual((await send(teacher, item)).comment, comment);
  await send(teacher, { ...item, body: 'نص مختلف' }, 409);
  await send(teacher, { ...item, target: lesson }, 409);
  const second = (await send(other, { ...item, body: 'النسبة 50%' })).comment;
  const third = (await send(manager, makePost('التدريب', lesson))).comment;
  assert.notEqual(second.id, comment.id);
  await db.close();
  db = new PGlite(directory);
  await db.exec('set role service_role');
  assert.deepEqual((await list(teacher)).comments, [comment]);
  assert.deepEqual((await list(other)).comments, [second]);
  assert.deepEqual((await list(teacher, { cursor: second.id })).comments, []);
  assert.deepEqual((await list(teacher, { q: 'ندى' })).comments, []);
  assert.deepEqual((await list(manager, { q: 'ندى' })).comments, [second]);
  assert.deepEqual((await list(manager, { q: '%' })).comments, [second]);
  assert.deepEqual((await list(manager, { q: 'السطر' })).comments, [comment]);
  assert.deepEqual((await list(manager, lesson)).comments, [third]);
  assert.equal((await list(manager, exercise)).comments.length, 2);
  assert.deepEqual((await list(manager, { unit: 2 })).comments, []);
  const all = await list(account('super_admin'));
  assert.equal(all.admin, true);
  assert.deepEqual(new Set(all.comments.map(c => c.id)), new Set([comment.id, second.id, third.id]));
});

test('RLS still hides stored rows if an authenticated grant is accidentally restored', async () => {
  await db.exec('reset role; begin; grant select, insert on public.unit_comments to authenticated; set local role authenticated');
  try {
    const { rows } = await db.query('select * from public.unit_comments');
    assert.deepEqual(rows, []);
    const sql = 'insert into public.unit_comments (author_id,author,request_id,unit,lesson,kind,part,exercise,step,body)' +
      " values (gen_random_uuid(),'X',gen_random_uuid(),1,1,'lesson',0,0,0,'X')";
    await assert.rejects(db.query(sql), { code: '42501' });
  } finally {
    await db.exec('rollback; set role service_role');
  }
});

test('profile labels omit email and UUID, exercise, paper and lesson filters are distinct', async () => {
  const actor = account('teacher');
  actor.user_metadata.full_name = '  هدى\nمثال  ';
  await send(actor, makePost('مدخل', { ...lesson, kind: 'part', part: 1 }), 400);
  await send(actor, makePost('ملحق', { ...lesson, unit: 5, lesson: 14, kind: 'practice' }), 400);
  assert.equal((await send(actor, makePost('تجربة', exercise))).comment.author, 'هدى مثال');
  actor.user_metadata.full_name = 'example@academy.test';
  const paper = { ...lesson, unit: 2, lesson: 5, kind: 'paper', step: 1 };
  for (const step of [0,5]) await send(actor, makePost('تجربة', { ...paper, step }), 400);
  const { comment } = await send(actor, makePost('ورقة', paper));
  assert.match(comment.author, /^معلّم [0-9a-f]{8}$/);
  assert.ok(!JSON.stringify(comment).includes(actor.id));
  assert.deepEqual((await list(manager, { unit: 2, lesson: 5 })).comments, [comment]);
  assert.deepEqual((await list(actor, { lesson: 5 })).comments, [comment]);
  assert.deepEqual((await list(actor, lesson)).comments, []);
});

test('25-item cursor pages have no gaps or overlaps, even on equal timestamps', async () => {
  const actor = account('teacher', 'مريم');
  const ids = new Set();
  for (let i = 1; i <= 29; i++) ids.add((await send(actor, makePost('دفعة ' + i))).comment.id);
  await db.exec('reset role');
  await db.query("update public.unit_comments set created_at = '2026-01-01' where author_id = $1", [actor.id]);
  await db.exec('set role service_role');
  const first = await list(actor, exercise);
  assert.equal(first.comments.length, 25);
  assert.ok(first.nextCursor);
  await send(actor, makePost('أحدث'));
  const next = await list(actor, { ...exercise, cursor: first.nextCursor });
  assert.equal(next.comments.length, 4);
  assert.equal(next.nextCursor, null);
  assert.deepEqual(new Set([...first.comments, ...next.comments].map(c => c.id)), ids);
});

test('outages do not return false confirmations, empty lists or internal messages', async () => {
  dbError = { code: '42P01', message: 'sensitive' };
  await send(teacher, makePost(), 503);
  await list(teacher, null, 503);
  dbError = null;
});

test('staff can save and retrieve every catalog target, including all 1240 exercises', async t => {
  const actor = account('teacher', 'اختبار التغطية');
  const totals = { lesson: 0, part: 0, exercise: 0, paper: 0, practice: 0 };
  const ids = new Set();
  async function check(target) {
    const { comment } = await send(actor, makePost('اختبار شامل ' + (ids.size + 1), target));
    assert.deepEqual((await list(actor, target)).comments, [comment]);
    ids.add(comment.id);
    totals[target.kind]++;
  }
  for (const { unit, lesson: number, parts, steps } of commentLessons) {
    const page = { ...lesson, unit, lesson: number };
    await check(page);
    if (unit === 2) for (let step=1; step<=4; step++) await check({ ...page, kind: 'paper', step });
    for (const [index, items] of parts.entries()) {
      const part = index + 1;
      for (let item = 1; item <= items.length; item++) {
        await check({ ...page, kind: 'exercise', part, exercise: item });
      }
    }
    for (let step = number <= 13 ? 0 : 1; step <= steps; step++) await check({ ...page, kind: 'practice', step });
  }
  t.diagnostic(JSON.stringify(totals));
  assert.equal(totals.lesson, 28);
  assert.equal(totals.part, 0);
  assert.equal(totals.exercise, 1240);
  assert.equal(totals.paper, 12);
  assert.equal(totals.practice, commentLessons.reduce((count, row) => count + row.steps + (row.lesson <= 13 ? 1 : 0), 0));
  const retrieved = new Set();
  const query = { q: 'اختبار شامل' };
  do {
    const { comments, nextCursor } = await list(manager, query);
    for (const row of comments) {
      assert.ok(!retrieved.has(row.id));
      retrieved.add(row.id);
    }
    query.cursor = nextCursor;
  } while (query.cursor);
  assert.deepEqual(retrieved, ids);
  assert.deepEqual((await list(other, { q: query.q })).comments, []);
});

test('stale tab cannot send teacher A drafts as teacher B or an administrator', async () => {
  const a = await list(teacher);
  const b = await list(other);
  assert.notEqual(a.viewer,b.viewer);
  assert.equal(a.viewer,viewer(teacher));
  for (const actor of [other, manager]) {
    await send(actor, makePost(), 403, { 'x-unit-viewer': a.viewer });
    await send(actor, makePost(), 403, { 'x-unit-viewer': '' });
  }
});
