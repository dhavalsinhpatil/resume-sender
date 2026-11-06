'use client';
import * as React from 'react';
import { Alert, Btn, Card, Chip, Field, Input, Loading, PageHeader, Switch, useToast } from '@/components/ui';
import { api, useFetch } from '@/lib/client';

export default function AdminSettings() {
  const { data, error, reload } = useFetch('/api/admin/settings');
  const toast = useToast();
  const [s, setS] = React.useState(null);
  const [db, setDb] = React.useState(null);
  const [busy, setBusy] = React.useState(false);
  React.useEffect(() => { if (data && !s) setS(data.settings); }, [data, s]);
  if (!data || !s) return error ? <Alert tone="red">{error}</Alert> : <Loading />;
  const run = async (fn, ok) => { setBusy(true); try { const r = await fn(); toast(ok); reload(); return r; } catch (e) { toast(e.message, 'error'); } finally { setBusy(false); } };
  const save = () => run(() => api('/api/admin/settings', { method: 'PUT', json: { ...s, app_tz_offset_min: Number(s.app_tz_offset_min), sender_daily_cap: Number(s.sender_daily_cap), upload_max_emails: Number(s.upload_max_emails), upload_max_mb: Number(s.upload_max_mb) } }), 'Settings saved');
  const post = (json, ok) => run(() => api('/api/admin/settings', { method: 'POST', json }), ok);
  const cron = `curl -s "${data.cron_url}" > /dev/null`;
  return (
    <div className="space-y-6">
      <PageHeader title="Settings" subtitle="Stored in the database — redeploys never reset them." />
      <Card className="p-4 sm:p-6">
        <h2 className="mb-3 text-[16px] font-bold tracking-tight sm:text-[18px]">System load</h2>
        <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
          {[['Sends running', data.load.running], ['Emails waiting', data.load.queued], ['Sent last hour', data.load.sent_last_hour], ['Open Gmail links', data.load.smtp_open]].map(([k, v]) => (
            <div key={k} className="soft rounded-xl px-3 py-2.5"><div className="text-[20px] font-bold">{Number(v).toLocaleString()}</div><div className="muted text-[12px]">{k}</div></div>
          ))}
        </div>
        <p className="muted mt-3 text-xs">Last sender pass: {data.load.last_tick_ms != null ? `${data.load.last_tick_ms} ms for ${data.load.last_batch} sends` : 'not run yet'} · up to {data.load.concurrency} sends at once, paced by each user's delay. Refresh to update.</p>
      </Card>

      <Card className="space-y-5 p-4 sm:p-6">
        <h2 className="text-[16px] font-bold tracking-tight sm:text-[18px]">General</h2>
        <Field label="Emails per Gmail account per day" hint="Default 100: one Gmail = 100/day, two = 200/day. Per-user limits still apply on top."><Input type="number" inputMode="numeric" value={s.sender_daily_cap} onChange={(e) => setS({ ...s, sender_daily_cap: e.target.value })} /></Field>
        <div className="grid grid-cols-2 gap-4">
          <Field label="Max emails per upload" hint="One file, up to 20,000."><Input type="number" inputMode="numeric" value={s.upload_max_emails} onChange={(e) => setS({ ...s, upload_max_emails: e.target.value })} /></Field>
          <Field label="Max file size (MB)" hint="Up to 3 MB."><Input type="number" inputMode="decimal" step="0.5" value={s.upload_max_mb} onChange={(e) => setS({ ...s, upload_max_mb: e.target.value })} /></Field>
        </div>
        <Field label="Timezone offset from UTC (minutes)" hint="India = 330. Used for “today”, “this month” and sending hours."><Input type="number" inputMode="numeric" value={s.app_tz_offset_min} onChange={(e) => setS({ ...s, app_tz_offset_min: e.target.value })} disabled={data.locked.app_tz_offset_min} /></Field>
        <div className="divide-y hair">
          <Switch checked={s.worker_enabled} disabled={data.locked.worker_enabled} onChange={(v) => setS({ ...s, worker_enabled: v })} label="Background sender enabled" />
          <Switch checked={s.signup_open} onChange={(v) => setS({ ...s, signup_open: v })} label="Allow new sign-ups" />
        </div>
        <Btn onClick={save} disabled={busy}>Save settings</Btn>
      </Card>
      <Card className="space-y-4 p-4 sm:p-6">
        <h2 className="text-[16px] font-bold tracking-tight sm:text-[18px]">Cron backup</h2>
        <p className="muted text-sm">Add in hPanel → Cron Jobs, every minute. Keeps sending alive if the server restarts.</p>
        <textarea readOnly className="input font-mono text-xs" rows={3} value={cron} onFocus={(e) => e.target.select()} />
        <div className="flex flex-wrap gap-2">
          <Btn variant="ghost" size="sm" icon="content_copy" onClick={() => navigator.clipboard?.writeText(cron).then(() => toast('Copied'))}>Copy</Btn>
          <Btn variant="ghost" size="sm" disabled={busy || data.cron_locked} onClick={() => confirm('The old URL stops working. Continue?') && post({ action: 'regen_cron' }, 'New cron secret created')}>Regenerate secret</Btn>
        </div>
      </Card>
      <Card className="space-y-4 p-4 sm:p-6">
        <div className="flex items-center justify-between gap-2"><h2 className="text-[16px] font-bold tracking-tight sm:text-[18px]">Database</h2><Chip>{data.db.source === 'env' ? 'environment' : data.db.source}</Chip></div>
        <div className="soft rounded-xl px-4 py-3 text-sm break-all"><b>{data.db.database}</b><div className="muted text-xs">{data.db.user}@{data.db.host}:{data.db.port}</div></div>
        <div className="flex flex-wrap gap-2">
          <Btn variant="ghost" size="sm" disabled={busy} onClick={() => post({ action: 'repair_schema' }, 'Tables verified / created')}>Verify &amp; repair tables</Btn>
          {data.db.source === 'file' && <Btn variant="ghost" size="sm" onClick={() => setDb({ host: data.db.host, port: data.db.port, user: data.db.user, password: '', database: data.db.database })}>Change connection</Btn>}
        </div>
        {db && (
          <div className="space-y-3 border-t hair pt-4">
            <Alert tone="amber">Switching database signs everyone out; the new one gets the default superadmin.</Alert>
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">{['host', 'port', 'database', 'user', 'password'].map((k) => <Field key={k} label={k}><Input type={k === 'password' ? 'password' : 'text'} value={db[k]} onChange={(e) => setDb({ ...db, [k]: e.target.value })} autoComplete="off" /></Field>)}</div>
            <div className="flex gap-2"><Btn disabled={busy} onClick={async () => { const r = await post({ action: 'change_db', db }, 'Connection saved'); if (r?.relogin) window.location.href = '/login'; }}>Test &amp; save</Btn><Btn variant="ghost" onClick={() => setDb(null)}>Cancel</Btn></div>
          </div>
        )}
      </Card>
    </div>
  );
}
