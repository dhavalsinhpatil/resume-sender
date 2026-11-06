'use client';
import * as React from 'react';
import Link from 'next/link';
import AuthShell from '@/components/AuthShell';
import { Alert, Btn, Field, Input } from '@/components/ui';
import { api } from '@/lib/client';

export default function Signup() {
  const [f, setF] = React.useState({ full_name: '', username: '', email: '', password: '', confirm: '' });
  const [err, setErr] = React.useState(null);
  const [done, setDone] = React.useState(false);
  const [busy, setBusy] = React.useState(false);
  const set = (k) => (e) => setF({ ...f, [k]: e.target.value });
  async function submit(e) {
    e.preventDefault();
    if (f.password !== f.confirm) return setErr('Passwords do not match');
    setBusy(true); setErr(null);
    try { const { confirm, ...rest } = f; await api('/api/auth/signup', { method: 'POST', json: rest }); setDone(true); } catch (x) { setErr(x.message); }
    setBusy(false);
  }
  if (done) return (
    <AuthShell title="Request sent" subtitle="Your account was created.">
      <Alert tone="green" className="mb-4">The administrator must approve your account before you can sign in.</Alert>
      <Btn href="/login" className="w-full">Back to sign in</Btn>
    </AuthShell>
  );
  return (
    <AuthShell title="Create account" subtitle="An administrator approves new accounts.">
      <form onSubmit={submit} className="space-y-4">
        {err && <Alert tone="red">{err}</Alert>}
        <Field label="Full name"><Input value={f.full_name} onChange={set('full_name')} required autoComplete="name" /></Field>
        <Field label="Username" hint="3-30 characters: a-z, 0-9, _"><Input value={f.username} onChange={set('username')} required autoComplete="username" autoCapitalize="none" /></Field>
        <Field label="Email"><Input type="email" value={f.email} onChange={set('email')} required autoComplete="email" /></Field>
        <Field label="Password" hint="8+ characters with letters and numbers"><Input type="password" value={f.password} onChange={set('password')} required autoComplete="new-password" /></Field>
        <Field label="Confirm password"><Input type="password" value={f.confirm} onChange={set('confirm')} required autoComplete="new-password" /></Field>
        <Btn type="submit" className="w-full" disabled={busy}>{busy ? 'Creating…' : 'Request access'}</Btn>
        <p className="muted text-center text-sm">Have an account? <Link href="/login" className="font-bold text-accent">Sign in</Link></p>
      </form>
    </AuthShell>
  );
}
