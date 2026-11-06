'use client';
export default function GlobalError({ reset }) {
  return (
    <html lang="en"><body style={{ margin: 0, fontFamily: 'Inter,-apple-system,Segoe UI,sans-serif', background: '#f5f5f7', color: '#1d1d1f' }}>
      <div style={{ minHeight: '100dvh', display: 'grid', placeItems: 'center', textAlign: 'center', padding: 24 }}>
        <div><h1 style={{ fontSize: 22 }}>Something went wrong</h1><p style={{ color: '#6e6e73' }}>Please try again.</p>
          <button onClick={() => reset()} style={{ border: 0, borderRadius: 999, background: '#6c5ce7', color: '#fff', fontWeight: 600, fontSize: 15, padding: '13px 28px' }}>Reload</button></div>
      </div>
    </body></html>
  );
}
