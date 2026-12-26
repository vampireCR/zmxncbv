/* Optional Web Push registration and notification sender. Requires Netlify Functions + VAPID public key. */
(() => {
  'use strict';
  const db = () => window.appleBookSupabase;
  const publicKey = () => document.querySelector('meta[name="ab-vapid-public-key"]')?.content || window.AB_PUSH_VAPID_PUBLIC_KEY || '';
  const decode = s => { const p = '='.repeat((4 - s.length % 4) % 4); return Uint8Array.from(atob((s + p).replace(/-/g, '+').replace(/_/g, '/')), c => c.charCodeAt(0)); };
  async function enable() {
    if (!('serviceWorker' in navigator) || !('PushManager' in window) || !('Notification' in window)) throw new Error('Web Push is not supported by this browser.');
    if (!publicKey()) throw new Error('Web Push has not been configured by the site administrator.');
    const permission = await Notification.requestPermission(); if (permission !== 'granted') throw new Error('Notification permission was not granted.');
    const { data: auth, error: authError } = await db().auth.getUser(); if (authError || !auth.user) throw new Error('Sign in before enabling notifications.');
    const reg = await navigator.serviceWorker.ready;
    let sub = await reg.pushManager.getSubscription();
    if (!sub) sub = await reg.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: decode(publicKey()) });
    const { error } = await db().from('ab_push_subscriptions').upsert({ user_id: auth.user.id, endpoint: sub.endpoint, subscription: sub.toJSON(), updated_at: new Date().toISOString() }, { onConflict: 'endpoint' });
    if (error) {
      // Do not leave a browser-level subscription that the signed-in account cannot manage.
      await sub.unsubscribe().catch(() => {});
      throw error;
    }
    return true;
  }
  async function disable() {
    if (!('serviceWorker' in navigator) || !('PushManager' in window)) return false;
    const { data: auth, error: authError } = await db().auth.getUser();
    if (authError || !auth.user) throw new Error('Sign in before changing notification settings.');
    const reg = await navigator.serviceWorker.ready, sub = await reg.pushManager.getSubscription();
    if (!sub) return false;
    const { error } = await db().from('ab_push_subscriptions').delete().eq('endpoint', sub.endpoint).eq('user_id', auth.user.id);
    if (error) throw error;
    // Unsubscribe only after the user-owned server row was successfully removed.
    const removed = await sub.unsubscribe();
    if (!removed) throw new Error('The server registration was removed, but this browser could not unsubscribe. Try again in browser settings.');
    return true;
  }
  async function signOutCleanup() {
    if (!('serviceWorker' in navigator) || !('PushManager' in window)) return true;
    const { data: auth, error: authError } = await db().auth.getUser();
    if (authError || !auth.user) return true;
    const reg = await navigator.serviceWorker.ready;
    const sub = await reg.pushManager.getSubscription();
    if (!sub) return true;
    let removeError = null;
    const { error } = await db().from('ab_push_subscriptions').delete().eq('endpoint', sub.endpoint).eq('user_id', auth.user.id);
    if (error) removeError = error;
    // Always unsubscribe locally before sign-out. Even if the server row could not be
    // deleted, the stale endpoint can no longer receive notifications on this device.
    const unsubscribed = await sub.unsubscribe().catch(() => false);
    if (removeError) throw new Error('This device was unsubscribed locally, but the server could not remove its old registration: ' + removeError.message);
    if (!unsubscribed) throw new Error('Could not unsubscribe this device from browser notifications.');
    return true;
  }
  async function isEnabled() {
    if (!('serviceWorker' in navigator) || !('PushManager' in window)) return false;
    try {
      const { data: auth, error: authError } = await db().auth.getUser();
      if (authError || !auth.user) return false;
      const reg = await navigator.serviceWorker.ready, sub = await reg.pushManager.getSubscription();
      if (!sub) return false;
      const { data, error } = await db().from('ab_push_subscriptions').select('id').eq('endpoint', sub.endpoint).eq('user_id', auth.user.id).maybeSingle();
      return !error && !!data;
    } catch (_) { return false; }
  }
  async function notify(messageId) {
    if (!messageId) return;
    try {
      const session = await db().auth.getSession(), token = session.data?.session?.access_token;
      if (!token) return;
      const response = await fetch('/.netlify/functions/push-send', { method: 'POST', headers: { 'content-type': 'application/json', authorization: 'Bearer ' + token }, body: JSON.stringify({ message_id: messageId }) });
      if (!response.ok && response.status !== 404) console.warn('Apple Book push delivery unavailable:', response.status);
    } catch (error) { console.warn('Apple Book push delivery failed:', error); }
  }
  window.ABPush = Object.freeze({ enable, disable, signOutCleanup, notify, isEnabled, isConfigured: () => !!publicKey() });
})();
