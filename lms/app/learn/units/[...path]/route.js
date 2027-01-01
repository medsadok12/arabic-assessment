import { reviewUnit } from '../../../../lib/teaching-review.mjs';
import { withAlifAssets, isAlifPrint } from '../../../../lib/alif-assets.mjs';
import { usesAlif, alifDelivery } from '../../../../lib/alif-delivery.mjs';
import { withM178Assets } from '../../../../lib/m178-assets.mjs';
import { withM178Delivery } from '../../../../lib/m178-delivery.mjs';
import { lamMovie, withLamFilm, withLamMedia } from '../../../../lib/lam-film.mjs';
import { classMovie, withClassFilm, withClassMedia } from '../../../../lib/introductions-film.mjs';
import { withM177Assets } from '../../../../lib/m177-assets.mjs';
import { withM175Assets } from '../../../../lib/m175-assets.mjs';
import { withM174Assets } from '../../../../lib/m174-assets.mjs';
import { withM177Delivery } from '../../../../lib/m177-delivery.mjs';
import { usesLamSeven, deliverLamSeven } from '../../../../lib/lam-m172/lam-seven-delivery.mjs';
import { usesLamFour, deliverLamFour } from '../../../../lib/lam-m172/lam-four-delivery.mjs';
import { withLamClips } from '../../../../lib/lam-m172/clips.mjs';
import { isLam172Resource, lam172Delivery } from '../../../../lib/lam-m172/delivery.mjs';
import { unitReturnPath } from '../../../../lib/unit-return';
import { createHash } from 'node:crypto';
import { readFile } from 'node:fs/promises';
import { join } from 'node:path';
import { createAdminClient } from '../../../../lib/supabase-admin';
import { getUnitAccess } from '../../../../lib/unit-access';
import { resolveUnitResource, unitHeaders, unitResponse as sendUnit } from '../../../../lib/unit-resource';
import { attachUnitComments } from '../../../../lib/unit-comment-delivery.mjs';
import { attachUnitDigits } from '../../../../lib/unit-display-digits.mjs';
import { boardVersion } from '../../../../lib/greetings-writing-attempts.mjs';
import { introductionsDelivery } from '../../../../lib/introductions-delivery.mjs';
import { mimBoardVersion } from '../../../../lib/mim-attempts.mjs';
import { greetingsDelivery } from '../../../../lib/greetings-delivery.mjs';
import manifest from '../../../../content/level-one.json';
import { withTalkAudio } from '../../../../lib/greetings-talk-audio.mjs';

import { withFirstBaa } from '../../../../lib/greetings-first-baa.mjs';
import { withBaaClips } from '../../../../lib/greetings-syllable-audio.mjs';

import { gardenMovie, withGardenAssets } from '../../../../lib/greetings-garden.mjs';

const assets = withAlifAssets(withM178Assets(withLamMedia(withClassMedia(withM177Assets(withM175Assets(withM174Assets(withLamClips(withBaaClips(withGardenAssets(withFirstBaa(withTalkAudio(manifest.assets))))))))))));

// Reuse only these immutable, digest-checked bytes for repeated range requests.
// getUnitAccess and resolveUnitResource are run for every request, including seeks.
const films = new Map();
function getFilm(id) {
  if (!films.has(id)) {
    films.set(id,getBytes(id).catch(error => { films.delete(id); throw error; }));
  }
  return films.get(id);
}

export const dynamic = 'force-dynamic';
export const runtime = 'nodejs';

// Cache immutable bytes by digest only, never session data or an authorization decision.
const cache = new Map();
const mimEditions = new Map();
const limit = 16 * 1024 * 1024;
let total = 0;
async function getBytes(id) {
  if (cache.has(id)) return cache.get(id);
  const { data,error } = await createAdminClient().storage.from('academy-curriculum')
    .download('level-1/files/' + id);
  if (error || !data) throw new Error('Unavailable file');
  const bytes = Buffer.from(await data.arrayBuffer());
  if (createHash('sha256').update(bytes).digest('hex') !== id) throw new Error('Invalid file');
  if (bytes.length < 1024 * 1024 && !cache.has(id)) {
    while (total + bytes.length > limit) {
      const first = cache.keys().next().value;
      total -= cache.get(first).length;
      cache.delete(first);
    }
    cache.set(id, bytes);
    total += bytes.length;
  }
  return bytes;
}

// This edition is derived once per server instance, after the normal role check.
// A later source PDF has a different digest and passes through unmodified.
const guideEdition = '454be93b1ce53f0c27ba5b33e9ad0b5e6546d80e255b43830cc9ff427ba68228';
let preparedGuide;
async function teacherGuide() {
  try {
    preparedGuide ??= Promise.all([
      getBytes(guideEdition),
      getBytes(assets['1/greetings/audio/anas-l01/dialogue.mp3'][0]),
      import('../../../../scripts/greetings-teacher-guide.mjs'),
    ]).then(([source, dialogue, { correctTeacherGuide }]) => correctTeacherGuide(source, dialogue));
    return await preparedGuide;
  } catch (error) {
    preparedGuide = undefined;
    throw error;
  }
}

function redirectTo(location) {
  return new Response(null, { status:307, headers:{...unitHeaders,Location:location} });
}

export async function GET(request, { params }) {
  const { status, audience } = await getUnitAccess(request);
  if (status !== 200) {
    if (status === 401 && request.headers.get('sec-fetch-mode') === 'navigate') {
      const url = new URL(request.url);
      const next = unitReturnPath(url.pathname + url.search) || '/learn/units';
      return redirectTo('/auth/login?next=' + encodeURIComponent(next));
    }
    return new Response(null,{status,headers:unitHeaders});
  }
  // Unit HTML runs outside the Next layout. Decorate the selected edition
  // before calculating response lengths and ranges, never the cached bytes.
  const unitResponse = (req, file, bytes) => {
    const params = new URL(req.url).searchParams;
    const reviewed = reviewUnit(file.name, bytes, params, audience);
    const page = attachUnitComments(file.name, reviewed, params, audience);
    return sendUnit(req, file, attachUnitDigits(file.name, page));
  };
  const resource = resolveUnitResource(assets,params.path,audience);
  if (!resource) return new Response(null,{status:404,headers:unitHeaders});
  if (resource.redirect) return redirectTo(resource.redirect + new URL(request.url).search);
  const query = new URL(request.url).searchParams;
  const respond = bytes => {
    const page = withM178Delivery(resource.name, withM177Delivery(resource.name, bytes, query), query);
    return unitResponse(request, resource, withLamFilm(resource.name, withClassFilm(resource.name, page), query));
  };
  try {
    // Do not apply the Laam print edits twice to the approved listening book.
    if (isAlifPrint(resource)) return unitResponse(request, resource, await getBytes(resource.id));
    if (usesAlif(resource.name, query)) {
      return unitResponse(request, resource, await alifDelivery(resource, getBytes, audience));
    }
    if (usesLamSeven(resource.name, query)) {
      return respond(await deliverLamSeven(resource, getBytes));
    }
    if (usesLamFour(resource.name, new URL(request.url).searchParams)) {
      return unitResponse(request, resource, await deliverLamFour(resource, getBytes));
    }
    if (isLam172Resource(resource.name)) {
      return unitResponse(request, resource, await lam172Delivery(resource, getBytes));
    }
    if (resource.name === classMovie || resource.name === gardenMovie || resource.name === lamMovie) {
      return unitResponse(request, resource, await getFilm(resource.id));
    }
    if (resource.name === '1/greetings/teacher.pdf' && resource.id === guideEdition) {
      return unitResponse(request,resource,await teacherGuide());
    }

    // Only lesson 2 requests this version of the shared handwriting board.
    const board = resource.name === '1/classroom.js' ? new URL(request.url).searchParams.get('v') : null;
    if (board === mimBoardVersion || resource.name.startsWith('1/introductions/') ||
        ['1/try.html', '1/try.css', '1/try.js', '1/try-data.js'].includes(resource.name)) {
      return respond(await introductionsDelivery(resource, getBytes, board, mimEditions));
    }
    // A compiled page is private server output. Only use the audience-specific
    // digest selected above, never a path, cookie or role supplied by the client.
    if (resource.name === '1/greetings/index.html' || resource.name === '1/greetings/workbook.pdf') {
      const ext = resource.name.endsWith('.pdf') ? '.pdf' : '.html';
      const file = join(process.cwd(), '.private-greetings', resource.id + ext);
      const page = await readFile(file).catch(() => null);
      if (page) return respond(page);
    }
    const writingBoard = board === boardVersion;
    const bytes = writingBoard || resource.name.startsWith('1/greetings/')
      ? await greetingsDelivery(resource, getBytes, name => resolveUnitResource(assets, name.split('/'), audience))
      : await getBytes(resource.id);
    return respond(bytes);
  } catch {
    return new Response('تعذّر تحميل الملف. حاول مرة أخرى.', {status:503,headers:unitHeaders});
  }
}
export const HEAD = GET;
