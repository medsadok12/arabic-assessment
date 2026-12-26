import { beforeEach, describe, expect, it, vi } from 'vitest';
import { unitReturnForUser, unitReturnPath } from './unit-return';

const session = vi.hoisted(() => ({ exchangeCodeForSession: vi.fn(), signOut: vi.fn() }));
vi.mock('@supabase/ssr', () => ({ createServerClient: () => ({ auth: session }) }));
vi.mock('next/headers', () => ({ cookies: () => ({}) }));
vi.mock('next/server', () => ({ NextResponse: { redirect: url => new URL(url) } }));
vi.mock('./supabase-admin', () => ({ createAdminClient: () => ({}), fetchAllUsers: async () => [] }));
import { GET } from '../app/auth/callback/route';

const origin = 'https://www.aarem.net';
const account = role => ({ app_metadata: { role, provider: 'google' } });
const lesson = '/learn/units/1/lesson.html?lesson=3#p1-t2';
const callback = (role, portal, next) => {
  session.exchangeCodeForSession.mockResolvedValue({ data: { user: account(role) } });
  const url = new URL('/auth/callback', origin);
  url.searchParams.set('code', 'fixture');
  url.searchParams.set('for', portal);
  if (next) url.searchParams.set('next', next);
  return GET(new Request(url));
};

describe('academy unit login destinations', () => {
  it('retains catalog, standalone lesson, activity and print links', () => {
    for (const path of ['/learn/units','/learn/units/','/learn/units/1','/learn/units/2/lesson5/',
      '/learn/units/9/lesson28/index.html#28/s2/t1/r3', lesson,
      '/learn/units/1/lesson.html?lesson=4&lang=fr#p4-t2',
      '/learn/units/1/greetings/audio/meeting/dialogue.mp3',
      '/learn/units/1/introductions/docs/writing.pdf#page=2']) {
      const next = new URLSearchParams('next=' + encodeURIComponent(path)).get('next');
      expect(unitReturnPath(next)).toBe(path);
      expect(new URL(unitReturnPath(next), origin).origin).toBe(origin);
    }
    expect(unitReturnPath('/learn/units/1/lesson.html?lesson=3', '#p1-t2')).toBe(lesson);
    expect(unitReturnPath(lesson, '#p2-t3')).toBe(lesson);
  });

  it('does not forward malformed or unrelated paths, fragments, or query fields', () => {
    for (const value of [undefined,null,1,'','/','/dashboard','//example.com','https://example.com',
      '/learn/units/1/greetings/audio/meeting/other.mp3','/learn/units/1/greetings/audio/meeting/dialogue.mp3?next=x',
      '/learn/units-old','/learn/units/0/','/learn/units/10/','/learn/units/1.html','/learn/units/1//',
      '/learn/units/../dashboard','/learn/units/1/%2e%2e','/learn/units/1/./index.html',
      '/learn/units/1/\\test','/learn/units/1/index.js','/learn/units/1/?next=/other',
      '/learn/units/1/lesson.html?lesson=3&lesson=4','/learn/units/1/#x#y',
      '/learn/units/1/index.html#access_token=secret','/learn/units/1/?lang=unknown']) {
      expect(unitReturnPath(value)).toBeNull();
    }
    expect(unitReturnPath('/learn/units', '#access_token=secret')).toBe('/learn/units');
  });

  it('retains normal role and onboarding gates before a direct return', () => {
    const user = account('student');
    expect(unitReturnForUser(user, lesson)).toBe(lesson);
    for (const patch of [{ status:'suspended' }, { temp_password:true }, { provider:'email' }, { role:'supervisor' }, { role:null }]) {
      expect(unitReturnForUser({ app_metadata:{ ...user.app_metadata, ...patch } }, lesson)).toBeNull();
    }
  });
});

describe('academy OAuth callback', () => {
  beforeEach(() => vi.clearAllMocks());

  it.each([['student','student'], ['teacher','teacher'], ['admin','teacher'], ['super_admin','teacher']])(
    'returns %s through the right portal', async (role, portal) => {
      const url = await callback(role, portal, lesson);
      expect(url.href).toBe(origin + lesson);
      expect(session.signOut).not.toHaveBeenCalled();
    });

  it.each([['teacher','student','teachers_blocked'], ['student','teacher','students_blocked']])(
    'requires %s to switch to the proper portal', async (role, portal, error) => {
      const url = await callback(role, portal, lesson);
      expect(url.pathname).toBe('/auth/login');
      expect(url.searchParams.get('error')).toBe(error);
      expect(url.searchParams.get('next')).toBe(lesson);
      expect(session.signOut).toHaveBeenCalledOnce();
    });

  it('keeps first login, reset, ordinary and invalid-return flows separate', async () => {
    expect((await callback(null, 'student', lesson)).pathname).toBe('/auth/google-code');
    expect((await callback(null, 'teacher', lesson)).searchParams.get('error')).toBe('not_registered');
    expect((await callback('student', 'student', '/auth/reset-password')).pathname).toBe('/auth/reset-password');
    expect((await callback('teacher', 'teacher')).pathname).toBe('/teacher');
    expect((await callback('student', 'student', '//example.com')).href).toBe(origin+'/dashboard');
    expect((await callback('student', 'student', '/bogga')).href).toBe(origin+'/dashboard');
  });
});
