import { q, one } from '@/lib/db';
import { route } from '@/lib/http';
import { periods } from '@/lib/limits';

const g = globalThis;

export const GET = route(async () => {
  if (g.__adminStats && Date.now() - g.__adminStats.t < 20000) return g.__adminStats.v;
  const p = periods();
  const [users, totals, series, perUser, running] = await Promise.all([
    q('SELECT status, COUNT(*) n FROM users GROUP BY status'),
    one(`SELECT COALESCE(SUM(status='sent' AND sent_at>=?),0) today, COALESCE(SUM(status='sent' AND sent_at>=?),0) month,
                COALESCE(SUM(status='sent'),0) sent, COALESCE(SUM(status='failed'),0) failed,
                COALESCE(SUM(status='queued'),0) queued, COALESCE(SUM(replied_at IS NOT NULL),0) replied FROM email_jobs`, [p.dayStart, p.monthStart]),
    q("SELECT DATE(sent_at) d, COUNT(*) n FROM email_jobs WHERE status='sent' AND sent_at > NOW() - INTERVAL 14 DAY GROUP BY DATE(sent_at)"),
    q(`SELECT u.id,u.username,u.email,u.full_name,u.role,u.status,u.daily_limit,u.monthly_limit,u.lifetime_limit,u.last_login_at,u.created_at,
              COALESCE(a.today,0) today, COALESCE(a.month,0) month, COALESCE(a.sent,0) sent, COALESCE(a.failed,0) failed,
              COALESCE(a.queued,0) queued, COALESCE(a.replied,0) replied,
              (SELECT COUNT(*) FROM campaigns c WHERE c.user_id=u.id) campaigns,
              (SELECT COUNT(*) FROM campaigns c WHERE c.user_id=u.id AND c.status='running') running
         FROM users u LEFT JOIN (
           SELECT user_id, SUM(status='sent' AND sent_at>=?) today, SUM(status='sent' AND sent_at>=?) month, SUM(status='sent') sent,
                  SUM(status='failed') failed, SUM(status='queued') queued, SUM(replied_at IS NOT NULL) replied
             FROM email_jobs GROUP BY user_id) a ON a.user_id=u.id
        ORDER BY (u.status='pending') DESC, a.sent DESC, u.id`, [p.dayStart, p.monthStart]),
    one("SELECT COUNT(*) n FROM campaigns WHERE status='running'"),
  ]);
  const v = { users, totals, series, perUser, runningCampaigns: running.n };
  g.__adminStats = { t: Date.now(), v };
  return v;
}, { auth: 'admin' });
