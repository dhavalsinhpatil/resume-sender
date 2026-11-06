// Optional shared test account (username "demo"; password comes from config, never from code).
// It runs in dry-run mode only (nothing is really sent) and cannot store Gmail passwords or change its password,
// so it is safe to hand to anyone.
export const DEMO_USERNAME = 'demo';
export const isDemo = (user) => !!user && user.username === DEMO_USERNAME && user.role !== 'superadmin';
