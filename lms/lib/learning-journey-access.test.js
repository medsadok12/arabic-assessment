import { beforeEach, describe, expect, it, vi } from 'vitest';

const cookie = vi.hoisted(() => ({ value: null }));
vi.mock('next/headers', () => ({ cookies: () => ({ get: () => cookie.value ? { value: cookie.value } : undefined }) }));

import { resolveActiveIdentity } from './active-child';
import { resolveJourneyAccess } from './learning-journey-access';

const PARENT = '11111111-1111-4111-8111-111111111111';
const CHILD = '22222222-2222-4222-8222-222222222222';
const FOREIGN = '33333333-3333-4333-8333-333333333333';
const user = (id, role = 'student') => ({ id, email: `${id}@example.test`, app_metadata: { role }, user_metadata: { full_name: 'اسم الحساب' } });
const req = child => new Request(`https://www.aarem.net/api/learning-journey/self?child=${child}`);

function fixture() {
  const state = {
    rows: [{ id: CHILD, parent_user_id: PARENT, full_name: 'اسم الطفل', age: 7, grade: 2, is_active: true }],
    users: { [CHILD]: user(CHILD) }, reads: [], authReads: [], error: null,
  };
  const admin = {
    from(table) {
      const filters = []; let columns;
      const query = {
        select(value) { columns = value.split(',').map(column => column.trim()); return query; },
        eq(key, value) { filters.push([key, value]); return query; },
        async maybeSingle() {
          state.reads.push({ table, columns, filters });
          if (state.error === 'row') return { data: null, error: { message: 'read failed' } };
          const row = state.rows.find(item => filters.every(([key, value]) => item[key] === value));
          return { data: row ? Object.fromEntries(columns.filter(key => key in row).map(key => [key, row[key]])) : null, error: null };
        },
      };
      return query;
    },
    auth: { admin: { async getUserById(id) {
      state.authReads.push(id);
      return state.error === 'auth' ? { data: null, error: { message: 'auth failed' } } : { data: { user: state.users[id] || null }, error: null };
    } } },
  };
  return { state, admin };
}

beforeEach(() => { cookie.value = null; });

describe('fresh journey child authorization', () => {
  it('uses the fresh ownership and auth reads once without exposing the auth object', async () => {
    const { state, admin } = fixture();
    const identity = await resolveJourneyAccess(user(PARENT), admin, req(CHILD));
    expect(identity).toEqual({ id: CHILD, name: 'اسم الطفل', role: 'student', preview: false, grade: 2 });
    expect(state.reads).toHaveLength(1);
    expect(state.reads[0].filters).toContainEqual(['parent_user_id', PARENT]);
    expect(state.authReads).toEqual([CHILD]);
    expect(JSON.stringify(identity)).not.toMatch(/app_metadata|example.test|verifiedUser/);
    // Ownership is checked afresh even after the same tab was allowed once.
    state.rows[0].parent_user_id = FOREIGN;
    await expect(resolveJourneyAccess(user(PARENT), admin, req(CHILD))).rejects.toMatchObject({ status: 403 });
    expect(state.authReads).toEqual([CHILD]);
  });

  it.each([
    ['inactive', 403], ['suspended', 404], ['staff role', 404],
    ['missing auth', 403], ['row failure', 403], ['auth failure', 403], ['foreign', 403],
  ])('fails closed for %s without falling back to the parent', async (kind, status) => {
    const { state, admin } = fixture();
    if (kind === 'inactive') state.rows[0].is_active = false;
    if (kind === 'suspended') state.users[CHILD].app_metadata.status = 'suspended';
    if (kind === 'staff role') state.users[CHILD].app_metadata.role = 'teacher';
    if (kind === 'missing auth') delete state.users[CHILD];
    if (kind === 'row failure') state.error = 'row';
    if (kind === 'auth failure') state.error = 'auth';
    if (kind === 'foreign') state.rows[0].parent_user_id = FOREIGN;
    await expect(resolveJourneyAccess(user(PARENT), admin, req(CHILD))).rejects.toMatchObject({ status });
  });

  it('keeps explicit self and staff preview independent of a stale child cookie', async () => {
    const { state, admin } = fixture(); cookie.value = CHILD;
    expect(await resolveJourneyAccess(user(PARENT), admin, req('self'), { cookieChild: CHILD })).toMatchObject({ id: PARENT, preview: false });
    expect(await resolveJourneyAccess(user(PARENT, 'admin'), admin, req(CHILD), { cookieChild: CHILD })).toMatchObject({ id: PARENT, preview: true });
    expect(state.reads).toEqual([]); expect(state.authReads).toEqual([]);
  });

  it('preserves the default shared helper projection for unrelated routes', async () => {
    const { admin } = fixture();
    const selected = await resolveActiveIdentity(user(PARENT), admin, req(CHILD));
    expect(selected).toEqual({ effectiveUserId: CHILD, effectiveEmail: `${CHILD}@example.test`, viewingChild: { id: CHILD, full_name: 'اسم الطفل', age: 7, grade: 2 } });
    expect(selected).not.toHaveProperty('verifiedUser');
  });
});
