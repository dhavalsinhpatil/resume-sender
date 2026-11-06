import { route } from '@/lib/http';
import { audit } from '@/lib/db';
import { jobFilters, csvResponse } from '@/lib/jobsQuery';

export const GET = route(async ({ req, user }) => {
  const sp = new URL(req.url).searchParams;
  await audit(user.id, 'admin_export', sp.get('user') || 'all', sp.toString().slice(0, 300));
  return csvResponse(`all-emails-${new Date().toISOString().slice(0, 10)}.csv`, jobFilters(sp, null), sp.get('body') === '1');
}, { auth: 'admin' });
