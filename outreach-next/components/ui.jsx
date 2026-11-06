'use client';
import * as React from 'react';
import Link from 'next/link';
import { createPortal } from 'react-dom';

export const cn = (...a) => a.filter(Boolean).join(' ');
export const Icon = ({ n, className }) => <span className={cn('ms', className)} aria-hidden="true">{n}</span>;

export function Btn({ variant = 'primary', size, href, className, children, icon, ...p }) {
  const cls = cn(`btn-${variant}`, size === 'sm' && 'btn-sm', className);
  const inner = <>{icon && <Icon n={icon} />}{children}</>;
  if (href) {
    const ext = href.startsWith('/api/');
    return ext ? <a href={href} className={cls} {...p}>{inner}</a> : <Link href={href} className={cls} {...p}>{inner}</Link>;
  }
  return <button type="button" className={cls} {...p}>{inner}</button>;
}

export const Card = ({ className, children, ...p }) => <div className={cn('card', className)} {...p}>{children}</div>;

export function Field({ label, hint, children, className }) {
  return (
    <label className={cn('block', className)}>
      {label && <span className="label">{label}</span>}
      {children}
      {hint && <span className="muted mt-1 block text-xs">{hint}</span>}
    </label>
  );
}
export const Input = React.forwardRef(function Input({ className, ...p }, ref) { return <input ref={ref} className={cn('input', className)} {...p} />; });
export const Textarea = ({ className, ...p }) => <textarea className={cn('input leading-relaxed', className)} {...p} />;
export const Select = ({ className, children, ...p }) => <select className={cn('input', className)} {...p}>{children}</select>;

const TONES = {
  green: 'bg-emerald-500/15 text-emerald-600 dark:text-emerald-400', amber: 'bg-amber-500/15 text-amber-600 dark:text-amber-400', red: 'bg-red-500/15 text-red-600 dark:text-red-400',
  blue: 'bg-sky-500/15 text-sky-600 dark:text-sky-400', violet: 'bg-accent/15 text-accent-dark dark:text-accent-light', gray: 'soft muted',
};
export const Chip = ({ tone = 'gray', children, className }) => <span className={cn('chip', TONES[tone], className)}>{children}</span>;
const ST = { running: 'green', completed: 'blue', paused: 'amber', stopped: 'gray', draft: 'gray', sent: 'green', failed: 'red', queued: 'gray', skipped: 'amber', pending: 'amber', approved: 'green', rejected: 'red', suspended: 'red', sending: 'blue' };
export const StatusChip = ({ status }) => <Chip tone={ST[status] || 'gray'}>{status}</Chip>;

export function Progress({ value = 0, tone = 'violet', className }) {
  const bg = { violet: 'bg-accent', green: 'bg-emerald-500', amber: 'bg-amber-500', red: 'bg-red-500' }[tone];
  return <div className={cn('h-2 overflow-hidden rounded-full soft', className)}><div className={cn('h-full rounded-full transition-all duration-500', bg)} style={{ width: `${Math.max(0, Math.min(100, value))}%` }} /></div>;
}

export function Switch({ checked, onChange, label, disabled }) {
  return (
    <label className={cn('flex cursor-pointer items-center justify-between gap-3 py-1', disabled && 'opacity-50')}>
      {label && <span className="text-sm font-medium">{label}</span>}
      <button type="button" role="switch" aria-checked={!!checked} disabled={disabled} onClick={() => onChange(!checked)} className={cn('relative h-7 w-12 shrink-0 rounded-full transition', checked ? 'bg-accent' : 'bg-slate-400/40')}>
        <span className={cn('absolute top-0.5 h-6 w-6 rounded-full bg-white shadow transition-all', checked ? 'left-[22px]' : 'left-0.5')} />
      </button>
    </label>
  );
}
export function Check({ checked, onChange, label }) {
  return (
    <label className="flex cursor-pointer items-start gap-3 py-1.5 text-sm">
      <input type="checkbox" checked={!!checked} onChange={(e) => onChange(e.target.checked)} className="mt-0.5 h-5 w-5 shrink-0 rounded-md accent-[#b8893a]" />
      <span>{label}</span>
    </label>
  );
}

export function Dialog({ open, onClose, title, children, footer }) {
  React.useEffect(() => {
    if (!open) return;
    const k = (e) => e.key === 'Escape' && onClose();
    window.addEventListener('keydown', k);
    document.body.style.overflow = 'hidden';
    return () => { window.removeEventListener('keydown', k); document.body.style.overflow = ''; };
  }, [open, onClose]);
  const [mounted, setMounted] = React.useState(false);
  React.useEffect(() => setMounted(true), []);
  if (!open || !mounted) return null;
  // rendered into <body>: a transformed/animated page container can never trap or clip it
  return createPortal(
    <div className="fixed inset-0 z-[70] flex items-end justify-center bg-black/55 backdrop-blur-sm animate-fade sm:items-center sm:p-4" onClick={onClose}>
      <div className="card safe-b flex max-h-[92dvh] w-full max-w-lg animate-sheet flex-col rounded-b-none rounded-t-[28px] sm:animate-up sm:rounded-[28px]" style={{ background: 'var(--bg)' }} onClick={(e) => e.stopPropagation()}>
        <div className="mx-auto mt-2.5 h-1.5 w-10 shrink-0 rounded-full bg-black/15 dark:bg-white/20 sm:hidden" />
        <div className="flex items-center justify-between gap-3 border-b hair px-5 py-3.5">
          <h3 className="text-[17px] font-bold tracking-tight">{title}</h3>
          <button onClick={onClose} className="btn-ghost !min-h-0 rounded-full !p-1.5" aria-label="Close"><Icon n="close" /></button>
        </div>
        <div className="overflow-y-auto px-5 py-4">{children}</div>
        {footer && <div className="flex flex-wrap justify-end gap-2 border-t hair px-5 py-3">{footer}</div>}
      </div>
    </div>,
    document.body
  );
}

export function Tabs({ value, onChange, items }) {
  return (
    <div className="scroll-hide -mx-4 mb-5 overflow-x-auto px-4 sm:mx-0 sm:px-0">
      <div className="soft inline-flex gap-1 rounded-full p-1">
        {items.map(([k, label]) => (
          <button key={k} onClick={() => onChange(k)} className={cn('shrink-0 rounded-full px-4 py-2 text-[13.5px] font-semibold transition', value === k ? 'shadow-sm' : 'muted')} style={value === k ? { background: 'var(--card)', color: 'var(--text)' } : undefined}>{label}</button>
        ))}
      </div>
    </div>
  );
}

const ToastCtx = React.createContext(() => {});
export const useToast = () => React.useContext(ToastCtx);
export function ToastProvider({ children }) {
  const [t, setT] = React.useState(null);
  const show = React.useCallback((message, tone = 'success') => { const k = Date.now(); setT({ message, tone: tone === 'error' ? 'red' : tone === 'info' ? 'blue' : 'green', k }); setTimeout(() => setT((c) => (c?.k === k ? null : c)), 4500); }, []);
  return (
    <ToastCtx.Provider value={show}>
      {children}
      {t && (
        <div className="pointer-events-none fixed inset-x-0 top-3 z-[90] flex justify-center px-4">
          <div className={cn('pointer-events-auto flex max-w-md animate-up items-start gap-2 rounded-xl px-4 py-3 text-sm font-semibold text-white shadow-2xl', t.tone === 'red' ? 'bg-red-500' : t.tone === 'blue' ? 'bg-sky-500' : 'bg-emerald-500')}>
            <Icon n={t.tone === 'red' ? 'error' : 'check_circle'} /> <span>{t.message}</span>
          </div>
        </div>
      )}
    </ToastCtx.Provider>
  );
}

export function PageHeader({ title, subtitle, actions }) {
  return (
    <div className="mb-4 flex flex-col gap-3 sm:mb-5 sm:flex-row sm:items-end sm:justify-between">
      <div className="min-w-0">
        <h1 className="font-display text-[22px] leading-[1.2] sm:text-[28px]">{title}</h1>
        {subtitle && <p className="muted mt-1 text-[13px] leading-snug sm:text-sm">{subtitle}</p>}
      </div>
      {actions && <div className="flex flex-wrap gap-2">{actions}</div>}
    </div>
  );
}

export function StatCard({ label, value, icon, tone = '#6C5CE7', chip, sub }) {
  return (
    <Card className="p-3.5 sm:p-4">
      <div className="flex items-start justify-between gap-2">
        <span className="eyebrow leading-tight">{label}</span>
        <span className="grid h-7 w-7 shrink-0 place-items-center rounded-lg sm:h-8 sm:w-8" style={{ background: `${tone}22`, color: tone }}><Icon n={icon} className="!text-[16px] sm:!text-[18px]" /></span>
      </div>
      {chip ? <div className="mt-2">{chip}</div> : <div className="mt-1.5 text-[22px] font-bold leading-none tracking-tight sm:mt-2 sm:text-[28px]" style={{ color: tone === '#6C5CE7' ? undefined : tone }}>{value}</div>}
      {sub && <div className="muted mt-1 text-xs">{sub}</div>}
    </Card>
  );
}

export function UsageBar({ label, used, limit }) {
  const pct = limit ? (used / limit) * 100 : 0;
  return (
    <div className="mb-3">
      <div className="mb-1 flex justify-between gap-2 text-sm"><span className="font-semibold">{label}</span><span className="muted">{Number(used).toLocaleString()} / {limit == null ? '∞' : Number(limit).toLocaleString()}</span></div>
      <Progress value={limit == null ? 0 : pct} tone={pct >= 100 ? 'red' : pct > 80 ? 'amber' : 'violet'} />
    </div>
  );
}

export function BarChart({ series, days = 14 }) {
  const map = new Map((series || []).map((s) => [new Date(s.d).toISOString().slice(0, 10), Number(s.n)]));
  const pts = [];
  for (let i = days - 1; i >= 0; i--) { const d = new Date(Date.now() - i * 864e5); const k = d.toISOString().slice(0, 10); pts.push({ k, label: days <= 7 ? d.toLocaleDateString([], { weekday: 'short' }) : d.getUTCDate(), n: map.get(k) || 0 }); }
  const max = Math.max(1, ...pts.map((p) => p.n));
  return (
    <div className="flex h-44 items-end gap-1.5 pt-4 sm:gap-2.5">
      {pts.map((p) => (
        <div key={p.k} title={`${p.k}: ${p.n}`} className="flex h-full flex-1 flex-col items-center justify-end">
          <span className="muted mb-1 text-[10px] font-semibold">{p.n || ''}</span>
          <div className={cn('w-full max-w-[34px] rounded-t-lg transition-all', p.n ? 'bg-accent' : 'soft')} style={{ height: `${Math.max(4, (p.n / max) * 100)}%` }} />
          <span className="muted mt-1 text-[10px]">{p.label}</span>
        </div>
      ))}
    </div>
  );
}

export const Empty = ({ children, icon = 'inbox' }) => (
  <div className="muted flex flex-col items-center gap-2 py-12 text-center text-sm"><Icon n={icon} className="!text-[36px] opacity-50" />{children}</div>
);
export const Loading = () => <div className="flex justify-center py-16"><span className="h-8 w-8 animate-spin rounded-full border-[3px] border-accent/30 border-t-accent" /></div>;
export const Alert = ({ tone = 'blue', children, action, className }) => (
  <div className={cn('flex items-start gap-3 rounded-2xl px-4 py-3 text-sm', TONES[tone], className)}>
    <div className="min-w-0 flex-1 font-medium">{children}</div>{action}
  </div>
);

export function Pager({ page, total, per = 25, onChange }) {
  const pages = Math.max(1, Math.ceil(total / per));
  if (pages <= 1) return null;
  return (
    <div className="mt-4 flex items-center justify-center gap-3">
      <button className="btn-ghost btn-sm" disabled={page <= 1} onClick={() => onChange(page - 1)}><Icon n="chevron_left" /></button>
      <span className="muted text-sm font-semibold">{page} / {pages}</span>
      <button className="btn-ghost btn-sm" disabled={page >= pages} onClick={() => onChange(page + 1)}><Icon n="chevron_right" /></button>
    </div>
  );
}

const AV = ['from-violet-400 to-indigo-500', 'from-sky-400 to-blue-500', 'from-emerald-400 to-teal-500', 'from-amber-400 to-orange-500', 'from-pink-400 to-rose-500', 'from-fuchsia-400 to-purple-500'];
export function Avatar({ text = '?', size = 38 }) {
  let h = 0; for (const c of String(text)) h = (h * 31 + c.charCodeAt(0)) >>> 0;
  const letters = String(text).replace(/[^a-z0-9]/gi, '').slice(0, 2).toUpperCase() || '?';
  return <span className={cn('grid shrink-0 place-items-center rounded-full bg-gradient-to-br font-bold text-white', AV[h % AV.length])} style={{ width: size, height: size, fontSize: size * 0.36 }}>{letters}</span>;
}
export const Skeleton = ({ className }) => <div className={cn('skeleton', className)} />;
