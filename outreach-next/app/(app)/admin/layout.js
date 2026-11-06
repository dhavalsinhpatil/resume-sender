import { redirect } from 'next/navigation';
import { getSession } from '@/lib/auth';

export const dynamic = 'force-dynamic';

export default async function AdminLayout({ children }) {
  const u = await getSession();
  if (!u || u.role !== 'superadmin') redirect('/dashboard');
  return children;
}
