import { webcrypto } from 'node:crypto';
import assert from 'node:assert/strict';

const crypto = webcrypto;
const encoder = new TextEncoder();
const decoder = new TextDecoder();
const aliceId = '11111111-1111-4111-8111-111111111111';
const bobId = '22222222-2222-4222-8222-222222222222';
const salt = encoder.encode('AppleBook secure chat');
const info = encoder.encode('AppleBook E2EE v1|' + [aliceId, bobId].sort().join('|'));

async function derivePairwise(privateKey, peerPublicKey) {
  const bits = await crypto.subtle.deriveBits({ name: 'ECDH', public: peerPublicKey }, privateKey, 256);
  const material = await crypto.subtle.importKey('raw', bits, 'HKDF', false, ['deriveKey']);
  return crypto.subtle.deriveKey({ name: 'HKDF', hash: 'SHA-256', salt, info }, material,
    { name: 'AES-GCM', length: 256 }, false, ['encrypt', 'decrypt']);
}

const alice = await crypto.subtle.generateKey({ name: 'ECDH', namedCurve: 'P-256' }, true, ['deriveBits']);
const bob = await crypto.subtle.generateKey({ name: 'ECDH', namedCurve: 'P-256' }, true, ['deriveBits']);
const alicePairKey = await derivePairwise(alice.privateKey, bob.publicKey);
const bobPairKey = await derivePairwise(bob.privateKey, alice.publicKey);
const plainText = 'Apple Book E2EE round-trip check';
const textIv = crypto.getRandomValues(new Uint8Array(12));
const aad = encoder.encode(JSON.stringify({ v: 1, from: aliceId, to: bobId }));
const cipherText = await crypto.subtle.encrypt({ name: 'AES-GCM', iv: textIv, additionalData: aad }, alicePairKey, encoder.encode(plainText));
const recoveredText = await crypto.subtle.decrypt({ name: 'AES-GCM', iv: textIv, additionalData: aad }, bobPairKey, cipherText);
assert.equal(decoder.decode(recoveredText), plainText);

const attachment = new Uint8Array(4096); crypto.getRandomValues(attachment);
const fileKeyRaw = crypto.getRandomValues(new Uint8Array(32));
const fileKey = await crypto.subtle.importKey('raw', fileKeyRaw, { name: 'AES-GCM' }, false, ['encrypt', 'decrypt']);
const fileIv = crypto.getRandomValues(new Uint8Array(12));
const attachmentAad = encoder.encode(JSON.stringify({ v: 1, from: aliceId, to: bobId, kind: 'attachment', name: 'voice.webm', mime: 'audio/webm', size: attachment.byteLength, duration: 5 }));
const encryptedAttachment = await crypto.subtle.encrypt({ name: 'AES-GCM', iv: fileIv, additionalData: attachmentAad }, fileKey, attachment);
const wrapIv = crypto.getRandomValues(new Uint8Array(12));
const wrappedFileKey = await crypto.subtle.encrypt({ name: 'AES-GCM', iv: wrapIv, additionalData: attachmentAad }, alicePairKey, fileKeyRaw);
const unwrappedFileKeyRaw = await crypto.subtle.decrypt({ name: 'AES-GCM', iv: wrapIv, additionalData: attachmentAad }, bobPairKey, wrappedFileKey);
const unwrappedFileKey = await crypto.subtle.importKey('raw', unwrappedFileKeyRaw, { name: 'AES-GCM' }, false, ['decrypt']);
const recoveredAttachment = new Uint8Array(await crypto.subtle.decrypt({ name: 'AES-GCM', iv: fileIv, additionalData: attachmentAad }, unwrappedFileKey, encryptedAttachment));
assert.deepEqual(recoveredAttachment, attachment);

await assert.rejects(() => crypto.subtle.decrypt({ name: 'AES-GCM', iv: fileIv, additionalData: encoder.encode('tampered metadata') }, unwrappedFileKey, encryptedAttachment));
console.log('E2EE primitive round-trip passed: P-256 ECDH, HKDF-SHA-256, AES-256-GCM text, wrapped attachment key, attachment decrypt and AAD tamper rejection.');
