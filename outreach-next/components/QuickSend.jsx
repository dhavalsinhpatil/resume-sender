'use client';
import * as React from 'react';
import Link from 'next/link';
import FileDropzone from './FileDropzone';
import { Alert, Btn, Card, Dialog, Icon, Progress, Skeleton, useToast } from './ui';
import { api } from '@/lib/client';

/** A boxed step: icon + "STEP n" + title, then its content. */
function StepBox({ n, icon, title, hint, done, children }) {
  return (
    <Card className="p-4">
      <div className="mb-3 flex items-center gap-3">
        <span className={`grid h-10 w-10 shrink-0 place-items-center rounded-[13px] text-white shadow-md ${done ? 'bg-gradient-to-br from-emerald-400 to-teal-500' : 'bg-gradient-to-br from-accent-light to-accent'}`}><Icon n={done ? 'check' : icon} className="!text-[21px]" /></span>
        <div className="min-w-0 flex-1">
          <div className="muted text-[10.5px] font-semibold uppercase tracking-[.1em]">Step {n}</div>
          <div className="truncate text-[16px] font-bold leading-tight">{title}</div>
        </div>
        {hint}
      </div>
      {children}
    </Card>
  );
}

export default function QuickSend({ q }) {
  const toast = useToast();
  const [busy, setBusy] = React.useState(false);
  const [askCancel, setAskCancel] = React.useState(false);
  const d = q.data;
  const st = d?.staged;
  const sch = d?.scheduler;
  const running = sch?.state === 'RUNNING';
  const run = async (fn, ok) => { setBusy(true); try { const r = await fn(); if (ok) toast(typeof ok === 'function' ? ok(r) : ok); q.reload(); } catch (e) { toast(e.message, 'error'); } setBusy(false); };
  const post = (json) => api('/api/quick', { method: 'POST', json });
  const onFile = async (file) => {
    if (!file) return;
    const lim = d?.limits || { max_mb: 2, max_emails: 5000 };
    if (!/\.(txt|csv)$/i.test(file.name) && !/text\//.test(file.type)) return toast('Please choose a .txt or .csv file', 'error');
    if (file.size > lim.max_mb * 1024 * 1024) return toast(`This file is too big. The limit is ${lim.max_mb} MB.`, 'error');
    const text = await file.text();
    run(() => post({ action: 'stage', text }), (r) => `${r.counts.ready} emails ready to send`);
  };
  const c = st?.counts;
  const skipped = c ? (c.duplicate || 0) + (c.blocked || 0) + (c.personal || 0) + (c.invalid || 0) : 0;
  const pr = sch?.progress;
  const lim = d?.limits || { max_emails: 5000, max_mb: 2 };

  if (!d) return <div className="space-y-3"><Skeleton className="h-[120px] !rounded-[22px]" /><Skeleton className="h-[230px] !rounded-[22px]" /><Skeleton className="h-[54px] !rounded-full" /></div>;

  // already sending / paused: just show progress
  if (running || sch?.state === 'PAUSED' || sch?.state === 'ERROR') {
    const pct = pr?.total ? Math.round((pr.sent / pr.total) * 100) : 0;
    return (
      <Card className="p-5">
        <div className="mb-3 flex items-center justify-between gap-3">
          <div><div className="text-[18px] font-bold">{running ? 'Sending your emails' : 'Sending is paused'}</div><div className="muted text-[13px]">{running ? 'You can close this page — it keeps going.' : 'Press continue when you are ready.'}</div></div>
          <span className={`chip ${running ? 'bg-emerald-500/15 text-emerald-600 dark:text-emerald-400' : 'bg-amber-500/15 text-amber-600 dark:text-amber-400'}`}>{running && <span className="h-1.5 w-1.5 animate-pulse rounded-full bg-emerald-500" />}{running ? 'Live' : 'Paused'}</span>
        </div>
        {pr && <>
          <div className="mb-2 flex items-end justify-between"><span className="text-[36px] font-bold leading-none tracking-tight">{pct}%</span><span className="muted pb-1 text-[13px]"><b className="text-[color:var(--text)]">{pr.sent}</b> sent · {pr.total - pr.sent} to go</span></div>
          <Progress value={pct} className="!h-3" />
        </>}
        {sch.reason && <Alert tone={sch.state === 'ERROR' ? 'red' : 'blue'} className="mt-4">{sch.reason}</Alert>}
        <div className="mt-5 flex gap-2.5">
          {running
            ? <Btn variant="ghost" icon="pause" className="flex-1" disabled={busy} onClick={() => run(() => post({ action: 'stop' }), 'Paused')}>Pause</Btn>
            : <Btn icon="play_arrow" className="flex-1" disabled={busy} onClick={() => run(() => post({ action: 'start' }), 'Sending again')}>Continue</Btn>}
          <Btn variant="ghost" href="/activity" icon="list">See emails</Btn>
        </div>
        <button className="mt-3 w-full rounded-xl py-2.5 text-[14px] font-semibold text-red-500 active:soft" onClick={() => setAskCancel(true)}>Cancel this send</button>
        <Dialog open={askCancel} onClose={() => setAskCancel(false)} title="Cancel this send?"
          footer={<><Btn variant="ghost" onClick={() => setAskCancel(false)}>Keep sending</Btn><Btn variant="danger" disabled={busy} onClick={() => { setAskCancel(false); run(() => post({ action: 'cancel' }), (r) => `Cancelled — ${r.cancelled} emails will not be sent`); }}>Yes, cancel</Btn></>}>
          <p className="muted text-sm leading-relaxed">Emails that are still waiting will <b className="text-[color:var(--text)]">not</b> be sent. Emails already sent stay in your Sent list. You can start a new send any time.</p>
        </Dialog>
        {!!st && <p className="muted mt-3 text-[12.5px]">A new file ({st.ready} emails) is waiting and will send after you press Continue.</p>}
      </Card>
    );
  }

  return (
    <div>
      <div className="mb-3 flex items-center justify-between gap-2 px-1">
        <h2 className="text-[18px] font-bold tracking-tight">Send emails</h2>
        {d.demo && <span className="chip bg-amber-500/15 !normal-case text-amber-600 dark:text-amber-400">Demo · nothing is really sent</span>}
      </div>

      <div className="space-y-3">
        {/* STEP 1 — choose message */}
        <StepBox n="1" icon="description" title="Select your message" done={!!d.template}>
          <div className="soft relative overflow-hidden rounded-[16px]">
            <div className="flex items-center gap-3 px-4 py-3">
              <div className="min-w-0 flex-1"><div className="truncate text-[15.5px] font-semibold">{d.template?.name}</div><div className="muted truncate text-[12.5px]">{d.resume ? `Resume: ${d.resume}` : 'No resume added'}</div></div>
              <span className="muted flex items-center gap-0.5 text-[13px] font-medium">{d.templates.length > 1 ? 'Change' : ''}<Icon n="unfold_more" className="!text-[20px]" /></span>
            </div>
            <select aria-label="Select message" value={d.template?.id} disabled={busy} className="absolute inset-0 h-full w-full cursor-pointer opacity-0"
              onChange={(e) => run(() => api(`/api/templates/${e.target.value}/activate`, { method: 'POST' }), 'Message changed')}>
              {d.templates.map((t) => <option key={t.id} value={t.id}>{t.name}{t.has_resume ? '' : ' (no resume)'}</option>)}
            </select>
          </div>
          <Link href="/templates" className="mt-2.5 inline-block text-[13px] font-semibold text-accent-dark dark:text-accent-light">Edit message or resume →</Link>
        </StepBox>

        {/* STEP 2 — upload file */}
        <StepBox n="2" icon="upload_file" title="Upload your emails file" done={!!st}>
          {!st ? (
            <>
              <FileDropzone onFile={onFile} busy={busy} hint={`.txt or .csv · up to ${lim.max_emails.toLocaleString()} emails · max ${lim.max_mb} MB`} />
              {d.demo && <a href="/api/demo/sample" className="mt-3 inline-flex items-center gap-1.5 text-[13px] font-semibold text-accent-dark dark:text-accent-light"><Icon n="download" className="!text-[16px]" /> No file? Download a sample</a>}
            </>
          ) : (
            <div className="soft rounded-[16px] p-4">
              <div className="flex items-center justify-between gap-3">
                <div><div className="text-[17px] font-bold"><span className="text-emerald-600 dark:text-emerald-400">{st.ready}</span> emails ready</div>{skipped > 0 && <div className="muted text-[12.5px]">{skipped} skipped (already sent, blocked or not valid)</div>}</div>
                <button className="grid h-9 w-9 place-items-center rounded-full text-red-500 active:soft" aria-label="Remove file" onClick={() => run(() => post({ action: 'clear' }), 'File removed')}><Icon n="delete" /></button>
              </div>
              <Link href="/preview" className="mt-2 inline-block text-[13px] font-semibold text-accent-dark dark:text-accent-light">See the list →</Link>
            </div>
          )}
        </StepBox>

        {/* STEP 3 — send */}
        <StepBox n="3" icon="send" title="Send">
          <Btn className="btn-lg w-full" icon="send" disabled={busy || !st || !d.senders} onClick={() => run(() => post({ action: 'start' }), 'Sending started')}>{st ? `Send ${st.ready} emails` : 'Send emails'}</Btn>
          {!st && <p className="muted mt-2.5 text-center text-[12.5px]">Upload your file in step 2 to enable sending.</p>}
          {!d.senders && <Link href="/senders" className="mt-2.5 flex items-center justify-center gap-1.5 rounded-xl bg-amber-500/12 px-3 py-2.5 text-[13px] font-semibold text-amber-600 dark:text-amber-400"><Icon n="warning" className="!text-[16px]" /> Add your Gmail first <Icon n="chevron_right" className="!text-[16px]" /></Link>}
        </StepBox>
      </div>
    </div>
  );
}
