import { q } from '@/lib/db';
import { route } from '@/lib/http';
import { memo } from '@/lib/memo';

// Level 1 of "All mails": every user with their mail totals.
export const GET = route(async () => memo('admin:mail-users', 15000, async () => ({
  users: await q(`
    SELECT u.id,u.username,u.full_name,u.email,u.status,
           COALESCE(a.campaigns,0) campaigns, COALESCE(a.sent,0) sent, COALESCE(a.failed,0) failed, COALESCE(a.queued,0) queued, a.last_sent
      FROM users u
      LEFT JOIN (
        SELECT j.user_id, COUNT(DISTINCT j.campaign_id) campaigns, SUM(j.status='sent') sent, SUM(j.status='failed') failed, SUM(j.status='queued') queued, MAX(j.sent_at) last_sent
          FROM email_jobs j GROUP BY j.user_id) a ON a.user_id=u.id
     WHERE u.role='user'
     ORDER BY a.last_sent IS NULL, a.last_sent DESC, u.username LIMIT 1000`),
})), { auth: 'admin' });
