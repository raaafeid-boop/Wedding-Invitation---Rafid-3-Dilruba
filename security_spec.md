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
8. **Admin-Managed Public Photo Wall Settings (`/settings/photoWall`)**: Only `get` on `settingId == 'photoWall'` is public (`list` is denied). Create, update, and delete are restricted strictly to `isAdmin()` with strict schema (`albumUrl`, `updatedBy == request.auth.uid`, `updatedAt == request.time`) and HTTPS URL validation (`12..400` chars matching `^https://[a-zA-Z0-9.\-]+\.[a-zA-Z]{2,}(/.*)?$`). No image binaries or base64 blobs are stored in `/settings`.
9. **Public Reception Photo Gallery (`/photos/{photoId}`)**: Public `get` and `list` expose zero PII (`imageData`, `caption`, `uploaderName`, `authorId`, `createdAt`, optional `heartCount`/`lastHeartAt`, optional `deleteRequestedAt`/`deleteRequestedBy`/`deleteRequestReason`, optional `driveFileId`/`driveViewUrl`). Only verified signed-in users (`isVerifiedUser()`) may upload, with strict O(1) MIME prefix check (`data:image/jpeg;base64,` or `data:image/webp;base64,`) and `100..240000` char cap (client canvas-compresses and strips EXIF). Forged `driveFileId`/`driveViewUrl` fields are forbidden on `create`. Original photo fields are immutable. Optional `driveFileId` (`10..100` chars matching `^[a-zA-Z0-9_\-]+$`) and `driveViewUrl` (`25..260` chars matching `^https://drive\.google\.com/[a-zA-Z0-9_\-/?=&%.]+$`) may only be attached or updated by `isAdmin()`. **Only `isAdmin()` can delete photos.** Uploaders may only submit a deletion request once on their own photo (`!('deleteRequestedBy' in existing()) && deleteRequestedBy == request.auth.uid == existing().authorId`), and only `isAdmin()` can approve (delete) or dismiss (clear request fields).

## 2. The "Dirty Dozen" Attack Payloads (All Must Fail with PERMISSION_DENIED)
1. **Unauthenticated Create**: Creating `/blessings/{id}`, `/guests/{id}`, or `/photos/{id}` with `auth = null`.
2. **Unverified Email Spoof**: Creating or updating with `email_verified: false`.
3. **UID Spoofing (Impersonation)**: Setting `authorId` or `uid` to another user's UID, or writing to `/guests/{otherUid}`.
4. **Email Spoofing on Guest Record**: Setting `/guests/{uid}.email` to `"victim@example.com"` instead of `request.auth.token.email`.
5. **Shadow / Ghost Field Injection**: Adding `isAdmin: true` or any unlisted key to `/blessings`, `/guests`, `/settings/photoWall`, or `/photos`.
6. **Client-Backdated Timestamp / Immortal `createdAt` Tampering**: Setting `createdAt` != `request.time` on create, or modifying `createdAt`, `uid`, or `email` on `/guests` update.
7. **Invalid Phone Format**: Writing `/guests/{uid}.phone = "<script>alert(1)</script>"` (rejected by regex `^[0-9+\-()\s.]{1,24}$`).
8. **Oversized Denial-of-Wallet Strings**: Exceeding `text` > 500, `sender` > 24, `name` > 60, `email` > 120, `phone` > 24, `albumUrl` > 400, `imageData` > 240000, `caption` > 100, `uploaderName` > 40, `deleteRequestReason` > 160, `driveFileId` > 100, or `driveViewUrl` > 260.
9. **ID Poisoning**: Document ID > 128 chars or containing invalid characters.
10. **Cross-User Guest PII Read**: Authenticated guest A calling `get(/guests/{guestB})` or `list(/guests)` without matching `uid == request.auth.uid`.
11. **Out-of-Range Color Index**: Writing `colorIndex: 99` or `"gold"` on `/blessings`.
12. **Unauthorized Update / Delete**: Any `delete` on `/blessings`, `/guests`, or `/photos` by any non-admin user (including the original uploader), or any non-owner requesting deletion on another user's photo.
13. **Non-Admin Settings Tampering / Listing**: Non-admin creating/updating/deleting `/settings/photoWall`, reading any other `/settings/{otherId}`, or listing `/settings`.
14. **Non-HTTPS Album URL Injection**: Writing `javascript:...`, `http://...`, or `data:...` into `/settings/photoWall.albumUrl`.
15. **Non-Image / SVG Data URL Injection**: Writing `data:image/svg+xml;base64,...` or `javascript:...` into `/photos/{id}.imageData` (rejected by O(1) prefix check requiring JPEG or WebP).
16. **Spoofed or Repeated Delete Request**: Guest A attempting to set `deleteRequestedAt` / `deleteRequestedBy` on Guest B's photo, repeatedly overwriting an already-pending request, or attempting to clear a delete request.
17. **Unauthorized or Non-Drive URL Injection**: Any non-admin attempting to supply `driveFileId` / `driveViewUrl` on photo create or update, or injecting a non-`https://drive.google.com/` URL (e.g., `javascript:...`, `https://evil.com/...`).



