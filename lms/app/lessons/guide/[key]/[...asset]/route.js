import { createHash } from 'node:crypto';
import { createAdminClient } from '../../../../../lib/supabase-admin';
import { studyFile, privateFileResponse, privateHeaders } from '../../../../../lib/owner-study';
import files from './guide-files.json';

export const dynamic = 'force-dynamic';
export const runtime = 'nodejs';

// One unlisted, read-only copy. Changing or adding private material never shares it.
const keyHash = 'b89018c02995706a6bb3dae944eef0bf58d0241620bcde6286a44cf36f183ceb';
const ownerHash = 'ce38c580b00d7ef63e8dd62034b863fdd66df4996958860ce819be94a0124890';
const digest = value => createHash('sha256').update(value).digest('hex');
const deny = (status = 404) => new Response(null, { status, headers: privateHeaders });
const slug = 'little-guide';

async function serve(request, { params }) {
  if (!/^[a-zA-Z0-9_-]{24}$/.test(params.key) || digest(params.key) !== keyHash) return deny();
  const file = studyFile({ slug, asset: params.asset });
  if (!file || !Object.prototype.hasOwnProperty.call(files, file.path)) return deny();
  try {
    const { data, error } = await createAdminClient().from('owner_study_assets')
      .select('owner_id,content_b64,owner_study_items!inner(ready,kind)')
      .eq('slug', slug).eq('file_path', file.path)
      .eq('owner_study_items.ready', true).eq('owner_study_items.kind', 'lesson').maybeSingle();
    if (error) return deny(503);
    if (!data?.content_b64 || digest(data.owner_id) !== ownerHash) return deny();
    let bytes = Buffer.from(data.content_b64, 'base64');
    if (digest(bytes) !== files[file.path]) return deny();
    // Keep family practice separate even if the teacher opens both in the same browser tab.
    if (file.path === 'main-cfc72133cbfecbcf.js') {
      bytes = Buffer.from(bytes.toString('utf8').replace('aarem.littleGuide.private.v1', 'aarem.littleGuide.family.v1'));
    }
    const response = privateFileResponse(file.type, bytes, request.headers.get('range'), request.method === 'HEAD');
    if (!file.type.startsWith('text/html') && response.status === 200) {
      response.headers.set('Cache-Control', 'private, max-age=3600');
    }
    return response;
  } catch {
    return deny(503);
  }
}

export { serve as GET, serve as HEAD };
