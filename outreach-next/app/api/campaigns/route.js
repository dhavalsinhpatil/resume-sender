import { q, one } from '@/lib/db';
import { route, body, HttpError } from '@/lib/http';
import { createSchema, prepare } from '@/lib/campaignLib';

export const GET = route(async ({ user }) => {
  const rows = await q(
    `SELECT c.id,c.name,c.status,c.pause_reason,c.next_send_at,c.start_at,c.total_count,c.created_at,
            (SELECT COUNT(*) FROM email_jobs j WHERE j.campaign_id=c.id AND j.kind='initial' AND j.status='sent') sent,
            (SELECT COUNT(*) FROM email_jobs j WHERE j.campaign_id=c.id AND j.status='failed') failed
       FROM campaigns c WHERE c.user_id=? AND c.name<>'__staged__' ORDER BY c.id DESC LIMIT 200`, [user.id]);
  return { campaigns: rows };
});

export const POST = route(async ({ req, user }) => {
  const d = createSchema.parse(await body(req));
  if (d.max_delay_sec < d.min_delay_sec) throw new HttpError(400, 'Max delay must be ≥ min delay');
  if (d.window_end <= d.window_start) throw new HttpError(400, 'Window end must be after start');
  if (d.preview) return { counts: (await prepare(user, d)).counts };

  if (d.start_now || d.start_at) {
    const s = await one('SELECT COUNT(*) n FROM sender_accounts WHERE user_id=? AND is_active=1', [user.id]);
    if (!s.n) throw new HttpError(400, 'Add a Gmail sender first (Senders page).');
    if (d.attach_resume && !(await one('SELECT id FROM resumes WHERE user_id=?', [user.id])))
      throw new HttpError(400, 'Upload a resume first or turn off "Attach resume".');
  }
  const active = await one("SELECT COUNT(*) n FROM campaigns WHERE user_id=? AND name<>'__staged__' AND status IN ('draft','running','paused')", [user.id]);
  if (active.n >= 30) throw new HttpError(400, 'Too many open campaigns. Delete or finish some first.');

  const { ok, counts } = await prepare(user, d);
  if (!ok.length) throw new HttpError(400, 'No sendable recipients after filtering', { counts });
  if (ok.length > 20000) throw new HttpError(400, 'Max 20,000 recipients per campaign');

  const run = d.start_now || !!d.start_at;
  const r = await q(
    `INSERT INTO campaigns (user_id,name,status,subject,body,followup1_body,followup2_body,followup1_days,followup2_days,
       attach_resume,min_delay_sec,max_delay_sec,daily_cap,window_start,window_end,start_at,next_send_at,total_count,dry_run,stop_after_failures)
     VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?)`,
    [user.id, d.name, run ? 'running' : 'draft', d.subject, d.body, d.followup1_body || null, d.followup2_body || null,
     d.followup1_days, d.followup2_days, d.attach_resume ? 1 : 0, d.min_delay_sec, d.max_delay_sec, d.daily_cap,
     d.window_start, d.window_end, d.start_at ? new Date(d.start_at) : null, d.start_at ? new Date(d.start_at) : null, ok.length, d.dry_run ? 1 : 0, d.stop_after_failures]
  );
  for (let i = 0; i < ok.length; i += 1000) {
    const chunk = ok.slice(i, i + 1000).map((e) => [user.id, r.insertId, e, 'initial', 'queued']);
    await q('INSERT IGNORE INTO email_jobs (user_id,campaign_id,to_email,kind,status) VALUES ?', [chunk]);
  }
  return { id: r.insertId, counts };
});
