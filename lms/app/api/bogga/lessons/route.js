import { randomUUID } from 'node:crypto';
import { studyOwner, privateHeaders, itemFields, safeBookmark, allowWrite } from '../../../../lib/owner-study';

export const dynamic = 'force-dynamic';
const reply = (value, status = 200) => Response.json(value, { status, headers: privateHeaders });
const fail = status => reply({ ok: false }, status);

export async function GET() {
  try { return await studyOwner() ? reply({ available: true }) : fail(404); }
  catch { return fail(503); }
}

async function write(request) {
  if (!allowWrite(request)) return fail(403);
  try {
    const ctx = await studyOwner();
    if (!ctx) return fail(404);
    const body = await request.json().catch(() => null);
    if (request.method === 'DELETE') {
      if (typeof body?.slug !== 'string' || !/^link-[a-f0-9-]{36}$/.test(body.slug)) return fail(400);
      const { data, error } = await ctx.db.from('owner_study_items').delete()
        .eq('owner_id',ctx.owner).eq('kind','link').eq('slug',body.slug).select('slug').maybeSingle();
      return error ? fail(503) : data ? reply({ ok: true }) : fail(404);
    }
    const link = safeBookmark(body);
    if (!link) return fail(400);
    const { data, error } = await ctx.db.from('owner_study_items').insert({
      ...link, owner_id: ctx.owner, slug: 'link-'+randomUUID(), kind:'link', ready:true,
    }).select(itemFields).single();
    if (error || !data) return fail(503);
    return reply({ item: data }, 201);
  } catch { return fail(503); }
}
export { write as POST, write as DELETE };
