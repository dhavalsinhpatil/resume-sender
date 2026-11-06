'use client';
import * as React from 'react';
import { ToastProvider } from './ui';

export const ColorModeContext = React.createContext({ mode: 'light', toggle: () => {} });

export default function ThemeRegistry({ children }) {
  // <html data-theme> is already set before first paint by the inline script in layout.js
  const [mode, setMode] = React.useState('light');
  React.useEffect(() => { setMode(document.documentElement.getAttribute('data-theme') === 'dark' ? 'dark' : 'light'); }, []);
  // hide the splash once the app has hydrated and icon fonts are ready (never longer than 2.5s)
  React.useEffect(() => {
    const el = document.getElementById('preloader');
    if (!el) return;
    const started = Date.now();
    const fonts = (document.fonts && document.fonts.ready) || Promise.resolve();
    Promise.race([fonts, new Promise((r) => setTimeout(r, 2500))]).then(() => {
      setTimeout(() => { el.classList.add('done'); setTimeout(() => el.remove(), 500); }, Math.max(0, 450 - (Date.now() - started)));
    });
  }, []);
  const toggle = React.useCallback(() => {
    setMode((p) => {
      const n = p === 'light' ? 'dark' : 'light';
      document.documentElement.setAttribute('data-theme', n);
      try { localStorage.setItem('theme', n); } catch {}
      return n;
    });
  }, []);
  const ctx = React.useMemo(() => ({ mode, toggle }), [mode, toggle]);
  return <ColorModeContext.Provider value={ctx}><ToastProvider>{children}</ToastProvider></ColorModeContext.Provider>;
}
