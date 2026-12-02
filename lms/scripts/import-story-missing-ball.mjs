// استيراد القصة مرة واحدة فقط؛ أي تعديل لاحق للمعلم يبقى كما هو.
// يُستدعى بعد نجاح البناء، ولا يستخدم مفاتيح الخادم خارج بيئة الإنتاج.
import { readFile } from 'node:fs/promises';
import { createHash } from 'node:crypto';

const directory = new URL('../content/stories/where-is-the-red-ball/', import.meta.url);
const story = JSON.parse(await readFile(new URL('story.json', directory), 'utf8'));
const expectedSlug = 'where-is-the-red-ball';

function assert(condition, message) {
  if (!condition) throw new Error(message);
}

const escapeHtml = value => String(value).replace(/[&<>"']/g, character => ({
  '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;',
}[character]));

assert(story.slug === expectedSlug, 'Unexpected story slug');
assert(story.pages.length === 8, 'The approved story must have eight pages');
const assets = await Promise.all(story.pages.map(async (page, index) => {
  assert(page.image === `page-${String(index + 1).padStart(2, '0')}.webp`, 'Unexpected page image');
  assert(page.paragraphs.length && page.paragraphs.every(text => text.trim()), 'Empty page');
  assert(page.alt?.trim(), 'Missing image description');
  const bytes = await readFile(new URL(page.image, directory));
  assert(bytes.subarray(0, 4).toString() === 'RIFF' && bytes.subarray(8, 12).toString() === 'WEBP', 'Invalid WebP');
  assert(bytes.length > 1000 && bytes.length < 250_000, 'Page image size is outside the expected range');
  const hash = createHash('sha256').update(bytes).digest('hex').slice(0, 16);
  return { page, bytes, name: page.image.replace('.webp', `-${hash}.webp`) };
}));
const coverBytes = await readFile(new URL('cover.webp', directory));
assert(coverBytes.length > 1000 && coverBytes.length < 150_000, 'Invalid cover size');
const coverHash = createHash('sha256').update(coverBytes).digest('hex').slice(0, 16);

if (!process.argv.includes('--publish')) {
  console.log(JSON.stringify({ valid: true, slug: story.slug, pages: assets.length, imageBytes: assets.reduce((sum, asset) => sum + asset.bytes.length, coverBytes.length) }));
  process.exit(0);
}
if (process.env.VERCEL_ENV !== 'production') {
  console.log('Story import skipped outside production');
  process.exit(0);
}

const base = String(process.env.NEXT_PUBLIC_SUPABASE_URL || '').replace(/\/+$/, '');
const serviceKey = process.env.SUPABASE_SERVICE_ROLE_KEY;
assert(base === 'https://uqspozzkzyytwwidojxv.supabase.co' && serviceKey, 'Missing production story import configuration');

async function request(path, options = {}) {
  const response = await fetch(`${base}${path}`, {
    ...options,
    headers: { apikey: serviceKey, Authorization: `Bearer ${serviceKey}`, ...options.headers },
    signal: AbortSignal.timeout(30_000),
  });
  if (!response.ok) throw new Error(`Story import request failed (${response.status}) at ${path.split('?')[0]}`);
  return response;
}

const query = `/rest/v1/stories?slug=eq.${story.slug}&select=id,slug`;
const existing = await (await request(query)).json();
assert(Array.isArray(existing), 'Unexpected story lookup response');
if (existing.length) {
  console.log(JSON.stringify({ storyImport: 'already-exists', slug: story.slug }));
  process.exit(0);
}

async function upload(bucket, path, bytes) {
  const publicPath = `/storage/v1/object/public/${bucket}/${path}`;
  const present = await fetch(`${base}${publicPath}`, { method: 'HEAD', signal: AbortSignal.timeout(15_000) });
  if (!present.ok) {
    const response = await fetch(`${base}/storage/v1/object/${bucket}/${path}`, {
      method: 'POST',
      headers: { apikey: serviceKey, Authorization: `Bearer ${serviceKey}`, 'Content-Type': 'image/webp', 'cache-control': '31536000', 'x-upsert': 'false' },
      body: bytes,
      signal: AbortSignal.timeout(30_000),
    });
    // اسم الملف يتضمن بصمة محتواه: إعادة المحاولة لا تستبدل أي ملف موجود.
    if (!response.ok) {
      const check = await fetch(`${base}${publicPath}`, { method: 'HEAD', signal: AbortSignal.timeout(15_000) });
      assert(check.ok, `Story image upload failed (${response.status})`);
    }
  }
  const check = await fetch(`${base}${publicPath}`, { method: 'HEAD', signal: AbortSignal.timeout(15_000) });
  assert(check.ok && check.headers.get('content-type')?.startsWith('image/'), 'Uploaded story image is unavailable');
  return `${base}${publicPath}`;
}

const imageUrls = [];
for (const asset of assets) {
  imageUrls.push(await upload('stories', `pages/${story.slug}/${asset.name}`, asset.bytes));
}
const coverUrl = await upload('media', `stories/covers/${story.slug}-${coverHash}.webp`, coverBytes);
const content = assets.map(({ page }, index) => {
  const image = escapeHtml(imageUrls[index]);
  const paragraphs = page.paragraphs.map(text => `<p style="margin:0 0 8px">${escapeHtml(text)}</p>`).join('');
  return `<div data-sp-layout="img-top" data-sp-img="${image}" style="height:100%;display:flex;flex-direction:column;gap:12px;direction:rtl"><img src="${image}" style="width:100%;min-height:0;max-height:44%;object-fit:contain;flex:1 1 44%;border-radius:10px;display:block" alt="${escapeHtml(page.alt)}"><div class="sp-text" style="flex:0 0 auto;font-size:clamp(1.1rem,2.6vh,1.35rem);line-height:1.8;text-align:right">${paragraphs}</div></div>`;
}).join('\n<!-- PAGE -->\n');
assert(content.length < 20_000 && !content.includes('data:image'), 'Unexpected story content size');

const { pages, ...metadata } = story;
const response = await request('/rest/v1/stories?on_conflict=slug', {
  method: 'POST',
  headers: { 'Content-Type': 'application/json', Prefer: 'resolution=ignore-duplicates,return=representation' },
  body: JSON.stringify({ ...metadata, content, cover_image_url: coverUrl, status: 'published', is_published: true, page_audio: Array(pages.length).fill(null) }),
});
await response.json();
const saved = await (await request(`/rest/v1/stories?slug=eq.${story.slug}&select=id,slug,status,content,cover_image_url,page_audio`)).json();
assert(saved.length === 1 && saved[0].status === 'published', 'Story publication could not be verified');
assert(saved[0].content.split('<!-- PAGE -->').length === 8, 'Published story page count is incorrect');
console.log(JSON.stringify({ storyImport: 'published', slug: story.slug, pages: 8, url: `https://www.aarem.net/library/stories/${story.slug}` }));
