import { q, one, ensureReady } from './db';
import { evaluate, periods, nextWindowStart } from './limits';
import { memo } from './memo';
import { sendMail, isAuthError } from './mailer';
import { personalize } from './emails';
import { cfg, NotConfigured } from './config';
import { getResume } from './resumeCache';

const g = globalThis;
const rand = (a, b) => Math.floor(a + Math.random() * (Math.max(b, a) - a + 1));
const addSec = (s) => new Date(Date.now() + s * 1000);

async function acquire(ttlSec = 55) {
  await q('INSERT IGNORE INTO locks (name,locked_until) VALUES (?, ?)', ['tick', new Date(0)]);
  const r = await q('UPDATE locks SET locked_until=? WHERE name=? AND locked_until < NOW()', [addSec(ttlSec), 'tick']);
  return r.affectedRows === 1;
}
const release = () => q('UPDATE locks SET locked_until=NOW() - INTERVAL 1 SECOND WHERE name=?', ['tick']);

async function setNext(c, date, reason = null) {
  await q('UPDATE campaigns SET next_send_at=?, pause_reason=? WHERE id=?', [date, reason, c.id]);
}
async function pause(c, reason) {
  await q("UPDATE campaigns SET status='paused', pause_reason=?, next_send_at=NULL WHERE id=?", [reason, c.id]);
}

const CONCURRENCY = 20;   // sends in flight at once (SMTP is I/O bound)
const BATCH = 100;        // campaigns picked per pass
const BUDGET_MS = 40000;  // stop starting new work well inside the 55 s lock

async function processCampaign(c) {
  // user + senders are cached for 30 s (busted instantly on admin / sender changes)
  const user = await memo(`u${c.user_id}:wuser`, 30000, () => one('SELECT id,username,status,daily_limit,monthly_limit,lifetime_limit FROM users WHERE id=?', [c.user_id]));
  if (!user || user.status !== 'approved') return pause(c, 'Account is not active');

  // sending window (app timezone)
  const per = periods();
  if (per.hour < c.window_start || per.hour >= c.window_end)
    return setNext(c, nextWindowStart(c.window_start), `Outside sending window (${c.window_start}:00-${c.window_end}:00)`);

  // today's sends per Gmail account: ONE query gives both the user's daily total and each account's count
  const usedRows = await q("SELECT sender_email, COUNT(*) n FROM email_jobs WHERE user_id=? AND status='sent' AND sent_at>=? GROUP BY sender_email", [user.id, per.dayStart]);
  const used = new Map(usedRows.map((r) => [r.sender_email, Number(r.n)]));
  const u = { day: usedRows.reduce((a, r) => a + Number(r.n), 0), month: 0, life: 0 };
  if (user.monthly_limit != null) u.month = Number((await one("SELECT COUNT(*) n FROM email_jobs WHERE user_id=? AND status='sent' AND sent_at>=?", [user.id, per.monthStart])).n);
  if (user.lifetime_limit != null) u.life = Number((await one("SELECT COUNT(*) n FROM email_jobs WHERE user_id=? AND status='sent'", [user.id])).n);
  const lim = evaluate(user, u);
  if (!lim.ok) {
    if (!lim.resumeAt) return pause(c, lim.message);
    return setNext(c, lim.resumeAt, lim.message);
  }

  // per-campaign daily cap
  const cd = c.daily_cap >= 5000 ? { n: 0 } : await one("SELECT COUNT(*) n FROM email_jobs WHERE campaign_id=? AND status='sent' AND sent_at>=?", [c.id, per.dayStart]);
  if (cd.n >= c.daily_cap) return setNext(c, per.nextDay, `Campaign daily cap (${c.daily_cap}) reached. Resumes tomorrow.`);

  // next job: first-time emails first (indexed), follow-ups only if none are left and one is due
  let job = await one("SELECT * FROM email_jobs WHERE campaign_id=? AND status='queued' AND kind='initial' ORDER BY id LIMIT 1", [c.id]);
  if (!job) job = await one("SELECT * FROM email_jobs WHERE campaign_id=? AND status='queued' AND kind<>'initial' AND due_at<=NOW() ORDER BY due_at LIMIT 1", [c.id]);
  if (!job) {
    const pending = await one("SELECT MIN(due_at) d, COUNT(*) n FROM email_jobs WHERE campaign_id=? AND status IN ('queued','sending')", [c.id]);
    if (!pending.n) {
      await q("UPDATE campaigns SET status='completed', completed_at=NOW(), next_send_at=NULL, pause_reason=NULL WHERE id=?", [c.id]);
      return;
    }
    return setNext(c, pending.d && new Date(pending.d) > new Date() ? new Date(pending.d) : addSec(600), 'Waiting for follow-up date');
  }

  // follow-ups: skip if recipient already replied
  if (job.kind !== 'initial') {
    const init = await one("SELECT id,message_id,subject,replied_at FROM email_jobs WHERE campaign_id=? AND to_email=? AND kind='initial'", [c.id, job.to_email]);
    if (!init || init.replied_at) {
      await q("UPDATE email_jobs SET status='skipped', error='Recipient replied' WHERE campaign_id=? AND to_email=? AND status='queued' AND kind<>'initial'", [c.id, job.to_email]);
      return setNext(c, addSec(1));
    }
    job._init = init;
  }

  const claim = await q("UPDATE email_jobs SET status='sending', attempts=attempts+1 WHERE id=? AND status='queued'", [job.id]);
  if (claim.affectedRows !== 1) return;

  const demo = user.username === 'demo';
  const senders = demo ? [{ id: 0, email: 'demo@example.com', display_name: 'Demo', app_password: '' }] : await memo(`u${user.id}:wsenders`, 30000, () => q('SELECT * FROM sender_accounts WHERE user_id=? AND is_active=1', [user.id]));
  if (!senders.length) {
    await q("UPDATE email_jobs SET status='queued', attempts=attempts-1 WHERE id=?", [job.id]);
    return pause(c, 'No active Gmail sender. Add one in Senders.');
  }
  // per-Gmail-account daily cap: 100/day for 1 account, 200/day for 2, ... (admin can change)
  const cap = Math.max(1, Number(cfg('sender_daily_cap')) || 100);
  const avail = senders.filter((s) => (used.get(s.email) || 0) < cap);
  if (!avail.length) {
    await q("UPDATE email_jobs SET status='queued', attempts=attempts-1 WHERE id=?", [job.id]);
    return setNext(c, per.nextDay, `Daily limit reached: ${cap} per Gmail account (${senders.length} account${senders.length > 1 ? 's' : ''} = ${cap * senders.length}/day). Resumes tomorrow.`);
  }
  const sender = avail[rand(0, avail.length - 1)];

  let resume = null;
  if (c.attach_resume && job.kind === 'initial' && !demo) {
    resume = await getResume(c.template_id, user.id);
  }

  const tpl = job.kind === 'initial' ? c.body : job.kind === 'followup1' ? c.followup1_body : c.followup2_body;
  const subject = job.kind === 'initial' ? personalize(c.subject, job.to_email) : `Re: ${job._init.subject || c.subject}`;
  const text = personalize(tpl, job.to_email);

  if (demo || process.env.WORKER_SIMULATE === 'true') {
    // demo account: nothing leaves the server, but it looks and counts like a real send (short, human-looking pauses)
    await q("UPDATE email_jobs SET status='sent', sent_at=NOW(), subject=?, body=?, sender_email=?, message_id='demo-simulated', error=NULL WHERE id=?", [subject.slice(0, 300), text, sender.email, job.id]);
    return setNext(c, addSec(demo ? rand(2, 5) : rand(c.min_delay_sec, c.max_delay_sec)));
  }
  if (c.dry_run) {
    await q("UPDATE email_jobs SET status='skipped', error='Dry run (not sent)', subject=?, body=?, sender_email=? WHERE id=?", [subject.slice(0, 300), text, sender.email, job.id]);
    return setNext(c, addSec(1));
  }

  try {
    const messageId = await sendMail({ sender, to: job.to_email, subject, text, resume, inReplyTo: job._init?.message_id });
    await q("UPDATE email_jobs SET status='sent', sent_at=NOW(), subject=?, body=?, sender_email=?, message_id=?, error=NULL WHERE id=?", [
      subject.slice(0, 300), text, sender.email, messageId?.slice(0, 255), job.id,
    ]);
    // schedule next follow-up
    const nextKind = job.kind === 'initial' ? 'followup1' : job.kind === 'followup1' ? 'followup2' : null;
    const nextBody = nextKind === 'followup1' ? c.followup1_body : nextKind === 'followup2' ? c.followup2_body : null;
    if (nextKind && nextBody && nextBody.trim()) {
      const days = nextKind === 'followup1' ? c.followup1_days : c.followup2_days;
      await q('INSERT IGNORE INTO email_jobs (user_id,campaign_id,to_email,kind,status,due_at) VALUES (?,?,?,?,?,?)', [
        c.user_id, c.id, job.to_email, nextKind, 'queued', new Date(Date.now() + days * 864e5),
      ]);
    }
    await setNext(c, addSec(rand(c.min_delay_sec, c.max_delay_sec)));
  } catch (e) {
    const msg = String(e.message || e).slice(0, 480);
    await q("UPDATE email_jobs SET status='failed', error=? WHERE id=?", [msg, job.id]);
    if (isAuthError(e)) return pause(c, `Gmail login failed for ${sender.email}. Fix the app password, then resume.`);
    // N failures in a row -> pause to protect the account
    const stopN = Math.max(1, Number(c.stop_after_failures) || 5);
    const last = await q("SELECT status FROM email_jobs WHERE campaign_id=? AND status IN ('sent','failed') ORDER BY id DESC LIMIT ?", [c.id, stopN]);
    if (last.length === stopN && last.every((r) => r.status === 'failed')) return pause(c, `Paused after ${stopN} consecutive failures. Check senders.`);
    await setNext(c, addSec(rand(c.min_delay_sec, c.max_delay_sec)));
  }
}

export async function tick() {
  await ensureReady();
  if (!(await acquire())) return { skipped: true };
  const t0 = Date.now();
  const stats = { campaigns: 0 };
  try {
    const camps = await q(
      "SELECT * FROM campaigns WHERE status='running' AND (start_at IS NULL OR start_at<=NOW()) AND (next_send_at IS NULL OR next_send_at<=NOW()) ORDER BY next_send_at LIMIT ?",
      [BATCH]
    );
    stats.campaigns = camps.length;
    let errors = 0;
    for (let i = 0; i < camps.length; i += CONCURRENCY) {
      if (Date.now() - t0 > BUDGET_MS) break; // the rest are picked up on the very next pass
      await Promise.all(camps.slice(i, i + CONCURRENCY).map((c) => processCampaign(c).catch((e) => { errors++; console.error('campaign', c.id, e.message); })));
    }
    await housekeeping();
    const nx = await one("SELECT MIN(next_send_at) m FROM campaigns WHERE status='running' AND next_send_at IS NOT NULL");
    if (nx && nx.m) stats.nextInMs = new Date(nx.m).getTime() - Date.now();
    g.__workerStats = { at: Date.now(), ms: Date.now() - t0, processed: camps.length, errors, concurrency: CONCURRENCY };
  } finally {
    await release().catch(() => {});
  }
  return stats;
}

async function housekeeping() {
  const now = Date.now();
  if (g.__lastClean && now - g.__lastClean < 3600e3) return;
  g.__lastClean = now;
  await q('DELETE FROM login_attempts WHERE created_at < NOW() - INTERVAL 1 DAY');
  await q('DELETE FROM audit_log WHERE created_at < NOW() - INTERVAL 180 DAY');
  // the shared demo account is wiped daily
  await q("DELETE FROM campaigns WHERE created_at < NOW() - INTERVAL 1 DAY AND user_id IN (SELECT id FROM users WHERE username='demo' AND role='user')");
  await import('./demoData').then((m) => m.ensureDemoData()).catch(() => {});
}

/** Wake the sender loop right now (e.g. user pressed Send). */
export const kick = () => globalThis.__kickWorker?.();

/** Started once from instrumentation.js. Cron hitting /api/cron/tick is the backup. */
export function startWorker() {
  if (g.__workerStarted) return;
  g.__workerStarted = true;
  (async () => {
    try {
      await ensureReady();
      // jobs stuck in 'sending' from a crash go back to the queue
      await q("UPDATE email_jobs SET status='queued' WHERE status='sending'");
      await q('UPDATE locks SET locked_until=NOW() - INTERVAL 1 SECOND');
    } catch (e) {
      if (!(e instanceof NotConfigured)) console.error('worker init failed:', e.message);
    }
  })();
  const loop = async () => {
    let wait = 15000; // nothing running: check rarely
    try {
      await ensureReady();
      if (cfg('worker_enabled') !== 'false') {
        const r = await tick();
        if (r && r.campaigns >= BATCH) wait = 300;                                   // backlog: go again straight away
        else if (r && r.skipped) wait = 3000;                                      // another worker holds the lock
        else if (r && r.nextInMs != null) wait = Math.min(15000, Math.max(500, r.nextInMs)); // wake exactly when the next send is due
      }
    } catch (e) {
      if (e instanceof NotConfigured) wait = 30000;
      else console.error('tick error:', e.message);
    }
    g.__workerTimer = setTimeout(loop, wait);
    g.__workerTimer.unref?.();
  };
  g.__kickWorker = () => { clearTimeout(g.__workerTimer); g.__workerTimer = setTimeout(loop, 200); };
  g.__workerTimer = setTimeout(loop, 5000);
  g.__workerTimer.unref?.();
}
