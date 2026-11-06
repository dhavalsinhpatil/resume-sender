'use client';
import * as React from 'react';
import { Icon } from './ui';

/** Native-app behaviours for the phone browser / installed app. */
export default function AppChrome() {
  const [online, setOnline] = React.useState(true);

  React.useEffect(() => {
    setOnline(navigator.onLine);
    const on = () => setOnline(true), off = () => setOnline(false);
    window.addEventListener('online', on); window.addEventListener('offline', off);

    // service worker (production only)
    if ('serviceWorker' in navigator && location.hostname !== 'localhost-dev') {
      navigator.serviceWorker.register('/sw.js').catch(() => {});
    }

    // remember the browser's install prompt so the menu can offer "Install app" (user's choice, never shown automatically)
    window.addEventListener('beforeinstallprompt', (e) => { e.preventDefault(); window.__installPrompt = e; window.dispatchEvent(new Event('install-ready')); });

    return () => { window.removeEventListener('online', on); window.removeEventListener('offline', off); };
  }, []);

  return (
    <>
      {!online && (
        <div className="fixed inset-x-0 top-0 z-[80] flex items-center justify-center gap-2 bg-amber-500 px-4 py-2 text-[13px] font-semibold text-white" style={{ paddingTop: 'calc(env(safe-area-inset-top) + 8px)' }}>
          <Icon n="cloud_off" className="!text-[18px]" /> You're offline — reconnecting…
        </div>
      )}
    </>
  );
}
