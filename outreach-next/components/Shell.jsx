'use client';
import * as React from 'react';
import Link from 'next/link';
import { usePathname, useRouter } from 'next/navigation';
import { ColorModeContext } from './ThemeRegistry';
import { Icon, Progress, cn } from './ui';
import AppChrome from './AppChrome';
import { api } from '@/lib/client';

const USER_NAV = [
  { href: '/dashboard', label: 'Home', sub: 'Send your emails', icon: 'home', tab: true },
  { href: '/templates', label: 'Messages', sub: 'Your email text and resume', icon: 'description', tab: true },
  { href: '/activity', label: 'Sent', sub: 'Every email you sent', icon: 'mark_email_read', tab: true },
  { href: '/senders', label: 'Gmail', sub: 'Your Gmail accounts', icon: 'alternate_email', tab: true },
  { href: '/settings', label: 'Account', sub: 'Password and limits', icon: 'person', tab: true },
];
const ADMIN_NAV = [
  { href: '/admin', label: 'Overview', sub: 'All users, all mail', icon: 'grid_view', tab: true },
  { href: '/admin/users', label: 'Users', sub: 'Approve and set limits', icon: 'group', tab: true },
  { href: '/admin/emails', label: 'All mails', sub: 'Everything sent by everyone', icon: 'all_inbox', tab: true },
  { href: '/admin/audit', label: 'Audit', sub: 'Logins and changes', icon: 'history', tab: true },
  { href: '/admin/settings', label: 'Settings', sub: 'System configuration', icon: 'tune', tab: true },
];

function InstallItem({ onDone }) {
  const [state, setState] = React.useState('none'); // none | prompt | ios | done
  React.useEffect(() => {
    const standalone = window.matchMedia('(display-mode: standalone)').matches || navigator.standalone;
    if (standalone) return;
    const ua = navigator.userAgent;
    const check = () => { if (window.__installPrompt) setState('prompt'); };
    if (/iphone|ipad|ipod/i.test(ua)) setState('ios'); else check();
    window.addEventListener('install-ready', check);
    return () => window.removeEventListener('install-ready', check);
  }, []);
  if (state === 'none') return null;
  const go = async () => {
    if (state === 'prompt' && window.__installPrompt) { window.__installPrompt.prompt(); await window.__installPrompt.userChoice.catch(() => {}); window.__installPrompt = null; setState('none'); onDone(); }
    else setState(state === 'ios' ? 'ios-open' : state);
  };
  return (
    <div>
      <button onClick={go} className="muted flex w-full items-center gap-3 rounded-xl px-3 py-2.5 text-[14.5px] font-semibold"><Icon n="install_mobile" /> Add to home screen</button>
      {state === 'ios-open' && <p className="muted px-3 pb-2 text-[12.5px] leading-snug">In Safari tap <b>Share</b> <Icon n="ios_share" className="!text-[15px]" />, then <b>Add to Home Screen</b>.</p>}
    </div>
  );
}

function LimitsMini() {
  const [d, setD] = React.useState(null);
  React.useEffect(() => { api('/api/auth/me').then(setD).catch(() => {}); }, []);
  if (!d) return <div className="muted px-3 py-3 text-xs">Loading limits…</div>;
  const u = d.user, g = d.gmail_cap, cap = g.per_account * g.accounts;
  const dayLimit = u.daily_limit != null ? Math.min(u.daily_limit, cap || u.daily_limit) : cap;
  const rows = [['Today', d.usage.day, dayLimit || null], ['This month', d.usage.month, u.monthly_limit], ['Lifetime', d.usage.life, u.lifetime_limit]];
  return (
    <div className="px-3 py-3">
      <div className="eyebrow mb-2.5">Your sending limits</div>
      {rows.map(([k, used, lim]) => (
        <div key={k} className="mb-2.5 last:mb-0">
          <div className="mb-1 flex justify-between text-xs"><span className="font-semibold">{k}</span><span className="muted">{used.toLocaleString()} / {lim == null ? '∞' : lim.toLocaleString()}</span></div>
          <Progress value={lim ? (used / lim) * 100 : 0} tone={lim && used / lim >= 1 ? 'red' : lim && used / lim > 0.8 ? 'amber' : 'violet'} className="!h-1.5" />
        </div>
      ))}
      <div className="muted mt-2.5 text-[11px] leading-snug">{g.accounts} Gmail account{g.accounts === 1 ? '' : 's'} × {g.per_account}/day. Set by your administrator.</div>
    </div>
  );
}

export default function Shell({ user, children }) {
  const admin = user.role === 'superadmin';
  const nav = admin ? ADMIN_NAV : USER_NAV;
  const path = usePathname();
  const router = useRouter();
  const { mode, toggle } = React.useContext(ColorModeContext);
  const [drawer, setDrawer] = React.useState(false);
  const [menu, setMenu] = React.useState(false);
  const isActive = (h) => (h === '/admin' ? path === '/admin' : path === h || path.startsWith(h + '/'));
  const current = nav.find((n) => isActive(n.href));
  const logout = async () => { await api('/api/auth/logout', { method: 'POST' }).catch(() => {}); window.location.href = '/login'; };

  const NavLink = ({ n, onClick }) => (
    <Link href={n.href} onClick={onClick} className={cn('mb-0.5 flex items-center gap-3 rounded-xl px-3 py-2.5 text-[14.5px] font-semibold transition', isActive(n.href) ? 'nav-active' : 'muted hover:soft')}>
      <Icon n={n.icon} /> {n.label}
    </Link>
  );

  const home = admin ? '/admin' : '/dashboard';
  const Logo = ({ onClick }) => (
    <Link href={home} onClick={onClick} className="flex items-center gap-3" aria-label="Go to dashboard">
      <div className="grid h-10 w-10 place-items-center rounded-xl bg-gradient-to-br from-accent-light to-accent text-sm font-bold text-white shadow-lg shadow-accent/30">JO</div>
      <div className="leading-tight"><div className="font-bold">Job Outreach</div><div className="muted text-xs">Email Scheduler</div></div>
    </Link>
  );

  return (
    <div className="min-h-dvh">
      <AppChrome />
      {/* desktop sidebar */}
      <aside className="fixed inset-y-0 left-0 z-40 hidden w-64 flex-col border-r hair px-4 py-5 md:flex" style={{ background: 'var(--card)' }}>
        <div className="mb-6 px-2"><Logo /></div>
        <nav className="flex-1 overflow-y-auto">{nav.map((n) => <NavLink key={n.href} n={n} />)}</nav>
        <div className="soft rounded-2xl p-3.5">
          <div className="text-xs font-bold text-accent-dark dark:text-accent-light">⚡ Live &amp; automated</div>
          <p className="muted mt-1 text-xs leading-relaxed">Sending continues on its own — you can close this page.</p>
        </div>
      </aside>

      {/* header */}
      <header className="glass sticky top-0 z-30 border-b hair md:pl-64" style={{ paddingTop: 'env(safe-area-inset-top)' }}>
        <div className="mx-auto flex h-14 max-w-6xl items-center gap-1.5 px-2.5 sm:h-16 sm:px-6 md:gap-3">
          <button onClick={() => setDrawer(true)} className="soft grid h-10 w-10 shrink-0 place-items-center rounded-[13px] md:hidden" aria-label="Open menu"><Icon n="menu" className="!text-[22px]" /></button>
                    <div className="min-w-0 flex-1 text-center md:pl-0 md:text-left">
            <div className="truncate text-[16px] font-bold leading-tight tracking-tight sm:text-[17px]">{current?.label || (admin ? 'Super Admin' : 'Job Outreach')}{user.username === 'demo' && !admin ? <span className="chip ml-2 bg-amber-500/15 align-middle text-amber-600">Demo</span> : null}</div>
            <div className="muted hidden truncate text-xs sm:block">{current?.sub}</div>
          </div>
          <button onClick={toggle} className="btn-ghost !min-h-0 hidden shrink-0 rounded-full !p-1.5 sm:!p-2 md:grid" aria-label="Toggle theme"><Icon n={mode === 'dark' ? 'light_mode' : 'dark_mode'} className="!text-[18px] sm:!text-[20px]" /></button>
          <div className="relative shrink-0">
            <button onClick={() => setMenu(!menu)} className="grid h-8 w-8 place-items-center rounded-full bg-gradient-to-br from-accent-light to-accent text-[13px] font-bold text-white sm:h-10 sm:w-10 sm:text-sm" aria-label="Account">{user.username[0].toUpperCase()}</button>
            {menu && (<>
              <div className="fixed inset-0 z-40" onClick={() => setMenu(false)} />
              <div className="card absolute right-0 z-50 mt-2 w-72 animate-up p-2 shadow-2xl" style={{ background: 'var(--card)' }}>
                <div className="border-b hair px-3 py-2.5"><div className="truncate font-bold">{user.username}</div><div className="muted truncate text-xs">{user.email}</div></div>
                {!admin && <div className="border-b hair"><LimitsMini /></div>}
                <Link href="/settings" onClick={() => setMenu(false)} className="mt-1 flex items-center gap-2 rounded-lg px-3 py-2.5 text-sm font-semibold hover:soft"><Icon n="manage_accounts" /> My account</Link>
                <button onClick={logout} className="flex w-full items-center gap-2 rounded-lg px-3 py-2.5 text-sm font-semibold text-red-500 hover:soft"><Icon n="logout" /> Sign out</button>
              </div>
            </>)}
          </div>
        </div>
      </header>

      <main className="md:pl-64">
        <div key={path} className="page-in mx-auto max-w-6xl px-[26px] pb-[140px] pt-[30px] sm:px-6 sm:pt-6 md:pb-14 md:pt-8">{children}</div>
      </main>

      {/* floating tab bar (mobile) */}
      <nav className="pointer-events-none fixed inset-x-0 bottom-0 z-40 md:hidden" style={{ paddingBottom: 'calc(env(safe-area-inset-bottom) + 10px)' }}>
        <div className="glass pointer-events-auto mx-[10px] flex max-w-md items-stretch justify-around rounded-[26px] border hair px-1.5 py-1.5 shadow-[0_18px_40px_-14px_rgba(40,30,120,.45)] sm:mx-auto">
          {nav.filter((n) => n.tab).map((n) => (
            <Link key={n.href} href={n.href} className={cn('flex min-w-0 flex-1 flex-col items-center gap-0.5 rounded-[20px] px-1 py-1.5 text-[10px] font-semibold transition', isActive(n.href) ? 'text-white' : 'muted')}
              style={isActive(n.href) ? { background: 'linear-gradient(135deg,#8576f5,#5a49df)', boxShadow: '0 8px 18px -8px rgba(90,73,223,.9)' } : undefined}>
              <Icon n={n.icon} className={isActive(n.href) ? 'ms-fill !text-[21px]' : '!text-[21px]'} />
              <span className="w-full truncate text-center">{n.label}</span>
            </Link>
          ))}
        </div>
      </nav>

      {/* mobile menu (hamburger) */}
      {drawer && (
        <div className="fixed inset-0 z-[60] h-dvh md:hidden">
          <div className="absolute inset-0 animate-fade bg-[#120d33]/55 backdrop-blur-sm" onClick={() => setDrawer(false)} />
          <aside className="absolute inset-y-0 left-0 w-[84%] max-w-xs animate-drawer overflow-y-auto overscroll-contain shadow-2xl" style={{ background: 'var(--card)' }}>
            <div className="flex min-h-full flex-col px-4 pt-5" style={{ paddingBottom: 'max(24px, env(safe-area-inset-bottom))' }}>
              <div className="mb-5 flex items-center justify-between px-1">
                <Logo onClick={() => setDrawer(false)} />
                <button onClick={() => setDrawer(false)} className="muted grid h-10 w-10 place-items-center rounded-xl" aria-label="Close menu"><Icon n="close" className="!text-[22px]" /></button>
              </div>
              <nav>
                {nav.map((n) => <NavLink key={n.href} n={n} onClick={() => setDrawer(false)} />)}
                <div className="my-3 border-t hair" />
                {admin && <Link href="/settings" onClick={() => setDrawer(false)} className={cn('mb-0.5 flex items-center gap-3 rounded-xl px-3 py-2.5 text-[14.5px] font-semibold transition', isActive('/settings') ? 'nav-active' : 'muted')}><Icon n="manage_accounts" /> My account</Link>}
                <InstallItem onDone={() => setDrawer(false)} />
                <button onClick={toggle} className="muted flex w-full items-center gap-3 rounded-xl px-3 py-2.5 text-[14.5px] font-semibold"><Icon n={mode === 'dark' ? 'light_mode' : 'dark_mode'} /> {mode === 'dark' ? 'Light mode' : 'Dark mode'}</button>
                <button onClick={logout} className="flex w-full items-center gap-3 rounded-xl px-3 py-2.5 text-[14.5px] font-semibold text-red-500"><Icon n="logout" /> Sign out</button>
              </nav>
              <div className="mt-auto space-y-3 pt-5">
                {!admin && <div className="soft rounded-2xl"><LimitsMini /></div>}
                <div className="soft flex items-center gap-3 rounded-2xl p-3">
                  <div className="grid h-10 w-10 shrink-0 place-items-center rounded-full bg-gradient-to-br from-accent-light to-accent font-bold text-white">{user.username[0].toUpperCase()}</div>
                  <div className="min-w-0"><div className="truncate text-sm font-bold">{user.full_name || user.username}</div><div className="muted truncate text-xs">{user.email}</div></div>
                </div>
              </div>
            </div>
          </aside>
        </div>
      )}
    </div>
  );
}
