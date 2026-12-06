// Checks that a request really came from Voroa (Standard Webhooks format).
// Docs: https://getvoroa.com/docs/webhooks#validating-notifications
import crypto from 'node:crypto';

const MAX_AGE_SECONDS = 5 * 60;

export function verifyVoroaWebhook(secret, headers, rawBody, now = Date.now()) {
  if (!secret || !secret.startsWith('whsec_')) return { ok: false, reason: 'VOROA_WEBHOOK_SECRET is not set' };
  const id = headers['webhook-id'];
  const ts = Number(headers['webhook-timestamp']);
  const sig = String(headers['webhook-signature'] || '');
  if (!id || !Number.isFinite(ts) || !sig) return { ok: false, reason: 'missing headers' };
  if (Math.abs(now / 1000 - ts) > MAX_AGE_SECONDS) return { ok: false, reason: 'timestamp too old' };

  const key = Buffer.from(secret.slice('whsec_'.length), 'base64');
  const expected = Buffer.from(crypto.createHmac('sha256', key).update(`${id}.${ts}.${rawBody}`).digest('base64'));
  // The header can carry several space-separated signatures.
  const ok = sig.split(' ').some((part) => {
    const given = Buffer.from(part.replace(/^v1,/, ''));
    return given.length === expected.length && crypto.timingSafeEqual(given, expected);
  });
  return ok ? { ok: true, id } : { ok: false, reason: 'bad signature' };
}
