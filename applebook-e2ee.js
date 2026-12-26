/* Apple Book E2EE foundation — P-256 ECDH + HKDF + AES-256-GCM.
 * Requires an authenticated Supabase client at window.appleBookSupabase.
 * Private key material is never uploaded; IndexedDB stores only a passphrase-wrapped key.
 */
(() => {
  'use strict';
  const DB_NAME = 'applebook-secure-v1', STORE = 'keys', PIN_STORE = 'peerPins', ITERATIONS = 310000;
  const MAX_ATTACHMENT_BYTES = 20 * 1024 * 1024;
  const ALLOWED_ATTACHMENT_TYPES = new Set(['image/jpeg','image/png','image/webp','image/gif','audio/webm','audio/ogg','audio/mp4','audio/aac','audio/mpeg','audio/wav','application/pdf','text/plain']);
  const enc = new TextEncoder(), dec = new TextDecoder();
  let privateKey = null, publicJwk = null, userId = null;
  const publicKeyCache = new Map(), derivedKeyCache = new Map();
  const dbClient = () => {
    const db = window.appleBookSupabase;
    if (!db) throw new Error('Secure messaging is unavailable: Supabase is not initialized.');
    return db;
  };
  const bytes = n => crypto.getRandomValues(new Uint8Array(n));
  const canonicalJwk = jwk => JSON.stringify(Object.keys(jwk).sort().reduce((o, k) => (o[k] = jwk[k], o), {}));
  const assertUuid = id => { if (typeof id !== 'string' || !/^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(id)) throw new Error('Invalid account identifier.'); return id; };
  const b64 = b => btoa(String.fromCharCode(...new Uint8Array(b)));
  const unb64 = s => Uint8Array.from(atob(s), c => c.charCodeAt(0));
  function openStore() {
    return new Promise((resolve, reject) => {
      const req = indexedDB.open(DB_NAME, 2);
      req.onupgradeneeded = () => {
        const db = req.result;
        if (!db.objectStoreNames.contains(STORE)) db.createObjectStore(STORE, { keyPath: 'userId' });
        if (!db.objectStoreNames.contains(PIN_STORE)) db.createObjectStore(PIN_STORE, { keyPath: 'key' });
      };
      req.onsuccess = () => resolve(req.result); req.onerror = () => reject(req.error);
    });
  }
  async function store(mode, action) {
    const db = await openStore();
    return new Promise((resolve, reject) => {
      const tx = db.transaction(STORE, mode), req = action(tx.objectStore(STORE));
      req.onsuccess = () => resolve(req.result); req.onerror = () => reject(req.error);
      tx.oncomplete = () => db.close(); tx.onerror = () => reject(tx.error);
    });
  }
  async function currentUser() {
    const { data, error } = await dbClient().auth.getUser();
    if (error || !data.user) throw new Error('Sign in to enable encrypted messaging.');
    const nextId = data.user.id;
    if (userId && userId !== nextId) lock();
    userId = nextId; return userId;
  }
  async function deriveWrapKey(passphrase, salt) {
    if (typeof passphrase !== 'string' || passphrase.length < 12) throw new Error('Use a recovery passphrase of at least 12 characters.');
    const material = await crypto.subtle.importKey('raw', enc.encode(passphrase), 'PBKDF2', false, ['deriveKey']);
    return crypto.subtle.deriveKey({ name: 'PBKDF2', salt, iterations: ITERATIONS, hash: 'SHA-256' }, material,
      { name: 'AES-GCM', length: 256 }, false, ['encrypt', 'decrypt']);
  }
  async function wrapPrivate(jwk, passphrase) {
    const salt = bytes(16), iv = bytes(12), key = await deriveWrapKey(passphrase, salt);
    const ciphertext = await crypto.subtle.encrypt({ name: 'AES-GCM', iv, additionalData: enc.encode('AppleBook E2EE private key v1') }, key, enc.encode(JSON.stringify(jwk)));
    return { userId, version: 1, iterations: ITERATIONS, salt: b64(salt), iv: b64(iv), ciphertext: b64(ciphertext), publicJwk };
  }
  async function unlockRecord(record, passphrase) {
    const key = await deriveWrapKey(passphrase, unb64(record.salt));
    const clear = await crypto.subtle.decrypt({ name: 'AES-GCM', iv: unb64(record.iv), additionalData: enc.encode('AppleBook E2EE private key v1') }, key, unb64(record.ciphertext));
    const jwk = JSON.parse(dec.decode(clear));
    if (!jwk || jwk.kty !== 'EC' || jwk.crv !== 'P-256' || typeof jwk.d !== 'string' || !validPublicJwk({ ...jwk, d: undefined }) || !validPublicJwk(record.publicJwk) || jwk.x !== record.publicJwk.x || jwk.y !== record.publicJwk.y || record.userId !== userId) throw new Error('Invalid encrypted private key record.');
    privateKey = await crypto.subtle.importKey('jwk', jwk, { name: 'ECDH', namedCurve: 'P-256' }, true, ['deriveBits']);
    publicJwk = record.publicJwk; userId = record.userId;
  }
  function validPublicJwk(jwk) {
    return !!jwk && jwk.kty === 'EC' && jwk.crv === 'P-256' && typeof jwk.x === 'string' && typeof jwk.y === 'string' && !jwk.d && /^[A-Za-z0-9_-]{40,50}$/.test(jwk.x) && /^[A-Za-z0-9_-]{40,50}$/.test(jwk.y);
  }
  async function pinRecord(peerId) {
    if (!userId) throw new Error('Unlock your E2EE identity first.');
    const db = await openStore();
    return new Promise((resolve, reject) => {
      const tx = db.transaction(PIN_STORE, 'readonly'), req = tx.objectStore(PIN_STORE).get(userId + ':' + peerId);
      req.onsuccess = () => resolve(req.result || null); req.onerror = () => reject(req.error);
      tx.oncomplete = () => db.close(); tx.onerror = () => reject(tx.error);
    });
  }
  async function writePin(peerId, value) {
    const db = await openStore();
    return new Promise((resolve, reject) => {
      const tx = db.transaction(PIN_STORE, 'readwrite');
      tx.objectStore(PIN_STORE).put({ key: userId + ':' + peerId, userId, peerId, fingerprint: value, createdAt: new Date().toISOString() });
      tx.oncomplete = () => { db.close(); resolve(true); }; tx.onerror = () => reject(tx.error);
    });
  }
  async function actualFingerprint(id) {
    assertUuid(id);
    let jwk;
    if (id === userId && publicJwk) jwk = publicJwk;
    else {
      const { data, error } = await dbClient().from('ab_e2ee_key_bundles').select('public_jwk').eq('user_id', id).single();
      if (error || !data || !validPublicJwk(data.public_jwk)) throw new Error('Public key is unavailable or invalid.');
      jwk = data.public_jwk;
    }
    const digest = new Uint8Array(await crypto.subtle.digest('SHA-256', enc.encode(canonicalJwk(jwk))));
    return Array.from(digest, b => b.toString(16).padStart(2, '0')).join('').match(/.{1,4}/g).join(' ');
  }
  async function trustPeer(peerId, expectedFingerprint) {
    assertUuid(peerId); if (peerId === userId) throw new Error('You cannot pin your own key as a contact.');
    const expected = String(expectedFingerprint || '').replace(/[^a-f0-9]/gi, '').toLowerCase();
    if (!/^[a-f0-9]{64}$/.test(expected)) throw new Error('Enter the complete 64-character SHA-256 fingerprint.');
    const actual = (await actualFingerprint(peerId)).replace(/\s/g, '').toLowerCase();
    if (actual !== expected) throw new Error('Fingerprint mismatch. Do not enable E2EE with this contact until verified.');
    const old = await pinRecord(peerId);
    if (old && old.fingerprint !== actual) throw new Error('This contact key is already pinned and has changed. A key change requires a separate identity verification.');
    await writePin(peerId, actual); publicKeyCache.delete(peerId); derivedKeyCache.delete(peerId); return true;
  }
  async function isPeerTrusted(peerId) {
    try { const pin = await pinRecord(peerId); if (!pin) return false; return pin.fingerprint === (await actualFingerprint(peerId)).replace(/\s/g, '').toLowerCase(); }
    catch (_) { return false; }
  }
  async function assertPeerTrusted(peerId) {
    if (!await isPeerTrusted(peerId)) throw new Error('Verify and pin this contact’s fingerprint before sending encrypted messages.');
  }
  async function forgetPeer(peerId) {
    assertUuid(peerId); const db = await openStore();
    return new Promise((resolve, reject) => { const tx = db.transaction(PIN_STORE, 'readwrite'); tx.objectStore(PIN_STORE).delete(userId + ':' + peerId); tx.oncomplete = () => { db.close(); resolve(true); }; tx.onerror = () => reject(tx.error); });
  }
  function safeFilename(value) {
    return String(value || 'attachment').replace(/[\\/\u0000-\u001f\u007f]/g, '_').replace(/\s+/g, ' ').trim().slice(0, 120) || 'attachment';
  }
  function attachmentAAD(from, to, meta) {
    return enc.encode(JSON.stringify({ v: 1, from, to, kind: 'attachment', name: meta.name, mime: meta.mime, size: meta.size, duration: meta.duration || 0 }));
  }
  async function sendAttachment(recipientId, blob, options = {}) {
    assertUuid(recipientId);
    if (!(blob instanceof Blob) || blob.size < 1 || blob.size > MAX_ATTACHMENT_BYTES) throw new Error('Attachment must be between 1 byte and 20 MB.');
    if (!privateKey || !userId) throw new Error('Unlock your encrypted-message key first.');
    await assertPeerTrusted(recipientId);
    const mime = String(options.mime || blob.type || 'application/octet-stream').split(';')[0].toLowerCase();
    if (!ALLOWED_ATTACHMENT_TYPES.has(mime)) throw new Error('This attachment type is not supported for E2EE.');
    const name = safeFilename(options.name || 'attachment');
    const duration = Math.max(0, Math.min(180, Math.floor(Number(options.duration) || 0)));
    const meta = { name, mime, size: blob.size, duration };
    const aad = attachmentAAD(userId, recipientId, meta);
    const fileKeyBytes = bytes(32), fileKey = await crypto.subtle.importKey('raw', fileKeyBytes, { name: 'AES-GCM' }, false, ['encrypt','decrypt']);
    const fileIv = bytes(12), encryptedBytes = await crypto.subtle.encrypt({ name: 'AES-GCM', iv: fileIv, additionalData: aad }, fileKey, await blob.arrayBuffer());
    const peer = await getPublicKey(recipientId), pairKey = await deriveAes(peer, userId, recipientId), keyIv = bytes(12);
    const wrappedKey = await crypto.subtle.encrypt({ name: 'AES-GCM', iv: keyIv, additionalData: aad }, pairKey, fileKeyBytes);
    fileKeyBytes.fill(0);
    const path = userId + '/' + recipientId + '/' + crypto.randomUUID() + '.abenc';
    const storage = dbClient().storage.from('ab-e2ee-files');
    const uploaded = await storage.upload(path, new Blob([encryptedBytes], { type: 'application/octet-stream' }), { upsert: false, contentType: 'application/octet-stream', cacheControl: 'no-store' });
    if (uploaded.error) throw uploaded.error;
    const envelope = { __ab_e2ee: 1, v: 1, kind: 'attachment', from: userId, to: recipientId, attachment: { ...meta, path, iv: b64(fileIv), keyIv: b64(keyIv), wrappedKey: b64(wrappedKey) } };
    try {
      const { data, error } = await dbClient().from('ab_e2ee_messages').insert({ sender_id: userId, receiver_id: recipientId, envelope }).select('id,created_at').single();
      if (error) throw error;
      return data;
    } catch (error) { await storage.remove([path]).catch(() => {}); throw error; }
  }
  async function downloadAttachment(messageId) {
    if (!privateKey || !userId) throw new Error('Unlock your E2EE identity first.');
    if (typeof messageId !== 'string' || !/^[0-9a-f-]{36}$/i.test(messageId)) throw new Error('Invalid encrypted attachment ID.');
    const { data: row, error } = await dbClient().from('ab_e2ee_messages').select('id,sender_id,receiver_id,envelope').eq('id', messageId).single();
    if (error || !row) throw new Error('Encrypted attachment is unavailable.');
    if (row.sender_id !== userId && row.receiver_id !== userId) throw new Error('You are not a participant in this attachment.');
    const env = row.envelope, meta = env?.attachment;
    if (env?.__ab_e2ee !== 1 || env?.kind !== 'attachment' || env.from !== row.sender_id || env.to !== row.receiver_id || !meta || typeof meta.path !== 'string') throw new Error('Invalid encrypted attachment envelope.');
    if (!/^[0-9a-f-]{36}\/[0-9a-f-]{36}\/[0-9a-f-]{36}\.abenc$/i.test(meta.path) || !meta.path.startsWith(env.from + '/' + env.to + '/')) throw new Error('Invalid encrypted attachment path.');
    const cleanMeta = { name: safeFilename(meta.name), mime: String(meta.mime || '').toLowerCase(), size: Number(meta.size), duration: Number(meta.duration) || 0 };
    if (!ALLOWED_ATTACHMENT_TYPES.has(cleanMeta.mime) || !Number.isSafeInteger(cleanMeta.size) || cleanMeta.size < 1 || cleanMeta.size > MAX_ATTACHMENT_BYTES) throw new Error('Invalid encrypted attachment metadata.');
    const aad = attachmentAAD(env.from, env.to, cleanMeta);
    const peerId = env.from === userId ? env.to : env.from;
    await assertPeerTrusted(peerId);
    const peer = await getPublicKey(peerId); const pairKey = await deriveAes(peer, env.from, env.to);
    const rawKey = await crypto.subtle.decrypt({ name: 'AES-GCM', iv: unb64(meta.keyIv), additionalData: aad }, pairKey, unb64(meta.wrappedKey));
    const fileKey = await crypto.subtle.importKey('raw', rawKey, { name: 'AES-GCM' }, false, ['decrypt']);
    const { data: encryptedBlob, error: downloadError } = await dbClient().storage.from('ab-e2ee-files').download(meta.path);
    if (downloadError || !encryptedBlob) throw new Error('Could not fetch encrypted attachment.');
    if (encryptedBlob.size > MAX_ATTACHMENT_BYTES + 16) throw new Error('Encrypted attachment exceeds the allowed size.');
    const clear = await crypto.subtle.decrypt({ name: 'AES-GCM', iv: unb64(meta.iv), additionalData: aad }, fileKey, await encryptedBlob.arrayBuffer());
    if (clear.byteLength !== cleanMeta.size) throw new Error('Decrypted attachment size does not match its authenticated metadata.');
    return { blob: new Blob([clear], { type: cleanMeta.mime }), name: cleanMeta.name, mime: cleanMeta.mime, duration: cleanMeta.duration };
  }
  async function publishPublicKey() {
    if (!validPublicJwk(publicJwk)) throw new Error('The local public key is invalid.');
    const { error } = await dbClient().from('ab_e2ee_key_bundles').upsert({ user_id: userId, public_jwk: publicJwk, key_version: 1, updated_at: new Date().toISOString() }, { onConflict: 'user_id' });
    if (error) throw error;
  }
  async function init(passphrase) {
    if (!crypto?.subtle || !indexedDB) throw new Error('This browser does not support the required secure cryptography.');
    await currentUser();
    const record = await store('readonly', s => s.get(userId));
    if (record) { await unlockRecord(record, passphrase); await publishPublicKey(); return { created: false, userId }; }
    const pair = await crypto.subtle.generateKey({ name: 'ECDH', namedCurve: 'P-256' }, true, ['deriveBits']);
    const priv = await crypto.subtle.exportKey('jwk', pair.privateKey);
    publicJwk = await crypto.subtle.exportKey('jwk', pair.publicKey); privateKey = pair.privateKey;
    const wrapped = await wrapPrivate(priv, passphrase);
    await store('readwrite', s => s.put(wrapped)); await publishPublicKey();
    return { created: true, userId };
  }
  async function fingerprint(id = userId) { return actualFingerprint(id); }
  async function getPublicKey(id) {
    assertUuid(id);
    const cached = publicKeyCache.get(id);
    if (cached && Date.now() - cached.checkedAt < 30000) return cached.key;
    const { data, error } = await dbClient().from('ab_e2ee_key_bundles').select('public_jwk,key_version').eq('user_id', id).single();
    if (error || !data || !validPublicJwk(data.public_jwk)) throw new Error('The recipient has not enabled encrypted messaging or has an invalid public key.');
    const digest = new Uint8Array(await crypto.subtle.digest('SHA-256', enc.encode(canonicalJwk(data.public_jwk))));
    const current = Array.from(digest, b => b.toString(16).padStart(2, '0')).join('');
    const pin = await pinRecord(id);
    if (pin && pin.fingerprint !== current) { publicKeyCache.delete(id); derivedKeyCache.delete(id); throw new Error('Contact E2EE key changed. Stop messaging and verify the new fingerprint out of band.'); }
    if (cached && cached.fingerprint !== current) derivedKeyCache.delete(id);
    const imported = await crypto.subtle.importKey('jwk', data.public_jwk, { name: 'ECDH', namedCurve: 'P-256' }, false, []);
    publicKeyCache.set(id, { key: imported, fingerprint: current, checkedAt: Date.now() }); return imported;
  }
  async function deriveAes(peerPublic, sender, recipient) {
    const bits = await crypto.subtle.deriveBits({ name: 'ECDH', public: peerPublic }, privateKey, 256);
    const base = await crypto.subtle.importKey('raw', bits, 'HKDF', false, ['deriveKey']);
    const info = enc.encode('AppleBook E2EE v1|' + [sender, recipient].sort().join('|'));
    return crypto.subtle.deriveKey({ name: 'HKDF', hash: 'SHA-256', salt: enc.encode('AppleBook secure chat'), info }, base,
      { name: 'AES-GCM', length: 256 }, false, ['encrypt', 'decrypt']);
  }
  async function encryptFor(recipientId, plaintext) {
    assertUuid(recipientId);
    if (enc.encode(String(plaintext)).length > 4000) throw new Error('Encrypted messages are limited to 4,000 UTF-8 bytes.');
    if (!privateKey || !userId) throw new Error('Unlock your encrypted-message key first.');
    await assertPeerTrusted(recipientId);
    const peer = await getPublicKey(recipientId), key = await deriveAes(peer, userId, recipientId), iv = bytes(12);
    const aad = enc.encode(JSON.stringify({ v: 1, from: userId, to: recipientId }));
    const ciphertext = await crypto.subtle.encrypt({ name: 'AES-GCM', iv, additionalData: aad }, key, enc.encode(String(plaintext)));
    return { __ab_e2ee: 1, v: 1, from: userId, to: recipientId, iv: b64(iv), ciphertext: b64(ciphertext) };
  }
  async function decrypt(envelope) {
    if (!privateKey || !userId) throw new Error('Unlock your encrypted-message key first.');
    if (!envelope || envelope.__ab_e2ee !== 1 || envelope.v !== 1 || (envelope.to !== userId && envelope.from !== userId)) throw new Error('Invalid encrypted message envelope.');
    const peerId = envelope.from === userId ? envelope.to : envelope.from;
    assertUuid(envelope.from); assertUuid(envelope.to);
    if (envelope.from === envelope.to || typeof envelope.iv !== 'string' || envelope.iv.length > 32 || typeof envelope.ciphertext !== 'string' || envelope.ciphertext.length > 12000) throw new Error('Invalid encrypted message payload.');
    await assertPeerTrusted(peerId);
    const peer = await getPublicKey(peerId), key = await deriveAes(peer, envelope.from, envelope.to);
    const aad = enc.encode(JSON.stringify({ v: 1, from: envelope.from, to: envelope.to }));
    const clear = await crypto.subtle.decrypt({ name: 'AES-GCM', iv: unb64(envelope.iv), additionalData: aad }, key, unb64(envelope.ciphertext));
    return dec.decode(clear);
  }
  async function sendEncrypted(recipientId, plaintext) {
    const envelope = await encryptFor(recipientId, plaintext);
    const { data, error } = await dbClient().from('ab_e2ee_messages').insert({ sender_id: userId, receiver_id: recipientId, envelope }).select('id,created_at').single();
    if (error) throw error; return data;
  }
  async function decodeRows(rows) {
    return Promise.all((rows || []).map(async row => {
      try {
        if (row.envelope?.kind === 'attachment') return { id: row.id, from: row.sender_id, to: row.receiver_id, createdAt: row.created_at, readAt: row.read_at || null, text: '🔒 Encrypted attachment', kind: 'attachment', attachment: { name: safeFilename(row.envelope.attachment?.name), mime: String(row.envelope.attachment?.mime || ''), size: Number(row.envelope.attachment?.size) || 0, duration: Number(row.envelope.attachment?.duration) || 0 }, decryptError: false };
        return { id: row.id, from: row.sender_id, to: row.receiver_id, createdAt: row.created_at, readAt: row.read_at || null, text: await decrypt(row.envelope), kind: 'text', decryptError: false };
      }
      catch (_) { return { id: row.id, from: row.sender_id, to: row.receiver_id, createdAt: row.created_at, readAt: row.read_at || null, text: '[Unable to decrypt this message — verify the contact fingerprint and recovery key.]', decryptError: true }; }
    }));
  }
  async function listEncrypted(peerId, limit = 100) {
    assertUuid(peerId);
    if (!privateKey || !userId) throw new Error('Unlock your encrypted-message key first.');
    const { data, error } = await dbClient().from('ab_e2ee_messages').select('id,sender_id,receiver_id,envelope,created_at,read_at')
      .or('and(sender_id.eq.' + userId + ',receiver_id.eq.' + peerId + '),and(sender_id.eq.' + peerId + ',receiver_id.eq.' + userId + ')')
      .order('created_at', { ascending: true }).limit(Math.min(200, Math.max(1, limit)));
    if (error) throw error; return decodeRows(data);
  }
  async function listEncryptedMetadata(limit = 300) {
    const id = userId || await currentUser();
    const { data, error } = await dbClient().from('ab_e2ee_messages').select('id,sender_id,receiver_id,created_at,read_at')
      .or('sender_id.eq.' + id + ',receiver_id.eq.' + id).order('created_at', { ascending: false }).limit(Math.min(500, Math.max(1, limit)));
    if (error) throw error;
    return (data || []).map(row => ({ id: row.id, from: row.sender_id, to: row.receiver_id, createdAt: row.created_at, readAt: row.read_at || null }));
  }
  async function listAllEncrypted(limit = 300) {
    if (!privateKey || !userId) throw new Error('Unlock your encrypted-message key first.');
    const { data, error } = await dbClient().from('ab_e2ee_messages').select('id,sender_id,receiver_id,envelope,created_at,read_at')
      .or('sender_id.eq.' + userId + ',receiver_id.eq.' + userId).order('created_at', { ascending: false }).limit(Math.min(500, Math.max(1, limit)));
    if (error) throw error; const rows = await decodeRows(data); return rows.reverse();
  }
  async function markRead(peerId) {
    assertUuid(peerId); if (!userId) await currentUser();
    const { error } = await dbClient().from('ab_e2ee_messages').update({ read_at: new Date().toISOString() }).eq('sender_id', peerId).eq('receiver_id', userId).is('read_at', null);
    if (error) throw error;
  }
  function subscribe(peerId, callback) {
    assertUuid(peerId);
    const channel = dbClient().channel('ab-e2ee-' + userId + '-' + peerId).on('postgres_changes', { event: 'INSERT', schema: 'public', table: 'ab_e2ee_messages', filter: 'receiver_id=eq.' + userId }, async payload => {
      const row = payload.new; if (row.sender_id !== peerId) return;
      try { callback({ id: row.id, from: row.sender_id, to: row.receiver_id, createdAt: row.created_at, text: await decrypt(row.envelope) }); }
      catch (error) { callback(null, error); }
    }).subscribe();
    return () => dbClient().removeChannel(channel);
  }
  async function exportRecovery(passphrase) {
    if (!privateKey || !userId) throw new Error('Unlock your key first.');
    const jwk = await crypto.subtle.exportKey('jwk', privateKey);
    const record = await wrapPrivate(jwk, passphrase);
    return new Blob([JSON.stringify({ format: 'applebook-e2ee-recovery', ...record }, null, 2)], { type: 'application/json' });
  }
  async function restoreRecovery(file, passphrase) {
    if (!file || file.size > 65536) throw new Error('Recovery file is invalid or too large.');
    const record = JSON.parse(await file.text());
    if (record.format !== 'applebook-e2ee-recovery' || record.version !== 1 || !validPublicJwk(record.publicJwk) || typeof record.ciphertext !== 'string' || record.ciphertext.length > 12000) throw new Error('Unsupported or malformed recovery file.');
    await currentUser(); if (record.userId !== userId) throw new Error('This recovery file belongs to another account.');
    await unlockRecord(record, passphrase); publicKeyCache.clear(); derivedKeyCache.clear(); await store('readwrite', s => s.put(record)); await publishPublicKey();
    return { restored: true, userId };
  }
  function lock() { privateKey = null; publicJwk = null; userId = null; publicKeyCache.clear(); derivedKeyCache.clear(); }
  window.ABESecureChat = Object.freeze({ init, fingerprint, trustPeer, isPeerTrusted, forgetPeer, encryptFor, decrypt, sendEncrypted, sendAttachment, downloadAttachment, listEncrypted, listEncryptedMetadata, listAllEncrypted, markRead, subscribe, exportRecovery, restoreRecovery, hasLocalKey: async () => { const id = await currentUser(); return !!(await store('readonly', s => s.get(id))); }, isUnlocked: () => !!privateKey, lock });
})();
