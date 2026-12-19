# Security Summary

**Reviewed Files**: 11
**Issues Resolved**: 4

### Issues Resolved
| Area | File | Line | What Was Happening | Impact | Status | How It Was Fixed |
|---|---|---|---|---|---|---|
| Automatic Public Google Drive Permissions | `src/App.tsx`, `src/utils/googleDrive.ts` | 1844, 1877, 1961, 254 | Connecting the dedicated Drive account and backing up photos automatically granted public read access (`anyone with the link`) to the Drive folder and every uploaded file. | High | Fixed | Kept the dedicated Google Drive folder and archived photos private to the connected account by default (`makePublic: false`), removing automatic public permission changes. |
| Broad Drive Link Update Permissions | `firestore.rules` | 232, 252, 267 | Newly created photos could include `driveFileId`/`driveViewUrl` directly, non-admin uploaders could still update Drive link fields after moving to a single host Drive account, and pending deletion requests could be overwritten repeatedly. | Medium | Fixed | Blocked `driveFileId`/`driveViewUrl` on photo creation, restricted Drive link updates strictly to the verified host admin (`isAdmin()`), and restricted uploader deletion requests to one pending request per photo (`!('deleteRequestedBy' in existing())`). |
| Dynamic Link & Image Attribute Guards | `src/firebase.ts`, `src/App.tsx`, `src/components/ShowerOfBlessings.tsx` | 211, 3868, 672, 756, 958 | Dynamic `href` links (`window.location.href`, `driveFolderUrl`) and admin request thumbnail `src` attributes relied only on upstream checks rather than validating directly where rendered. | Low | Fixed | Added `getSafeCurrentPageUrl()` (`http:`/`https:` only) and applied `isSafeDriveViewUrl()` and `isSafeStoredPhotoData()` guards directly at every render site. |
| Verbose External API Error Messages | `src/utils/googleDrive.ts` | 91 | Raw Google Drive API error response text was included in thrown error messages. | Low | Fixed | Replaced raw response text with concise status-only messages so internal API responses are not surfaced in the UI. |

### Safeguards Verified
| Area | File | How It's Protected |
|---|---|---|
| Token & Secret Hygiene | `src/firebase.ts`, `firebase-applet-config.json` | Google Drive access tokens live strictly in memory (never saved to browser storage), clear automatically on sign-out, and revoke on disconnect. No client secrets or private server keys exist in client code. |
| PII Isolation (Split Collections) | `firestore.rules` | Guest emails, names, and optional phone numbers remain isolated in `/guests/{guestId}` (`get` limited to verified owner or verified admin; `list` limited to verified admin only). |
| Public Photo Wall Safety | `src/utils/photoCompression.ts`, `firestore.rules` | Uploaded photos are re-encoded on canvas (stripping camera EXIF/GPS metadata), restricted strictly to JPEG/WebP base64 prefixes under 240,000 chars, and cannot be deleted by non-admins. |
| External Google Cloud Hardening | Google Cloud Console | **Needs Follow-Up**: Open the Acceptable Use Policy banner ("Read more") in Google Cloud Console for project `gen-lang-client-0633091607`, and add HTTP referrer restrictions on the browser Firebase API key so only your invitation domains can use it. |
| Dependency Audit | `package.json`, `bun.lock` | Ran `bun audit`; flagged packages (`@grpc/grpc-js < 1.13.6`, `websocket-driver < 0.8.3`, `cross-spawn < 7.1.1`, `minimatch <= 11.0.9`) are transitive Node/dev-tooling dependencies (`firebase` server compat paths and `eslint`) and are not bundled as server code in this static browser app. |

## PoC Verification

### 1. Automatic Public Exposure of Archived Google Drive Photos
#### Summary
| Field | Value |
|---|---|
| Issue Type | Over-Permissive File Sharing Defaults |
| Impact | High |
| Affected File | `src/App.tsx:1844, 1913, 1979`, `src/utils/googleDrive.ts:254` |
| Test Scenario | Host connects a new Google Drive account and syncs reception photos into the folder, expecting archived copies to remain private until explicitly shared. |

#### How It Was Fixed
Removed every automatic `makeDriveItemPublicReadable(...)` call and switched `uploadPhotoToGoogleDrive` to default `makePublic` to `false`.

#### Step-by-Step Trace
| Step | What Happens in the Code | Outcome |
|---|---|---|
| 1 | Admin clicks **Connect New Drive Account** or **Save photos to Folder**. | Enters `handleConnectGoogleDrive` / `handleBackupPhotosToDrive` |
| 2 | `ensureReceptionDriveFolder(token)` creates or retrieves the folder without calling the permissions API (`src/App.tsx:1841, 1874`). | Folder remains private to connected account |
| 3 | `uploadPhotoToGoogleDrive` executes with `makePublic: false` (`src/App.tsx:1913, 1979`; guarded at `src/utils/googleDrive.ts:254`). | **Handled Safely** (no `type: 'anyone'` permission created) |

#### Conclusion
**Fix Verified** - Archived reception photos stay private inside the dedicated Google Drive folder unless the account owner explicitly changes sharing settings in Google Drive.

### 2. Non-Admin Injection or Overwrite of Google Drive Links in Firestore
#### Summary
| Field | Value |
|---|---|
| Issue Type | Unauthorized Metadata Modification |
| Impact | Medium |
| Affected File | `firestore.rules:232, 253, 268` |
| Test Scenario | A signed-in non-admin guest submits a forged `driveViewUrl` during photo creation or attempts `updateDoc` on `driveFileId`/`driveViewUrl` after upload. |

#### How It Was Fixed
Disallowed `driveFileId` and `driveViewUrl` on `/photos` `create`, restricted `update` Tier 4 strictly to `isAdmin()`, and prevented duplicate delete requests with `!('deleteRequestedBy' in existing())`.

#### Step-by-Step Trace
| Step | What Happens in the Code | Outcome |
|---|---|---|
| 1 | Guest sends `create` on `/photos/{id}` with `driveViewUrl: "https://drive.google.com/..."`. | Hits `!('driveFileId' in incoming()) && !('driveViewUrl' in incoming())` (`firestore.rules:232`) |
| 2 | Guest sends `update` on `/photos/{id}` modifying `driveViewUrl`. | Tier 4 evaluates `isAdmin()`, which is `false` for non-admin accounts (`firestore.rules:268`) |
| 3 | Firestore rejects both requests before persisting any changes. | **Handled Safely (`PERMISSION_DENIED`)** |

#### Conclusion
**Fix Verified** - Only the verified host admin can link Google Drive archive URLs to photo records, and guests cannot spam repeated deletion requests.

### 3. Unchecked Dynamic URL & Image Rendering Sinks
#### Summary
| Field | Value |
|---|---|
| Issue Type | Unvalidated Dynamic `href`/`src` Binding |
| Impact | Low |
| Affected File | `src/firebase.ts:211`, `src/App.tsx:3868`, `src/components/ShowerOfBlessings.tsx:672, 756, 958` |
| Test Scenario | A malformed or unexpected scheme URL (`javascript:...` or invalid image string) reaches link or thumbnail render paths. |

#### How It Was Fixed
Added `getSafeCurrentPageUrl()` requiring `http:` or `https:`, and gated admin Drive folder links and thumbnail images with `isSafeDriveViewUrl()` and `isSafeStoredPhotoData()`.

#### Step-by-Step Trace
| Step | What Happens in the Code | Outcome |
|---|---|---|
| 1 | Malformed URL reaches `href` or `src` expression in `ShowerOfBlessings.tsx` or `App.tsx`. | Passes through validator helper |
| 2 | `getSafeCurrentPageUrl()`, `isSafeDriveViewUrl()`, or `isSafeStoredPhotoData()` rejects non-HTTPS/non-safe schemes. | Returns `'#'` or omits element |
| 3 | Browser never renders an unsafe link or image payload. | **Handled Safely** |

#### Conclusion
**Fix Verified** - Every dynamic external link and stored photo image is validated right at the point it renders.
