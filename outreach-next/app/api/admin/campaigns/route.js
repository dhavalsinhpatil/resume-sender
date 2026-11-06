import { q } from '@/lib/db';
import { route } from '@/lib/http';

export const GET = route(async () => ({
  campaigns: await q(`SELECT c.id,c.name,c.status,c.pause_reason,c.next_send_at,c.total_count,u.username,
      (SELECT COUNT(*) FROM email_jobs j WHERE j.campaign_id=c.id AND j.kind='initial' AND j.status='sent') sent
      FROM campaigns c JOIN users u ON u.id=c.user_id ORDER BY (c.status='running') DESC, c.id DESC LIMIT 300`),
}), { auth: 'admin' });
