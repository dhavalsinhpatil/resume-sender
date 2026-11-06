'use client';
import * as React from 'react';
import { Alert, Btn, Card, Empty, Field, Icon, Input, Loading, PageHeader, Switch, useToast } from '@/components/ui';
import { api, useFetch } from '@/lib/client';

export default function Senders() {
  const { data, loading, reload } = useFetch('/api/senders');
  const toast = useToast();
  const [f, setF] = React.useState({ email: '', display_name: '', app_password: '' });
  const [busy, setBusy] = React.useState(false);
  const add = async (e) => {
    e.preventDefault(); setBusy(true);
    try { await api('/api/senders', { method: 'POST', json: f }); setF({ email: '', display_name: '', app_password: '' }); reload(); toast('Sender verified and added'); } catch (x) { toast(x.message, 'error'); }
    setBusy(false);
  };
  return (
    <div className="space-y-6">
      <PageHeader title="Gmail" subtitle="Your emails are sent from your Gmail. Each account sends up to 100 a day." />
      {loading && !data && <Loading />}
      {data && data.demo && <Alert tone="amber">Demo account: Gmail isn't needed — emails are never really sent.</Alert>}
      {data && (
        <Card className="divide-y hair">
          {data.senders.length === 0 && <Empty icon="alternate_email">No Gmail account yet.</Empty>}
          {data.senders.map((s) => (
            <div key={s.id} className="flex items-center gap-3 p-4">
              <div className="soft grid h-10 w-10 shrink-0 place-items-center rounded-full"><Icon n="mail" /></div>
              <div className="min-w-0 flex-1"><div className="truncate font-bold">{s.email}</div><div className="muted truncate text-xs">{s.display_name || 'No display name'}</div></div>
              <Switch checked={!!s.is_active} onChange={async (v) => { await api(`/api/senders/${s.id}`, { method: 'PATCH', json: { is_active: v } }); reload(); }} />
              <button className="muted p-2" aria-label="Remove" onClick={async () => { if (confirm('Remove this Gmail account?')) { await api(`/api/senders/${s.id}`, { method: 'DELETE' }); reload(); } }}><Icon n="delete" /></button>
            </div>
          ))}
        </Card>
      )}
      <Card className="p-4 sm:p-6">
        <h2 className="text-[16px] font-bold tracking-tight sm:text-[18px]">Add your Gmail</h2>
        <Alert tone="gray" className="my-4">Use a Google <b>App Password</b>, not your normal password. <a className="font-bold text-accent-dark underline dark:text-accent-light" href="https://myaccount.google.com/apppasswords" target="_blank" rel="noopener noreferrer">Create one here</a> (2-step verification must be on). It is stored encrypted.</Alert>
        <form onSubmit={add} className="space-y-4">
          <Field label="Gmail address"><Input type="email" value={f.email} onChange={(e) => setF({ ...f, email: e.target.value })} required autoCapitalize="none" /></Field>
          <Field label="Display name" hint="Shown to the recipient"><Input value={f.display_name} onChange={(e) => setF({ ...f, display_name: e.target.value })} /></Field>
          <Field label="App password"><Input type="password" autoComplete="off" value={f.app_password} onChange={(e) => setF({ ...f, app_password: e.target.value })} required /></Field>
          <Btn type="submit" className="w-full sm:w-auto" disabled={busy}>{busy ? 'Verifying with Gmail…' : 'Verify & add'}</Btn>
        </form>
      </Card>
    </div>
  );
}
