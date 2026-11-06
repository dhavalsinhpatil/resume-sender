import Link from 'next/link';

export const metadata = { title: 'Not found' };

export default function NotFound() {
  return (
    <div className="grid min-h-dvh place-items-center px-6 text-center">
      <div className="max-w-sm">
        <div className="text-[64px] font-bold leading-none tracking-tight text-accent">404</div>
        <h1 className="mt-3 text-[22px] font-bold tracking-tight">Page not found</h1>
        <p className="muted mt-2 text-sm">That page doesn't exist or was moved.</p>
        <Link href="/" className="btn-primary mt-6">Back to home</Link>
      </div>
    </div>
  );
}
