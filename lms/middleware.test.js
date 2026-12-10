import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { NextRequest } from 'next/server';

const auth = vi.hoisted(() => ({ user: null, getUser: vi.fn(), create: vi.fn() }));
vi.mock('@supabase/ssr', () => ({ createServerClient: (...args) => {
  auth.create(...args);
  return { auth: { getUser: auth.getUser } };
} }));

import { middleware } from './middleware';

beforeEach(() => {
  vi.useFakeTimers(); auth.user = null; auth.create.mockClear();
  auth.getUser.mockReset().mockImplementation(async () => ({ data: { user: auth.user }, error: null }));
});
afterEach(() => { vi.clearAllTimers(); vi.useRealTimers(); });

const request = (path, method = 'GET') => new NextRequest(`https://www.aarem.net${path}`, { method });
const user = extra => ({ id: '11111111-1111-4111-8111-111111111111', email_confirmed_at: '2026-12-01T00:00:00Z', app_metadata: { role: 'student' }, ...extra });

describe('journey API avoids duplicate middleware authentication', () => {
  it.each(['GET', 'POST'])('delegates only the exact self %s endpoint to its authenticated route', async method => {
    const response = await middleware(request('/api/learning-journey/self?child=self', method));
    expect(response.headers.get('x-middleware-next')).toBe('1');
    expect(auth.create).not.toHaveBeenCalled(); expect(auth.getUser).not.toHaveBeenCalled();
  });

  it.each([
    ['/api/learning-journey/self/manage', 'GET'],
    ['/api/learning-journey', 'POST'],
    ['/api/learning-journey/self-other', 'GET'],
    ['/api/learning-journey/self', 'PUT'],
  ])('keeps existing handling for %s %s', async (path, method) => {
    await middleware(request(path, method));
    expect(auth.getUser).toHaveBeenCalledTimes(1);
  });

  it.each([
    [null, '/auth/login'],
    [user({ app_metadata: { role: 'student', status: 'suspended' } }), '/auth/login'],
    [user({ email_confirmed_at: null }), '/auth/verify-email'],
    [user({ app_metadata: { role: 'student', temp_password: true } }), '/auth/update-password'],
  ])('retains the journey page gate for restricted sessions', async (currentUser, destination) => {
    auth.user = currentUser;
    const response = await middleware(request('/journey'));
    expect(new URL(response.headers.get('location')).pathname).toBe(destination);
    expect(auth.getUser).toHaveBeenCalledTimes(1);
  });
});
