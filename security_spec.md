# Security Specification — Dashboard PSB Pesantren SMP IT & SMA IT

## 1. Data Invariants
1. **Identity Integrity**: Every `Applicant`, `Lead`, and `WorkspaceMeta` document must carry `createdBy == request.auth.uid` on creation, and `createdBy` + `createdAt` are immutable across updates.
2. **Email Verification Gate**: All authenticated read/write operations require `request.auth != null && request.auth.token.email_verified == true`.
3. **PII & List Query Isolation**: `applicants` and `leads` contain personal contact information (`parentPhone`, `phone`, `domicileAddress`). `get` and `list` are strictly limited to the record creator (`resource.data.createdBy == request.auth.uid`) or a verified Admin (`isAdmin()`). No blanket `isSignedIn()` reads or lists.
4. **Role Escalation Prevention**: Users cannot self-assign admin roles in `/admins/{uid}`; only an existing/bootstrapped admin can manage `/admins/{uid}`.
5. **Reason Integrity for Doubt & Withdrawal**: When `status` is `'ragu'` or `'mengundurkan_diri'`, `statusReason` must be a non-empty string (`<= 500` chars).
6. **Temporal Integrity**: `createdAt` on create and `updatedAt` on both create and update must equal `request.time` (server timestamps).
7. **Track-Level Consistency**: `internal_sma` and `eksternal_sma` must have `targetLevel == 'SMA IT'`; `eksternal_smp` must have `targetLevel == 'SMP IT'`.

## 2. The "Dirty Dozen" Attack Payloads
1. **Unauthenticated Write**: Create an applicant without `request.auth`. -> `PERMISSION_DENIED`
2. **Unverified Email Write**: Create an applicant with `email_verified: false`. -> `PERMISSION_DENIED`
3. **Identity Spoofing**: Create an applicant setting `createdBy` to another user's UID. -> `PERMISSION_DENIED`
4. **Shadow Ghost Field**: Create/update an applicant with an extra undeclared field `isApprovedOverride: true`. -> `PERMISSION_DENIED`
5. **Path ID Poisoning**: Create a document with a 200-char or invalid-character document ID (`../../etc/passwd`). -> `PERMISSION_DENIED`
6. **Admin Self-Escalation**: Non-admin user attempts to create `/admins/{myUid}`. -> `PERMISSION_DENIED`
7. **PII Cross-Tenant Read/List**: Non-admin User B attempts to `get` or `list` User A's `applicants` or `leads` without `where('createdBy', '==', uidB)`. -> `PERMISSION_DENIED`
8. **Blanket List Query**: Client queries `collection(db, 'applicants')` without ownership scope as non-admin. -> `PERMISSION_DENIED`
9. **Immutable Field Tampering**: Update `createdBy` or `createdAt` on an existing applicant. -> `PERMISSION_DENIED`
10. **Client Timestamp Forgery**: Pass a backdated client `Date` for `createdAt` or `updatedAt` instead of `request.time`. -> `PERMISSION_DENIED`
11. **Value Poisoning / Oversized String**: Update `fullName` with a 10KB string or invalid `status: "hacked"`. -> `PERMISSION_DENIED`
12. **Track/Level Mismatch & Empty Reason Bypass**: Create `track: "internal_sma"` with `targetLevel: "SMP IT"`, or set `status: "mengundurkan_diri"` with empty `statusReason: ""`. -> `PERMISSION_DENIED`
