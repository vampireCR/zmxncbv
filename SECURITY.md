# Apple Book — Security & deployment notes (v40)

## Security model and hosting boundaries

Apple Book is a static browser application backed by Supabase. The browser bundle contains only the Supabase project URL and publishable key; these are public identifiers, not secrets. Authorization must be enforced by Supabase Auth, SQL grants, RLS and Storage policies. Never put a service-role key, VAPID private key, recovery file or user private key in the static site.

GitHub Pages cannot close host ports, run trusted server functions, control arbitrary HTTP response headers, or act as a Web Push sender. Network scan results for the Pages origin describe GitHub's infrastructure. The supplied `netlify.toml` and `netlify/functions/push-send.mjs` are the deployable path for response headers and trusted push delivery. Only a server or edge provider under your control can filter ingress ports; a Cloudflare proxy can shield the origin only when the origin is not directly reachable or origin access is otherwise restricted.

`_headers` is a Netlify-style header file, not a GitHub Pages configuration. GitHub Pages may ignore it. The Netlify header policy intentionally still permits legacy inline script/style behavior; it is not a nonce-only CSP. The CSP in the response headers must be verified in browser DevTools after deployment. `frame-ancestors` cannot be enforced from a CSP meta tag; it must be an HTTP response header.

## Implemented controls in this source tree

- `applebook-e2ee.js` integrates authenticated one-to-one encrypted text and binary attachments into the existing chat flow. It uses P-256 ECDH, HKDF-SHA-256, AES-256-GCM, authenticated metadata and a fresh random content key for each attachment. Encrypted media is uploaded as ciphertext to the private `ab-e2ee-files` bucket. Voice recording uses the same encrypted-attachment path when E2EE mode is enabled.
- A private key is wrapped with PBKDF2-HMAC-SHA-256 (310,000 iterations) + AES-256-GCM before IndexedDB storage. Recovery JSON is encrypted and requires the passphrase. The app offers recovery export after creating/restoring/unlocking an identity.
- Peer fingerprints are pinned locally. Compare them with the contact using an independent trusted channel before sending. A changed pinned public key blocks sends until re-verified.
- The chat composer supports MediaRecorder format selection, HTTPS/microphone permission checks, cancellation, duration and size limits, preview, and cleanup of tracks/timers/object URLs. Image uploads in JPEG/PNG/WebP are resized and converted to WebP when beneficial; GIF is not transcoded.
- Web Push registration is account-bound in `ab_push_subscriptions`. `netlify/functions/push-send.mjs` authenticates the user token, verifies that the sender owns the message, checks endpoint hosts, applies server-side rate limiting and sends generic notifications without message content. The Service Worker handles push display and click navigation.
- Variable-height virtualization is connected to direct-message history, the home feed and Blogs. Contacts, admin tables and other small/profile lists remain conventional DOM lists.
- Telegram-shell CSS, icon registry, built-in layout catalogue and user layout data are outside the main `applebook-tg.js` file. The remaining application core still has shared state and is not yet a fully isolated ES-module architecture.
- `applebook-xss-guard.js` sanitizes legacy HTML-string insertion at the DOM boundary, including `innerHTML`, `outerHTML`, `insertAdjacentHTML`, template HTML and `Range.createContextualFragment`. It filters event attributes/URL schemes/CSS and allows only a constrained YouTube privacy-enhanced embed. This is defense-in-depth, not proof of zero XSS paths.
- Supabase migrations define participant-scoped access for messages/E2EE, private attachment buckets, user/profile/content access controls, push throttles, and an additional migration that narrows existing PUBLIC/anon RLS policy targets.

## E2EE limitations that remain by design

This is a first-generation one-to-one protocol, not a formally audited Signal implementation. It uses static P-256 ECDH identity keys: it does not provide forward secrecy or post-compromise security. There are no groups, Double Ratchet, multi-device sessions, server-authenticated key transparency, or automatic identity-change recovery. A compromised browser, malicious extension, XSS, or compromised endpoint can access plaintext after decryption. Fingerprint verification out of band is mandatory. Old plaintext history is not retroactively encrypted. Losing both the local key and the encrypted recovery file/passphrase means losing access to existing ciphertext.

## Supabase migrations and RLS caution

Apply migrations in filename/timestamp order on a staging project after a backup. `202612260004_public_schema_privilege_sweep.sql` enables RLS on every public-schema base table and revokes implicit PUBLIC/anon table grants; tables without an applicable policy fail closed. `202612260005_policy_role_tightening.sql` narrows existing policy roles while preserving their expressions. `202612260006_public_function_execute_allowlist.sql` revokes direct function execution by default and re-grants only the current authenticated application RPCs and server-only push RPCs. These migrations do not prove every existing policy predicate is correct or cover every non-public object; inspect the live inventory before production use. Run `SECURITY-POLICY-INVENTORY.sql` and review its result sets against the live schema before production use.

The application and migrations were not connected to the live Supabase project in this work session. A successful local parse does not prove the migration will apply to your exact deployed schema, nor that every UI operation still has the intended permissions. Test using two distinct accounts and verify both positive and negative access cases.

## Web Push deployment requirements

Deploy through Netlify (or port the function to a trusted edge runtime) and set these server-only variables:

- `SUPABASE_URL`
- `SUPABASE_SERVICE_ROLE_KEY`
- `VAPID_PUBLIC_KEY`
- `VAPID_PRIVATE_KEY`
- `VAPID_SUBJECT` (for example `mailto:security@example.com`)
- `SITE_ORIGIN` (the exact HTTPS origin serving the deployed site)

Set the matching public VAPID key in the `ab-vapid-public-key` meta element in `index.html`. Never put the private key in browser code. Deploy the function, run the push enable/disable flow, and test delivery/expired-subscription cleanup on real browsers. GitHub Pages alone cannot host this sender.

## Validation boundary

The included scripts check JavaScript syntax, inline script syntax, static secret patterns, selected dangerous APIs and build output. They do not replace a live browser security test, SQL execution, penetration test, accessibility audit, Lighthouse profile, or cross-device testing. The audit report deliberately records remaining legacy HTML-string sinks rather than claiming they were eliminated.


## v40 runtime XSS hardening

The HTML sink guard now also checks URL-bearing DOM properties (`href`, `src`, `action`, `formAction`, `poster`, object `data`), attribute-node mutation APIs, ShadowRoot HTML and document.write. This reduces bypass paths but does not certify zero DOM-XSS: legacy templates still exist, and browser-based hostile-input tests remain a required release gate.
