'use client';
import * as React from 'react';
import { Alert, Btn, Card, Check, Chip, Field, Input, Loading, PageHeader, Select, Textarea, useToast } from '@/components/ui';
import ResumeCard from '@/components/ResumeCard';
import { api, useFetch } from '@/lib/client';

const NEW = { name: '', subject: '', body: 'Hi,\n\n', min_delay_sec: 5, max_delay_sec: 15, window_start: 0, window_end: 24, attach_resume: true, skip_personal: true, dry_run: false, stop_after_failures: 5 };
const norm = (t) => ({ ...t, followup1_body: t.followup1_body || '', followup2_body: t.followup2_body || '', attach_resume: !!t.attach_resume, skip_personal: !!t.skip_personal, dry_run: !!t.dry_run });

export default function Template() {
  const { data, error, reload } = useFetch('/api/templates');
  const block = useFetch('/api/blocklist');
  const toast = useToast();
  const [sel, setSel] = React.useState(null);
  const [f, setF] = React.useState(null);
  const [blocked, setBlocked] = React.useState('');
  const [busy, setBusy] = React.useState(false);
  const [adv, setAdv] = React.useState(false);

  React.useEffect(() => {
    if (!data || sel === 'new') return;
    const cur = data.templates.find((t) => t.id === sel) || data.templates.find((t) => t.is_active) || data.templates[0];
    if (cur && (!f || f.id !== cur.id)) { setSel(cur.id); setF(norm(cur)); }
  }, [data]); // eslint-disable-line
  if (!data || !f) return error ? <Alert tone="red">{error}</Alert> : <Loading />;

  const set = (k) => (v) => setF({ ...f, [k]: v });
  const inp = (k) => (e) => setF({ ...f, [k]: e.target.value });
  const choose = (v) => { if (v === 'new') { setSel('new'); setF({ ...NEW }); return; } const t = data.templates.find((x) => x.id === Number(v)); setSel(t.id); setF(norm(t)); };
  const run = async (fn, ok) => { setBusy(true); try { const r = await fn(); toast(ok); await reload(); return r; } catch (e) { toast(e.message, 'error'); } finally { setBusy(false); } };
  const save = async () => {
    const body = { ...f, min_delay_sec: +f.min_delay_sec, max_delay_sec: +f.max_delay_sec, window_start: +f.window_start, window_end: +f.window_end, stop_after_failures: +f.stop_after_failures };
    const r = await run(() => (f.id ? api(`/api/templates/${f.id}`, { method: 'PUT', json: body }) : api('/api/templates', { method: 'POST', json: body })), 'Template saved');
    if (r?.id) { setSel(r.id); setF({ ...f, id: r.id }); }
  };
  const addBlocked = async () => { try { await api('/api/blocklist', { method: 'POST', json: { values: blocked } }); setBlocked(''); block.reload(); toast('Added'); } catch (e) { toast(e.message, 'error'); } };

  return (
    <div className="space-y-6">
      <PageHeader title="Messages" subtitle="Write your email once, add your resume, and reuse it." />

      <Card className="p-4 sm:p-6">
        <div className="flex flex-col gap-3 sm:flex-row sm:items-end">
          <Field label="Choose message" className="sm:max-w-sm sm:flex-1">
            <Select value={sel} onChange={(e) => choose(e.target.value)}>
              {data.templates.map((t) => <option key={t.id} value={t.id}>{t.name}{t.is_active ? '  ✓ in use' : ''}</option>)}
              <option value="new">+ Write a new message</option>
            </Select>
          </Field>
          <div className="flex flex-wrap items-center gap-2">
            {f.id && f.is_active && <Chip tone="green">In use</Chip>}
            {f.id && !f.is_active && <Btn size="sm" onClick={() => run(() => api(`/api/templates/${f.id}/activate`, { method: 'POST' }), 'Now sending with this message')}>Use this message</Btn>}
            {f.id && data.templates.length > 1 && <Btn size="sm" variant="ghost" className="!text-red-600" onClick={() => confirm('Delete this template and its resume?') && run(async () => { await api(`/api/templates/${f.id}`, { method: 'DELETE' }); setSel(null); setF(null); }, 'Deleted')}>Delete</Btn>}
          </div>
        </div>
      </Card>

      <Card className="space-y-5 p-4 sm:p-6">
        <h2 className="text-[16px] font-bold tracking-tight sm:text-[18px]">Your email</h2>
        <Field label="Name (only you see this)"><Input value={f.name} onChange={inp('name')} /></Field>
        <Field label="Email subject"><Input value={f.subject} onChange={inp('subject')} /></Field>
        <Field label="Email text" hint="Tip: start with “Hi,” and we add the person’s name for you."><Textarea rows={11} value={f.body} onChange={inp('body')} /></Field>
      </Card>

      {f.id ? <ResumeCard key={f.id} templateId={f.id} name={f.name} /> : <Alert tone="blue">Save your message first, then you can add a resume.</Alert>}

      <Btn className="w-full sm:w-auto" onClick={save} disabled={busy || !f.name || !f.subject || !f.body}>Save</Btn>

      <button onClick={() => setAdv(!adv)} className="card flex w-full items-center justify-between px-4 py-3.5 text-left text-[15px] font-semibold">
        More options <span className="muted flex items-center text-[13px] font-medium">{adv ? 'Hide' : 'Delays, hours, blocked emails'}<span className="ms ml-1">{adv ? 'expand_less' : 'expand_more'}</span></span>
      </button>
      {adv && (<>
      <Card className="space-y-5 p-4 sm:p-6">
        <h2 className="text-[16px] font-bold tracking-tight sm:text-[18px]">Sending options</h2>
        <div className="grid grid-cols-2 gap-4">
          <Field label="Min delay (sec)"><Input type="number" inputMode="numeric" value={f.min_delay_sec} onChange={inp('min_delay_sec')} /></Field>
          <Field label="Max delay (sec)"><Input type="number" inputMode="numeric" value={f.max_delay_sec} onChange={inp('max_delay_sec')} /></Field>
          <Field label="Send from hour"><Input type="number" inputMode="numeric" min="0" max="23" value={f.window_start} onChange={inp('window_start')} /></Field>
          <Field label="Until hour"><Input type="number" inputMode="numeric" min="1" max="24" value={f.window_end} onChange={inp('window_end')} /></Field>
          <Field label="Stop after failures in a row" className="col-span-2 sm:col-span-1"><Input type="number" inputMode="numeric" value={f.stop_after_failures} onChange={inp('stop_after_failures')} /></Field>
        </div>
        <div className="divide-y hair">
          <Check checked={f.attach_resume} onChange={set('attach_resume')} label="Attach this template's resume to every email" />
          <Check checked={f.skip_personal} onChange={set('skip_personal')} label="Skip personal emails (gmail, yahoo, outlook…)" />
          <Check checked={f.dry_run} onChange={set('dry_run')} label="Dry run — do everything except actually send" />
        </div>
        <Alert tone="gray">Daily limit: <b>100 emails per Gmail account</b> — 1 account = 100/day, 2 accounts = 200/day.</Alert>
              </Card>

      <Card className="p-4 sm:p-6">
        <h2 className="text-[16px] font-bold tracking-tight sm:text-[18px]">Blocked emails &amp; domains</h2>
        <p className="muted mb-4 mt-1 text-sm">We never send to these.</p>
        <Textarea rows={2} placeholder="competitor.com, someone@example.com" value={blocked} onChange={(e) => setBlocked(e.target.value)} />
        <Btn variant="ghost" size="sm" className="mt-2" onClick={addBlocked} disabled={!blocked.trim()}>Add to list</Btn>
        <div className="mt-4 flex max-h-40 flex-wrap gap-2 overflow-auto">
          {block.data?.items.map((b) => <button key={b.id} className="soft inline-flex items-center gap-1.5 rounded-full px-3 py-1 text-xs font-semibold" onClick={async () => { await api(`/api/blocklist?id=${b.id}`, { method: 'DELETE' }); block.reload(); }}>{b.value} <span className="muted">✕</span></button>)}
        </div>
      </Card>
      </>)}
    </div>
  );
}
