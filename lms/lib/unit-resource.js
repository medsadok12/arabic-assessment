const types = {
  html: 'text/html; charset=utf-8', js: 'text/javascript; charset=utf-8',
  css: 'text/css; charset=utf-8', svg: 'image/svg+xml', webp: 'image/webp',
  jpg: 'image/jpeg', png: 'image/png', mp3: 'audio/mpeg', mp4: 'video/mp4', wav: 'audio/wav',
  pdf: 'application/pdf', txt: 'text/plain; charset=utf-8', woff: 'font/woff',
};
const learnerFile = /^(?:book|workbook|writing|baa-writing|cards|lexicon)[0-9]*\.pdf$/;
const safeName = /^[a-zA-Z0-9_-]+(?:\.[a-zA-Z0-9_-]+)*$/;

// Only exact paths in the release inventory can name storage objects. The student
// inventory also maps any customized web scripts to their learner-safe variants.
export function resolveUnitResource(assets, parts, audience) {
  if (!['learner','teacher','admin'].includes(audience) || !Array.isArray(parts)
    || !/^[1-9]$/.test(parts[0]) || parts.length > 16
    || !parts.every(p => typeof p === 'string' && safeName.test(p))) return null;
  let name = parts.join('/');
  if (!Object.hasOwn(assets, name)) {
    name += '/index.html';
    if (!Object.hasOwn(assets, name)) return null;
    return { redirect: '/learn/units/' + name };
  }
  const filename = parts.at(-1);
  const ext = filename.split('.').at(-1);
  if (!Object.hasOwn(types, ext)) return null;
  if (audience === 'learner' && ext === 'pdf' && !learnerFile.test(filename)) return null;
  const [staffId, learnerId] = assets[name];
  const id = audience === 'learner' ? learnerId : staffId;
  if (!id || !/^[0-9a-f]{64}$/.test(id)) return null;
  return { id, name, contentType: types[ext], filename };
}

export const unitHeaders = {
  'Cache-Control': 'private, no-store, max-age=0',
  'CDN-Cache-Control': 'no-store',
  'Vary': 'Cookie',
  'Cross-Origin-Resource-Policy': 'same-origin',
  'X-Content-Type-Options': 'nosniff',
  'X-Robots-Tag': 'noindex, nofollow, noarchive',
};

function getSlice(range, length) {
  const match = /^bytes=(\d*)-(\d*)$/i.exec(range.trim());
  if (!match || (!match[1] && !match[2])) return null;
  const first = match[1] ? Number(match[1]) : Math.max(0, length - Number(match[2]));
  const last = match[1] && match[2] ? Math.min(Number(match[2]), length - 1) : length - 1;
  return first <= last && first < length ? [first, last] : null;
}

// A stream also keeps large printable books outside buffered response limits.
export function unitResponse(request, resource, bytes) {
  const headers = new Headers(unitHeaders);
  headers.set('Content-Type', resource.contentType);
  headers.set('Accept-Ranges', 'bytes');
  if (resource.filename.endsWith('.pdf')) headers.set('Content-Disposition', 'inline; filename="' + resource.filename + '"');
  const length = bytes.byteLength;
  let start = 0, end = length - 1, status = 200;
  const range = request.headers.get('range');
  if (range && request.method !== 'HEAD') {
    const slice = getSlice(range, length);
    if (!slice) {
      headers.set('Content-Range', 'bytes */' + length);
      return new Response(null, {status:416,headers});
    }
    [start,end] = slice;
    headers.set('Content-Range', 'bytes ' + start + '-' + end + '/' + length);
    status = 206;
  }
  headers.set('Content-Length', String(end-start+1));
  const stream = request.method === 'HEAD' ? null : new ReadableStream({
    pull(controller) {
      const next = Math.min(start+65536, end+1);
      controller.enqueue(new Uint8Array(bytes.subarray(start,next)));
      start = next;
      if (start > end) controller.close();
    },
  });
  return new Response(stream,{status,headers});
}
