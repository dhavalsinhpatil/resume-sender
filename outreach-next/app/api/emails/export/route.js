import { route } from '@/lib/http';
import { jobFilters, csvResponse } from '@/lib/jobsQuery';

export const GET = route(async ({ req, user }) => {
  const sp = new URL(req.url).searchParams;
  return csvResponse(`my-emails-${new Date().toISOString().slice(0, 10)}.csv`, jobFilters(sp, user.id), sp.get('body') === '1');
});
