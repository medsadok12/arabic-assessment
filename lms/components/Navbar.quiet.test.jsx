// @vitest-environment jsdom
import React, { act } from 'react';
import { createRoot } from 'react-dom/client';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import Navbar from './Navbar';

const state = vi.hoisted(() => ({ pathname: '/library', authChange: null, subscribe: vi.fn(), unsubscribe: vi.fn(), childFetch: vi.fn() }));
vi.mock('next/navigation', () => ({ usePathname: () => state.pathname, useRouter: () => ({ refresh: vi.fn(), push: vi.fn() }) }));
vi.mock('next/link', () => ({ default: ({ href, children, ...props }) => <a href={href} {...props}>{children}</a> }));
vi.mock('next/image', () => ({ default: props => <img {...props} /> }));
vi.mock('../contexts/LanguageContext', () => ({ useLanguage: () => ({ lang: 'ar', setLang: vi.fn(), t: key => key }) }));
vi.mock('../lib/child-fetch', () => ({ childFetch: state.childFetch, getActiveChildTab: () => null }));
vi.mock('../lib/supabase', () => ({ createClient: () => ({ auth: {
  getUser: async () => ({ data: { user: null } }),
  onAuthStateChange: callback => {
    state.authChange = callback; state.subscribe();
    return { data: { subscription: { unsubscribe: state.unsubscribe } } };
  },
} }) }));
vi.mock('./TeamChat', () => ({ default: () => <div data-team-chat /> }));
vi.mock('./PointsBadge', () => ({ default: () => <div data-points-badge /> }));

let host, root;
const account = role => role ? { id: `${role}-user`, app_metadata: { role }, user_metadata: { full_name: 'اسم المستخدم' } } : null;
const render = user => act(async () => root.render(<Navbar user={user} />));

beforeEach(() => {
  globalThis.IS_REACT_ACT_ENVIRONMENT = true;
  sessionStorage.clear(); state.pathname = '/library';
  state.subscribe.mockReset(); state.unsubscribe.mockReset(); state.childFetch.mockReset();
  state.childFetch.mockResolvedValue({ json: async () => ({ points: 0, earned: 0 }) });
  host = document.createElement('div'); document.body.append(host); root = createRoot(host);
});
afterEach(() => {
  act(() => root.unmount()); host.remove();
  document.getElementById('nav-pulse-style')?.remove();
  vi.restoreAllMocks();
  delete globalThis.IS_REACT_ACT_ENVIRONMENT;
});

describe('quiet reading excludes platform chrome', () => {
  it.each([
    ...['/story/public-token', '/library/stories/a-story'].flatMap(pathname =>
      [null, 'student', 'teacher', 'admin'].map(role => ({ pathname, role }))),
  ])('hides every platform overlay on $pathname for $role', async ({ pathname, role }) => {
    state.pathname = pathname;
    for (const width of [390, 1024]) {
      Object.defineProperty(window, 'innerWidth', { configurable: true, value: width });
      await render(account(role));
      expect(host.querySelector('.navbar')).toBeNull();
      expect(host.querySelector('.nav-bottom-bar')).toBeNull();
      expect(host.querySelector('[data-points-badge]')).toBeNull();
      expect(host.querySelector('[data-team-chat]')).toBeNull();
      expect(host.childElementCount).toBe(0);
    }
  });

  it('restores ordinary student navigation and keeps the auth subscription across route changes', async () => {
    const student = account('student');
    await render(student);
    expect(host.querySelector('.navbar')).not.toBeNull();
    expect(host.querySelector('.nav-bottom-bar')).not.toBeNull();
    expect(host.querySelector('[data-points-badge]')).not.toBeNull();
    expect(host.querySelector('[data-team-chat]')).not.toBeNull();
    state.pathname = '/library/stories/a-story';
    await render(student);
    expect(host.childElementCount).toBe(0);
    state.pathname = '/progress';
    await render(student);
    expect(host.querySelector('.navbar')).not.toBeNull();
    expect(host.querySelector('[data-points-badge]')).not.toBeNull();
    expect(state.subscribe).toHaveBeenCalledTimes(1);
    expect(state.unsubscribe).not.toHaveBeenCalled();
  });

  it.each(['/library/stories-preview', '/teacher/stories'])('preserves platform navigation outside reader routes: %s', async pathname => {
    state.pathname = pathname;
    await render(account('teacher'));
    expect(host.querySelector('.navbar')).not.toBeNull();
    expect(host.querySelector('[data-team-chat]')).not.toBeNull();
  });
});
