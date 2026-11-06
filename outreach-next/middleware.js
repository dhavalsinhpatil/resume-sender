import { NextResponse } from 'next/server';

const PUBLIC = ['/', '/login', '/signup', '/setup'];

export function middleware(req) {
  const { pathname } = req.nextUrl;

  // CSRF defence: state-changing API calls must come from our own origin
  if (pathname.startsWith('/api/') && !['GET', 'HEAD', 'OPTIONS'].includes(req.method) && !pathname.startsWith('/api/cron/')) {
    const origin = req.headers.get('origin');
    const host = req.headers.get('x-forwarded-host') || req.headers.get('host');
    let ok = false;
    if (origin) {
      try { ok = new URL(origin).host === host; } catch { ok = false; }
    } else {
      ok = req.headers.get('sec-fetch-site') === 'same-origin';
    }
    if (!ok) return NextResponse.json({ error: 'Bad origin' }, { status: 403 });
  }

  // cheap page gate; real verification happens in server layouts
  if (!pathname.startsWith('/api/') && !PUBLIC.includes(pathname)) {
    if (!req.cookies.get('sid')) return NextResponse.redirect(new URL('/login', req.url));
  }
  return NextResponse.next();
}

export const config = { matcher: ['/((?!_next/|favicon.ico|.*\\.).*)'] };
