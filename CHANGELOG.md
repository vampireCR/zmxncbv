# Apple Book — Winter / Reliability Update

## Applied
- Service Worker cache version advanced to `applebook-shell-v31-winter-ridge`.
- Static same-origin assets now use stale-while-revalidate; navigations use network-first with an offline shell fallback. Failed/non-OK responses are not cached.
- Added a lightweight accumulated snow ridge to the existing winter canvas for the Telegram-style bottom navigation. It reads the `#tg-bar` geometry, maintains a bounded heightmap, clears snow under pointer/touch movement, and shares the existing animation loop. Canvas remains pointer-events:none, so tab buttons remain clickable.
- Moved audit/deployment notes out of the public site root into `.github/` while retaining the anti-blue design rules.
- Added `SECURITY.md` with hosting constraints, manual controls and residual risks; added a Netlify header baseline in `netlify.toml`.
- Preserved the existing theme implementation and graphite/silver/ice/burgundy palette.

## Source-audit findings
- The large Telegram shell is a monolithic script (~313 KB); splitting it safely requires module boundary and runtime regression testing. It was not mechanically split because it exposes shared globals and inline handlers.
- `index.html` contains substantial inline scripts and HTML-string rendering; a strict nonce-only CSP and complete XSS remediation cannot be claimed without a full render-path refactor.
- The existing Service Worker previously used network-first for every asset and cached responses without checking `ok`; corrected as above.
- Existing `cloud.js` uses a browser Supabase publishable/anon key. No service-role credential was found in browser code. The Edge Function references an environment secret server-side.
- Supplied migrations do not contain the base message/post/repost schema or all existing RLS policies. No speculative destructive RLS changes were made.

## Not implemented / requires backend and integration work
- Reliable MediaRecorder voice composer with cross-browser codec fallback, upload lifecycle, playback progress/speed, and unread voice events.
- Web Push delivery (requires VAPID keys, subscription storage, and a trusted sender); GitHub Pages alone cannot send push.
- End-to-end encryption (X25519/ECDH + AES-GCM), key recovery/device linking, server-verified passkeys, TOTP UI, account/session management, breached-password k-anonymity checks, and robust server-side rate limiting.
- Full chat/feed virtualization and splitting/minifying the Telegram monolith; these require UI regression testing against live data.
- A measured 60 FPS guarantee or before/after Core Web Vitals. No browser profiler, test device, live backend, or production telemetry was available.

## Validation
- `node --check` passed for every shipped JavaScript file after changes.
- ZIP asset references were reviewed at source level. No live-browser, iOS, Android, Supabase, or cross-account privacy test was run.

## 2026-12-25 — Voice messaging hardening pass

- Replaced the former one-tap recording/upload path with an explicit record → stop → preview → send/cancel flow.
- Added MediaRecorder MIME negotiation for WebM/Opus, Ogg/Opus, MP4 and AAC where supported; added permission/device error handling, a three-minute cap, an 8 MB cap, and deterministic microphone-track cleanup.
- Added a dedicated authenticated Supabase Storage upload path for voice blobs. Voice media remains in the existing `message-files` bucket and is referenced by `messages.image_path`; failed message inserts trigger best-effort object cleanup.
- Realtime notifications now distinguish audio attachments by file extension and can show an OS notification when permission has already been granted, plus optional vibration while the page is hidden.
- Bumped the Service Worker cache to `applebook-shell-v32-voice-preview`.
- This pass does **not** claim E2EE, Web Push delivery, a complete RLS rewrite, full list virtualization, or a complete XSS remediation. See `IMPLEMENTATION-STATUS.md` and `SECURITY.md`.

## 2026-12-25 — security foundation follow-up
- Added separate E2EE primitives and ciphertext tables; see `SECURITY-IMPLEMENTATION-STATUS.md` for critical integration and key-verification limitations.
- Added optional Netlify Web Push server delivery, client subscription helper, and Service Worker push handling.
- Tightened RLS for direct messages and the `message-files` bucket in migration `202612250004_security_e2ee_push_rls.sql`.
- Added an opt-in virtual-list primitive; existing chat/feed renderers are not yet virtualized.
- Added a static XSS sink inventory in `XSS-AUDIT-STATUS.md`; full sink elimination is not complete.

## 2026-12-26 — v35 completion pass

- Connected E2EE text messages to the existing chat flow with per-chat explicit mode, no plaintext fallback, key unlock/recovery UI, fingerprint display, encrypted history hydration, encrypted read receipts and Realtime refresh.
- Added encrypted-message push support and push enable/disable controls.
- Added database-side message rate limiting and encrypted-message Realtime/read-receipt migration.
- Added runtime HTML sink sanitization and a security inventory script.
- Extracted Telegram shell CSS and icon registry into `applebook-tg.css` and `applebook-tg-icons.js`; integrated variable-height virtual scrolling for chat history and the home feed.
- Bumped Service Worker cache to v35 and precached all new files.
- Remaining constraints and deployment requirements are documented in `IMPLEMENTATION-STATUS.md` and `SECURITY-IMPLEMENTATION-STATUS.md`.

## 2026-12-26 — v38 complete integration pass

- Added the built-in Telegram layout catalogue as its own classic script and loaded it before the shell. The remaining core IIFE is smaller while preserving its legacy globals and theme integration.
- Connected variable-height virtualization to Blogs as well as the home feed and direct chats. Blog category changes now explicitly remount the virtual list.
- Extended the E2EE attachment path to photos/files/voice already used by the chat composer: per-file AES-GCM content keys, authenticated metadata, wrapped keys and ciphertext-only objects in the private `ab-e2ee-files` bucket. E2EE voice now uses this path; audio is decrypted locally for playback.
- Optimized JPEG/PNG/WebP chat image uploads with a 1920px maximum edge and WebP conversion when useful. GIF remains unchanged.
- Improved PushManager lifecycle: browser subscription state is checked against the signed-in user's database row, and disabling removes the user's server row before browser unsubscribe.
- Hardened the runtime XSS guard against nested template payloads and retained contextual-fragment protection.
- Added migration `202612260005_policy_role_tightening.sql` to narrow existing PUBLIC/anon RLS policy targets, revoke Storage anonymous table privileges and revoke anonymous execution of existing SECURITY DEFINER functions. Added a fuller read-only policy/grants inventory.
- Updated deployment/security documentation and advanced Service Worker cache version to v38.


## 2026-12-26 — v39 security follow-through

- Restricted legacy inline dispatcher handlers to the finite action names implemented by the application; arbitrary `A("anything")` handlers from inserted markup are rejected.
- Preserved only the known keyboard-search `this.value` argument in the legacy action handler grammar.
- Bumped all local asset URLs and the Service Worker cache to v39 so clients cannot reuse the previous sanitizer from cache.
- Re-ran the complete local verification pipeline after the guard update.


## v40 — 2026-12-26

- Deferred the 120 KB optional user-layout catalogue until the user opens the Layouts panel; it is no longer part of initial HTML script loading or Service Worker precache.
- Expanded XSS defense-in-depth to reflected URL properties, attribute-node mutation APIs, ShadowRoot HTML sinks and `document.write`/`writeln`.
- Advanced the Service Worker cache to `applebook-shell-v40-complete-hardening`.
- Added build assertions for lazy layout loading and cache/precache integrity.

- Push subscriptions are now locally unsubscribed during sign-out, even if server-side cleanup fails; encrypted voice Realtime notifications are distinguished in-app without exposing message content.

- Added `202612260006_public_function_execute_allowlist.sql`: direct execution of public-schema functions is denied by default and only the app's authenticated RPCs plus server-only push RPCs are re-granted.

- Expanded the read-only Supabase inventory to include PUBLIC, anon, authenticated and service_role function execution privileges.


## v41 — 2026-12-26

- Fixed chat viewport jumps: chat scroll position is preserved across message renders and per conversation, and auto-follow only applies when the reader was already near the bottom.
- Corrected variable-height virtual-list anchoring for element-scrolled chat views; row/image size changes no longer shift the visible message without compensation. A browser regression test measured 0 px of anchor displacement after changing an off-screen row height.
- Prevented full chat-page entrance animations from replaying on every message update.
- Disabled delayed `content-visibility` intrinsic-size swaps for measured chat rows.
- Removed the lock and notifications controls from the chat composer; their settings remain available under Me → Privacy & Security.
- Advanced static asset URLs and Service Worker cache to v41.
