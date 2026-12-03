# Security Summary

**Reviewed Files**: 9
**Issues Resolved**: 3

### Issues Resolved
| Area | File | Line | What Was Happening | Impact | Status | How It Was Fixed |
|---|---|---|---|---|---|---|
| Guest Directory Query Access | `firestore.rules` | 30, 92 | `isOwner()` checked sign-in without requiring a verified email, and `/guests` allowed `list` queries by non-admins when filtered by UID. | Medium | Fixed | Updated `isOwner()` to require a verified email (`isVerifiedUser()`) and restricted `/guests` `list` queries strictly to the verified admin (`isAdmin()`), since guests only fetch their own single profile document by UID. |
| Optional Sender Name Fallback | `src/App.tsx` | 507 | Leaving the name input empty when sending a wish silently fell back to publishing the user's Google account display name onto a public floating lantern. | Low | Fixed | Removed the automatic `currentUser.displayName` fallback in `handleSendWish` so only an explicitly entered sender name appears publicly on a lantern, while private guest details stay isolated in `/guests/{uid}`. |
| Email Prefix Pre-fill & Unverified Guard | `src/components/ShowerOfBlessings.tsx` | 96 | Pre-filled the public sender box from `currentGuestProfile.name` on every update, which could populate an email-derived fallback name if the user had no Google display name; `App.tsx` also lacked an explicit `emailVerified` gate in `handleSendWish` and the guest listener. | Low | Fixed | Prevented pre-filling the public sender input from an email-derived name, pre-filled at most once per sign-in session, and enforced `emailVerified` checks before writing or reading guest profile records. |

### Safeguards Verified
| Area | File | How It's Protected |
|---|---|---|
| PII Isolation (Split Collections) | `firestore.rules` | Guest emails, names, and optional phone numbers are isolated in `/guests/{guestId}` with `get` restricted to the verified owner or verified admin and `list` restricted solely to the verified admin; `/blessings/{blessingId}` contains no email or phone fields. |
| Anti-Spoofing & Immutability | `firestore.rules` | Writes require `request.auth.token.email_verified == true`, bind `uid`/`authorId` to `request.auth.uid` and `email` to `request.auth.token.email`, lock `uid`, `email`, and `createdAt` against modification, disallow guest updates to `/blessings`, and restrict all deletions to the verified admin (`raaafeid@gmail.com`). |
| Input & Volumetric Validation | `firestore.rules`, `src/firebase.ts` | Server rules and client submission logic enforce matching `maxLength` bounds, document ID regex (`^[a-zA-Z0-9_\-]+$`), strict field allowlists (`hasAll`/`hasOnly`), phone format regex, and server timestamps (`request.time`). |
| Safe Rendering & Client State | `src/components/BlessingLanterns.tsx`, `src/components/ShowerOfBlessings.tsx` | All wish text, names, and guest details render via React's default text escaping with zero raw HTML sinks (`innerHTML` / `dangerouslySetInnerHTML`), and `authorId` is omitted from public client wish state. |
| Dependency Audit | `package.json`, `bun.lock` | Ran `bun audit`; the only flagged package (`@grpc/grpc-js < 1.13.6`, 1 high / 1 low) is a Node-only transitive dependency inside `firebase` (`@firebase/firestore`) and is not bundled into the browser client build. |

## PoC Verification

### 1. Unauthorized Cross-User Guest Directory List or Read
#### Summary
| Field | Value |
|---|---|
| Issue Type | Over-Permissive Guest Collection List / Unverified Owner Check |
| Impact | Medium |
| Affected File | `firestore.rules:30, 92` |
| Test Scenario | Signed-in guest B (`uidB`) attempts `getDocs(collection(db, 'guests'))` or an unverified account attempts `getDoc(doc(db, 'guests', uidA))`. |

#### How It Was Fixed
`isOwner(userId)` now mandates `isVerifiedUser() && request.auth.uid == userId`, and `allow list` on `/guests/{guestId}` requires `isAdmin()`.

#### Step-by-Step Trace
| Step | What Happens in the Code | Outcome |
|---|---|---|
| 1 | Guest B executes `collection(db, 'guests')` or `doc(db, 'guests', uidA)` against Firestore. | Request enters `/guests/{guestId}` match block |
| 2 | For `list`, `allow list: if isAdmin();` checks `request.auth.token.email_verified == true && request.auth.token.email == 'raaafeid@gmail.com'` (`firestore.rules:34, 92`). For `get`, `isOwner(uidA)` requires `request.auth.uid == uidA` (`firestore.rules:30, 91`). | Both checks evaluate to `false` |
| 3 | Firestore denies the request before returning any document data. | **Handled Safely (`PERMISSION_DENIED`)** |

#### Conclusion
**Fix Verified** - No guest can list the `/guests` collection or read another guest's private email, name, or phone number.

### 2. Unintended Public Exposure of Google Display Name or Email Prefix
#### Summary
| Field | Value |
|---|---|
| Issue Type | Implicit Identity Fallback on Public Wish Creation |
| Impact | Low |
| Affected File | `src/App.tsx:507`, `src/components/ShowerOfBlessings.tsx:96` |
| Test Scenario | A signed-in guest leaves or clears the "Your name" field and sends a wish expecting only their wish message to float publicly. |

#### How It Was Fixed
Removed the `currentUser.displayName` fallback when building the public `/blessings` payload and skipped pre-filling the sender input from email-prefix fallback names.

#### Step-by-Step Trace
| Step | What Happens in the Code | Outcome |
|---|---|---|
| 1 | Guest clears "Your name" (`senderName === ''`) and submits a wish in `ShowerOfBlessings.tsx:102`. | `cleanSender` is `undefined` |
| 2 | `handleSendWish` in `src/App.tsx:512` computes `cleanSender = (sender ?? '').trim()` without falling back to `currentUser.displayName`. | `cleanSender` is `""` |
| 3 | `if (cleanSender.length > 0)` at `src/App.tsx:521` evaluates to `false`, omitting `sender` from the public `/blessings` document while still recording private contact details in `/guests/{uid}`. | **Handled Safely** |

#### Conclusion
**Fix Verified** - Public floating lanterns only display a sender name when the guest explicitly chooses to provide one.
