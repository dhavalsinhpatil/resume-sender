import Link from 'next/link';
import { redirect } from 'next/navigation';
import { getSession } from '@/lib/auth';
import { ensureReady } from '@/lib/db';
import { NotConfigured } from '@/lib/config';
import { Icon } from '@/components/ui';

export const dynamic = 'force-dynamic';

const FEATURES = [
  { icon: 'upload_file', title: 'Drop a file. Send.', text: 'Upload a CSV or TXT. We find every address, remove duplicates and blocked contacts, and show you the numbers before anything goes out.' },
  { icon: 'schedule_send', title: 'Paced like a person', text: 'Random delays, sending hours and a daily limit per Gmail account keep your inbox healthy and your reputation intact.' },
  { icon: 'lock', title: 'Private by design', text: 'Every account is separate. Your lists, templates, resume and history are visible only to you.' },
];
const STEPS = [['Upload', 'Drop your recruiter list.'], ['Check', 'Review new, duplicate and blocked.'], ['Send', 'One tap. It runs in the background.']];

export default async function Home() {
  let user = null;
  try { await ensureReady(); user = await getSession(); } catch (e) { if (e instanceof NotConfigured) redirect('/setup'); }
  if (user) redirect(user.role === 'superadmin' ? '/admin' : '/dashboard');

  return (
    <div className="min-h-dvh">
      <header className="mx-auto flex max-w-6xl items-center justify-between px-5 py-5 sm:px-8">
        <Link href="/" className="flex items-center gap-3">
          <span className="grid h-10 w-10 place-items-center rounded-xl bg-gradient-to-br from-accent-light to-accent text-sm font-bold text-white shadow-lg shadow-accent/30">JO</span>
          <span className="leading-tight"><span className="block whitespace-nowrap text-[16px] font-bold tracking-tight sm:text-[18px]">Job Outreach</span><span className="muted hidden text-[11px] uppercase tracking-[0.14em] sm:block">Email Scheduler</span></span>
        </Link>
        <nav className="flex items-center gap-2">
          <Link href="/login" className="btn-ghost btn-sm !px-3.5">Sign in</Link>
          <Link href="/signup" className="btn-primary btn-sm !px-3.5">Sign up</Link>
        </nav>
      </header>

      <section className="mx-auto max-w-4xl px-5 pb-16 pt-12 text-center sm:px-8 sm:pb-24 sm:pt-20">
        <span className="chip soft muted mb-6 !px-4 !py-1.5">By invitation · Approved accounts only</span>
        <h1 className="font-display text-[32px] leading-[1.1] sm:text-[60px]">
          Reach every recruiter.<br /><span className="text-accent">Quietly, at scale.</span>
        </h1>
        <p className="muted mx-auto mt-6 max-w-2xl text-[15px] leading-relaxed sm:text-lg">
          Upload your list, choose your template, and let the scheduler send — paced, personalised and protected by daily limits. Close the tab; it keeps going.
        </p>
        <div className="mx-auto mt-9 flex max-w-sm flex-col gap-3 sm:max-w-none sm:flex-row sm:justify-center">
          <Link href="/login" className="btn-primary !px-8 !py-3.5 text-base">Sign in</Link>
          <Link href="/signup" className="btn-ghost !px-8 !py-3.5 text-base">Create an account</Link>
        </div>
        <p className="muted mt-4 text-xs">New accounts are reviewed and approved by an administrator.</p>
      </section>

      <section className="mx-auto max-w-6xl px-5 pb-16 sm:px-8 sm:pb-24">
        <div className="grid grid-cols-1 gap-4 md:grid-cols-3">
          {FEATURES.map((f) => (
            <div key={f.title} className="card p-6 sm:p-7">
              <span className="grid h-11 w-11 place-items-center rounded-xl bg-accent/15 text-accent-dark dark:text-accent-light"><Icon n={f.icon} className="!text-[22px]" /></span>
              <h3 className="font-display mt-5 text-xl font-semibold">{f.title}</h3>
              <p className="muted mt-2 text-sm leading-relaxed">{f.text}</p>
            </div>
          ))}
        </div>
      </section>

      <section className="mx-auto max-w-4xl px-5 pb-20 sm:px-8 sm:pb-28">
        <h2 className="font-display text-center text-3xl font-semibold sm:text-4xl">Three steps. That is all.</h2>
        <div className="mt-10 grid gap-6 sm:grid-cols-3">
          {STEPS.map(([t, d], i) => (
            <div key={t} className="text-center">
              <div className="font-display text-5xl font-semibold text-accent/70">0{i + 1}</div>
              <div className="mt-2 font-bold">{t}</div>
              <div className="muted mt-1 text-sm">{d}</div>
            </div>
          ))}
        </div>
        <div className="mt-12 flex flex-col items-center gap-3 sm:flex-row sm:justify-center">
          <Link href="/login" className="btn-primary !px-8">Sign in</Link>
          <Link href="/signup" className="btn-ghost !px-8">Create an account</Link>
        </div>
      </section>

      <footer className="border-t hair py-6 text-center text-xs muted">© {new Date().getFullYear()} Job Outreach · Email Scheduler</footer>
    </div>
  );
}
