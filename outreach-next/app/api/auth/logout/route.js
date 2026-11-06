import { route } from '@/lib/http';
import { endSession } from '@/lib/auth';

export const POST = route(async () => {
  endSession();
  return { ok: true };
}, { auth: false });
