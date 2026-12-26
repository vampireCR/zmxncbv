# E2EE v2: forward secrecy and groups (design, NOT implemented)

## Rules
- Do not write ratchets or MLS by hand. Use an audited library and pin its version.
- 1:1: Signal protocol (X3DH/PQXDH + Double Ratchet). Groups: MLS (RFC 9420).
- MLS alone can serve both (a 1:1 chat is a two-member group): one protocol to review. Recommended.
- Before choosing a library check: independent audit, licence, browser/WASM build, CSP (`wasm-unsafe-eval`).

## Server data (Supabase)
| table | content | RLS |
|---|---|---|
| devices | user_id, device_id, signature public key | owner writes; members of a shared chat read |
| key_packages | one-time MLS key packages | owner inserts; claimed once through an RPC |
| groups | group_id, epoch | members read |
| group_members | group_id, device_id | changed only together with an accepted commit |
| group_messages | group_id, epoch, ciphertext | members read and insert |

The server must accept exactly one commit per (group_id, epoch): unique constraint.

## Client
Private state lives in IndexedDB, encrypted with a key derived from the recovery passphrase.
Old message keys are deleted, so history does not come back on a new device without an encrypted backup.
A removed device cannot read later epochs. Attachments keep per-file AES-GCM keys sent inside MLS messages.

## Order of work
1. Library spike with two browser profiles. 2. Tables, RLS, cross-user denial tests.
3. 1:1 behind a feature flag; v1 history stays readable. 4. Groups. 5. External review.
