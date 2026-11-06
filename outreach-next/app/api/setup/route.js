import { route, body, HttpError } from '@/lib/http';
import mysql from 'mysql2/promise';
import { dbCreds, saveDbCreds, bundled } from '@/lib/config';
import { ensureReady, resetRuntime } from '@/lib/db';
import { dbSchema, testAndMigrate, diagnose } from '@/lib/setupLib';
import { passwordProblem } from '@/lib/auth';


/** Try the credentials, create tables (idempotent). Throws a friendly HttpError. */

async function probe() {
  const c = dbCreds();
  if (!c) return { ok: false, error: 'NO_CREDENTIALS' };
  let conn;
  try {
    conn = await mysql.createConnection({ host: c.host, port: c.port, user: c.user, password: c.password, database: c.database, connectTimeout: 6000 });
    await conn.query('SELECT 1');
    return { ok: true };
  } catch (e) {
    return { ok: false, error: e.code || e.message };
  } finally {
    await conn?.end().catch(() => {});
  }
}

export const GET = route(async ({ req }) => {
  if ((req.headers.get('accept') || '').includes('text/html')) return Response.redirect(new URL('/setup', `${req.headers.get('x-forwarded-proto') || 'https'}://${req.headers.get('x-forwarded-host') || req.headers.get('host')}`), 302);
  const c = dbCreds();
  const p = c ? await probe() : { ok: false };
  return { configured: !!c, dbOk: p.ok, error: p.error || null, source: c?.source || null, host: c?.host, database: c?.database, user: c?.user, steps: await diagnose() };
}, { auth: false, boot: false });

// Open on first run. Afterwards only when the saved DB login is BROKEN and the
// caller proves ownership with the admin password from outreach.config.json.
export const POST = route(async ({ req }) => {
  const raw = await body(req);
  if (dbCreds()) {
    if (dbCreds().source === 'env') throw new HttpError(403, 'DB is set by environment variables in hPanel; edit them there.');
    const healthy = (await probe()).ok;
    const key = bundled().admin?.password || process.env.ADMIN_PASSWORD;
    if (!key) throw new HttpError(403, 'Recovery is disabled: set the admin password in outreach.config.json or ADMIN_PASSWORD first.');
    if (String(raw.recovery_key || '') !== key) throw new HttpError(403, 'Recovery key wrong (use the admin password from outreach.config.json).');
    if (healthy && raw.action === 'repair') {
      await resetRuntime();
      await testAndMigrate(dbCreds());
      await ensureReady();
      return { ok: true };
    }
    if (healthy && !raw.host) throw new HttpError(400, 'Enter the database details to replace the current login.');
  }
  const d = dbSchema.parse(raw);
  const adminPw = raw.admin_password ? String(raw.admin_password) : '';
  if (adminPw) { const bad = passwordProblem(adminPw); if (bad) throw new HttpError(400, bad); }
  await testAndMigrate(d);
  saveDbCreds(d);
  await resetRuntime();
  globalThis.__adminPw = adminPw || null;
  await ensureReady();
  return { ok: true };
}, { auth: false, boot: false });
