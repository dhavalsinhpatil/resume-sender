'use client';
import { Icon } from './ui';

export default function AuthShell({ title, subtitle, children }) {
  return (
    <div className="grid min-h-dvh place-items-center px-4 py-8">
      <div className="w-full max-w-md animate-up">
        <a href="/" className="mb-6 flex items-center justify-center gap-3">
          <div className="grid h-11 w-11 place-items-center rounded-xl bg-gradient-to-br from-accent-light to-accent text-sm font-bold text-white shadow-lg shadow-accent/30">JO</div>
          <div className="leading-tight"><div className="text-[16px] font-bold tracking-tight sm:text-[18px]">Job Outreach</div><div className="muted text-xs">Email Scheduler</div></div>
        </a>
        <div className="card p-6 sm:p-8">
          <h1 className="text-[24px] font-bold tracking-tight sm:text-[28px] tracking-tight">{title}</h1>
          {subtitle && <p className="muted mt-1 text-sm">{subtitle}</p>}
          <div className="mt-6">{children}</div>
        </div>
      </div>
    </div>
  );
}
