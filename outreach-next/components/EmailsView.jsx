'use client';
import * as React from 'react';
import { Alert, Btn, Card, Field, Input, Loading, PageHeader, Pager, Select } from './ui';
import JobsTable from './JobsTable';
import { useFetch } from '@/lib/client';

export default function EmailsView({ admin, fixed, embedded }) {
  const fx = fixed || {};
  const fxs = new URLSearchParams(fx).toString();
  const [f, setF] = React.useState({ q: '', status: '', user: '', from: '', to: '' });
  const [open, setOpen] = React.useState(false);
  const [page, setPage] = React.useState(1);
  const [qs, setQs] = React.useState('');
  const params = new URLSearchParams(Object.entries(f).filter(([, v]) => v)).toString();
  const { data, loading, error } = useFetch(`${admin ? '/api/admin' : '/api'}/emails?${qs}&${fxs}&page=${page}&limit=25`);
  const users = useFetch(admin && !fx.user ? '/api/admin/users' : null);
  const apply = () => { setPage(1); setQs(params); };
  const set = (k) => (e) => setF({ ...f, [k]: e.target.value });
  const exp = `${admin ? '/api/admin/export' : '/api/emails/export'}?${[params, fxs].filter(Boolean).join('&')}`;
  return (
    <>
      {embedded ? <div className="mb-3 flex flex-wrap justify-end gap-2"><Btn variant="ghost" size="sm" icon="filter_list" onClick={() => setOpen(!open)}>Filters</Btn><Btn variant="ghost" size="sm" icon="download" href={exp}>CSV</Btn><Btn variant="ghost" size="sm" icon="article" href={exp + '&body=1'}>CSV + text</Btn></div> : <PageHeader title={admin ? 'All mails' : 'Sent emails'} subtitle={admin ? 'Everything sent by every user' : 'Everything you have sent'}
        actions={<><Btn variant="ghost" size="sm" icon="filter_list" onClick={() => setOpen(!open)}>Filters</Btn><Btn variant="ghost" size="sm" icon="download" href={exp}>CSV</Btn>{admin && <Btn variant="ghost" size="sm" icon="article" href={exp + '&body=1'}>CSV + text</Btn>}</>} />}
      <Card className="mb-4 p-3">
        <div className="flex gap-2"><Input placeholder="Search recipient…" value={f.q} onChange={set('q')} onKeyDown={(e) => e.key === 'Enter' && apply()} /><Btn onClick={apply} icon="search" className="shrink-0">Search</Btn></div>
        {open && (
          <div className="mt-3 grid grid-cols-2 gap-3 border-t hair pt-3 md:grid-cols-4">
            {admin && <Field label="User"><Select value={f.user} onChange={set('user')}><option value="">All</option>{users.data?.users.map((u) => <option key={u.id} value={u.id}>{u.username}</option>)}</Select></Field>}
            <Field label="Status"><Select value={f.status} onChange={set('status')}>{['', 'sent', 'failed', 'queued', 'skipped'].map((s) => <option key={s} value={s}>{s || 'All'}</option>)}</Select></Field>
            <Field label="From"><Input type="date" value={f.from} onChange={set('from')} /></Field>
            <Field label="To"><Input type="date" value={f.to} onChange={set('to')} /></Field>
          </div>
        )}
      </Card>
      {loading && !data && <Loading />}
      {error && <Alert tone="red">{error}</Alert>}
      {data && (<><JobsTable rows={data.rows} showUser={admin} /><Pager page={page} total={data.total} onChange={setPage} /></>)}
    </>
  );
}
