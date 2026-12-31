import 'server-only';
import { createHash } from 'node:crypto';
import { createClient } from './supabase-server.js';
import { getRole, isAdmin, isSuspended } from './auth-role.js';
import { journeyUuid } from './learning-journey-access.js';

function displayName(user, admin) {
  // A profile name is only a display label. Ownership always uses the verified UUID.
  for (const value of [user.app_metadata?.full_name, user.user_metadata?.full_name]) {
    if (typeof value !== 'string' || /[<>@]/u.test(value) || value.toLowerCase().includes(user.id.toLowerCase())) continue;
    const name = value.replace(/[\p{Cc}\p{Cf}\p{Cs}\s]+/gu, ' ').trim();
    if (/[\p{L}\p{N}]/u.test(name)) return Array.from(name).slice(0, 100).join('');
  }
  const suffix = createHash('sha256').update('unit-comments:' + user.id).digest('hex').slice(0, 8);
  return (admin ? 'الإدارة' : 'معلّم') + ' ' + suffix;
}

// Match the staff branch of getUnitAccess. Do not enter its learner/child lookup.
// Never pass this result to a client component or serialize it into a response.
export async function getUnitCommentAccess() {
  try {
    const { data, error } = await createClient().auth.getUser();
    if (error) return { status: error.status >= 500 || error.status === 0 || error.status === 429 ? 503 : 401 };
    const user = data?.user;
    if (!journeyUuid(user?.id)) return { status: 401 };
    if (isSuspended(user) || user.app_metadata?.temp_password ||
        (user.app_metadata?.provider !== 'google' && !user.email_confirmed_at)) return { status: 403 };
    const admin = isAdmin(user);
    if (!admin && getRole(user) !== 'teacher') return { status: 403 };
    return { status: 200, id: user.id, admin, author: displayName(user, admin) };
  } catch (error) {
    return { status: [401, 403, 404].includes(error?.status) ? 403 : 503 };
  }
}
