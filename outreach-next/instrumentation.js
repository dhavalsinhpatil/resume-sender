export async function register() {
  if (process.env.NEXT_RUNTIME === 'nodejs') {
    // never let a background error take the whole site down
    if (!globalThis.__guards) {
      globalThis.__guards = true;
      process.on('unhandledRejection', (e) => console.error('unhandledRejection:', e?.message || e));
      process.on('uncaughtException', (e) => console.error('uncaughtException:', e?.message || e));
    }
    try {
      const { startWorker } = await import('./lib/worker');
      startWorker();
    } catch (e) {
      console.error('worker failed to start:', e?.message || e);
    }
  }
}
