# Apple Book v40 — deployment checklist

## 1. Supabase: backup and staging first

Apply migrations in timestamp order:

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

Then run `SECURITY-POLICY-INVENTORY.sql` and review RLS, grants, all policy expressions, SECURITY DEFINER grants, views and Storage bucket flags. Verify the `message-files` and `ab-e2ee-files` buckets are private and both have the expected size/type constraints. Test with two separate users: sign-up/sign-in, profile visibility, accepted/rejected friendships, messaging, read receipts, E2EE fingerprint verification, text, image, file, voice, attachment deletion, signed URLs, and account state/role changes.

Migration `202612260004_public_schema_privilege_sweep.sql` enables RLS on every public-schema base table and revokes implicit PUBLIC/anon table grants. Tables with no explicit applicable policy become inaccessible to browser roles (fail-closed). Migration `202612260005` narrows existing policy roles; `202612260006` revokes direct function execution by default and re-grants only the current application RPC allowlist. The inventory must still be reviewed because these migrations cannot prove that every existing policy predicate expresses the intended business rule.

## 2. Netlify Web Push

Deploy the site using `netlify.toml` and deploy `netlify/functions/push-send.mjs`. Set these environment variables only in Netlify:

- `SUPABASE_URL`
- `SUPABASE_SERVICE_ROLE_KEY`
- `VAPID_PUBLIC_KEY`
- `VAPID_PRIVATE_KEY`
- `VAPID_SUBJECT` (for example `mailto:security@example.com`)
- `SITE_ORIGIN` (exact HTTPS origin, no trailing slash)

Set the matching public VAPID key in the `ab-vapid-public-key` meta element in `index.html`. Never place the private VAPID key or Supabase service-role key in the repository/client bundle. Test enable, disable, user switching, push delivery, expired endpoint cleanup, and rate limiting on supported browsers.

GitHub Pages cannot run the trusted push sender. Static hosting and Supabase may continue to serve the app, but real remote Web Push requires a serverless/edge sender.

## 3. Static hosting and headers

The root `_headers` and `netlify.toml` are for hosts that support response-header configuration; GitHub Pages does not apply them. Verify actual deployed headers in DevTools. The current policy retains legacy inline allowances and is not a nonce-only CSP. Do not claim the meta CSP can enforce `frame-ancestors`.

For a production deployment, prefer Netlify/Cloudflare Pages with edge filtering or a controlled reverse proxy. To expose only TCP 443, configure firewall/security-group rules on infrastructure you control; GitHub Pages ports are not configurable by this application.

## 4. Browser smoke test

- Desktop and narrow mobile widths (320 px and up), keyboard focus, tab navigation and reduced-motion setting.
- Record, cancel, preview and send voice; verify playback for standard and E2EE chats.
- Verify E2EE fingerprints out of band before sending; test recovery export/import on a second browser profile.
- Open long chat history, feed and Blogs and confirm virtualization preserves scroll and card actions.
- Test offline shell, reconnect, stale assets and Service Worker update from v37 to v40.
- Check browser console for uncaught errors, denied requests and Supabase RLS failures.

## 5. Rollback

Keep the prior ZIP and a Supabase backup. If a migration causes a feature failure, stop further migrations and restore staging before production. Do not manually delete E2EE key bundles or ciphertext objects: user recovery depends on preserving the corresponding data.
