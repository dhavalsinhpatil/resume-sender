import { q } from '@/lib/db';
import { route } from '@/lib/http';

// Level 2 of "All mails": one user's campaigns (or every campaign when no user is given).
export const GET = route(async ({ req }) => {
  const uid = Number(new URL(req.url).searchParams.get('user')) || null;
  return {
    campaigns: await q(
      `SELECT c.id,c.name,c.status,c.pause_reason,c.next_send_at,c.total_count,c.created_at,u.username,
              (SELECT COUNT(*) FROM email_jobs j WHERE j.campaign_id=c.id AND j.kind='initial' AND j.status='sent') sent,
              (SELECT COUNT(*) FROM email_jobs j WHERE j.campaign_id=c.id AND j.status='failed') failed
         FROM campaigns c JOIN users u ON u.id=c.user_id
        WHERE c.name<>'__staged__' ${uid ? 'AND c.user_id=?' : ''}
        ORDER BY (c.status='running') DESC, c.id DESC LIMIT 300`, uid ? [uid] : []),
  };
}, { auth: 'admin' });
