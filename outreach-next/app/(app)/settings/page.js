'use client';
import * as React from 'react';
import { Btn, Card, Field, Input, PageHeader, UsageBar, useToast } from '@/components/ui';
import { api, useFetch } from '@/lib/client';

export default function Settings() {
  const toast = useToast();
  const me = useFetch('/api/auth/me');
  const [pw, setPw] = React.useState({ current: '', next: '' });
  const u = me.data?.user;
  const change = async (e) => {
    e.preventDefault();
    try { await api('/api/auth/password', { method: 'POST', json: pw }); setPw({ current: '', next: '' }); toast('Password changed. Other devices were signed out.'); } catch (x) { toast(x.message, 'error'); }
  };
  return (
    <div className="space-y-6">
      <PageHeader title="Account" subtitle={u ? `${u.full_name || u.username} · ${u.email}` : ''} />
      {u && u.role !== 'superadmin' && (
        <Card className="p-4 sm:p-6">
          <h2 className="mb-4 text-[16px] font-bold tracking-tight sm:text-[18px]">Your sending limits</h2>
          <UsageBar label="Today" used={me.data.usage.day} limit={u.daily_limit} />
          <UsageBar label="This month" used={me.data.usage.month} limit={u.monthly_limit} />
          <UsageBar label="Lifetime" used={me.data.usage.life} limit={u.lifetime_limit} />
          <p className="muted text-xs">Limits are set by the administrator. “∞” means no limit.</p>
        </Card>
      )}
      <Card className="p-4 sm:p-6">
        <h2 className="mb-4 text-[16px] font-bold tracking-tight sm:text-[18px]">Change password</h2>
        <form onSubmit={change} className="max-w-md space-y-4">
          <Field label="Current password"><Input type="password" autoComplete="current-password" value={pw.current} onChange={(e) => setPw({ ...pw, current: e.target.value })} required /></Field>
          <Field label="New password" hint="8+ characters with letters and numbers"><Input type="password" autoComplete="new-password" value={pw.next} onChange={(e) => setPw({ ...pw, next: e.target.value })} required /></Field>
          <Btn type="submit">Update password</Btn>
        </form>
      </Card>
    </div>
  );
}
