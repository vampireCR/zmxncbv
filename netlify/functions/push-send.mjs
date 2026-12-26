import { createClient } from '@supabase/supabase-js';
import webpush from 'web-push';

const BASE_HEADERS = {
  'content-type': 'application/json; charset=utf-8',
  'cache-control': 'no-store, max-age=0',
  'x-content-type-options': 'nosniff',
  'referrer-policy': 'no-referrer',
  'vary': 'Origin'
};
const reply = (statusCode, body) => ({ statusCode, headers: BASE_HEADERS, body: JSON.stringify(body) });
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;

function normalizedOrigin(value) {
  try { const u = new URL(value); if (u.protocol !== 'https:' || u.username || u.password || u.pathname !== '/' || u.search || u.hash) return ''; return u.origin; }
  catch { return ''; }
}
function allowedEndpoint(subscription) {
  try {
    const u = new URL(subscription?.endpoint || '');
    if (u.protocol !== 'https:' || u.username || u.password || u.port || u.pathname.length < 8 || u.href.length > 2048) return false;
    const h = u.hostname.toLowerCase();
    const allowed = h === 'fcm.googleapis.com' || h.endsWith('.fcm.googleapis.com') ||
      h === 'updates.push.services.mozilla.com' || h.endsWith('.push.services.mozilla.com') ||
      h === 'web.push.apple.com' || h.endsWith('.push.apple.com') || h.endsWith('.notify.windows.com');
    const keys = subscription?.keys || {};
    return allowed && typeof keys.p256dh === 'string' && keys.p256dh.length >= 40 && keys.p256dh.length <= 256 &&
      typeof keys.auth === 'string' && keys.auth.length >= 16 && keys.auth.length <= 64;
  } catch { return false; }
}
function decodeBody(event) {
  const raw = event.isBase64Encoded ? Buffer.from(event.body || '', 'base64').toString('utf8') : String(event.body || '');
  if (Buffer.byteLength(raw, 'utf8') > 2048) throw new Error('body_too_large');
  return JSON.parse(raw || '{}');
}

export async function handler(event) {
  if (event.httpMethod !== 'POST') return reply(405, { error: 'method_not_allowed' });

  const configuredOrigin = normalizedOrigin(process.env.SITE_ORIGIN || '');
  if (!configuredOrigin) return reply(503, { error: 'push_origin_not_configured' });
  const requestOrigin = normalizedOrigin(event.headers?.origin || event.headers?.Origin || '');
  if (!requestOrigin || requestOrigin !== configuredOrigin) return reply(403, { error: 'origin_not_allowed' });

  const contentType = String(event.headers?.['content-type'] || event.headers?.['Content-Type'] || '').toLowerCase();
  if (!contentType.startsWith('application/json')) return reply(415, { error: 'content_type_must_be_json' });
  const authorization = String(event.headers?.authorization || event.headers?.Authorization || '');
  const match = /^Bearer\s+([A-Za-z0-9._~-]{20,8192})$/i.exec(authorization);
  if (!match) return reply(401, { error: 'authentication_required' });

  const { SUPABASE_URL, SUPABASE_SERVICE_ROLE_KEY, VAPID_PUBLIC_KEY, VAPID_PRIVATE_KEY, VAPID_SUBJECT } = process.env;
  if (!SUPABASE_URL || !SUPABASE_SERVICE_ROLE_KEY || !VAPID_PUBLIC_KEY || !VAPID_PRIVATE_KEY || !VAPID_SUBJECT) {
    return reply(503, { error: 'push_not_configured' });
  }
  if (!/^(?:mailto:[^@\s]+@[^@\s]+|https:\/\/\S+)$/.test(VAPID_SUBJECT)) return reply(503, { error: 'invalid_vapid_subject' });

  let body;
  try { body = decodeBody(event); }
  catch (error) { return reply(400, { error: error.message === 'body_too_large' ? 'body_too_large' : 'invalid_json' }); }
  if (!body || typeof body !== 'object' || Array.isArray(body) || typeof body.message_id !== 'string' || !UUID.test(body.message_id)) {
    return reply(400, { error: 'invalid_message_id' });
  }

  const admin = createClient(SUPABASE_URL, SUPABASE_SERVICE_ROLE_KEY, {
    auth: { persistSession: false, autoRefreshToken: false, detectSessionInUrl: false }
  });
  const { data: auth, error: authError } = await admin.auth.getUser(match[1]);
  if (authError || !auth?.user?.id) return reply(401, { error: 'invalid_session' });

  let message;
  const legacy = await admin.from('messages').select('id,sender_id,receiver_id').eq('id', body.message_id).eq('sender_id', auth.user.id).maybeSingle();
  if (legacy.error) return reply(500, { error: 'message_lookup_failed' });
  message = legacy.data;
  if (!message) {
    const encrypted = await admin.from('ab_e2ee_messages').select('id,sender_id,receiver_id').eq('id', body.message_id).eq('sender_id', auth.user.id).maybeSingle();
    if (encrypted.error) return reply(500, { error: 'encrypted_message_lookup_failed' });
    message = encrypted.data;
  }
  if (!message) return reply(404, { error: 'message_not_found' });
  if (message.sender_id !== auth.user.id || !UUID.test(message.receiver_id)) return reply(403, { error: 'not_message_sender' });
  if (message.receiver_id === message.sender_id) return reply(200, { delivered: 0, skipped: 'self_message' });

  const { data: allowed, error: limitError } = await admin.rpc('ab_claim_push_rate_limit', { p_user_id: auth.user.id });
  if (limitError) return reply(503, { error: 'push_rate_limit_unavailable' });
  if (allowed !== true) return reply(429, { error: 'rate_limited' });

  const { data: rows, error: subscriptionError } = await admin.from('ab_push_subscriptions')
    .select('id,user_id,subscription').eq('user_id', message.receiver_id).limit(20);
  if (subscriptionError) return reply(500, { error: 'subscription_lookup_failed' });
  if (!rows?.length) return reply(200, { delivered: 0 });

  try { webpush.setVapidDetails(VAPID_SUBJECT, VAPID_PUBLIC_KEY, VAPID_PRIVATE_KEY); }
  catch { return reply(503, { error: 'invalid_vapid_configuration' }); }
  // Never include message text, names, attachment URLs or sender metadata in a push payload.
  const payload = JSON.stringify({ title: 'Apple Book', body: 'You received a new message.', url: '/?open=messages' });
  let delivered = 0, skipped = 0, retryable = 0;

  await Promise.all(rows.map(async row => {
    if (!UUID.test(row.id) || row.user_id !== message.receiver_id || !allowedEndpoint(row.subscription)) {
      skipped++;
      if (UUID.test(row.id)) await admin.from('ab_push_subscriptions').delete().eq('id', row.id).eq('user_id', message.receiver_id);
      return;
    }
    const { data: claimed, error: claimError } = await admin.rpc('ab_claim_push_delivery', {
      p_message_id: message.id, p_subscription_id: row.id, p_user_id: message.receiver_id
    });
    if (claimError || claimed !== true) { skipped++; return; }
    try {
      await webpush.sendNotification(row.subscription, payload, { TTL: 60, urgency: 'normal' });
      const { error: finishError } = await admin.rpc('ab_finish_push_delivery', { p_message_id: message.id, p_subscription_id: row.id });
      if (finishError) { retryable++; return; }
      delivered++;
    } catch (error) {
      const status = Number(error?.statusCode || 0);
      if (status === 404 || status === 410) {
        await admin.from('ab_push_subscriptions').delete().eq('id', row.id).eq('user_id', message.receiver_id);
        skipped++;
      } else {
        // Let transient errors retry. The claim is released only for definite failures.
        await admin.rpc('ab_release_push_delivery', { p_message_id: message.id, p_subscription_id: row.id });
        retryable++;
      }
    }
  }));
  return reply(200, { delivered, skipped, retryable });
}
