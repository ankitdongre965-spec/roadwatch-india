# Security Specification — RoadWatch Hazard Reporting

## 1. Data Invariants
1. **PII Isolation**: User email addresses are stored exclusively in `/users/{userId}` and readable/writable only by `request.auth.uid == userId`. Public `/reports/{reportId}` documents contain zero PII (no email, phone, or street residence address).
2. **Identity Integrity**: On creation of `/reports/{reportId}`, `reporterId` must equal `request.auth.uid`. On creation of `/reports/{reportId}/confirmations/{userId}`, `userId` and `{userId}` path param must equal `request.auth.uid`.
3. **Immutable Ownership & Timestamps**: `reporterId`, `createdAt`, and `isPublic` are immutable on update. `createdAt` and `updatedAt` must strictly equal `request.time`.
4. **Verified Auth Gate**: All create, update, and delete operations require `request.auth != null && request.auth.token.email_verified == true`.
5. **Terminal State Lock**: Once a hazard report reaches `status == 'resolved'`, no further edits, status transitions, or confirmation count changes are allowed.
6. **Atomic Confirmations**: Incrementing or decrementing `confirmationCount` on a report must happen atomically in the same write batch as creating or deleting `/reports/{reportId}/confirmations/{request.auth.uid}`.
7. **Strict Key Allowlists & Boundary Limits**: Every document enforces `hasAll` + `hasOnly` on create, `affectedKeys().hasOnly(...)` per named action on update, `isValidId` on path variables, valid lat/lng bounds, and strict string `.size()` limits matching `firebase-blueprint.json`.

## 2. The "Dirty Dozen" Adversarial Payloads (Must All Return `PERMISSION_DENIED`)
1. **Spoofed Reporter ID**: Creating `/reports/r1` with `reporterId: "other-user-uid"`.
2. **Self-Assigned Admin Role**: Creating `/users/u1` with `role: "admin"`.
3. **Shadow Field Injection**: Creating `/reports/r2` with extra field `isVerifiedByCity: true`.
4. **Unverified Email Write**: Creating `/reports/r3` when `request.auth.token.email_verified == false`.
5. **Client-Forged Timestamp**: Creating `/reports/r4` with `createdAt` set to a past epoch date instead of `request.time`.
6. **Cross-User PII Read**: Authenticated user B attempting `get /users/userA`.
7. **Unbounded Title Poisoning**: Creating `/reports/r5` with a 500-character `title` (> 100 maxLength).
8. **Invalid Coordinates**: Creating `/reports/r6` with `lat: 145.0` (out of `[-90, 90]`).
9. **Non-Atomic Confirmation Bump**: Updating `/reports/r7` `confirmationCount` by `+1` without creating `/reports/r7/confirmations/{uid}`.
10. **Status Jump on Resolved Report**: Updating a report whose existing `status == 'resolved'` back to `'reported'`.
11. **Malformed Document ID**: Creating `/reports/bad id with spaces!!!`.
12. **Blanket Non-Public List Query**: Listing `/reports` without `where('isPublic', '==', true)`.
