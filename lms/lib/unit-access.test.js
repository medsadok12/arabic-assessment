import { beforeEach, describe, expect, it, vi } from 'vitest';

const state = vi.hoisted(() => ({ getUser: vi.fn(), createAdminClient: vi.fn() }));
vi.mock('server-only', () => ({}));
vi.mock('next/headers', () => ({
  cookies: () => ({ get: name => name === 'active_child' && state.cookie ? { value: state.cookie } : undefined }),
}));
vi.mock('./supabase-server', () => ({ createClient: () => ({ auth: { getUser: state.getUser } }) }));
vi.mock('./supabase-admin', () => ({ createAdminClient: state.createAdminClient }));

import { getUnitAccess } from './unit-access';

const ROOT = '11111111-1111-4111-8111-111111111111';
const CHILD = '22222222-2222-4222-8222-222222222222';
const OTHER = '33333333-3333-4333-8333-333333333333';
const user = (role, id = ROOT) => ({
  id, email: id + '@example.test', email_confirmed_at: '2026-12-01T00:00:00Z',
  app_metadata: { role }, user_metadata: { role: 'super_admin' },
});
const asset = query => new Request('https://www.aarem.net/learn/units/2/lesson5/voice.mp3' + query);
const denied = status => ({ status, audience: null });
const allowed = audience => ({ status: 200, audience });

beforeEach(() => {
  state.cookie = null;
  state.actor = user('student');
  state.child = user('student', CHILD);
  state.rows = [{ id: CHILD, parent_user_id: ROOT, is_active: true }];
  state.fail = false;
  state.getUser.mockReset().mockImplementation(async () => ({ data: { user: state.actor }, error: null }));
  state.createAdminClient.mockReset().mockReturnValue({
    from(table) {
      if (table !== 'students') throw new Error('unexpected table');
      const filters = {};
      return {
        select() { return this; },
        eq(key, value) { filters[key] = value; return this; },
        async maybeSingle() {
          if (state.fail) return { data: null, error: { message: 'unavailable' } };
          const data = state.rows.find(row => Object.entries(filters).every(([key, value]) => value === row[key]));
          return { data: data || null, error: null };
        },
      };
    },
    auth: { admin: { getUserById: async id => ({ data: { user: id === CHILD ? state.child : null } }) } },
  });
});

describe('unit catalog and private assets', () => {
  it.each([['teacher', 'teacher'], ['admin', 'admin'], ['super_admin', 'admin']])(
    'grants %s only the expected audience without touching child data', async (role, audience) => {
      state.actor = user(role);
      state.cookie = OTHER;
      expect(await getUnitAccess()).toEqual(allowed(audience));
      expect(await getUnitAccess(asset('?role=super_admin'))).toEqual(allowed(audience));
      expect(state.createAdminClient).not.toHaveBeenCalled();
    });

  it.each(['supervisor', 'parent', 'unknown', null])('rejects %s even with spoofed metadata', async role => {
    state.actor = user(role);
    expect(await getUnitAccess(asset('?role=teacher'))).toEqual(denied(403));
    expect(state.createAdminClient).not.toHaveBeenCalled();
  });

  it('rejects unauthenticated, malformed and expired sessions', async () => {
    state.actor = null;
    expect(await getUnitAccess()).toEqual(denied(401));
    state.actor = user('admin', 'bad-id');
    expect(await getUnitAccess()).toEqual(denied(401));
    state.getUser.mockResolvedValueOnce({ error: { status: 401 }, data: { user: user('admin') } });
    expect(await getUnitAccess()).toEqual(denied(401));
    expect(state.createAdminClient).not.toHaveBeenCalled();
  });

  it('retains suspension, forced password change and email verification on direct media requests', async () => {
    for (const role of ['teacher', 'student', 'admin', 'super_admin']) {
      state.actor = user(role);
      state.actor.app_metadata.status = 'suspended';
      expect(await getUnitAccess(asset(''))).toEqual(denied(403));
      state.actor.app_metadata = { role, temp_password: true };
      expect(await getUnitAccess(asset(''))).toEqual(denied(403));
      state.actor.app_metadata = { role };
      state.actor.email_confirmed_at = null;
      expect(await getUnitAccess(asset(''))).toEqual(denied(403));
    }
    state.actor.app_metadata.provider = 'google';
    expect(await getUnitAccess()).toEqual(allowed('admin'));
  });

  it('revalidates a root student for each file and respects a deactivated profile', async () => {
    expect(await getUnitAccess()).toEqual(allowed('learner'));
    state.rows.push({ id: ROOT, is_active: false });
    expect(await getUnitAccess(asset('?child=self'))).toEqual(denied(403));
    state.rows[1].is_active = true;
    expect(await getUnitAccess(asset(''))).toEqual(allowed('learner'));
    state.actor = null;
    expect(await getUnitAccess(asset(''))).toEqual(denied(401));
    expect(state.getUser).toHaveBeenCalledTimes(4);
  });

  it('checks the child cookie for the catalog and gives explicit tab selection precedence', async () => {
    state.cookie = CHILD;
    expect(await getUnitAccess()).toEqual(allowed('learner'));
    state.cookie = OTHER;
    expect(await getUnitAccess()).toEqual(denied(403));
    expect(await getUnitAccess(asset('?child=' + CHILD))).toEqual(allowed('learner'));
    expect(await getUnitAccess(asset('?child=self'))).toEqual(allowed('learner'));
    expect(await getUnitAccess(asset('?child=invalid'))).toEqual(denied(403));
  });

  it.each(['foreign', 'inactive', 'suspended', 'staff', 'missing'])('denies a %s child with no fallback', async kind => {
    state.cookie = CHILD;
    if (kind === 'foreign') state.rows[0].parent_user_id = OTHER;
    if (kind === 'inactive') state.rows[0].is_active = false;
    if (kind === 'suspended') state.child.app_metadata.status = 'suspended';
    if (kind === 'staff') state.child.app_metadata.role = 'admin';
    if (kind === 'missing') state.child = null;
    expect(await getUnitAccess()).toEqual(denied(403));
    expect(await getUnitAccess(asset('?child=' + CHILD))).toEqual(denied(403));
  });

  it('returns a non-disclosing service error for auth and profile outages', async () => {
    state.getUser.mockRejectedValueOnce(new Error('private error'));
    expect(await getUnitAccess()).toEqual(denied(503));
    state.getUser.mockResolvedValueOnce({ error: { status: 503 } });
    expect(await getUnitAccess()).toEqual(denied(503));
    state.fail = true;
    expect(await getUnitAccess(asset(''))).toEqual(denied(503));
  });
});
