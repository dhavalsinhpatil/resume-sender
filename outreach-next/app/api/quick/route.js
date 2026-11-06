import { z } from 'zod';
import { q, one } from '@/lib/db';
import { route, body, HttpError } from '@/lib/http';
import { kick } from '@/lib/worker';
import { memo, bust } from '@/lib/memo';
import { isDemo } from '@/lib/demo';
import { STAGED, activeTemplate, staged, stage, schedulerState, uploadLimits } from '@/lib/quick';

export const GET = route(async ({ req, user }) => {
  const full = new URL(req.url).searchParams.get('full') === '1';
  return memo(`u${user.id}:quick:${full}`, 3000, () => quickState(user, full));
});

async function quickState(user, full) {
  const [tpl, st, sched, senders] = await Promise.all([
    activeTemplate(user.id), staged(user.id), schedulerState(user.id),
    one('SELECT COUNT(*) n FROM sender_accounts WHERE user_id=? AND is_active=1', [user.id]),
  ]);
  const templates = await q('SELECT t.id,t.name,t.is_active,(SELECT COUNT(*) FROM resumes r WHERE r.template_id=t.id) has_resume FROM templates t WHERE t.user_id=? ORDER BY t.id', [user.id]);
  const resume = tpl ? await one('SELECT filename FROM resumes WHERE template_id=?', [tpl.id]) : null;
  const meta = st?.meta ? JSON.parse(st.meta) : null;
  return {
    templates: templates.map((t) => ({ id: t.id, name: t.name, has_resume: !!t.has_resume })),
    template: tpl ? { id: tpl.id, name: tpl.name, dry_run: !!tpl.dry_run } : null,
    staged: st ? { id: st.id, ready: st.total_count, counts: meta?.counts || null, created_at: st.created_at, lists: full ? meta?.lists : undefined } : null,
    scheduler: sched,
    resume: resume?.filename || null,
    senders: isDemo(user) ? 1 : senders.n,
    demo: isDemo(user),
    limits: uploadLimits(),
  };
}

const act = z.discriminatedUnion('action', [
  z.object({ action: z.literal('stage'), text: z.string().min(1, 'File is empty').max(3_000_000) }),
  z.object({ action: z.literal('clear') }),
  z.object({ action: z.literal('start') }),
  z.object({ action: z.literal('stop') }),
  z.object({ action: z.literal('cancel') }),
]);

export const POST = route(async ({ req, user }) => {
  const d = act.parse(await body(req));
  bust(user.id);
  if (d.action === 'stage') return { ok: true, ...(await stage(user, d.text)) };
  if (d.action === 'clear') { await q("DELETE FROM campaigns WHERE user_id=? AND status='draft' AND name=?", [user.id, STAGED]); return { ok: true }; }
  if (d.action === 'stop') {
    await q("UPDATE campaigns SET status='paused', pause_reason='Stopped by you' WHERE user_id=? AND status='running' AND name<>?", [user.id, STAGED]);
    return { ok: true };
  }
  if (d.action === 'cancel') {
    // cancel the whole send: nothing more goes out; already-sent emails stay in the Sent list
    const rows = await q("SELECT id FROM campaigns WHERE user_id=? AND name<>? AND status IN ('running','paused')", [user.id, STAGED]);
    if (!rows.length) throw new HttpError(400, 'There is no send to cancel.');
    const ids = rows.map((r) => r.id);
    await q("UPDATE campaigns SET status='stopped', pause_reason='Cancelled by you', next_send_at=NULL WHERE id IN (?)", [ids]);
    const r = await q("UPDATE email_jobs SET status='skipped', error='Cancelled by you' WHERE campaign_id IN (?) AND status IN ('queued','sending')", [ids]);
    return { ok: true, cancelled: r.affectedRows };
  }
  // start
  const senders = await one('SELECT COUNT(*) n FROM sender_accounts WHERE user_id=? AND is_active=1', [user.id]);
  const demo = isDemo(user);
  if (!senders.n && !demo) throw new HttpError(400, 'Add a Gmail sender first (Sender Settings).');
  const tpl = await activeTemplate(user.id);
  const st = await staged(user.id);
  if (st && st.total_count > 0) {
    if (!demo && tpl.attach_resume && !tpl.dry_run && !(await one('SELECT id FROM resumes WHERE template_id=?', [tpl.id]))) throw new HttpError(400, 'Upload a resume for this template first (Template page), or turn off "Attach resume".');
    const name = `${tpl.name} · ${new Date().toISOString().slice(0, 16).replace('T', ' ')}`;
    await q(
      `UPDATE campaigns SET name=?, status='running', pause_reason=NULL, subject=?, body=?, followup1_body=?, followup2_body=?, followup1_days=?, followup2_days=?,
         attach_resume=?, min_delay_sec=?, max_delay_sec=?, daily_cap=?, window_start=?, window_end=?, dry_run=?, stop_after_failures=?, template_id=?, next_send_at=NOW() WHERE id=?`,
      [name, tpl.subject, tpl.body, tpl.followup1_body, tpl.followup2_body, tpl.followup1_days, tpl.followup2_days, tpl.attach_resume, tpl.min_delay_sec, tpl.max_delay_sec,
       5000, tpl.window_start, tpl.window_end, demo ? 1 : tpl.dry_run, tpl.stop_after_failures, tpl.id, st.id]
    );
    kick();
    return { ok: true, started: st.total_count };
  }
  const r = await q("UPDATE campaigns SET status='running', pause_reason=NULL, next_send_at=NOW() WHERE user_id=? AND status='paused' AND name<>?", [user.id, STAGED]);
  if (!r.affectedRows) throw new HttpError(400, 'Choose an emails file first.');
  kick();
  return { ok: true, resumed: r.affectedRows };
});
