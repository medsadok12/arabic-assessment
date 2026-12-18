// Server module. The collection belongs to one account. Never use a client-supplied owner.
import { createClient } from './supabase-server';
import { createAdminClient } from './supabase-admin';
import { isSuperAdmin, isSuspended } from './auth-role';

export const privateHeaders = {
  'Cache-Control': 'private, no-store, max-age=0, must-revalidate',
  'Vercel-CDN-Cache-Control': 'no-store',
  'X-Content-Type-Options': 'nosniff',
  'X-Robots-Tag': 'noindex, nofollow, noarchive',
  'Referrer-Policy': 'no-referrer',
  'Vary': 'Cookie',
};

export const itemFields = 'slug,kind,title,description,link_url,created_at';

export async function studySession() {
  const { data, error } = await createClient().auth.getUser();
  const user = data?.user;
  if (error || !user?.id || user.is_anonymous || user.app_metadata?.temp_password ||
      !isSuperAdmin(user) || isSuspended(user)) return null;
  return { owner: user.id, db: createAdminClient() };
}

// A lesson is provisioned privately for the real owner. Other super admins (including
// future accounts) cannot start a collection or discover another user's resources.
export async function studyOwner() {
  const ctx = await studySession();
  if (!ctx) return null;
  const { data, error } = await ctx.db.from('owner_study_items').select('slug')
    .eq('owner_id', ctx.owner).eq('kind','lesson').eq('ready',true).limit(1);
  if (error) throw new Error('Could not verify collection');
  return data?.length ? ctx : null;
}

export async function studyItems() {
  const ctx = await studySession();
  if (!ctx) return null;
  const { data, error } = await ctx.db.from('owner_study_items').select(itemFields)
    .eq('owner_id', ctx.owner).eq('ready', true).order('created_at', { ascending: false });
  if (error) throw new Error('Could not load personal collection');
  return data?.some(item => item.kind === 'lesson') ? data : null;
}

export function safeBookmark(input) {
  if (typeof input?.title !== 'string' || typeof input?.url !== 'string') return null;
  const title = input.title.trim();
  if (!title || title.length > 120 || input.url.length > 2048) return null;
  try {
    const url = new URL(input.url.trim());
    if (url.protocol !== 'https:' || url.username || url.password || url.href.length > 2048) return null;
    return { title, link_url: url.href };
  } catch { return null; }
}

export function allowWrite(request) {
  try {
    return request.headers.get('origin') === new URL(request.url).origin &&
      request.headers.get('content-type')?.split(';')[0].trim().toLowerCase() === 'application/json';
  } catch { return false; }
}

const mime = {
  html: 'text/html; charset=utf-8', js: 'text/javascript; charset=utf-8',
  css: 'text/css; charset=utf-8', txt: 'text/plain; charset=utf-8',
  woff: 'font/woff', webp: 'image/webp', mp3: 'audio/mpeg',
};
export function studyFile(params) {
  if (!/^[a-z0-9][a-z0-9-]{0,78}$/.test(params?.slug || '') || !Array.isArray(params.asset) ||
      !params.asset.every(x => typeof x === 'string' && /^[a-zA-Z0-9_-]+(?:\.[a-z0-9]+)?$/.test(x))) return null;
  const path = params.asset.join('/');
  if (!/^(?:index\.html|lesson\.css|[a-z0-9-]+\.js|assets\/[A-Za-z0-9_-]+\.(?:woff|webp|txt)|audio\/(?:[a-z]+[0-9]+|qa[0-9]+-h[a-f0-9]{16})\.mp3)$/.test(path)) return null;
  return { path, type: mime[path.split('.').pop()] };
}

export function privateFileResponse(type, bytes, range, head = false) {
  const headers = { ...privateHeaders, 'Content-Type': type };
  if (type.startsWith('text/html')) {
    headers['Content-Security-Policy'] = "default-src 'none'; script-src 'self' 'unsafe-inline'; style-src 'self' 'unsafe-inline'; img-src 'self' data:; font-src 'self'; media-src 'self' blob:; connect-src 'self'; frame-ancestors 'self'; base-uri 'none'; form-action 'none'";
  }
  const size = bytes.length;
  let lo = 0, hi = size - 1, status = 200;
  if (type === 'audio/mpeg') {
    headers['Accept-Ranges'] = 'bytes';
    if (range && !head) {
      const m = /^bytes=(\d*)-(\d*)$/.exec(range);
      if (m && (m[1] || m[2])) {
        lo = m[1] ? Number(m[1]) : Math.max(0, size - Number(m[2]));
        if (m[1] && m[2]) hi = Math.min(hi, Number(m[2]));
      }
      if (!m || (!m[1] && !m[2]) || !Number.isSafeInteger(lo) || lo > hi || lo >= size) {
        return new Response(null, { status: 416, headers: { ...headers, 'Content-Range': 'bytes */'+size } });
      }
      headers['Content-Range'] = 'bytes '+lo+'-'+hi+'/'+size;
      status = 206;
    }
  }
  headers['Content-Length'] = String(hi - lo + 1);
  return new Response(head ? null : bytes.subarray(lo,hi+1), { status, headers });
}
