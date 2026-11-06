'use client';
import * as React from 'react';
import Link from 'next/link';
import FileDropzone from './FileDropzone';
import { Alert, Btn, Card, Icon, Progress, useToast } from './ui';
import { api } from '@/lib/client';

function Step({ n, title, children, done }) {
  return (
    <div className="flex gap-3">
      <div className={`mt-0.5 grid h-6 w-6 shrink-0 place-items-center rounded-full text-[12px] font-bold ${done ? 'bg-emerald-500 text-white' : 'bg-accent/15 text-accent-dark dark:text-accent-light'}`}>{done ? <Icon n="check" className="!text-[15px]" /> : n}</div>
      <div className="min-w-0 flex-1">
        <div className="mb-2 text-[15px] font-semibold">{title}</div>
        {children}
      </div>
    </div>
  );
}

export default function QuickSend({ q }) {
  const toast = useToast();
  const [busy, setBusy] = React.useState(false);
  const d = q.data;
  const st = d?.staged;
  const sch = d?.scheduler;
  const running = sch?.state === 'RUNNING';
  const run = async (fn, ok) => { setBusy(true); try { const r = await fn(); if (ok) toast(typeof ok === 'function' ? ok(r) : ok); q.reload(); } catch (e) { toast(e.message, 'error'); } setBusy(false); };
  const post = (json) => api('/api/quick', { method: 'POST', json });
  const onFile = async (file) => {
    const lim = d?.limits || { max_mb: 2, max_emails: 5000 };
    if (!/\.(txt|csv)$/i.test(file.name) && !/text\//.test(file.type)) return toast('Please choose a .txt or .csv file', 'error');
    if (file.size > lim.max_mb * 1024 * 1024) return toast(`This file is too big. The limit is ${lim.max_mb} MB.`, 'error');
    const text = await file.text();
    run(() => post({ action: 'stage', text }), (r) => `${r.counts.ready} emails ready to send`);
  };
  const c = st?.counts;
  const skipped = c ? (c.duplicate || 0) + (c.blocked || 0) + (c.personal || 0) + (c.invalid || 0) : 0;
  const pr = sch?.progress;

  // A send is already in progress → show only its progress
  if (running || (sch?.state === 'PAUSED' || sch?.state === 'ERROR')) {
    return (
      <Card className="p-4 sm:p-6">
        <div className="mb-3 flex items-center justify-between gap-3">
          <h2 className="text-[17px] font-bold">{running ? 'Sending your emails' : 'Sending is paused'}</h2>
          <span className={`chip ${running ? 'bg-emerald-500/15 text-emerald-600 dark:text-emerald-400' : 'bg-amber-500/15 text-amber-600 dark:text-amber-400'}`}>{running && <span className="h-1.5 w-1.5 animate-pulse rounded-full bg-emerald-500" />}{running ? 'Sending' : 'Paused'}</span>
        </div>
        {pr && <>
          <Progress value={pr.total ? (pr.sent / pr.total) * 100 : 0} className="!h-2.5" />
          <div className="mt-2 flex justify-between text-[13px]"><span className="font-semibold">{pr.sent} sent</span><span className="muted">{pr.total - pr.sent} to go</span></div>
        </>}
        {sch.reason && <Alert tone={sch.state === 'ERROR' ? 'red' : 'blue'} className="mt-3">{sch.reason}</Alert>}
        <p className="muted mt-3 text-[13px]">You can close this page — sending continues on its own.</p>
        <div className="mt-4 flex gap-2.5">
          {running
            ? <Btn variant="ghost" icon="pause" className="flex-1" disabled={busy} onClick={() => run(() => post({ action: 'stop' }), 'Paused')}>Pause</Btn>
            : <Btn icon="play_arrow" className="flex-1" disabled={busy} onClick={() => run(() => post({ action: 'start' }), 'Sending again')}>Continue sending</Btn>}
          <Btn variant="ghost" href="/activity" icon="list">See emails</Btn>
        </div>
        {!!st && <p className="muted mt-3 text-[12.5px]">A new file is waiting ({st.ready} emails). It will be sent after you press Continue.</p>}
      </Card>
    );
  }

  return (
    <Card className="p-4 sm:p-6">
      <h2 className="mb-4 text-[17px] font-bold">Send emails in 3 easy steps</h2>
      {d?.demo && <Alert tone="amber" className="mb-4">Demo mode — everything works, but no real emails are sent.</Alert>}
      <div className="space-y-5">
        <Step n="1" title="Choose your message" done={!!d?.template}>
          {d?.template && (<>
            <div className="soft relative overflow-hidden rounded-2xl">
              <div className="flex items-center gap-3 px-3.5 py-3">
                <span className="grid h-8 w-8 shrink-0 place-items-center rounded-[9px] bg-accent text-white"><Icon n="description" className="!text-[18px]" /></span>
                <div className="min-w-0 flex-1"><div className="truncate text-[15px] font-semibold leading-tight">{d.template.name}</div><div className="muted truncate text-[12px]">{d.resume ? `Resume: ${d.resume}` : 'No resume added'}</div></div>
                {d.templates.length > 1 && <span className="muted flex items-center text-[13px]">Change<Icon n="unfold_more" className="!text-[18px]" /></span>}
              </div>
              <select aria-label="Choose message" value={d.template.id} disabled={busy}
                className="absolute inset-0 h-full w-full cursor-pointer opacity-0"
                onChange={(e) => run(() => api(`/api/templates/${e.target.value}/activate`, { method: 'POST' }), 'Message changed')}>
                {d.templates.map((t) => <option key={t.id} value={t.id}>{t.name}{t.has_resume ? '' : ' (no resume)'}</option>)}
              </select>
            </div>
            <Link href="/templates" className="mt-1.5 inline-block text-[13px] font-semibold text-accent-dark dark:text-accent-light">Edit message or resume</Link>
          </>)}
        </Step>

        <Step n="2" title="Add your emails" done={!!st}>
          {!st ? <FileDropzone onFile={onFile} busy={busy} hint={`.txt or .csv · up to ${d?.limits?.max_emails?.toLocaleString() || '5,000'} emails · max ${d?.limits?.max_mb || 2} MB`} /> : (
            <div className="soft rounded-2xl p-3.5">
              <div className="text-[15px]"><b className="text-emerald-600 dark:text-emerald-400">{st.ready} emails</b> are ready to send.</div>
              {skipped > 0 && <div className="muted mt-0.5 text-[13px]">{skipped} skipped (already sent, blocked or not valid).</div>}
              <div className="mt-2 flex gap-4 text-[13px] font-semibold">
                <Link href="/preview" className="text-accent-dark dark:text-accent-light">See the list</Link>
                <button className="text-red-500" onClick={() => run(() => post({ action: 'clear' }), 'File removed')}>Remove file</button>
              </div>
            </div>
          )}
        </Step>

        <Step n="3" title="Press send">
          <Btn className="w-full" icon="send" disabled={busy || !st || !d?.senders} onClick={() => run(() => post({ action: 'start' }), 'Sending started')}>{st ? `Send ${st.ready} emails` : 'Send now'}</Btn>
          {d && !d.senders && <Link href="/senders" className="mt-2 flex items-center gap-1.5 text-[13px] font-semibold text-amber-600 dark:text-amber-400"><Icon n="warning" className="!text-[16px]" /> Add your Gmail first <Icon n="chevron_right" className="!text-[16px]" /></Link>}
        </Step>
      </div>
    </Card>
  );
}
