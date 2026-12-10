import { beforeEach, describe, expect, it, vi } from 'vitest';
import { normalizeLcCategoryResults } from './letter-catcher-categories';

const state = vi.hoisted(() => ({ child: 'child-a', rows: [], queries: [] }));
vi.mock('./supabase-server', () => ({ createClient: () => ({ auth: { getUser: async () => ({ data: { user: { id: 'parent' } } }) } }) }));
vi.mock('./active-child', () => ({ resolveActiveIdentity: async () => ({ effectiveUserId: state.child }) }));
vi.mock('./supabase-admin', () => ({ createAdminClient: () => ({ from: () => {
  const filters = {};
  const query = {
    select: () => query,
    eq: (key, value) => { filters[key] = value; return query; },
    order: async () => {
      state.queries.push({ ...filters });
      return { data: state.rows.filter(row => Object.entries(filters).every(([key, value]) => row[key] === value))
        .toSorted((a, b) => Date.parse(b.played_at) - Date.parse(a.played_at)), error: null };
    },
  };
  return query;
} }) }));
const route = await import('../app/api/game-results/route');
const category = 'الرياضة والألعاب';
const words = Array.from({ length: 24 }, (_, id) => ({ id, category }));
const result = (total, date, extra = {}) => ({ user_id: 'child-a', game_id: 'letter_catcher', category, total, correct: total, wrong: 0, played_at: date, ...extra });
async function get(query) {
  const response = await route.GET(new Request(`https://www.aarem.net/api/game-results?${query}`));
  return { response, body: await response.json() };
}
beforeEach(() => {
  state.child = 'child-a'; state.queries = [];
  state.rows = [result(24, '2026-12-10T12:00:00Z'), result(21, '2026-12-11T12:00:00Z'),
    result(24, '2026-12-09T12:00:00Z'), result(99, '2026-12-12T12:00:00Z', { user_id: 'child-b' })];
});
describe('Letter Catcher result bank history opt-in', () => {
  it('preserves the original latest-per-category contract for existing callers', async () => {
    const { body } = await get('game=letter_catcher');
    expect(body.results.map(row => row.total)).toEqual([21]);
  });
  it('keeps distinct sports totals for the active child and lets the live bank choose its result', async () => {
    const { response, body } = await get('game=letter_catcher&lcBankHistory=1');
    expect(body.results.map(row => row.total)).toEqual([21, 24]);
    expect(normalizeLcCategoryResults(body.results, words)[category]).toMatchObject({ total: 24, correct: 24 });
    expect(state.queries).toEqual([{ user_id: 'child-a', game_id: 'letter_catcher' }]);
    expect(response.headers.get('cache-control')).toContain('private, no-store');
    state.child = 'child-b';
    expect((await get('game=letter_catcher&lcBankHistory=1')).body.results.map(row => row.total)).toEqual([99]);
  });
  it('does not expand history for another game or other Letter Catcher categories', async () => {
    state.rows.push(result(10, '2026-12-10T12:00:00Z', { category: 'الحيوانات' }), result(5, '2026-12-11T12:00:00Z', { category: 'الحيوانات' }));
    expect((await get('game=letter_catcher&lcBankHistory=1')).body.results.filter(row => row.category === 'الحيوانات').map(row => row.total)).toEqual([5]);
    state.rows = state.rows.map(row => ({ ...row, game_id: 'picture_quest' }));
    expect((await get('game=picture_quest&lcBankHistory=1')).body.results.filter(row => row.category === category).map(row => row.total)).toEqual([21]);
  });
});
