import { q, one } from './db';
import { prepare } from './campaignLib';
import { extractEmails, isEmail } from './emails';
import { HttpError } from './http';
import { cfg } from './config';

export const STAGED = '__staged__';

export const activeTemplate = (userId) =>
  one('SELECT * FROM templates WHERE user_id=? ORDER BY is_active DESC, id LIMIT 1', [userId]);

export const staged = (userId) =>
  one("SELECT * FROM campaigns WHERE user_id=? AND status='draft' AND name=? ORDER BY id DESC LIMIT 1", [userId, STAGED]);

/** Parse an uploaded file's text, drop duplicates/blocked/personal, queue the rest as the staged list. */
export const uploadLimits = () => ({ max_emails: Number(cfg('upload_max_emails')) || 5000, max_mb: Number(cfg('upload_max_mb')) || 2 });

export async function stage(user, text) {
  const lim = uploadLimits();
  if (Buffer.byteLength(String(text)) > lim.max_mb * 1024 * 1024) throw new HttpError(400, `This file is too big. The limit is ${lim.max_mb} MB.`);
  const found = extractEmails(text).emails.length;
  if (found === 0) throw new HttpError(400, 'No email addresses found in this file.');
  if (found > lim.max_emails) throw new HttpError(400, `This file has ${found.toLocaleString()} emails. The limit is ${lim.max_emails.toLocaleString()} per upload — please split it.`);
  const tpl = await activeTemplate(user.id);
  if (!tpl) throw new HttpError(400, 'Create a template first');
  await q("DELETE FROM campaigns WHERE user_id=? AND status='draft' AND name=?", [user.id, STAGED]);

  const { ok, counts, lists } = await prepare(user, { recipients: text, skip_personal: !!tpl.skip_personal, skip_previously_sent: true });
  // lines that contain '@' but no valid address
  const invalid = [];
  for (const line of String(text).split(/\r?\n/)) {
    const t = line.trim();
    if (!t || !t.includes('@')) continue;
    if (extractEmails(t).emails.length === 0 && invalid.length < 500) invalid.push(t.slice(0, 120));
  }
  const full = { ...counts, invalid: invalid.length, total: counts.found + invalid.length };
  const r = await q(
    `INSERT INTO campaigns (user_id,name,status,subject,body,total_count,meta) VALUES (?,?, 'draft', ?, ?, ?, ?)`,
    [user.id, STAGED, tpl.subject, tpl.body, ok.length, JSON.stringify({ counts: full, lists: { new: ok.slice(0, 500), ...lists, invalid } })]
  );
  for (let i = 0; i < ok.length; i += 1000) {
    await q('INSERT IGNORE INTO email_jobs (user_id,campaign_id,to_email,kind,status) VALUES ?', [ok.slice(i, i + 1000).map((e) => [user.id, r.insertId, e, 'initial', 'queued'])]);
  }
  return { id: r.insertId, counts: full };
}

export async function schedulerState(userId) {
  const rows = await q("SELECT id,name,status,pause_reason,next_send_at FROM campaigns WHERE user_id=? AND name<>? AND status IN ('running','paused')", [userId, STAGED]);
  const running = rows.filter((r) => r.status === 'running');
  const paused = rows.filter((r) => r.status === 'paused');
  let state = 'IDLE', reason = null, next = null;
  if (running.length) { state = 'RUNNING'; reason = running.find((r) => r.pause_reason)?.pause_reason || null; next = running.map((r) => r.next_send_at).filter(Boolean).sort()[0] || null; }
  else if (paused.length) { state = /fail|login|No active/i.test(paused[0].pause_reason || '') ? 'ERROR' : 'PAUSED'; reason = paused[0].pause_reason; }
  let progress = null;
  const live = running.length ? running : paused; // progress of what is actually in flight
  if (live.length) {
    const ids = live.map((r) => r.id);
    const t = await one('SELECT COALESCE(SUM(total_count),0) total FROM campaigns WHERE id IN (?)', [ids]);
    const d = await one("SELECT COUNT(*) n FROM email_jobs WHERE campaign_id IN (?) AND kind='initial' AND status='sent'", [ids]);
    progress = { sent: Number(d.n), total: Number(t.total) };
  }
  return { state, reason, next_send_at: next, running: running.length, paused: paused.length, progress };
}
