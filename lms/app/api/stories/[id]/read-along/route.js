import { NextResponse } from 'next/server';
import { createClient } from '../../../../../lib/supabase-server';
import { createAdminClient } from '../../../../../lib/supabase-admin';
import { canEditStories, requireStoryEditor } from '../../../../../lib/story-auth';
import { isSuspended } from '../../../../../lib/auth-role';
import { getClientIP, ipRateCheck } from '../../../../../lib/ip-rate-check';
import { splitStoryPages, normalizePageAudio } from '../../../../../lib/story-audio';
import { htmlToText } from '../../../../../lib/html-text';
import { getPageReadAlong, getReadAlongSettings, saveReadAlongSettings } from '../../../../../lib/story-read-along-server';

export const dynamic = 'force-dynamic';
export const maxDuration = 60;

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const TOKEN = /^[A-Za-z0-9_-]{10,64}$/;
const json = (body, status = 200) => NextResponse.json(body, { status, headers: { 'Cache-Control': 'private, no-store' } });

async function authorizedStory(admin, id, share) {
  const columns = 'id, content, page_audio, status';
  const supabase = createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (isSuspended(user)) return null;
  if (share) {
    if (!TOKEN.test(share)) return null;
    const { data, error } = await admin.from('stories').select(columns).eq('id', id).eq('share_token', share).maybeSingle();
    if (error) throw new Error('story_unavailable');
    return data;
  }
  if (!user) return null;
  const { data, error } = await admin.from('stories').select(columns).eq('id', id).maybeSingle();
  if (error) throw new Error('story_unavailable');
  return data && (data.status === 'published' || canEditStories(user)) ? data : null;
}

export async function GET(req, { params }) {
  if (!UUID.test(params.id || '')) return json({ error: 'القصة غير موجودة' }, 404);
  try {
    const url = new URL(req.url);
    const settingsOnly = url.searchParams.get('settings') === '1';
    if (settingsOnly) {
      const { user, error } = await requireStoryEditor();
      if (error) return error;
      if (isSuspended(user)) return json({ error: 'الحساب معلّق' }, 403);
    }
    const admin = createAdminClient();
    const story = await authorizedStory(admin, params.id, settingsOnly ? '' : url.searchParams.get('share'));
    if (!story) return json({ error: 'القصة غير موجودة' }, 404);
    if (!await ipRateCheck(getClientIP(req), 'rl:story-read-along', 60, 10000)) {
      return json({ error: 'طلبات كثيرة الآن، حاول بعد قليل', timings: [] }, 429);
    }
    const settings = await getReadAlongSettings(admin, story.id);
    if (settingsOnly) return json(settings);
    const page = Number(url.searchParams.get('page'));
    const pages = splitStoryPages(story.content);
    if (!Number.isInteger(page) || page < 0 || page >= pages.length) return json({ error: 'الصفحة غير موجودة' }, 404);
    const source = normalizePageAudio(story.page_audio, pages.length)[page];
    const base = { ...settings, source, text: htmlToText(pages[page]) };
    if (!settings.enabled || !source) return json({ ...base, timings: [] });
    const timings = await getPageReadAlong(admin, { source, html: pages[page] });
    return json({ ...base, timings, unavailable: timings.length === 0 });
  } catch {
    return json({ error: 'تعذّر تجهيز التظليل الآن', timings: [] }, 503);
  }
}

export async function PUT(req, { params }) {
  const { user, error } = await requireStoryEditor();
  if (error) return error;
  if (isSuspended(user)) return json({ error: 'الحساب معلّق' }, 403);
  if (!UUID.test(params.id || '')) return json({ error: 'القصة غير موجودة' }, 404);
  try {
    const body = await req.json();
    if (typeof body?.enabled !== 'boolean') return json({ error: 'اختيار غير صالح' }, 400);
    const admin = createAdminClient();
    const { data, error: readError } = await admin.from('stories').select('id').eq('id', params.id).maybeSingle();
    if (readError) throw readError;
    if (!data) return json({ error: 'القصة غير موجودة' }, 404);
    return json(await saveReadAlongSettings(admin, data.id, body.enabled));
  } catch {
    return json({ error: 'تعذّر حفظ اختيار التظليل' }, 503);
  }
}
