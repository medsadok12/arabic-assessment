import { studySession, studyFile, privateFileResponse, privateHeaders } from '../../../../../../lib/owner-study';

export const dynamic = 'force-dynamic';
export const runtime = 'nodejs';

const deny = (status = 404) => new Response(null, { status, headers: privateHeaders });

async function serve(request, { params }) {
  const file = studyFile(params);
  if (!file) return deny();
  try {
    const ctx = await studySession();
    if (!ctx) return deny();
    const { data, error } = await ctx.db.from('owner_study_assets')
      .select('content_b64,owner_study_items!inner(ready,kind)')
      .eq('owner_id', ctx.owner).eq('slug', params.slug).eq('file_path', file.path)
      .eq('owner_study_items.ready', true).eq('owner_study_items.kind', 'lesson').maybeSingle();
    if (error) return deny(503);
    if (!data?.content_b64) return deny();
    return privateFileResponse(file.type, Buffer.from(data.content_b64,'base64'),
      request.headers.get('range'), request.method === 'HEAD');
  } catch { return deny(503); }
}
export { serve as GET, serve as HEAD };
