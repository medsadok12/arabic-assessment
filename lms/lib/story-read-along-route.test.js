import { beforeEach, describe, expect, it, vi } from 'vitest';

const state = vi.hoisted(() => ({ user: null, rows: [], queries: [], dbError: false }));
const storage = vi.hoisted(() => ({
  settings: vi.fn(), save: vi.fn(), page: vi.fn(),
}));
const rate = vi.hoisted(() => ({ check: vi.fn() }));

vi.mock('./supabase-server', () => ({
  createClient: () => ({ auth: { getUser: async () => ({ data: { user: state.user } }) } }),
}));
vi.mock('./supabase-admin', () => ({
  createAdminClient: () => ({ from: (table) => {
    const query = { table, columns: '', filters: [] };
    state.queries.push(query);
    return {
      select(columns) { query.columns = columns; return this; },
      eq(key, value) { query.filters.push([key, value]); return this; },
      async maybeSingle() {
        return state.dbError
          ? { data: null, error: { message: 'database unavailable' } }
          : { error: null, data: state.rows.find(row => query.filters.every(([key, value]) => row[key] === value)) || null };
      },
    };
  } }),
}));
vi.mock('./story-read-along-server', () => ({
  getReadAlongSettings: (...args) => storage.settings(...args),
  saveReadAlongSettings: (...args) => storage.save(...args),
  getPageReadAlong: (...args) => storage.page(...args),
}));
vi.mock('./ip-rate-check', () => ({
  getClientIP: request => request.headers.get('x-real-ip') || request.headers.get('x-forwarded-for')?.split(',')[0]?.trim() || '0.0.0.0',
  ipRateCheck: (...args) => rate.check(...args),
}));

const route = await import('../app/api/stories/[id]/read-along/route.js');
const ID = 'aaaaaaaa-1111-4111-8111-111111111111';
const OTHER_ID = 'bbbbbbbb-2222-4222-8222-222222222222';
const TOKEN = 'sharedStoryToken11';
const SOURCE = 'https://academy.supabase.co/storage/v1/object/public/media/stories/audio/first.mp3';
const SECOND = 'https://academy.supabase.co/storage/v1/object/public/media/stories/audio/second.mp3';
const TIMINGS = [{ index: 0, start: 0.3, end: 0.8 }, { index: 1, start: 0.9, end: 1.4 }];
const user = role => ({ id: 'signed-in-user', app_metadata: { role } });
const response = async r => ({ status: r.status, headers: r.headers, body: await r.json() });
const get = async (query = '?page=0', id = ID) => response(await route.GET(new Request(`https://www.aarem.net/api/stories/${id}/read-along${query}`), { params: { id } }));
const put = async (body, id = ID) => response(await route.PUT(new Request(`https://www.aarem.net/api/stories/${id}/read-along`, {
  method: 'PUT', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body),
}), { params: { id } }));

beforeEach(() => {
  state.user = user('student');
  state.rows = [{ id: ID, share_token: TOKEN, status: 'published', content: '<p>أَنا أَعيشُ</p><!-- PAGE --><p>مَعَ عائِلَتي</p>', page_audio: [SOURCE, SECOND] }];
  state.queries = []; state.dbError = false;
  storage.settings.mockReset().mockResolvedValue({ enabled: true });
  storage.save.mockReset().mockImplementation(async (_admin, _id, enabled) => ({ enabled }));
  storage.page.mockReset().mockResolvedValue(TIMINGS);
  rate.check.mockReset().mockResolvedValue(true);
});

describe('تظليل القراءة: صلاحيات القصة ومصدر الصوت المحفوظ', () => {
  it('يرفض الزائر بلا رابط مشاركة قبل قراءة القصة أو التخزين', async () => {
    state.user = null;
    expect((await get()).status).toBe(404);
    expect(state.queries).toEqual([]);
    expect(storage.settings).not.toHaveBeenCalled();
    expect(storage.page).not.toHaveBeenCalled();
    expect(rate.check).not.toHaveBeenCalled();
  });

  it('يرفض معرّف القصة أو رمز المشاركة غير الصالح دون كشف القصة', async () => {
    state.user = null;
    expect((await get('?page=0', 'not-a-story-id')).status).toBe(404);
    expect((await get('?page=0&share=bad!')).status).toBe(404);
    expect(state.queries).toEqual([]);
    expect(storage.page).not.toHaveBeenCalled();
  });

  it('يرفض رمز مشاركة لا يطابق القصة الحالية', async () => {
    state.user = null;
    expect((await get('?page=0&share=wrongStoryToken11')).status).toBe(404);
    expect(state.queries[0].filters).toEqual([['id', ID], ['share_token', 'wrongStoryToken11']]);
    expect(storage.settings).not.toHaveBeenCalled();
  });

  it('لا يسمح باستخدام رمز قصة لقراءة قصة أخرى', async () => {
    state.user = null;
    state.rows.push({ ...state.rows[0], id: OTHER_ID, share_token: 'anotherStoryToken22' });
    const r = await get(`?page=0&share=${TOKEN}`, OTHER_ID);
    expect(r.status).toBe(404);
    expect(state.queries[0].filters).toEqual([['id', OTHER_ID], ['share_token', TOKEN]]);
    expect(storage.page).not.toHaveBeenCalled();
  });

  it('يسمح برابط المشاركة الصحيح دون جلسة، ويقيّد القراءة بالقصة نفسها', async () => {
    state.user = null;
    const r = await get(`?page=0&share=${TOKEN}`);
    expect(r.status).toBe(200);
    expect(r.body).toEqual({ enabled: true, source: SOURCE, text: 'أَنا أَعيشُ', timings: TIMINGS, unavailable: false });
    expect(r.headers.get('Cache-Control')).toBe('private, no-store');
    expect(state.queries[0].filters).toEqual([['id', ID], ['share_token', TOKEN]]);
    expect(r.body.share_token).toBeUndefined();
  });

  it('لا يتيح المسودة للطالب، ولا يقبل دورًا مزورًا في user_metadata', async () => {
    state.rows[0].status = 'draft';
    expect((await get()).status).toBe(404);
    state.user = { id: 'student', app_metadata: { role: 'student' }, user_metadata: { role: 'admin' } };
    expect((await get()).status).toBe(404);
    expect(storage.page).not.toHaveBeenCalled();
  });

  it('يتيح تسجيل المسودة للمعلم المخوّل', async () => {
    state.user = user('teacher'); state.rows[0].status = 'draft';
    expect((await get()).status).toBe(200);
    expect(storage.page).toHaveBeenCalledWith(expect.anything(), { source: SOURCE, html: '<p>أَنا أَعيشُ</p>' });
  });

  it('يرفض الحساب المعلّق دون قراءة أو توليد حتى مع رابط مشاركة', async () => {
    state.user = { id: 'suspended', app_metadata: { role: 'student', status: 'suspended' } };
    expect((await get()).status).toBe(404);
    expect((await get(`?page=0&share=${TOKEN}`)).status).toBe(404);
    expect(state.queries).toEqual([]);
    expect(storage.settings).not.toHaveBeenCalled();
    expect(storage.page).not.toHaveBeenCalled();
    expect(rate.check).not.toHaveBeenCalled();
  });

  it('يحدّ طلبات التوقيت بعد التحقق من صلاحية القصة وقبل قراءة الإعداد أو التوليد', async () => {
    rate.check.mockResolvedValue(false);
    const request = new Request(`https://www.aarem.net/api/stories/${ID}/read-along?page=0`, { headers: { 'x-real-ip': '203.0.113.4' } });
    const r = await response(await route.GET(request, { params: { id: ID } }));
    expect(r.status).toBe(429); expect(r.body.timings).toEqual([]);
    expect(rate.check).toHaveBeenCalledWith('203.0.113.4', 'rl:story-read-along', 60, 10000);
    expect(storage.settings).not.toHaveBeenCalled(); expect(storage.page).not.toHaveBeenCalled();
  });

  it('يشمل حد الطلبات القارئ العام ولا يستهلكه رمز مشاركة غير صحيح', async () => {
    state.user = null;
    expect((await get('?page=0&share=wrongStoryToken11')).status).toBe(404);
    expect(rate.check).not.toHaveBeenCalled();
    rate.check.mockResolvedValue(false);
    expect((await get(`?page=0&share=${TOKEN}`)).status).toBe(429);
    expect(rate.check).toHaveBeenCalledTimes(1);
    expect(storage.page).not.toHaveBeenCalled();
  });

  it('عند التعطيل يعيد إعدادًا صريحًا بلا توليد توقيت', async () => {
    storage.settings.mockResolvedValue({ enabled: false });
    const r = await get();
    expect(r.status).toBe(200);
    expect(r.body).toEqual({ enabled: false, source: SOURCE, text: 'أَنا أَعيشُ', timings: [] });
    expect(storage.page).not.toHaveBeenCalled();
  });

  it('لا يولّد توقيتًا لصفحة بلا تسجيل', async () => {
    state.rows[0].page_audio[0] = null;
    expect((await get()).body).toEqual({ enabled: true, source: null, text: 'أَنا أَعيشُ', timings: [] });
    expect(storage.page).not.toHaveBeenCalled();
  });

  it('يرفض الصفحة السالبة والكسرية وخارج القصة بدل انزياح الصوت', async () => {
    for (const page of ['-1', '0.5', '2', 'not-a-page']) expect((await get(`?page=${page}`)).status).toBe(404);
    expect(storage.page).not.toHaveBeenCalled();
  });

  it('يستخدم نص الصفحة وصوتها من القصة ولا يأخذ رابطًا يرسله الزائر', async () => {
    const before = structuredClone(state.rows[0]);
    const r = await get('?page=1&source=https%3A%2F%2Fattacker.invalid%2Fsecret&audioUrl=https%3A%2F%2Fattacker.invalid%2Faudio.mp3&html=fake');
    expect(r.status).toBe(200); expect(r.body.source).toBe(SECOND);
    expect(storage.page).toHaveBeenCalledWith(expect.anything(), { source: SECOND, html: '<p>مَعَ عائِلَتي</p>' });
    expect(state.rows[0]).toEqual(before);
  });

  it('فشل قراءة القصة أو الإعدادات لا يتحول إلى توقيت مفترض', async () => {
    state.dbError = true;
    expect((await get()).status).toBe(503);
    expect(storage.page).not.toHaveBeenCalled();
    state.dbError = false; storage.settings.mockRejectedValue(new Error('storage down'));
    const r = await get(); expect(r.status).toBe(503); expect(r.body.timings).toEqual([]);
  });
});

describe('تظليل القراءة: إعداد المعلم المستقل', () => {
  it('لا يتيح إعدادات التحرير لمعلم أو مدير معلّق', async () => {
    for (const role of ['teacher', 'admin']) {
      state.user = { id: 'suspended-staff', app_metadata: { role, status: 'suspended' } };
      expect((await get('?settings=1')).status).toBe(403);
      expect((await put({ enabled: false })).status).toBe(403);
    }
    expect(state.queries).toEqual([]); expect(storage.save).not.toHaveBeenCalled();
  });

  it('يرفض قراءة الإعداد وتعديله للزائر وللطالب حتى مع رمز مشاركة', async () => {
    state.user = null;
    expect((await get(`?settings=1&share=${TOKEN}`)).status).toBe(401);
    expect((await put({ enabled: false })).status).toBe(401);
    state.user = user('student');
    expect((await get(`?settings=1&share=${TOKEN}`)).status).toBe(403);
    expect((await put({ enabled: false })).status).toBe(403);
    expect(state.queries).toEqual([]);
    expect(storage.save).not.toHaveBeenCalled();
  });

  it('يقرأ المعلم الإعداد دون توليد أي توقيت', async () => {
    state.user = user('teacher'); storage.settings.mockResolvedValue({ enabled: false });
    const r = await get('?settings=1');
    expect(r.status).toBe(200); expect(r.body).toEqual({ enabled: false });
    expect(storage.settings).toHaveBeenCalledWith(expect.anything(), ID);
    expect(storage.page).not.toHaveBeenCalled();
  });

  it('يحفظ التعطيل والتفعيل لكل قصة دون تغيير المحتوى أو التسجيلات', async () => {
    const before = structuredClone(state.rows[0]); state.user = user('admin');
    for (const enabled of [false, true]) {
      const r = await put({ enabled, source: 'https://attacker.invalid/audio.mp3', content: 'استبدال', page_audio: [] });
      expect(r.status).toBe(200); expect(r.body).toEqual({ enabled });
      expect(storage.save).toHaveBeenLastCalledWith(expect.anything(), ID, enabled);
    }
    expect(state.rows[0]).toEqual(before);
    expect(storage.page).not.toHaveBeenCalled();
    expect(state.queries.every(q => q.columns === 'id' && q.filters[0][1] === ID)).toBe(true);
  });

  it('يرفض الإعداد غير المنطقي والقصة المفقودة دون حفظ', async () => {
    state.user = user('teacher');
    for (const enabled of [null, 'false', 0]) expect((await put({ enabled })).status).toBe(400);
    expect((await put({ enabled: true }, 'bad')).status).toBe(404);
    expect((await put({ enabled: true }, OTHER_ID)).status).toBe(404);
    expect(storage.save).not.toHaveBeenCalled();
  });

  it('لا يدّعي نجاح الحفظ عندما يفشل التخزين', async () => {
    state.user = user('teacher'); storage.save.mockRejectedValue(new Error('failed'));
    const r = await put({ enabled: false });
    expect(r.status).toBe(503); expect(r.body.enabled).toBeUndefined();
  });
});
