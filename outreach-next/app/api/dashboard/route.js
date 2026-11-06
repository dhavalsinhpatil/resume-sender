import { q, one } from '@/lib/db';
import { route } from '@/lib/http';
import { usage } from '@/lib/limits';
import { cfg } from '@/lib/config';
import { memo } from '@/lib/memo';

export const GET = route(async ({ user }) => memo(`u${user.id}:dash`, 5000, () => dash(user)));

async function dash(user) {
  const [u, totals, series, camps, recent, senders, resume] = await Promise.all([
    usage(user.id),
    one(
      `SELECT COALESCE(SUM(status='sent'),0) sent, COALESCE(SUM(status='failed'),0) failed,
              COALESCE(SUM(status='queued'),0) queued, COALESCE(SUM(replied_at IS NOT NULL),0) replied
         FROM email_jobs WHERE user_id=?`, [user.id]),
    q(`SELECT DATE(sent_at) d, COUNT(*) n FROM email_jobs WHERE user_id=? AND status='sent' AND sent_at > NOW() - INTERVAL 14 DAY GROUP BY DATE(sent_at)`, [user.id]),
    q(`SELECT c.id,c.name,c.status,c.pause_reason,c.next_send_at,c.total_count,
              (SELECT COUNT(*) FROM email_jobs j WHERE j.campaign_id=c.id AND j.kind='initial' AND j.status='sent') done
         FROM campaigns c WHERE c.user_id=? AND c.name<>'__staged__' ORDER BY c.id DESC LIMIT 6`, [user.id]),
    q(`SELECT id,to_email,kind,status,sent_at,error FROM email_jobs WHERE user_id=? AND status IN ('sent','failed') ORDER BY id DESC LIMIT 8`, [user.id]),
    one('SELECT COUNT(*) n FROM sender_accounts WHERE user_id=? AND is_active=1', [user.id]),
    one('SELECT filename FROM resumes WHERE user_id=?', [user.id]),
  ]);
  return {
    name: user.full_name || user.username,
    usage: u,
    limits: { day: user.daily_limit, month: user.monthly_limit, life: user.lifetime_limit },
    gmail_cap: { per_account: Number(cfg('sender_daily_cap')) || 100, accounts: senders.n },
    totals, series, campaigns: camps, recent,
    setup: { senders: senders.n, resume: !!resume },
  };
}
