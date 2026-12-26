# Security implementation notes — v40

## End-to-end encrypted messaging

- P-256 ECDH identity pairs are generated in the browser. A private JWK is wrapped using PBKDF2-HMAC-SHA-256 (310,000 iterations) and AES-256-GCM before storage in IndexedDB.
- Recovery files contain an encrypted private-key record; importing requires the same account ID and passphrase.
- Pairwise keys are derived with HKDF-SHA-256. Text uses AES-256-GCM with a fresh 96-bit nonce and sender/recipient authenticated data.
- Binary attachments (including voice) use a random 256-bit AES-GCM content key and nonce. The content key is wrapped using the conversation key; metadata is authenticated. Only ciphertext is uploaded to the private `ab-e2ee-files` Storage bucket.
- Public-key fingerprints are SHA-256 values pinned locally. Users must independently compare fingerprints. A mismatch blocks decryption/sending.
- Encrypted rows and attachment metadata are hydrated into existing chat UI; attachment bytes are downloaded and decrypted only on the client. Realtime rows trigger in-app/system notifications without exposing the message body to push.

This remains a first-generation static-identity protocol. It has no forward secrecy, Double Ratchet, group E2EE, multi-device key continuity, server-authenticated transparency or formally audited implementation. Browser compromise/XSS can capture plaintext or keys while the app is unlocked. Legacy history remains plaintext.

## Web Push

- Client registration uses the Service Worker PushManager and stores a subscription under the currently authenticated account.
- `disable()` removes the account-owned server row before unsubscribing the browser to avoid a stale server registration on database failure.
- `isEnabled()` verifies both the current account's browser subscription and its matching Supabase row.
- The Netlify function verifies the bearer token, message sender ownership, receiver ID and approved Web Push endpoint hosts. It uses the service-role credential only server-side and limits payloads to generic notification text.
- Push sending requires Netlify deployment, VAPID values and the exact allowed `SITE_ORIGIN`. This cannot run on GitHub Pages alone.

## RLS and Storage

- Existing migrations scope profiles, friendship relationships, user state, content, reactions, normal messages, E2EE messages, push subscriptions and private Storage buckets.
- `202612260005_policy_role_tightening.sql` rewrites existing RLS policies that target `PUBLIC` or `anon`, converting PUBLIC to `authenticated` and removing `anon` while retaining policy predicates, commands and permissive/restrictive modes. It also revokes anonymous privileges on Storage tables and anonymous execution on existing SECURITY DEFINER routines.
- `SECURITY-POLICY-INVENTORY.sql` reports RLS flags, table grants, policy expressions, SECURITY DEFINER privileges, views, Storage buckets and sequence grants.

The public-schema sweep enables RLS on every public base table and removes implicit PUBLIC/anon table grants; tables without an applicable policy fail closed. The function allowlist revokes direct function execution by default and re-grants only the current app RPCs and server-only push RPCs. This still does not certify every existing policy predicate or any tables/views outside the inspected schemas. Review the live inventory after applying to staging.

## XSS mitigation

The early-loaded `applebook-xss-guard.js` guards HTML-string DOM sinks (`innerHTML`, `outerHTML`, `insertAdjacentHTML`, template/ShadowRoot HTML and contextual fragments), reflected URL properties, Attr mutation APIs and document.write. It strips dangerous markup/attributes/URL schemes/CSS, constrains iframe embeds, and hardens `_blank` links. Trusted Types enforcement is enabled in the supplied CSP with narrowly named parser/output/script-URL policies. Legacy source templates still produce HTML strings and remain a defense-in-depth risk; continue migrating them to `createElement`/`textContent` and run browser DOM-XSS tests.
