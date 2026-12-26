import { createServerClient } from '@supabase/ssr';
import { NextResponse } from 'next/server';
import { getRole, isSuspended } from './lib/auth-role';

// Routes that require a logged-in user
const PROTECTED = [
  '/dashboard', '/teacher', '/supervisor', '/bogga',
  '/profile', '/library', '/admin', '/journey', '/learn/units',
];

// Auth pages where a logged-in user should be redirected away
const REDIRECT_IF_LOGGED_IN = ['/auth/login', '/auth/register'];

// Forced password-change page (exempt from REDIRECT_IF_LOGGED_IN but not from temp_password trap)
const UPDATE_PASSWORD_ROUTE = '/auth/update-password';

// Onboarding screen for new Google OAuth users — must stay accessible even when logged in
const ONBOARDING_ROUTE = '/auth/google-code';

// مهلة فحص الجلسة: إن تأخر Supabase لا تُعلَّق الصفحة حتى يقطعها Vercel بعد 25 ثانية (حدث مرتين)،
// بل تكمل كأن الفحص فشل — والصفحات المحمية تتحقق من الجلسة بنفسها على الخادم
const AUTH_TIMEOUT_MS = 8000;

export async function middleware(request) {
  let supabaseResponse = NextResponse.next({ request });
  const { pathname } = request.nextUrl;

  // The resource route checks its own session (including refresh), even for media.
  // Don't add another auth round trip or send an HTML login page to a media request.
  if (pathname.startsWith('/learn/units/')) return supabaseResponse;
  if (pathname === '/_next/image') {
    // The shared image optimizer must never cache authenticated course assets.
    const src = request.nextUrl.searchParams.get('url');
    if (src?.startsWith('/')) {
      try {
        const resource = new URL(decodeURIComponent(src), request.nextUrl.origin);
        if (/^\/learn\/units(?:\/|$)/i.test(resource.pathname)) return new NextResponse(null, { status: 403 });
      } catch { return new NextResponse(null, { status: 400 }); }
    }
    return supabaseResponse;
  }

  // This exact API authenticates every GET/POST in journeyAuth and refreshes
  // session cookies in its route handler. It has no middleware-only page gate;
  // checking the same session here adds a second serial auth round trip to
  // every exercise tap. All pages and other API routes retain their checks.
  if (pathname === '/api/learning-journey/self' && ['GET', 'POST'].includes(request.method)) return supabaseResponse;

  try {
    const supabase = createServerClient(
      process.env.NEXT_PUBLIC_SUPABASE_URL,
      process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY,
      {
        cookies: {
          getAll() { return request.cookies.getAll(); },
          setAll(toSet) {
            toSet.forEach(({ name, value }) => request.cookies.set(name, value));
            supabaseResponse = NextResponse.next({ request });
            toSet.forEach(({ name, value, options }) =>
              supabaseResponse.cookies.set(name, value, options)
            );
          },
        },
      }
    );

    const { data: { user } } = await Promise.race([
      supabase.auth.getUser(),
      new Promise((_, reject) => setTimeout(() => reject(new Error('auth timeout')), AUTH_TIMEOUT_MS)),
    ]);

    const isProtected       = PROTECTED.some(p => pathname === p || pathname.startsWith(p + '/'));
    const isRedirectIfLogIn = REDIRECT_IF_LOGGED_IN.some(p => pathname === p || pathname.startsWith(p + '/'));
    const isUpdatePwdRoute  = pathname === UPDATE_PASSWORD_ROUTE;
    const isOnboardingRoute = pathname === ONBOARDING_ROUTE;
    const hasTempPwd        = !!user?.app_metadata?.temp_password;
    const hasRole           = !!getRole(user);
    const suspended         = isSuspended(user); // من app_metadata حصراً — لا يتلاعب به المستخدم

    // Not logged in → send to login
    if (!user && isProtected) {
      const url = request.nextUrl.clone();
      url.pathname = '/auth/login';
      if (pathname === '/learn/units') {
        url.search = '';
        url.searchParams.set('next', '/learn/units');
      }
      // الإدارة تستعمل بوابة الطاقم، وليس نموذج دخول الطلاب.
      if (pathname === '/bogga/lessons' || pathname.startsWith('/bogga/lessons/') ||
          pathname === '/bogga/curriculum' || pathname.startsWith('/bogga/curriculum/') ||
          pathname === '/journey/manage' || pathname.startsWith('/journey/manage/')) {
        url.searchParams.set('for', 'teacher');
      }
      return NextResponse.redirect(url);
    }

    // Suspended account (student/teacher/supervisor/admin) → blocked from every
    // protected route. الحالة من app_metadata فقط، فلا يمكن للمستخدم فكّ تعليقه بنفسه.
    // نُوجّهه لصفحة الدخول برسالة واضحة بدل تركه يصل أي محتوى.
    if (user && suspended && isProtected) {
      const url = request.nextUrl.clone();
      url.pathname = '/auth/login';
      url.search   = '';
      url.searchParams.set('error', 'suspended');
      return NextResponse.redirect(url);
    }

    // Manual email/password registrant who hasn't verified yet → send to verify-email.
    // Google OAuth users always have email_confirmed_at set by Supabase — exempt automatically.
    const isGoogleUser  = user?.app_metadata?.provider === 'google';
    const emailVerified = !!user?.email_confirmed_at;
    if (user && !isGoogleUser && !emailVerified && isProtected) {
      const url = request.nextUrl.clone();
      url.pathname = '/auth/verify-email';
      return NextResponse.redirect(url);
    }

    // New Google OAuth user (no role yet) accessing a protected route → force onboarding
    if (user && !hasRole && isProtected) {
      const url = request.nextUrl.clone();
      url.pathname = ONBOARDING_ROUTE;
      return NextResponse.redirect(url);
    }

    // Logged-in user with temp_password accessing protected routes → force password change
    if (user && hasTempPwd && isProtected && !isUpdatePwdRoute) {
      const url = request.nextUrl.clone();
      url.pathname = UPDATE_PASSWORD_ROUTE;
      return NextResponse.redirect(url);
    }

    // Logged-in user with no temp_password trying to reach update-password → send to dashboard
    if (user && !hasTempPwd && isUpdatePwdRoute) {
      const role = getRole(user);
      const url  = request.nextUrl.clone();
      url.pathname =
        role === 'admin' || role === 'super_admin' ? '/bogga'
        : role === 'teacher'                        ? '/teacher'
        : role === 'supervisor'                     ? '/supervisor'
        : '/dashboard';
      return NextResponse.redirect(url);
    }

    // Completed user visiting onboarding → send to their dashboard
    if (user && hasRole && isOnboardingRoute) {
      const role = getRole(user);
      const url  = request.nextUrl.clone();
      url.pathname =
        role === 'admin' || role === 'super_admin' ? '/bogga'
        : role === 'teacher'                        ? '/teacher'
        : role === 'supervisor'                     ? '/supervisor'
        : '/dashboard';
      return NextResponse.redirect(url);
    }

    // Already logged in → no need to see login/register again.
    // استثناء المعلَّق: يجب أن يبقى على صفحة الدخول ليرى رسالة التعليق، وإلا نشأت
    // حلقة لا نهائية (لوحته محميّة → يُعاد للدخول → يُعاد للوحته…).
    if (user && !suspended && isRedirectIfLogIn) {
      const role = getRole(user);
      const url  = request.nextUrl.clone();
      url.pathname =
        role === 'admin' || role === 'super_admin' ? '/bogga'
        : role === 'teacher'                        ? '/teacher'
        : role === 'supervisor'                     ? '/supervisor'
        : '/dashboard';
      return NextResponse.redirect(url);
    }

  } catch {
    supabaseResponse = NextResponse.next({ request });
  }

  return supabaseResponse;
}

export const config = {
  matcher: [
    '/_next/image',
    // الوسائط الثابتة (مثل مقطع فهيم /media/elephant.mp4) لا تمر بفحص الجلسة — كان يضيف طلباً
    // لـ Supabase قبل كل جزء من الفيديو فيتأخر بدء المقطع
    '/((?!_next/static|_next/image|favicon.ico|.*\.(?:svg|png|jpg|jpeg|gif|webp|ico|json|txt|mp4|webm|mp3|m4a|wav|ogg)$).*)',
  ],
};
