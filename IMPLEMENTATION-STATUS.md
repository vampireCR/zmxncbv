# Apple Book — implementation status (v41)

## v41 chat stability update

- Chat scroll resets and repeated same-route entrance animation have been corrected.
- Virtual-list anchor preservation now applies to element-scrolled chats as well as window-scrolled feeds/blog lists.
- The E2EE and browser-notification controls have been moved out of the composer into Me → Privacy & Security.


## Integrated in this source revision

- Existing E2EE mode is connected to the existing chat composer, message hydration, read receipts and Supabase Realtime. Text is stored as an encrypted envelope in `ab_e2ee_messages` without a plaintext fallback while E2EE is enabled.
- Photos, files and voice are supported as encrypted binary attachments. The app encrypts each attachment with a fresh AES-256-GCM content key, wraps that key for the conversation using the pairwise ECDH-derived key, and stores only ciphertext in the private `ab-e2ee-files` bucket. Audio is decrypted locally for playback. Legacy messages remain in their original storage format.
- P-256 ECDH identity setup, PBKDF2/AES-GCM local private-key wrapping, encrypted recovery JSON import/export, local peer fingerprint pins and identity-change blocking are implemented.
- Voice recording supports MediaRecorder codec negotiation, permission/error states, a visible recording timer, cancel, preview, size/duration limits, and media cleanup. E2EE conversations route voice through the encrypted attachment sender.
- Web Push browser registration and a Netlify server function are present. The function validates the authenticated sender and target message, constrains provider endpoints, rate-limits calls and sends content-free notifications. Service Worker push display/click handling is included.
- Virtual scrolling is integrated into direct-message history, the home feed and Blogs. The Blogs mode switch now remounts the list after changing its data set.
- The Telegram shell's CSS, icon registry, built-in layout catalogue and user layout data are separated from the primary `applebook-tg.js` file. The 120 KB optional user-layout catalogue is now loaded on demand only when the Layouts panel is opened; the main application IIFE remains coupled through shared legacy globals.
- The runtime HTML guard covers `innerHTML`, `outerHTML`, `insertAdjacentHTML`, template/ShadowRoot HTML and `Range.createContextualFragment`; it also guards reflected URL properties, Attr mutation APIs, `document.write`, iframe policy, URL filtering and event-handler filtering.
- JPEG/PNG/WebP chat uploads are decoded, resized to a maximum 1920px edge and WebP-compressed when useful. GIFs are preserved. Encrypted files have a 20 MB client-side cap and server-side bucket cap.
- Supabase migrations `202612260004` through `202612260006` enable RLS across public base tables, narrow existing PUBLIC/anon policy targets, and apply a default-deny public-function execute allowlist. A read-only live-schema inventory is included.
- Cache version is advanced to `applebook-shell-v40-complete-hardening`; the optional layout catalogue is included in build output but deliberately excluded from the initial Service Worker precache.

## Boundaries to retain in mind

- This E2EE protocol is P-256 ECDH (not X25519), HKDF-SHA-256 and AES-256-GCM. It is 1:1 and does not include forward secrecy, Double Ratchet, groups, multi-device synchronization or key transparency. Fingerprints must be verified out of band. Old plaintext messages are not migrated.
- The public-schema privilege sweep enables RLS on every public base table and removes implicit PUBLIC/anon table grants; unknown tables without applicable policies fail closed. Follow-up migrations narrow existing policy roles and allowlist direct public-schema RPC execution. This does not prove every existing policy predicate is correct; review the live inventory and test all application flows.
- `applebook-tg.js` is smaller and has several large concerns extracted, but its remaining core IIFE is still coupled. Further extraction should be done against browser regression tests, not by splitting arbitrary source ranges.
- The sanitizer is a runtime mitigation. Legacy HTML string templates remain in source and are counted by `scripts/security-audit.mjs`; the project must continue converting templates to DOM construction and testing hostile input.
- Web Push needs a deployed Netlify function and real VAPID/Supabase environment values. GitHub Pages cannot execute the sender function.

## Apply migrations in timestamp order

1. `202612150001_chronicle_features.sql`
2. `202612150002_chronicle_table_names.sql`
3. `202612150003_profile_gif_storage.sql`
4. `202612250004_security_e2ee_push_rls.sql`
5. `202612260001_e2ee_realtime_rate_limits.sql`
6. `202612260002_private_profile_rls.sql`
7. `202612260003_push_reliability_and_storage_rls.sql`
8. `202612260004_public_schema_privilege_sweep.sql`
9. `202612260005_policy_role_tightening.sql`
10. `202612260006_public_function_execute_allowlist.sql`

Back up the project, apply these to staging first, and run `SECURITY-POLICY-INVENTORY.sql` before and after. Then test with two separate accounts.

## Checks performed for this archive

- JavaScript syntax checks for project modules and inline script blocks.
- Static security scan for dynamic-code execution patterns and service-role strings outside server files.
- Clean static-site build and local asset-reference/precache checks.
- Static review of the new policy-tightening migration and updated push lifecycle.

No live Supabase migration, production Netlify deployment, real Web Push delivery, physical iOS/Android device test, browser DOM-XSS corpus, formal penetration test, Lighthouse run or measured FPS benchmark was performed in this environment. The local Chromium headless smoke attempt did not complete, so it is not counted as a browser test.
