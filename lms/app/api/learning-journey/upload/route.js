import { randomUUID } from 'node:crypto';
import { journeyAuth, journeyJson, journeyFailure } from '../../../../lib/learning-journey-server';
import { journeyError } from '../../../../lib/learning-journey-access';
import { journeyUploadType } from '../../../../lib/learning-journey-upload';
import { mediaPublicUrl } from '../../../../lib/story-audio';
export const dynamic = 'force-dynamic';
export async function POST(req) {
  try {
    const { admin } = await journeyAuth(true);
    const origin = req.headers.get('origin');
    if (origin && origin !== new URL(req.url).origin) throw journeyError('مصدر الطلب غير مسموح.', 403);
    if (Number(req.headers.get('content-length')) > 3500000) throw journeyError('الحد الأقصى للملف 3MB.', 413);
    const form = await req.formData(), file = form.get('file'), kind = form.get('kind');
    if (!file || typeof file.arrayBuffer !== 'function' || !file.size || file.size > 3 * 1024 * 1024) throw journeyError('اختر ملفًا أقل من 3MB.');
    const bytes = new Uint8Array(await file.arrayBuffer());
    const { type, ext } = journeyUploadType(file, kind, bytes);
    const path = `learning-journey/${kind}/${randomUUID()}.${ext}`;
    const { error } = await admin.storage.from('media').upload(path, bytes, { contentType: type, upsert: false });
    if (error) throw journeyError('تعذّر رفع الملف. جرّب مرة أخرى.', 503);
    return journeyJson({ url: mediaPublicUrl(path) });
  } catch (error) { return journeyFailure(error); }
}
