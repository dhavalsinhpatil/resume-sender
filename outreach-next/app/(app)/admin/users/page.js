'use client';
import * as React from 'react';
import { Alert, Btn, Card, Dialog, Empty, Field, Input, Loading, PageHeader, StatusChip, Tabs, useToast } from '@/components/ui';
import { api, fmtDate, useFetch } from '@/lib/client';

export default function AdminUsers() {
  const { data, error, reload } = useFetch('/api/admin/users');
  const toast = useToast();
  const [tab, setTab] = React.useState('pending');
  const [sel, setSel] = React.useState(null);
  const [lim, setLim] = React.useState(null);
  const [temp, setTemp] = React.useState(null);
  if (!data) return error ? <Alert tone="red">{error}</Alert> : <Loading />;
  const people = data.users.filter((u) => u.role !== 'superadmin');
  const rows = people.filter((u) => tab === 'all' || u.status === tab);
  const count = (s) => people.filter((u) => u.status === s).length;
  const limText = (u) => [['day', u.daily_limit], ['month', u.monthly_limit], ['lifetime', u.lifetime_limit]].filter(([, v]) => v != null).map(([k, v]) => `${v}/${k}`).join(' · ') || 'unlimited';
  const num = (v) => (v === '' || v == null ? null : Math.max(0, parseInt(v, 10) || 0));

  const act = async (u, action, extra = {}) => {
    setSel(null);
    try { const r = await api(`/api/admin/users/${u.id}`, { method: 'PATCH', json: { action, ...extra } }); if (r.temp_password) setTemp({ u, pw: r.temp_password }); toast('Updated'); reload(); } catch (e) { toast(e.message, 'error'); }
  };
  const del = async (u) => { if (!confirm(`Delete ${u.username} and ALL their data permanently?`)) return; setSel(null); try { await api(`/api/admin/users/${u.id}`, { method: 'DELETE' }); reload(); } catch (e) { toast(e.message, 'error'); } };

  return (
    <div className="space-y-5">
      <PageHeader title="Users" subtitle="Approve sign-ups and set sending limits." />
      <Tabs value={tab} onChange={setTab} items={[['pending', `Pending · ${count('pending')}`], ['approved', `Approved · ${count('approved')}`], ['suspended', `Suspended · ${count('suspended')}`], ['rejected', `Rejected · ${count('rejected')}`], ['all', 'All']]} />
      {rows.length === 0 && <Card className="p-4"><Empty icon="group">No users here.</Empty></Card>}
      <div className="grid gap-3 md:grid-cols-2">
        {rows.map((u) => (
          <Card key={u.id} className="p-4">
            <div className="flex items-start justify-between gap-2">
              <div className="min-w-0"><div className="truncate font-bold">{u.full_name || u.username}</div><div className="muted truncate text-xs">@{u.username} · {u.email}</div></div><StatusChip status={u.status} />
            </div>
            <div className="muted mt-3 text-xs">Limits: <b className="text-[color:var(--text)]">{limText(u)}</b><br />Joined {fmtDate(u.created_at)}</div>
            <div className="mt-4 flex flex-wrap gap-2">
              {u.status === 'pending' && <><Btn size="sm" onClick={() => act(u, 'approve')}>Approve</Btn><Btn size="sm" variant="ghost" className="!text-red-600" onClick={() => act(u, 'reject')}>Reject</Btn></>}
              {u.status === 'approved' && <Btn size="sm" variant="ghost" onClick={() => setLim({ u, d: u.daily_limit ?? '', m: u.monthly_limit ?? '', l: u.lifetime_limit ?? '' })}>Set limits</Btn>}
              <Btn size="sm" variant="ghost" onClick={() => setSel(u)}>More</Btn>
            </div>
          </Card>
        ))}
      </div>

      <Dialog open={!!sel} onClose={() => setSel(null)} title={sel?.username || ''}>
        {sel && <div className="space-y-2">
          {sel.status === 'approved' && <Btn variant="ghost" className="w-full" onClick={() => act(sel, 'suspend')}>Suspend account</Btn>}
          {['suspended', 'rejected'].includes(sel.status) && <Btn variant="ghost" className="w-full" onClick={() => act(sel, 'reactivate')}>Reactivate</Btn>}
          <Btn variant="ghost" className="w-full" onClick={() => act(sel, 'reset_password')}>Reset password</Btn>
          <Btn variant="danger" className="w-full" onClick={() => del(sel)}>Delete user &amp; data</Btn>
        </div>}
      </Dialog>

      <Dialog open={!!lim} onClose={() => setLim(null)} title={`Limits · ${lim?.u.username || ''}`}
        footer={<><Btn variant="ghost" onClick={() => setLim(null)}>Cancel</Btn><Btn onClick={() => { const l = lim; setLim(null); act(l.u, 'limits', { daily_limit: num(l.d), monthly_limit: num(l.m), lifetime_limit: num(l.l) }); }}>Save</Btn></>}>
        {lim && <div className="space-y-4">
          <p className="muted text-sm">Leave a field empty for no limit on that period — e.g. only “Per day” for one user, only “Lifetime” for another.</p>
          <Field label="Per day"><Input type="number" inputMode="numeric" value={lim.d} onChange={(e) => setLim({ ...lim, d: e.target.value })} /></Field>
          <Field label="Per month"><Input type="number" inputMode="numeric" value={lim.m} onChange={(e) => setLim({ ...lim, m: e.target.value })} /></Field>
          <Field label="Lifetime total"><Input type="number" inputMode="numeric" value={lim.l} onChange={(e) => setLim({ ...lim, l: e.target.value })} /></Field>
        </div>}
      </Dialog>

      <Dialog open={!!temp} onClose={() => setTemp(null)} title="Temporary password" footer={<Btn onClick={() => setTemp(null)}>Done</Btn>}>
        <p className="muted text-sm">Give this to <b>{temp?.u.username}</b>. It is shown once; they should change it after signing in.</p>
        <button className="soft mt-4 w-full rounded-xl px-4 py-3 text-center font-mono text-lg font-bold" onClick={() => navigator.clipboard?.writeText(temp.pw)}>{temp?.pw}</button>
      </Dialog>
    </div>
  );
}
