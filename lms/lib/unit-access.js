import 'server-only';
import { cookies } from 'next/headers';
import { createClient } from './supabase-server';
import { createAdminClient } from './supabase-admin';
import { getRole, isAdmin, isSuspended } from './auth-role';
import { ACTIVE_CHILD_COOKIE } from './active-child';
import { journeyUuid, resolveJourneyAccess } from './learning-journey-access';

const deny = status => ({ status, audience: null });

// Called on every catalog and file request, including media skipped by middleware.
// Never persist the decision, serialize the user or rely on a client-supplied role.
export async function getUnitAccess(req = null) {
  try {
    const { data, error } = await createClient().auth.getUser();
    if (error) return deny(error.status >= 500 || error.status === 0 || error.status === 429 ? 503 : 401);
    const user = data?.user;
    if (!journeyUuid(user?.id)) return deny(401);
    if (isSuspended(user) || user.app_metadata?.temp_password ||
        (user.app_metadata?.provider !== 'google' && !user.email_confirmed_at)) return deny(403);

    if (isAdmin(user)) return { status: 200, audience: 'admin' };
    const role = getRole(user);
    if (role === 'teacher') return { status: 200, audience: 'teacher' };
    if (role !== 'student') return deny(403);

    const admin = createAdminClient();
    // Root logins need not have a child profile. Explicitly inactive profiles
    // cannot regain access by logging in directly or choosing "self".
    const { data: profile, error: failure } = await admin.from('students')
      .select('is_active').eq('id', user.id).maybeSingle();
    if (failure) return deny(503);
    if (profile?.is_active === false) return deny(403);

    // Reuse the journey's ownership, role, suspension and active-child checks.
    // The explicit tab selection takes precedence over the shared cookie.
    const cookieChild = cookies().get(ACTIVE_CHILD_COOKIE)?.value || null;
    const learner = await resolveJourneyAccess(user, admin, req, { cookieChild });
    if (learner.role !== 'student' || learner.preview) return deny(403);
    return { status: 200, audience: 'learner' };
  } catch (error) {
    // A stale, foreign or suspended child must never fall back to the parent.
    return deny([401, 403, 404].includes(error?.status) ? 403 : 503);
  }
}
