import './globals.css';
import ThemeRegistry from '@/components/ThemeRegistry';

export const metadata = {
  title: { default: 'Job Outreach', template: '%s · Job Outreach' },
  description: 'Schedule job outreach emails',
  robots: { index: false, follow: false },
  applicationName: 'Job Outreach',
  formatDetection: { telephone: false, email: false, address: false },
  appleWebApp: { capable: true, title: 'Outreach', statusBarStyle: 'default' },
  other: { 'mobile-web-app-capable': 'yes' },
};
export const viewport = {
  width: 'device-width', initialScale: 1, viewportFit: 'cover',
  themeColor: [{ media: '(prefers-color-scheme: light)', color: '#f5f5f7' }, { media: '(prefers-color-scheme: dark)', color: '#0a1020' }],
};

// runs before first paint: light by default, remembers the user's choice, no flash
const THEME_JS = "try{var t=localStorage.getItem('theme');document.documentElement.setAttribute('data-theme',t==='dark'?'dark':'light')}catch(e){document.documentElement.setAttribute('data-theme','light')}";

const PRELOADER_CSS = `
#preloader{position:fixed;inset:0;z-index:9999;display:flex;flex-direction:column;align-items:center;justify-content:center;gap:22px;background:var(--bg);transition:opacity .4s ease,visibility .4s ease}
#preloader.done{opacity:0;visibility:hidden;pointer-events:none}
#preloader .pl-logo{position:relative;width:68px;height:68px;border-radius:20px;display:grid;place-items:center;color:#fff;font:800 22px/1 Inter,-apple-system,Segoe UI,Roboto,sans-serif;letter-spacing:-.02em;background:linear-gradient(135deg,#9b8cff,#6c5ce7);box-shadow:0 18px 40px -14px rgba(108,92,231,.7);animation:pl-pop .9s ease-in-out infinite alternate}
#preloader .pl-logo::after{content:'';position:absolute;inset:-9px;border-radius:27px;border:2px solid rgba(108,92,231,.35);animation:pl-ring 1.6s ease-out infinite}
#preloader .pl-bar{width:132px;height:3px;border-radius:3px;background:rgba(108,92,231,.16);overflow:hidden}
#preloader .pl-bar i{display:block;height:100%;width:42%;border-radius:3px;background:#6c5ce7;animation:pl-slide 1.15s cubic-bezier(.4,0,.2,1) infinite}
#preloader .pl-name{font:600 13px/1 Inter,-apple-system,Segoe UI,Roboto,sans-serif;color:var(--muted);letter-spacing:.02em}
@keyframes pl-pop{from{transform:scale(.96)}to{transform:scale(1.04)}}
@keyframes pl-ring{0%{transform:scale(.92);opacity:.9}100%{transform:scale(1.28);opacity:0}}
@keyframes pl-slide{0%{transform:translateX(-110%)}100%{transform:translateX(260%)}}
@media (prefers-reduced-motion:reduce){#preloader .pl-logo,#preloader .pl-logo::after,#preloader .pl-bar i{animation:none}}
`;

export default function RootLayout({ children }) {
  return (
    <html lang="en" data-theme="light" suppressHydrationWarning>
      <head>
        <script dangerouslySetInnerHTML={{ __html: THEME_JS }} />
        <style dangerouslySetInnerHTML={{ __html: PRELOADER_CSS }} />
        <noscript><style>{'#preloader{display:none}'}</style></noscript>
        <link rel="preconnect" href="https://fonts.googleapis.com" />
        <link rel="preconnect" href="https://fonts.gstatic.com" crossOrigin="" />
        <link rel="stylesheet" href="https://fonts.googleapis.com/css2?family=Inter:wght@400;500;600;700;800&display=swap" />
        <link rel="stylesheet" href="https://fonts.googleapis.com/css2?family=Material+Symbols+Outlined:opsz,wght,FILL,GRAD@24,400,0..1,0&display=block" />
      </head>
      <body>
        <div id="preloader" aria-hidden="true"><div className="pl-logo">JO</div><div className="pl-bar"><i /></div><div className="pl-name">Job Outreach</div></div>
        <ThemeRegistry>{children}</ThemeRegistry>
      </body>
    </html>
  );
}
