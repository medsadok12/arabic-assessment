import { beforeEach, describe, expect, it, vi } from 'vitest';

const db = vi.hoisted(() => ({ words: [], heal: vi.fn() }));
vi.mock('./supabase-server', () => ({ createClient: () => ({ auth: { getUser: async () => ({ data: { user: null } }) } }) }));
vi.mock('./supabase-admin', () => ({ createAdminClient: () => ({ from: table => {
  const query = {
    select: () => query, order: () => query, eq: () => query,
    maybeSingle: async () => ({ data: { settings: {} }, error: null }),
    then: (resolve, reject) => Promise.resolve({ data: table === 'letter_catcher_words' ? structuredClone(db.words) : [], error: null }).then(resolve, reject),
  };
  return query;
} }) }));
vi.mock('./game-audio', () => ({ storableAudioUrl: vi.fn(), healAudioRows: (...args) => db.heal(...args) }));
const api = await import('../app/api/games/letter-catcher/route');
const word = (id, category, is_active = true) => ({ id, word: 'شَمْسٌ', missing_letter: 'ش', options: ['ش', 'س', 'ب'], category, topic: category, is_active, image_url: '/sun.png', audio_url: '/sun.mp3' });
const get = async query => {
  const response = await api.GET(new Request(`https://www.aarem.net/api/games/letter-catcher${query || ''}`));
  return { response, body: await response.json() };
};
beforeEach(() => { db.words = []; db.heal.mockClear(); });

describe('Live Letter Catcher archived word visibility', () => {
  it('returns one merged live nature pool and leaves archived recordings untouched', async () => {
    db.words = [word('sun', 'الجوّ والفصول'), word('sea', 'الطبيعة'), word('retired', 'الجوّ والفصول', false), word('animal', 'الحيوانات')];
    const { response, body } = await get('?category=الطبيعة');
    expect(response.status).toBe(200);
    expect(response.headers.get('cache-control')).toBe('no-store');
    expect(body.words.map(row => row.id)).toEqual(['sun', 'sea']);
    expect(body.words.every(row => row.category === 'الطبيعة' && row.topic === 'الطبيعة')).toBe(true);
    expect(db.heal.mock.calls[0][3].map(row => row.id)).toEqual(['sun', 'sea', 'animal']);
    expect(db.words[2]).toMatchObject({ is_active: false, image_url: '/sun.png', audio_url: '/sun.mp3' });
  });

  it('does not reveal retired words through a legacy alias or the unfiltered teacher list', async () => {
    db.words = [word('active', 'الطبيعة'), word('retired', 'الجوّ والفصول', false)];
    for (const query of ['', '?category=الطقس', '?topic=الجوّ%20والفصول']) {
      const { body } = await get(query);
      expect(body.words.map(row => row.id)).toEqual(['active']);
    }
  });
});
