import mysql from 'mysql2/promise';
import { z } from 'zod';
import { HttpError } from './http';
import { migrate, ensureReady, one } from './db';
import { dbCreds, cfg } from './config';
import { SCHEMA } from './schema';

export const dbSchema = z.object({
  host: z.string().trim().min(1).max(190).default('localhost'),
  port: z.coerce.number().int().min(1).max(65535).default(3306),
  user: z.string().trim().min(1).max(100),
  password: z.string().max(200).default(''),
  database: z.string().trim().min(1).max(100),
});

/** Try the credentials and create tables (idempotent). Throws a friendly HttpError. */
export async function testAndMigrate(c) {
  let conn;
  try {
    conn = await mysql.createConnection({ ...c, connectTimeout: 8000 });
    await conn.query('SELECT 1');
    await migrate(async (sql, params) => (await conn.query(sql, params))[0]);
  } catch (e) {
    throw new HttpError(400, `Cannot connect: ${e.code || e.message}`);
  } finally {
    await conn?.end().catch(() => {});
  }
}

/** Step-by-step health report for the /setup page. Never throws. */
export async function diagnose() {
  const steps = [];
  const add = (name, ok, detail = '') => steps.push({ name, ok, detail: String(detail).slice(0, 200) });
  const c = dbCreds();
  add('Database login found', !!c, c ? `${c.user}@${c.host}:${c.port}/${c.database} (from ${c.source})` : 'none saved yet');
  if (!c) return steps;
  let conn;
  try {
    conn = await mysql.createConnection({ host: c.host, port: c.port, user: c.user, password: c.password, database: c.database, connectTimeout: 6000 });
    await conn.query('SELECT 1');
    add('Connect to MySQL', true);
    const [rows] = await conn.query('SHOW TABLES');
    const have = new Set(rows.map((r) => Object.values(r)[0]));
    const want = SCHEMA.map((x) => /EXISTS\s+(\w+)/.exec(x)?.[1]).filter(Boolean);
    const missing = want.filter((t) => !have.has(t));
    add('Tables present', missing.length === 0, missing.length ? `missing: ${missing.join(', ')}` : `${want.length}/${want.length}`);
  } catch (e) {
    add('Connect to MySQL', false, e.code || e.message);
    return steps;
  } finally {
    await conn?.end().catch(() => {});
  }
  try {
    await ensureReady();
    add('App start-up (settings + admin account)', true);
    add('Security keys loaded', !!cfg('auth_secret') && !!cfg('enc_key'));
    const a = await one("SELECT username,email,status FROM users WHERE role='superadmin' LIMIT 1");
    add('Superadmin account created', !!a, a ? `username: ${a.username}, email: ${a.email}, status: ${a.status}` : 'not found');
    const n = await one('SELECT COUNT(*) n FROM users');
    add('Users in database', true, `${n.n} total`);
  } catch (e) {
    add('App start-up (settings + admin account)', false, `${e.code || e.name}: ${e.message}`);
  }
  return steps;
}
