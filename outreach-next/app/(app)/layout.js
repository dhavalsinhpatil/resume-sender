import { redirect } from 'next/navigation';
import { getSession } from '@/lib/auth';
import { ensureReady } from '@/lib/db';
import { NotConfigured } from '@/lib/config';
import Shell from '@/components/Shell';

export const dynamic = 'force-dynamic';

export default async function AppLayout({ children }) {
  try { await ensureReady(); } catch (e) { if (e instanceof NotConfigured) redirect('/setup'); throw e; }
  const user = await getSession();
  if (!user) redirect('/login');
  const { token_version, ...safe } = user;
  return <Shell user={safe}>{children}</Shell>;
}
