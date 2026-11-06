import fs from 'fs';
import os from 'os';
import path from 'path';

const g = globalThis;

/** Thrown when no database credentials exist yet -> UI sends user to /setup. */
export class NotConfigured extends Error {
  constructor() { super('Not configured'); this.code = 'SETUP'; }
}

// Saved OUTSIDE the deployed app folder so redeploying a zip never erases it.
// Written to every location that works (redundancy), read from the first that exists.
const homeDir = () => { try { return os.homedir(); } catch { return null; } };
const dirs = () => [
  process.env.OUTREACH_CONFIG_DIR,
  homeDir() && path.join(homeDir(), '.outreach'),
  path.join(process.cwd(), '..', '.outreach'),
].filter(Boolean);
const file = () => path.join(dirs()[0] || '.', 'config.json');

function readSaved() {
  for (const d of dirs()) {
    try { return JSON.parse(fs.readFileSync(path.join(d, 'config.json'), 'utf8')); } catch {}
  }
  return null;
}

/** Settings shipped inside the zip: outreach.config.json (sections db / admin / app). */
export function bundled() {
  if (g.__bundled === undefined) {
    try { g.__bundled = JSON.parse(fs.readFileSync(path.join(process.cwd(), 'outreach.config.json'), 'utf8')); } catch { g.__bundled = null; }
  }
  return g.__bundled || {};
}

/** DB credentials: environment variables win, otherwise the saved file. */
export function dbCreds() {
  const e = process.env;
  if (e.DB_NAME && e.DB_USER) {
    return { host: e.DB_HOST || 'localhost', port: Number(e.DB_PORT || 3306), user: e.DB_USER, password: e.DB_PASSWORD || '', database: e.DB_NAME, source: 'env' };
  }
  if (g.__fileCfg === undefined) {
    g.__fileCfg = readSaved();
  }
  let d = g.__fileCfg?.db;
  if (!d) {
    d = bundled().db;
    if (d?.user && d?.database && !String(d.user).startsWith('FILL_')) return { host: d.host || '127.0.0.1', port: Number(d.port || 3306), user: d.user, password: d.password || '', database: d.database, source: 'bundled' };
  }
  return d?.user && d?.database ? { host: d.host || 'localhost', port: Number(d.port || 3306), user: d.user, password: d.password || '', database: d.database, source: 'file' } : null;
}

export function saveDbCreds(db) {
  let saved = 0;
  for (const d of dirs()) {
    try {
      fs.mkdirSync(d, { recursive: true, mode: 0o700 });
      fs.writeFileSync(path.join(d, 'config.json'), JSON.stringify({ db }, null, 2), { mode: 0o600 });
      saved++;
    } catch {}
  }
  if (!saved) {
    throw new Error('Cannot write config file here. Set DB_HOST / DB_USER / DB_PASSWORD / DB_NAME as environment variables in hPanel instead.');
  }
  g.__fileCfg = { db };
}

export const configPath = () => dirs().map((d) => path.join(d, 'config.json')).join('  |  ');

// key -> [ENV NAME, default]
const MAP = {
  auth_secret: ['AUTH_SECRET', null],
  enc_key: ['ENC_KEY', null],
  cron_secret: ['CRON_SECRET', null],
  app_tz_offset_min: ['APP_TZ_OFFSET_MIN', '330'],
  worker_enabled: ['WORKER_ENABLED', 'true'],
  signup_open: [null, 'true'],
  sender_daily_cap: [null, '100'], // emails per Gmail account per day
  upload_max_emails: [null, '5000'], // emails allowed in one uploaded file
  upload_max_mb: [null, '2'],        // size of one uploaded emails file
};
export const SECRET_KEYS = ['auth_secret', 'enc_key', 'cron_secret'];
export const envOverridden = (k) => !!(MAP[k]?.[0] && process.env[MAP[k][0]]);

/** Sync read: env > DB setting > default. DB settings are loaded in ensureReady(). */
export function cfg(k) {
  const [envName, def] = MAP[k];
  if (envName && process.env[envName]) return process.env[envName];
  const v = g.__settings?.[k];
  if (v != null) return v;
  const b = bundled().app?.[k];
  if (b != null) return String(b);
  return def;
}
export const setCache = (obj) => { g.__settings = obj; };
export const cacheSet = (k, v) => { g.__settings = { ...(g.__settings || {}), [k]: v }; };
