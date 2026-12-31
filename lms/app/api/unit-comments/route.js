import { createHash } from 'node:crypto';
import { unitHeaders } from '../../../lib/unit-resource.js';
import { getUnitCommentAccess } from '../../../lib/unit-comment-auth.mjs';
import { addUnitComment, listUnitComments, CommentError } from '../../../lib/unit-comment-store.mjs';

export const dynamic = 'force-dynamic';
export const runtime = 'nodejs';

function reply(data, status = 200) {
  return Response.json(data, { status, headers: unitHeaders });
}

function sameOrigin(request, url, writing) {
  const site = request.headers.get('sec-fetch-site');
  const origin = request.headers.get('origin');
  if (site && site !== 'same-origin') return false;
  if (origin === null) return !writing;

  // Next 14 can reconstruct request.url with its internal localhost authority.
  // Match the actual Host for the academy, never a caller's X-Forwarded-Host.
  const host = request.headers.get('host')?.toLowerCase() || url.host;
  if (host === 'www.aarem.net' || host === 'aarem.net') return origin === 'https://' + host;
  if (host === url.host) return origin === url.origin;
  const loopback = /^(localhost|127\.0\.0\.1|\[::1\])(:[0-9]+)?$/;
  return loopback.test(url.host) && loopback.test(host) && origin === url.protocol + '//' + host;
}

async function handle(request, writing) {
  try {
    const url = new URL(request.url);
    if (!sameOrigin(request, url, writing)) {
      return reply({ error: 'افتح الدرس من موقع الأكاديمية.' }, 403);
    }

    const actor = await getUnitCommentAccess();
    if (actor.status === 401) return reply({ error: 'سجّل الدخول مجدّدًا.' }, 401);
    if (actor.status === 403) return reply({ error: 'الملاحظات متاحة للمعلّمين والإدارة فقط.' }, 403);
    if (actor.status !== 200) return reply({ error: 'تعذّر التحقّق من الحساب الآن.' }, 503);
    // A tab left open by a different user must never submit under the new account.
    // This is only a change detector. Authorization still uses the verified Supabase user.
    const viewer = createHash('sha256').update('unit-feedback:' + actor.id + ':' + actor.admin).digest('hex');
    if (writing && request.headers.get('x-unit-viewer') !== viewer) {
      return reply({ error: 'تغيّر الحساب. افتح الملاحظات مجدّدًا.' }, 403);
    }
    if (writing) return reply({ comment: await addUnitComment(request, actor) }, 201);
    return reply({ ...await listUnitComments(url.searchParams, actor), viewer });
  } catch (error) {
    if (error instanceof CommentError) return reply({ error: error.message }, error.status);
    return reply({ error: 'تعذّر الوصول إلى سجلّ الملاحظات. أعد المحاولة.' }, 503);
  }
}

export function GET(request) { return handle(request, false); }
export function POST(request) { return handle(request, true); }
