import 'server-only';
import { createAdminClient } from './supabase-admin.js';
import { journeyUuid } from './learning-journey-access.js';
import { validateTarget } from './unit-comment-target.mjs';

const TARGET = ['unit', 'lesson', 'kind', 'part', 'exercise', 'step'];
const QUERY = new Set([...TARGET, 'q', 'cursor']);
const PAGE_SIZE = 25;
const MAX_BYTES = 16 * 1024;

export class CommentError extends Error {
  constructor(status = 400, message = 'بيانات الملاحظة غير صالحة.') {
    super(message);
    this.status = status;
  }
}

function hasFields(value, fields) {
  return value && typeof value === 'object' && !Array.isArray(value) &&
    Object.keys(value).length === fields.length && fields.every(key => Object.hasOwn(value, key));
}

function unsafeText(value) {
  return /[<>\p{Cc}\p{Cs}\u202a-\u202e\u2066-\u2069]/u.test(value.replace(/[\t\n]/g, ''));
}

// Bound the stream as well as Content-Length, which can be absent for chunked requests.
async function readPayload(request) {
  if (new URL(request.url).search) throw new CommentError();
  if (request.headers.get('content-type')?.split(';')[0].trim().toLowerCase() !== 'application/json') {
    throw new CommentError(415, 'صيغة الطلب غير صالحة.');
  }
  const tooLarge = new CommentError(413, 'حجم الملاحظة كبير جدًّا.');
  if (Number(request.headers.get('content-length')) > MAX_BYTES) throw tooLarge;
  if (!request.body) throw new CommentError();
  const reader = request.body.getReader();
  try {
    const decoder = new TextDecoder('utf-8', { fatal: true });
    let size = 0;
    let text = '';
    while (true) {
      const { value, done } = await reader.read();
      if (done) break;
      size += value.byteLength;
      if (size > MAX_BYTES) {
        await reader.cancel();
        throw tooLarge;
      }
      text += decoder.decode(value, { stream: true });
    }
    return JSON.parse(text + decoder.decode());
  } catch (error) {
    if (error === tooLarge) throw error;
    throw new CommentError();
  } finally {
    reader.releaseLock();
  }
}

function publicComment(row) {
  if (!journeyUuid(row?.id) || !row.created_at) throw new Error('Invalid comment record');
  const { id, unit, lesson, kind, part, exercise, step, body, author, created_at } = row;
  return { id, unit, lesson, kind, part, exercise, step, body, author, createdAt: created_at };
}

export async function addUnitComment(request, actor) {
  const payload = await readPayload(request);
  if (!hasFields(payload, ['target', 'body', 'requestId']) || !journeyUuid(payload.requestId) ||
      typeof payload.body !== 'string' || !hasFields(payload.target, TARGET) || typeof payload.target.kind !== 'string' ||
      !TARGET.every(key => key === 'kind' || Number.isInteger(payload.target[key]))) throw new CommentError();
  const target = validateTarget(payload.target);
  if (!target) throw new CommentError(400, 'موضع الملاحظة غير صالح. أعد فتح الدرس.');
  const body = payload.body.replace(/\r\n?/g, '\n').trim();
  if (!/[^\s\p{Cf}\p{M}]/u.test(body) || body.length > 2000 || unsafeText(body)) {
    throw new CommentError(400, 'اكتب ملاحظة نصّيّة من 1 إلى 2000 حرف دون علامات HTML.');
  }

  const { data, error } = await createAdminClient().rpc('unit_comments_append', {
    p_author_id: actor.id, p_author: actor.author, p_request_id: payload.requestId,
    p_unit: target.unit, p_lesson: target.lesson, p_kind: target.kind, p_part: target.part,
    p_exercise: target.exercise, p_step: target.step, p_body: body,
  });
  if (error?.code === '23505') throw new CommentError(409, 'سبق استعمال رقم الطلب لملاحظة مختلفة.');
  if (error) throw error;
  return publicComment(data);
}

function filterNumber(value, max) {
  if (value === null) return null;
  if (!/^[1-9][0-9]?$/.test(value) || Number(value) > max) throw new CommentError();
  return Number(value);
}

export async function listUnitComments(params, actor) {
  const seen = new Set();
  for (const key of params.keys()) {
    if (!QUERY.has(key) || seen.has(key)) throw new CommentError();
    seen.add(key);
  }
  const q = (params.get('q') ?? '').trim();
  const cursor = params.get('cursor');
  if (q.length > 120 || unsafeText(q) || (cursor !== null && !journeyUuid(cursor))) throw new CommentError();

  const unit = filterNumber(params.get('unit'), 9);
  const lesson = filterNumber(params.get('lesson'), 28);
  let target = null;
  if (params.has('kind')) {
    target = validateTarget({
      unit, lesson, kind: params.get('kind'),
      part: params.get('part') ?? 0, exercise: params.get('exercise') ?? 0, step: params.get('step') ?? 0,
    });
    if (!target) throw new CommentError();
  } else if (params.has('part') || params.has('exercise') || params.has('step') ||
      (unit && lesson && !validateTarget({ unit, lesson, kind: 'lesson', part: 0, exercise: 0, step: 0 }))) {
    throw new CommentError();
  }

  const { data, error } = await createAdminClient().rpc('unit_comments_page', {
    p_reader_id: actor.id, p_admin: actor.admin, p_unit: unit, p_lesson: lesson,
    p_kind: target?.kind ?? null, p_part: target?.part ?? null,
    p_exercise: target?.exercise ?? null, p_step: target?.step ?? null,
    p_search: q, p_cursor: cursor, p_limit: PAGE_SIZE + 1,
  });
  if (error || !Array.isArray(data)) throw new Error('Comment list unavailable');
  const comments = data.slice(0, PAGE_SIZE).map(publicComment);
  const nextCursor = data.length > PAGE_SIZE ? comments.at(-1).id : null;
  return { comments, nextCursor, admin: actor.admin };
}
