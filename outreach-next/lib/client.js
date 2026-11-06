'use client';
import * as React from 'react';

export async function api(url, { method = 'GET', json, form } = {}) {
  const res = await fetch(url, {
    method,
    headers: json ? { 'Content-Type': 'application/json' } : undefined,
    body: json ? JSON.stringify(json) : form,
    credentials: 'same-origin',
  });
  let data = null;
  try { data = await res.json(); } catch {}
  if (res.status === 401 && typeof window !== 'undefined' && !location.pathname.startsWith('/login')) location.href = '/login';
  if (!res.ok) { const e = new Error(data?.error || `Request failed (${res.status})`); e.data = data; throw e; }
  return data;
}

/**
 * Tiny fetch hook. `poll` is ms, or a function(data) -> ms (0 = don't poll).
 * Polls only while the tab is visible, with jitter, and refreshes once when the tab is shown again.
 * Pages pass a function so they poll ONLY while something is actually running.
 */
export function useFetch(url, { poll = 0 } = {}) {
  const [data, setData] = React.useState(null);
  const [error, setError] = React.useState(null);
  const [loading, setLoading] = React.useState(true);
  const last = React.useRef(0);
  const dataRef = React.useRef(null);
  const load = React.useCallback(async (quiet) => {
    if (!url) return;
    if (!quiet) setLoading(true);
    try { const d = await api(url); dataRef.current = d; setData(d); setError(null); } catch (e) { setError(e.message); }
    last.current = Date.now();
    setLoading(false);
  }, [url]);
  React.useEffect(() => { load(false); }, [load]);
  React.useEffect(() => {
    const h = () => load(true);
    window.addEventListener('app-refresh', h);
    return () => window.removeEventListener('app-refresh', h);
  }, [load]);
  React.useEffect(() => {
    if (!poll) return;
    let timer;
    const every = () => (typeof poll === 'function' ? poll(dataRef.current) : poll);
    const schedule = () => {
      const ms = every();
      if (!ms) { timer = setTimeout(schedule, 5000); return; } // re-check later, no network call
      timer = setTimeout(async () => { if (document.visibilityState === 'visible') await load(true); schedule(); }, ms * (0.9 + Math.random() * 0.2));
    };
    schedule();
    const onVis = () => { if (document.visibilityState === 'visible' && Date.now() - last.current > 30000) load(true); };
    document.addEventListener('visibilitychange', onVis);
    return () => { clearTimeout(timer); document.removeEventListener('visibilitychange', onVis); };
  }, [poll, load]);
  return { data, error, loading, reload: () => load(true) };
}

export const fmtDate = (d) => (d ? new Date(d).toLocaleString([], { dateStyle: 'medium', timeStyle: 'short' }) : '—');
export const fmtNum = (n) => Number(n || 0).toLocaleString();
