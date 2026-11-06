'use client';
import * as React from 'react';
import { Alert, BarChart, Btn, Card, Empty, Loading, PageHeader, StatCard, StatusChip, useToast } from '@/components/ui';
import { api, fmtDate, fmtNum, useFetch } from '@/lib/client';

export default function AdminHome() {
  const s = useFetch('/api/admin/stats', { poll: 60000 });
  const c = useFetch('/api/admin/campaigns', { poll: 60000 });
  const toast = useToast();
  const [m, setM] = React.useState(false);
  React.useEffect(() => setM(true), []);
  if (!s.data) return s.error ? <Alert tone="red">{s.error}</Alert> : <Loading />;
  const { totals: t, perUser, users } = s.data;
  const cnt = (st) => users.find((u) => u.status === st)?.n || 0;
  const people = perUser.filter((u) => u.role !== 'superadmin');
  const act = async (id, action) => { try { await api(`/api/admin/campaigns/${id}`, { method: 'PATCH', json: { action } }); c.reload(); toast('Done'); } catch (e) { toast(e.message, 'error'); } };
  return (
    <div className="space-y-6">
      <PageHeader title="Overview" subtitle="All users, all mail" actions={<Btn href="/admin/users">Manage users</Btn>} />
      {cnt('pending') > 0 && <Alert tone="amber" action={<Btn variant="text" size="sm" href="/admin/users">Review</Btn>}>{cnt('pending')} user{cnt('pending') > 1 ? 's' : ''} waiting for approval.</Alert>}
      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <StatCard label="Approved users" value={cnt('approved') - 1 < 0 ? 0 : cnt('approved') - 1} icon="group" sub={`${cnt('pending')} pending`} />
        <StatCard label="Sent today" value={fmtNum(t.today)} icon="mark_email_read" tone="#10b981" sub={`${fmtNum(t.month)} this month`} />
        <StatCard label="Sent in total" value={fmtNum(t.sent)} icon="send" sub={`${fmtNum(t.queued)} waiting`} />
        <StatCard label="Failed" value={fmtNum(t.failed)} icon="error" tone="#ef4444" sub={`${s.data.runningCampaigns} running now`} />
      </div>
      <Card className="p-4 sm:p-6"><h2 className="text-[16px] font-bold tracking-tight sm:text-[18px]">All sends · 14 days</h2>{m ? <BarChart series={s.data.series} /> : <div className="h-44" />}</Card>

      <div>
        <h2 className="mb-3 text-[16px] font-bold tracking-tight sm:text-[18px]">Users</h2>
        {people.length === 0 ? <Card className="p-4"><Empty icon="group">No users yet.</Empty></Card> : (<>
          <div className="space-y-2 md:hidden">
            {people.map((u) => (
              <Card key={u.id} className="p-4">
                <div className="flex items-start justify-between gap-2"><div className="min-w-0"><div className="truncate font-bold">{u.username}</div><div className="muted truncate text-xs">{u.email}</div></div><StatusChip status={u.status} /></div>
                <div className="mt-3 grid grid-cols-3 gap-2 text-center">
                  {[['Today', u.today], ['Month', u.month], ['Total', u.sent]].map(([k, v]) => <div key={k} className="soft rounded-lg py-2"><div className="text-[16px] font-bold tracking-tight sm:text-[18px]">{v}</div><div className="eyebrow !text-[9px]">{k}</div></div>)}
                </div>
                <div className="muted mt-2 text-xs">Failed {u.failed} · Waiting {u.queued} · Limits {[u.daily_limit, u.monthly_limit, u.lifetime_limit].map((x) => x ?? '∞').join(' / ')}</div>
              </Card>
            ))}
          </div>
          <Card className="hidden overflow-x-auto md:block">
            <table className="w-full text-sm">
              <thead><tr className="eyebrow border-b hair text-left">{['User', 'Status', 'Today', 'Month', 'Total', 'Waiting', 'Failed', 'Limits d/m/∞', 'Last login'].map((h, i) => <th key={h} className={`px-4 py-3 font-semibold ${i > 1 && i < 7 ? 'text-right' : ''}`}>{h}</th>)}</tr></thead>
              <tbody>{people.map((u) => (
                <tr key={u.id} className="border-b hair last:border-0 hover:soft">
                  <td className="px-4 py-3"><div className="font-bold">{u.username}</div><div className="muted text-xs">{u.email}</div></td><td className="px-4 py-3"><StatusChip status={u.status} /></td>
                  <td className="px-4 py-3 text-right">{u.today}</td><td className="px-4 py-3 text-right">{u.month}</td><td className="px-4 py-3 text-right font-bold">{u.sent}</td><td className="px-4 py-3 text-right">{u.queued}</td><td className="px-4 py-3 text-right">{u.failed}</td>
                  <td className="muted px-4 py-3">{[u.daily_limit, u.monthly_limit, u.lifetime_limit].map((x) => x ?? '∞').join(' / ')}</td><td className="muted px-4 py-3">{fmtDate(u.last_login_at)}</td>
                </tr>))}</tbody>
            </table>
          </Card>
        </>)}
      </div>

      <div>
        <h2 className="mb-3 text-[16px] font-bold tracking-tight sm:text-[18px]">Sends in progress</h2>
        <div className="grid grid-cols-1 gap-3 md:grid-cols-2">
          {c.data?.campaigns.filter((x) => x.name !== '__staged__').slice(0, 12).map((x) => (
            <Card key={x.id} className="p-4">
              <div className="flex items-start justify-between gap-2"><div className="min-w-0"><div className="truncate font-bold">{x.name}</div><div className="muted text-xs">{x.username} · {x.sent}/{x.total_count} sent</div></div><StatusChip status={x.status} /></div>
              {(x.pause_reason || x.next_send_at) && <div className="muted mt-2 truncate text-xs">{x.pause_reason || `Next ${fmtDate(x.next_send_at)}`}</div>}
              {['running', 'paused'].includes(x.status) && <div className="mt-3 flex gap-2">{x.status === 'running' && <Btn size="sm" variant="ghost" onClick={() => act(x.id, 'pause')}>Pause</Btn>}<Btn size="sm" variant="ghost" className="!text-red-600" onClick={() => confirm('Stop this send?') && act(x.id, 'stop')}>Stop</Btn></div>}
            </Card>
          ))}
        </div>
      </div>
    </div>
  );
}
