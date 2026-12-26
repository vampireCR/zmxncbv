# Apple Book — security changelog

## v39 — 2026-12-26

- Integrated encrypted text and binary attachment transport with the existing chats, including voice messages. Each file has a unique AES-GCM content key and authenticated metadata; private Storage contains ciphertext only.
- Hardened recovery export lifecycle and the browser/server Web Push subscription lifecycle.
- Expanded the XSS insertion guard to contextual fragments and nested template markup; preserved the restricted privacy-enhanced YouTube embed path.
- Added migration `202612260005_policy_role_tightening.sql` to narrow pre-existing PUBLIC/anon RLS policy roles and remove implicit Storage anonymous table/function access.
- Extended read-only database inventory and added repeatable syntax/build/crypto verification scripts.
- Advanced static asset cache-busting and Service Worker cache to v39.

## Operational conditions

This archive has not been applied to the production Supabase project or deployed to Netlify. Apply migrations on staging after a backup, inspect `SECURITY-POLICY-INVENTORY.sql`, set server-only VAPID/Supabase secrets, deploy the push function, and run cross-account browser tests before production rollout. Source-level tests are not a substitute for live policy verification or a formal security assessment.


## v39 — 2026-12-26
- Narrowed the XSS guard's inline handler allowlist to the known legacy action dispatcher names, rather than accepting arbitrary `A(...)` calls.
- Advanced local asset cache-busting and Service Worker cache to v39.
- Re-ran syntax, build, precache and cryptographic primitive checks.

## v40 — 2026-12-26

- Added a public-schema function execute allowlist. Authenticated clients receive only the current app RPCs and the push sender's server-only RPCs are restricted to `service_role`.
- Updated the Supabase migration sequence and corrected the RLS sweep description: all public base tables are set to RLS-enabled; unknown tables without policies fail closed.
