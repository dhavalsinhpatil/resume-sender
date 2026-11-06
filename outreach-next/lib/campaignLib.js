import { z } from 'zod';
import { q, one } from './db';
import { HttpError } from './http';
import { extractEmails, FREE_DOMAINS } from './emails';

export const createSchema = z.object({
  name: z.string().trim().min(1, 'Name required').max(160),
  subject: z.string().trim().min(1, 'Subject required').max(300),
  body: z.string().min(1, 'Body required').max(20000),
  followup1_body: z.string().max(20000).optional().default(''),
  followup2_body: z.string().max(20000).optional().default(''),
  followup1_days: z.coerce.number().int().min(1).max(60).default(4),
  followup2_days: z.coerce.number().int().min(1).max(90).default(8),
  attach_resume: z.boolean().default(true),
  min_delay_sec: z.coerce.number().int().min(5).max(3600).default(30),
  max_delay_sec: z.coerce.number().int().min(5).max(7200).default(90),
  daily_cap: z.coerce.number().int().min(1).max(5000).default(5000),
  window_start: z.coerce.number().int().min(0).max(23).default(9),
  window_end: z.coerce.number().int().min(1).max(24).default(20),
  start_at: z.string().datetime({ offset: true }).nullable().optional(),
  recipients: z.string().max(3_000_000),
  skip_personal: z.boolean().default(true),
  skip_previously_sent: z.boolean().default(true),
  start_now: z.boolean().default(false),
  dry_run: z.boolean().default(false),
  stop_after_failures: z.coerce.number().int().min(1).max(100).default(5),
  preview: z.boolean().default(false),
});

/** Filter raw recipients into queueable emails + counts. */
export async function prepare(user, d) {
  const { emails, rawCount } = extractEmails(d.recipients);
  const blocks = await q('SELECT value FROM blocklist WHERE user_id=?', [user.id]);
  const blocked = new Set(blocks.map((b) => b.value.toLowerCase()));
  const done = new Set();
  if (d.skip_previously_sent) {
    // look up only the addresses in this upload (indexed) instead of loading the user's whole history
    for (let i = 0; i < emails.length; i += 1000) {
      const rows = await q("SELECT DISTINCT to_email FROM email_jobs WHERE user_id=? AND kind='initial' AND status IN ('sent','queued','sending') AND to_email IN (?)", [user.id, emails.slice(i, i + 1000)]);
      rows.forEach((r) => done.add(r.to_email));
    }
  }
  const counts = { found: rawCount, unique: emails.length, blocked: 0, personal: 0, duplicate: 0 };
  const ok = [];
  const lists = { blocked: [], personal: [], duplicate: [] };
  for (const e of emails) {
    const dom = e.split('@')[1];
    if (blocked.has(e) || blocked.has(dom)) { counts.blocked++; if (lists.blocked.length < 500) lists.blocked.push(e); }
    else if (d.skip_personal && FREE_DOMAINS.has(dom)) { counts.personal++; if (lists.personal.length < 500) lists.personal.push(e); }
    else if (done.has(e)) { counts.duplicate++; if (lists.duplicate.length < 500) lists.duplicate.push(e); }
    else ok.push(e);
  }
  counts.ready = ok.length;
  return { ok, counts, lists };
}

export async function ownCampaign(user, id) {
  const c = await one('SELECT * FROM campaigns WHERE id=? AND (user_id=? OR ?)', [Number(id), user.id, user.role === 'superadmin' ? 1 : 0]);
  if (!c) throw new HttpError(404, 'Campaign not found');
  return c;
}

