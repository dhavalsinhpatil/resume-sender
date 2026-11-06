import { NextResponse } from 'next/server';
import { ZodError } from 'zod';
import { unstable_noStore as noStore } from 'next/cache';
import { getSession } from './auth';
import { ensureReady } from './db';
import { NotConfigured } from './config';

export class HttpError extends Error {
  constructor(status, message, extra) {
    super(message);
    this.status = status;
    this.extra = extra;
  }
}

export const clientIp = (req) =>
  (req.headers.get('x-forwarded-for') || '').split(',')[0].trim() || req.headers.get('x-real-ip') || 'unknown';

/** auth: false | 'user' | 'admin' */
export function route(handler, { auth = 'user', boot = true } = {}) {
  return async (req, ctx) => {
    noStore();
    try {
      if (boot) await ensureReady();
      let user = null;
      if (auth) {
        user = await getSession();
        if (!user) throw new HttpError(401, 'Not signed in');
        if (auth === 'admin' && user.role !== 'superadmin') throw new HttpError(403, 'Forbidden');
      }
      const out = await handler({ req, user, params: ctx?.params || {} });
      if (out instanceof Response) return out;
      return NextResponse.json(out ?? { ok: true }, { headers: { 'Cache-Control': 'no-store' } });
    } catch (e) {
      if (e instanceof NotConfigured) return NextResponse.json({ error: 'Setup required', code: 'SETUP' }, { status: 503 });
      if (e && ['ER_ACCESS_DENIED_ERROR', 'ER_BAD_DB_ERROR', 'ECONNREFUSED', 'ENOTFOUND', 'ETIMEDOUT', 'ER_DBACCESS_DENIED_ERROR', 'PROTOCOL_CONNECTION_LOST', 'EAI_AGAIN'].includes(e.code))
        return NextResponse.json({ error: `Database connection failed (${e.code}). Open /setup to fix the DB login.`, code: 'DB' }, { status: 503 });
      if (e instanceof HttpError) return NextResponse.json({ error: e.message, ...(e.extra || {}) }, { status: e.status });
      if (e instanceof ZodError) return NextResponse.json({ error: e.issues[0]?.message || 'Invalid input' }, { status: 400 });
      console.error('API error:', e);
      return NextResponse.json({ error: `Server error: ${e?.code || e?.name || 'Error'} - ${String(e?.message || '').slice(0, 160)}. Open /setup to run diagnostics.`, code: 'ERR' }, { status: 500 });
    }
  };
}

export async function body(req) {
  try {
    return await req.json();
  } catch {
    throw new HttpError(400, 'Invalid JSON');
  }
}

export const page = (sp, def = 25, max = 100) => {
  const n = Math.min(max, Math.max(1, parseInt(sp.get('limit') || def, 10) || def));
  const p = Math.max(1, parseInt(sp.get('page') || '1', 10) || 1);
  return { limit: n, offset: (p - 1) * n, page: p };
};
