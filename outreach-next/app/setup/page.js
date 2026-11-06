'use client';
import * as React from 'react';
import AuthShell from '@/components/AuthShell';
import { Alert, Btn, Field, Icon, Input } from '@/components/ui';
import { api } from '@/lib/client';

export default function Setup() {
  const [info, setInfo] = React.useState(null);
  const [f, setF] = React.useState({ host: '127.0.0.1', port: 3306, user: '', password: '', database: 'u814270752_jobsdatabase', admin_password: '', recovery_key: '' });
  const [msg, setMsg] = React.useState(null);
  const [busy, setBusy] = React.useState(false);
  const set = (k) => (e) => setF({ ...f, [k]: e.target.value });
  const load = React.useCallback(() => api('/api/setup').then(setInfo).catch((e) => setMsg({ t: 'red', m: e.message })), []);
  React.useEffect(() => { load(); }, [load]);
  const call = async (json, ok) => { setBusy(true); setMsg(null); try { await api('/api/setup', { method: 'POST', json }); setMsg({ t: 'green', m: ok }); await load(); } catch (x) { setMsg({ t: 'red', m: x.message }); } setBusy(false); };
  if (!info) return null;
  const healthy = info.steps?.every((s) => s.ok);
  return (
    <AuthShell title="Server status" subtitle="Database connection, tables and superadmin check.">
      <div className="space-y-1">
        {info.steps?.map((s) => (
          <div key={s.name} className="flex items-start gap-2.5 py-1.5">
            <Icon n={s.ok ? 'check_circle' : 'cancel'} className={s.ok ? 'text-emerald-500' : 'text-red-500'} />
            <div className="min-w-0"><div className="text-sm font-bold">{s.name}</div>{s.detail && <div className={`break-words text-xs ${s.ok ? 'muted' : 'text-red-500'}`}>{s.detail}</div>}</div>
          </div>
        ))}
      </div>
      {msg && <Alert tone={msg.t} className="mt-4">{msg.m}</Alert>}
      {healthy && <Btn href="/login" className="mt-4 w-full">Everything works — sign in</Btn>}
      <form className="mt-6 space-y-4 border-t hair pt-5" onSubmit={(e) => { e.preventDefault(); call(f, 'Saved. Database connected and tables created.'); }}>
        <div className="font-bold">{info.configured ? 'Change / fix database details' : 'Database details'}</div>
        <Field label="Host" hint="127.0.0.1 — or localhost if that fails"><Input value={f.host} onChange={set('host')} required /></Field>
        <Field label="Database name"><Input value={f.database} onChange={set('database')} required /></Field>
        <Field label="Database user"><Input value={f.user} onChange={set('user')} required autoComplete="off" /></Field>
        <Field label="Database password"><Input type="password" value={f.password} onChange={set('password')} autoComplete="off" /></Field>
        {info.configured
          ? <Field label="Recovery key" hint="Admin password from outreach.config.json"><Input type="password" value={f.recovery_key} onChange={set('recovery_key')} required autoComplete="off" /></Field>
          : <Field label="Superadmin password (optional)" hint="Username: admin"><Input type="password" value={f.admin_password} onChange={set('admin_password')} autoComplete="new-password" /></Field>}
        <Btn type="submit" className="w-full" disabled={busy}>{busy ? 'Working…' : 'Test, save & create tables'}</Btn>
        {info.configured && <Btn variant="ghost" className="w-full" disabled={busy || !f.recovery_key} onClick={() => call({ action: 'repair', recovery_key: f.recovery_key }, 'Repaired.')}>Repair tables & retry</Btn>}
      </form>
    </AuthShell>
  );
}
