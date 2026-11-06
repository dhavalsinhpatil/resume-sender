'use client';
import * as React from 'react';
import Link from 'next/link';
import AuthShell from '@/components/AuthShell';
import { Alert, Btn, Field, Icon, Input } from '@/components/ui';
import { api } from '@/lib/client';

export default function Login() {
  const [f, setF] = React.useState({ username: '', password: '' });
  const [show, setShow] = React.useState(false);
  const [err, setErr] = React.useState(null);
  const [busy, setBusy] = React.useState(false);
  React.useEffect(() => { api('/api/setup').then((r) => { if (!r.configured || !r.dbOk) window.location.href = '/setup'; }).catch(() => {}); }, []);

  async function submit(e) {
    e.preventDefault(); setBusy(true); setErr(null);
    try { const r = await api('/api/auth/login', { method: 'POST', json: f }); window.location.href = r.role === 'superadmin' ? '/admin' : '/dashboard'; }
    catch (x) { if (x.data?.code === 'SETUP') { window.location.href = '/setup'; return; } setErr({ msg: x.message, tone: x.data?.code === 'PENDING' ? 'blue' : 'red' }); setBusy(false); }
  }
  return (
    <AuthShell title="Welcome back" subtitle="Sign in to schedule your outreach.">
      <form onSubmit={submit} className="space-y-4">
        {err && <Alert tone={err.tone} action={err.tone === 'red' && /Server error|Database/.test(err.msg) ? <Link href="/setup" className="text-xs font-bold underline">Diagnose</Link> : null}>{err.msg}</Alert>}
        <Field label="Username or email"><Input autoComplete="username" value={f.username} onChange={(e) => setF({ ...f, username: e.target.value })} required autoFocus /></Field>
        <Field label="Password">
          <div className="relative"><Input type={show ? 'text' : 'password'} autoComplete="current-password" value={f.password} onChange={(e) => setF({ ...f, password: e.target.value })} required className="pr-12" />
            <button type="button" onClick={() => setShow(!show)} className="muted absolute right-3 top-1/2 -translate-y-1/2" aria-label="Show password"><Icon n={show ? 'visibility_off' : 'visibility'} /></button></div>
        </Field>
        <Btn type="submit" className="w-full" disabled={busy}>{busy ? 'Signing in…' : 'Sign in'}</Btn>
        <div className="flex items-center gap-3"><span className="h-px flex-1 hair border-t" /><span className="muted text-xs uppercase tracking-widest">New here?</span><span className="h-px flex-1 hair border-t" /></div>
        <Btn variant="ghost" href="/signup" className="w-full">Create an account</Btn>
      </form>
    </AuthShell>
  );
}
