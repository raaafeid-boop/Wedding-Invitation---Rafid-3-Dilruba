# Security Specification — Rafid & Dilruba Wedding Guestbook & Guest Directory

## 1. Data Invariants
1. **Default-Deny Baseline**: All Firestore paths outside explicitly matched collections are denied (`allow read, write: if false;`).
2. **Strict PII Isolation (Split Collection Strategy)**:
   - `/blessings/{blessingId}` stores ONLY non-PII wish fields (`text`, `sender`, `colorIndex`, `authorId`, `createdAt`) so public reads never expose guest emails or phone numbers.
   - `/guests/{guestId}` isolates PII (`email`, `name`, optional `phone`, `uid`, `createdAt`, `updatedAt`) and strictly restricts `get` to verified `isOwner(guestId) || isAdmin()` and `list` strictly to `isAdmin()`.
3. **Verified Identity on Writes**: Only authenticated users with a verified email (`request.auth != null && request.auth.token.email_verified == true`) can create `/blessings` or create/update their own `/guests/{uid}` record.
4. **Email & UID Anti-Spoofing**: `authorId` / `uid` must strictly equal `request.auth.uid`, and `guests/{guestId}.email` must strictly equal `request.auth.token.email`.
5. **Path Variable Hardening**: Document IDs (`blessingId`, `guestId`) must pass `isValidId()` (`<= 128` chars matching `^[a-zA-Z0-9_\-]+$`) on `get`, `create`, `update`, and `delete`.
6. **Strict Schema, Volumetric & Format Bounds**:
   - `Blessing`: `text` (1..500), mandatory `sender` (1..24), `colorIndex` (int 0..5), `authorId`, `createdAt == request.time`, optional `heartCount` (int 0..1000000), optional `lastHeartAt == request.time`.
   - `Guest`: `uid`, `name` (1..60), `email` (3..120), optional `phone` (1..24 matching `^[0-9+\-()\s.]{1,24}$`), `createdAt`, `updatedAt == request.time`.
7. **Immutable Blessing Content, Atomic +1 Heart Reactions & Admin-Only Deletion**: Original blessing content (`text`, `sender`, `colorIndex`, `authorId`, `createdAt`) is permanently immutable. Verified users may only increment `heartCount` by `+1` and set `lastHeartAt == request.time`. Deletion on both `/blessings` and `/guests` is permitted strictly for the verified wedding host admin (`raaafeid@gmail.com` with `email_verified == true`).

## 2. The "Dirty Dozen" Attack Payloads (All Must Fail with PERMISSION_DENIED)
1. **Unauthenticated Create**: Creating `/blessings/{id}` or `/guests/{id}` with `auth = null`.
2. **Unverified Email Spoof**: Creating or updating with `email_verified: false`.
3. **UID Spoofing (Impersonation)**: Setting `authorId` or `uid` to another user's UID, or writing to `/guests/{otherUid}`.
4. **Email Spoofing on Guest Record**: Setting `/guests/{uid}.email` to `"victim@example.com"` instead of `request.auth.token.email`.
5. **Shadow / Ghost Field Injection**: Adding `isAdmin: true` or any unlisted key to `/blessings` or `/guests`.
6. **Client-Backdated Timestamp / Immortal `createdAt` Tampering**: Setting `createdAt` != `request.time` on create, or modifying `createdAt`, `uid`, or `email` on `/guests` update.
7. **Invalid Phone Format**: Writing `/guests/{uid}.phone = "<script>alert(1)</script>"` (rejected by regex `^[0-9+\-()\s.]{1,24}$`).
8. **Oversized Denial-of-Wallet Strings**: Exceeding `text` > 500, `sender` > 24, `name` > 60, `email` > 120, or `phone` > 24.
9. **ID Poisoning**: Document ID > 128 chars or containing invalid characters.
10. **Cross-User Guest PII Read**: Authenticated guest A calling `get(/guests/{guestB})` or `list(/guests)` without matching `uid == request.auth.uid`.
11. **Out-of-Range Color Index**: Writing `colorIndex: 99` or `"gold"` on `/blessings`.
12. **Unauthorized Update / Delete**: Any `update` on `/blessings`, or `delete` on `/blessings` or `/guests` by any non-admin user (including the original guest author).
