import mysql from 'mysql2/promise';
import bcrypt from 'bcryptjs';
import crypto from 'crypto';
import { bundled, dbCreds, NotConfigured, setCache, cacheSet, SECRET_KEYS, envOverridden } from './config';
import { SCHEMA, COLUMNS, INDEXES, FIXUPS } from './schema';

const g = globalThis;

export function pool() {
  if (!g.__outreachPool) {
    const c = dbCreds();
    if (!c) throw new NotConfigured();
    const p = mysql.createPool({
      host: c.host,
      port: c.port,
      user: c.user,
      password: c.password,
      database: c.database,
      waitForConnections: true,
      connectionLimit: Number(process.env.DB_POOL || 10),
      queueLimit: 0, // never reject: extra requests simply wait for a free connection
      timezone: 'Z',
      charset: 'utf8mb4',
      supportBigNumbers: true,
      bigNumberStrings: false,
      enableKeepAlive: true,
      connectTimeout: 10000,
    });
    p.on('connection', (c) => { try { c.query("SET time_zone='+00:00'", () => {}); } catch {} });
    g.__outreachPool = p;
  }
  return g.__outreachPool;
}

export async function q(sql, params = []) {
  const [rows] = await pool().query(sql, params);
  return rows;
}

/** Prepared-statement version: sends binary values (e.g. PDFs) as raw bytes, not hex text. */
export async function qx(sql, params = []) {
  const [rows] = await pool().execute(sql, params);
  return rows;
}

export async function one(sql, params = []) {
  const rows = await q(sql, params);
  return rows[0] || null;
}

/** Run every CREATE TABLE IF NOT EXISTS - safe on every start / redeploy. */
export async function migrate(run = (sql, params) => q(sql, params)) {
  for (const sql of SCHEMA) {
    try { await run(sql); } catch (e) { console.error('schema step failed:', e.code || e.message); }
  }
  for (const [table, col, ddl] of COLUMNS) {
    try {
      const rows = await run('SELECT COUNT(*) n FROM information_schema.COLUMNS WHERE TABLE_SCHEMA=DATABASE() AND TABLE_NAME=? AND COLUMN_NAME=?', [table, col]);
      if (!Number(rows[0].n)) await run(`ALTER TABLE \`${table}\` ADD COLUMN \`${col}\` ${ddl}`);
    } catch (e) { console.error('column step failed:', table, col, e.code || e.message); }
  }
  for (const [table, idx, action, ddl] of INDEXES) {
    try {
      const rows = await run('SELECT COUNT(*) n FROM information_schema.STATISTICS WHERE TABLE_SCHEMA=DATABASE() AND TABLE_NAME=? AND INDEX_NAME=?', [table, idx]);
      const has = Number(rows[0].n) > 0;
      if (action === 'drop' && has) await run(`ALTER TABLE \`${table}\` DROP INDEX \`${idx}\``);
      if (action === 'add' && !has) await run(`ALTER TABLE \`${table}\` ${ddl}`);
    } catch (e) { console.error('index step failed:', table, idx, e.code || e.message); }
  }
  for (const sql of FIXUPS) {
    try { await run(sql); } catch (e) { console.error('fixup failed:', e.code || e.message); }
  }
}

async function loadSettings() {
  const read = async () => Object.fromEntries((await q('SELECT k,v FROM settings')).map((r) => [r.k, r.v]));
  let all = await read();
  for (const k of SECRET_KEYS) {
    if (!all[k] && !envOverridden(k)) {
      // INSERT IGNORE: if two processes race, the first value wins and both re-read it
      await q('INSERT IGNORE INTO settings (k,v) VALUES (?,?)', [k, crypto.randomBytes(36).toString('base64url')]);
    }
  }
  all = await read();
  setCache(all);
}

export async function setSetting(k, v) {
  await q('INSERT INTO settings (k,v) VALUES (?,?) ON DUPLICATE KEY UPDATE v=VALUES(v)', [k, String(v)]);
  cacheSet(k, String(v));
}

async function seedAdmin() {
  const existing = await one("SELECT id FROM users WHERE role='superadmin' LIMIT 1");
  if (existing) return;
  const a = bundled().admin || {};
  const username = String(process.env.ADMIN_USERNAME || a.username || 'admin').toLowerCase();
  let password = g.__adminPw || process.env.ADMIN_PASSWORD || a.password;
  if (!password) {
    // nothing configured: create a random password and print it once in the server log
    password = crypto.randomBytes(12).toString('base64url') + 'a1';
    console.log(`[setup] Superadmin "${username}" created with a generated password: ${password}  (change it after signing in)`);
  }
  const email = String(process.env.ADMIN_EMAIL || a.email || 'admin@example.com').toLowerCase();
  const hash = await bcrypt.hash(password, 12);
  await q(
    "INSERT IGNORE INTO users (username,email,full_name,password_hash,role,status,approved_at) VALUES (?,?,?,?, 'superadmin','approved',NOW())",
    [username, email, 'Super Admin', hash]
  );
  g.__adminPw = null;
}

async function seedDemo() {
  // optional shared test account: only created when a password is configured (DEMO_PASSWORD or outreach.config.json "demo.password")
  const pw = process.env.DEMO_PASSWORD || bundled().demo?.password;
  if (!pw) return;
  const e = await one("SELECT id FROM users WHERE username='demo' LIMIT 1");
  if (e) { await q("UPDATE users SET daily_limit=100 WHERE username='demo' AND role='user' AND (daily_limit IS NULL OR daily_limit<100)"); return; }
  const hash = await bcrypt.hash(String(pw), 12);
  await q(
    "INSERT IGNORE INTO users (username,email,full_name,password_hash,role,status,approved_at,daily_limit,lifetime_limit) VALUES ('demo','demo@demo.invalid','Demo User',?, 'user','approved',NOW(),100,1000)",
    [hash]
  );
}

/** Idempotent boot: creds -> tables -> settings -> admin. Memoised per process. */
export function ensureReady() {
  if (!g.__outreachReady) {
    g.__outreachReady = (async () => {
      if (!dbCreds()) throw new NotConfigured();
      await migrate();
      await loadSettings();
      await seedAdmin();
      await seedDemo();
      await import('./demoData').then((m) => m.ensureDemoData()).catch((e) => console.error('demo data:', e.message));
    })().catch((e) => {
      g.__outreachReady = null;
      throw e;
    });
  }
  return g.__outreachReady;
}

/** Drop pool + caches (after DB credentials change). */
export async function resetRuntime() {
  try { await g.__outreachPool?.end(); } catch {}
  g.__outreachPool = null;
  g.__outreachReady = null;
  setCache(null);
}

export async function audit(actorId, action, target, detail, ip) {
  try {
    await q('INSERT INTO audit_log (actor_id,action,target,detail,ip) VALUES (?,?,?,?,?)', [
      actorId || null,
      action,
      target ? String(target).slice(0, 190) : null,
      detail ? String(detail).slice(0, 500) : null,
      ip ? String(ip).slice(0, 64) : null,
    ]);
  } catch (e) {
    console.error('audit failed', e.message);
  }
}
