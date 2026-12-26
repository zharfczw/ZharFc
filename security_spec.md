# Security Specification — Zhar FC Club Hub

## 1. Data Invariants
1. **Default-Deny Catch-All**: Every path not explicitly matched is denied for all reads and writes.
2. **Verified Admin RBAC**: Admin privileges require `request.auth != null`, `request.auth.token.email_verified == true`, and either the bootstrapped founder email (`tanatswazhakata@gmail.com`) or an existing document at `/admins/{request.auth.uid}`.
3. **Public vs. Private Split**:
   - `clubProfile/main`, published `fixtures` (`published == true`), visible `sponsors` (`visible == true`), and `squadPublic` (no emails/phones) are publicly readable.
   - `players`, `trialists`, `checklist`, and `transactions` contain PII or private operations data and are strictly admin-only for reads/lists.
4. **Write-Only Public Trialists**: Anonymous/public visitors may ONLY `create` a document in `trialists` with `status == 'new'`, empty/absent `adminNotes`, valid email format, server timestamps (`request.time`), and strict key/size checks.
5. **Immutable Audit Fields**: `createdAt` cannot be modified after creation; `updatedAt` must equal `request.time`.
6. **No Shadow Fields**: Every `create` verifies `keys().hasAll(...) && keys().hasOnly(...)`; every `update` starts with the entity validator and checks `affectedKeys().hasOnly(...)`.

## 2. Dirty Dozen Attack Payloads
1. Unauthenticated read on `/players/p1` -> `PERMISSION_DENIED`.
2. Unauthenticated list on `/trialists` -> `PERMISSION_DENIED`.
3. Non-admin signed-in read on `/transactions/t1` -> `PERMISSION_DENIED`.
4. Non-admin self-promotion creating `/admins/{uid}` -> `PERMISSION_DENIED`.
5. Spoofed founder email with `email_verified: false` writing `/clubProfile/main` -> `PERMISSION_DENIED`.
6. Public trialist submission injecting `status: "promoted"` -> `PERMISSION_DENIED`.
7. Public trialist submission injecting shadow field `isVerified: true` -> `PERMISSION_DENIED`.
8. Public trialist submission with client-forged `createdAt` timestamp -> `PERMISSION_DENIED`.
9. Public list query on `/fixtures` without `where("published", "==", true)` -> `PERMISSION_DENIED`.
10. Public read on `/fixtures/draft1` where `published == false` -> `PERMISSION_DENIED`.
11. Oversized `1MB` string injected into document ID `/checklist/{hugeId}` -> `PERMISSION_DENIED`.
12. Admin updating `/transactions/t1` with negative `amount: -500` or string `"500"` -> `PERMISSION_DENIED`.
