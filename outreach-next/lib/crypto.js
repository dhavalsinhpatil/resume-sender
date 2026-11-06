import crypto from 'crypto';
import { cfg } from './config';

function key() {
  const k = cfg('enc_key');
  if (!k || k.length < 24) {
    if (process.env.NODE_ENV === 'production') throw new Error('ENC_KEY missing or too short');
    return crypto.createHash('sha256').update('dev-only-enc-key').digest();
  }
  return crypto.createHash('sha256').update(k).digest();
}

export function encrypt(plain) {
  const iv = crypto.randomBytes(12);
  const c = crypto.createCipheriv('aes-256-gcm', key(), iv);
  const enc = Buffer.concat([c.update(String(plain), 'utf8'), c.final()]);
  return Buffer.concat([iv, c.getAuthTag(), enc]).toString('base64');
}

export function decrypt(blob) {
  const b = Buffer.from(blob, 'base64');
  const d = crypto.createDecipheriv('aes-256-gcm', key(), b.subarray(0, 12));
  d.setAuthTag(b.subarray(12, 28));
  return Buffer.concat([d.update(b.subarray(28)), d.final()]).toString('utf8');
}
