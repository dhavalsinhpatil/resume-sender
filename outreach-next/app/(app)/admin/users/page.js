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
  const [add, setAdd] = React.useState(null);
  const [created, setCreated] = React.useState(null);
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

  const genPw = () => { const c = 'abcdefghjkmnpqrstuvwxyzABCDEFGHJKLMNPQRSTUVWXYZ23456789'; const b = new Uint32Array(10); crypto.getRandomValues(b); return Array.from(b, (n) => c[n % c.length]).join('') + 'a7'; };
  const createUser = async () => {
    try {
      const r = await api('/api/admin/users', { method: 'POST', json: { username: add.username, password: add.password, full_name: add.full_name, email: add.email, daily_limit: num(add.d), monthly_limit: num(add.m), lifetime_limit: num(add.l) } });
      setCreated({ username: r.username, password: add.password }); setAdd(null); setTab('approved'); toast('User created'); reload();
    } catch (e) { toast(e.message, 'error'); }
  };
  const del = async (u) => { if (!confirm(`Delete ${u.username} and ALL their data permanently?`)) return; setSel(null); try { await api(`/api/admin/users/${u.id}`, { method: 'DELETE' }); reload(); } catch (e) { toast(e.message, 'error'); } };

  return (
    <div className="space-y-5">
      <PageHeader title="Users" subtitle="Add users, approve sign-ups and set sending limits." actions={<Btn icon="person_add" onClick={() => setAdd({ username: '', password: '', full_name: '', email: '', d: '', m: '', l: '' })}>Add user</Btn>} />
      <Tabs value={tab} onChange={setTab} items={[['pending', `Pending · ${count('pending')}`], ['approved', `Approved · ${count('approved')}`], ['suspended', `Suspended · ${count('suspended')}`], ['rejected', `Rejected · ${count('rejected')}`], ['all', 'All']]} />
      {rows.length === 0 && <Card className="p-4"><Empty icon="group">No users here.</Empty></Card>}
      <div className="grid grid-cols-1 gap-3 md:grid-cols-2">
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


      <Dialog open={!!add} onClose={() => setAdd(null)} title="Add user"
        footer={<><Btn variant="ghost" onClick={() => setAdd(null)}>Cancel</Btn><Btn onClick={createUser} disabled={!add?.username || !add?.password}>Create user</Btn></>}>
        {add && <div className="space-y-4">
          <Field label="Username" hint="3-30 letters, numbers or _"><Input value={add.username} onChange={(e) => setAdd({ ...add, username: e.target.value })} autoCapitalize="none" autoComplete="off" /></Field>
          <Field label="Password" hint="8+ characters with letters and numbers">
            <div className="flex gap-2"><Input value={add.password} onChange={(e) => setAdd({ ...add, password: e.target.value })} autoComplete="off" /><Btn variant="ghost" size="sm" className="shrink-0" onClick={() => setAdd({ ...add, password: genPw() })}>Generate</Btn></div>
          </Field>
          <Field label="Full name (optional)"><Input value={add.full_name} onChange={(e) => setAdd({ ...add, full_name: e.target.value })} /></Field>
          <Field label="Email (optional)"><Input type="email" value={add.email} onChange={(e) => setAdd({ ...add, email: e.target.value })} autoCapitalize="none" /></Field>
          <div>
            <div className="label">Sending limits (leave empty for no limit)</div>
            <div className="grid grid-cols-3 gap-2">
              <Input type="number" inputMode="numeric" placeholder="Per day" value={add.d} onChange={(e) => setAdd({ ...add, d: e.target.value })} />
              <Input type="number" inputMode="numeric" placeholder="Per month" value={add.m} onChange={(e) => setAdd({ ...add, m: e.target.value })} />
              <Input type="number" inputMode="numeric" placeholder="Lifetime" value={add.l} onChange={(e) => setAdd({ ...add, l: e.target.value })} />
            </div>
          </div>
        </div>}
      </Dialog>

      <Dialog open={!!created} onClose={() => setCreated(null)} title="User created" footer={<Btn onClick={() => setCreated(null)}>Done</Btn>}>
        <p className="muted text-sm">Share these details with the user. The password is shown only now.</p>
        <div className="soft mt-4 space-y-2 rounded-xl p-4 text-sm">
          <div className="flex justify-between gap-3"><span className="muted">Username</span><b className="break-all">{created?.username}</b></div>
          <div className="flex justify-between gap-3"><span className="muted">Password</span><b className="break-all font-mono">{created?.password}</b></div>
        </div>
        <Btn variant="ghost" className="mt-3 w-full" icon="content_copy" onClick={() => navigator.clipboard?.writeText(`Username: ${created.username}\nPassword: ${created.password}`).then(() => toast('Copied'))}>Copy details</Btn>
      </Dialog>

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
