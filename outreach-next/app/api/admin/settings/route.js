import { z } from 'zod';
import { q as dq, one as done } from '@/lib/db';
import crypto from 'crypto';
import { route, body, HttpError, clientIp } from '@/lib/http';
import { audit, setSetting, resetRuntime, ensureReady, migrate } from '@/lib/db';
import { cfg, dbCreds, saveDbCreds, envOverridden, configPath } from '@/lib/config';
import { dbSchema, testAndMigrate } from '@/lib/setupLib';

const origin = (req) => `${req.headers.get('x-forwarded-proto') || 'https'}://${req.headers.get('x-forwarded-host') || req.headers.get('host')}`;

export const GET = route(async ({ req }) => {
  const c = dbCreds();
  const [run, que, hr] = await Promise.all([
    done("SELECT COUNT(*) n FROM campaigns WHERE status='running'"),
    done("SELECT COUNT(*) n FROM email_jobs WHERE status='queued'"),
    done("SELECT COUNT(*) n FROM email_jobs WHERE status='sent' AND sent_at > NOW() - INTERVAL 1 HOUR"),
  ]);
  const w = globalThis.__workerStats || null;
  return {
    load: { running: run.n, queued: que.n, sent_last_hour: hr.n, last_tick_ms: w?.ms ?? null, last_tick_at: w?.at ?? null, last_batch: w?.processed ?? null, concurrency: w?.concurrency ?? 20, smtp_open: globalThis.__smtp?.size ?? 0 },
    settings: { app_tz_offset_min: Number(cfg('app_tz_offset_min')), worker_enabled: cfg('worker_enabled') !== 'false', signup_open: cfg('signup_open') !== 'false', sender_daily_cap: Number(cfg('sender_daily_cap')), upload_max_emails: Number(cfg('upload_max_emails')), upload_max_mb: Number(cfg('upload_max_mb')) },
    locked: { app_tz_offset_min: envOverridden('app_tz_offset_min'), worker_enabled: envOverridden('worker_enabled') },
    cron_url: `${origin(req)}/api/cron/tick?key=${cfg('cron_secret')}`,
    cron_locked: envOverridden('cron_secret'),
    db: { host: c.host, port: c.port, user: c.user, database: c.database, source: c.source, config_file: c.source === 'file' ? configPath() : null },
    env_secrets: ['auth_secret', 'enc_key', 'cron_secret'].filter(envOverridden),
  };
}, { auth: 'admin' });

const put = z.object({
  app_tz_offset_min: z.coerce.number().int().min(-720).max(840),
  worker_enabled: z.boolean(),
  signup_open: z.boolean(),
  sender_daily_cap: z.coerce.number().int().min(1).max(2000),
  upload_max_emails: z.coerce.number().int().min(10).max(20000),
  upload_max_mb: z.coerce.number().min(0.1).max(3),
});

export const PUT = route(async ({ req, user }) => {
  const d = put.parse(await body(req));
  if (!envOverridden('app_tz_offset_min')) await setSetting('app_tz_offset_min', d.app_tz_offset_min);
  if (!envOverridden('worker_enabled')) await setSetting('worker_enabled', d.worker_enabled);
  await setSetting('signup_open', d.signup_open);
  await setSetting('sender_daily_cap', d.sender_daily_cap);
  await setSetting('upload_max_emails', d.upload_max_emails);
  await setSetting('upload_max_mb', d.upload_max_mb);
  await audit(user.id, 'admin_settings', 'general', JSON.stringify(d), clientIp(req));
  return { ok: true };
}, { auth: 'admin' });

const act = z.discriminatedUnion('action', [
  z.object({ action: z.literal('regen_cron') }),
  z.object({ action: z.literal('repair_schema') }),
  z.object({ action: z.literal('change_db'), db: dbSchema }),
]);

export const POST = route(async ({ req, user }) => {
  const d = act.parse(await body(req));
  const ip = clientIp(req);
  if (d.action === 'regen_cron') {
    if (envOverridden('cron_secret')) throw new HttpError(400, 'CRON_SECRET is set in environment variables; edit it in hPanel.');
    await setSetting('cron_secret', crypto.randomBytes(36).toString('base64url'));
    await audit(user.id, 'admin_regen_cron', null, null, ip);
    return { ok: true };
  }
  if (d.action === 'repair_schema') {
    await migrate();
    return { ok: true };
  }
  if (dbCreds().source === 'env') throw new HttpError(400, 'Database is set via environment variables; change DB_* in hPanel.');
  await testAndMigrate(d.db);
  saveDbCreds(d.db);
  await audit(user.id, 'admin_change_db', d.db.database, null, ip);
  await resetRuntime();
  await ensureReady();
  return { ok: true, relogin: true };
}, { auth: 'admin' });
