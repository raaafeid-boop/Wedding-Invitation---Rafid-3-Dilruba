import type { User } from 'firebase/auth';
import { isSafeDriveFileId, isSafeDriveViewUrl } from './googleDrive';

export interface DriveBridgeStatus {
  configured: boolean;
}

export interface DriveBridgeInfo {
  ok: boolean;
  folderUrl: string;
  folderId: string;
  accountEmail: string | null;
}

export interface DriveBridgeUploadResult {
  fileId: string;
  webViewLink: string;
  folderUrl: string;
}

export interface DriveBridgeListItem {
  photoId: string;
  fileId: string;
  webViewLink: string;
}

const MAX_BRIDGE_ORIGINAL_BYTES = 18 * 1024 * 1024;
export const MAX_BRIDGE_VIDEO_BYTES = 18 * 1024 * 1024;
const ALLOWED_MIME_TYPES = new Set([
  'image/jpeg',
  'image/png',
  'image/webp',
  'image/heic',
  'image/heif',
  'image/gif',
  'image/avif',
  'video/mp4',
  'video/webm',
  'video/quicktime',
  'video/x-m4v',
  'video/3gpp',
  'video/ogg',
]);

function inferMimeType(blob: Blob, fileName?: string): string {
  const lower = (blob.type || '').toLowerCase();
  const normalized =
    lower === 'image/jpg'
      ? 'image/jpeg'
      : lower === 'video/mov'
      ? 'video/quicktime'
      : lower;
  if (ALLOWED_MIME_TYPES.has(normalized)) return normalized;
  const ext = (fileName || '').split('.').pop()?.toLowerCase() ?? '';
  if (ext === 'png') return 'image/png';
  if (ext === 'webp') return 'image/webp';
  if (ext === 'heic' || ext === 'heif') return 'image/heic';
  if (ext === 'gif') return 'image/gif';
  if (ext === 'avif') return 'image/avif';
  if (ext === 'mp4') return 'video/mp4';
  if (ext === 'webm') return 'video/webm';
  if (ext === 'mov') return 'video/quicktime';
  if (ext === 'm4v') return 'video/x-m4v';
  if (ext === '3gp' || ext === '3gpp') return 'video/3gpp';
  if (ext === 'ogv') return 'video/ogg';
  return 'image/jpeg';
}

function getHttpErrorFallback(status: number, fallback: string): string {
  if (status === 413) {
    return 'File is too large for the upload route (413).';
  }
  if (status === 401) {
    return 'Please sign in with Google again before uploading.';
  }
  if (status === 403) {
    return 'Access denied by the Drive upload route (403).';
  }
  if (status === 504) {
    return 'Google Drive upload timed out (504). Please try again.';
  }
  if (status >= 500) {
    return `${fallback} (HTTP ${status}).`;
  }
  return fallback;
}

function sanitizeUploadName(uploaderName: string, photoId: string, mimeType: string, quality: 'original' | 'preview'): string {
  const isVideo = mimeType.startsWith('video/');
  const safeUploader = uploaderName
    .trim()
    .replace(/[^a-zA-Z0-9\s\-_]/g, '')
    .replace(/\s+/g, '-')
    .slice(0, 28) || 'guest';
  const ext =
    mimeType === 'image/png'
      ? 'png'
      : mimeType === 'image/webp'
      ? 'webp'
      : mimeType === 'image/heic' || mimeType === 'image/heif'
      ? 'heic'
      : mimeType === 'image/gif'
      ? 'gif'
      : mimeType === 'image/avif'
      ? 'avif'
      : mimeType === 'video/webm'
      ? 'webm'
      : mimeType === 'video/quicktime'
      ? 'mov'
      : mimeType === 'video/x-m4v'
      ? 'm4v'
      : mimeType === 'video/3gpp'
      ? '3gp'
      : mimeType === 'video/ogg'
      ? 'ogv'
      : isVideo
      ? 'mp4'
      : 'jpg';
  const stamp = new Date().toISOString().replace(/[:.]/g, '-').slice(0, 19);
  const shortId = photoId.replace(/[^a-zA-Z0-9_\-]/g, '').slice(0, 20);
  const prefix = isVideo ? 'reception-video' : 'reception';
  return `${prefix}-${safeUploader}-${stamp}-${shortId}-${quality}.${ext}`;
}

export function blobToBase64(blob: Blob): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => {
      const result = reader.result;
      if (typeof result !== 'string') {
        reject(new Error('Could not read photo file.'));
        return;
      }
      const commaIdx = result.indexOf(',');
      resolve(commaIdx >= 0 ? result.slice(commaIdx + 1) : result);
    };
    reader.onerror = () => reject(new Error('Could not read photo file.'));
    reader.readAsDataURL(blob);
  });
}

export async function fetchDriveBridgeStatus(): Promise<DriveBridgeStatus> {
  try {
    const res = await fetch('/api/drive-bridge/status', {
      cache: 'no-store',
    });
    if (!res.ok) return { configured: false };
    const data = (await res.json()) as { configured?: unknown };
    return { configured: data.configured === true };
  } catch {
    return { configured: false };
  }
}

export async function testDriveBridgeInfo(user: User): Promise<DriveBridgeInfo> {
  const idToken = await user.getIdToken();
  const res = await fetch('/api/drive-bridge/info', {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${idToken}`,
    },
    body: JSON.stringify({}),
  });
  const data = (await res.json().catch(() => ({}))) as Record<string, unknown>;
  if (!res.ok || data.ok !== true) {
    throw new Error(
      typeof data.error === 'string' && data.error
        ? data.error
        : getHttpErrorFallback(res.status, 'Permanent Google Drive bridge check failed.')
    );
  }
  return {
    ok: true,
    folderUrl: isSafeDriveViewUrl(data.folderUrl) ? data.folderUrl : '',
    folderId: isSafeDriveFileId(data.folderId) ? data.folderId : '',
    accountEmail: typeof data.accountEmail === 'string' ? data.accountEmail : null,
  };
}

export async function uploadPhotoViaDriveBridge(
  user: User,
  blob: Blob,
  options: {
    photoId: string;
    uploaderName: string;
    caption: string;
    originalFileName?: string;
    quality: 'original' | 'preview';
  }
): Promise<DriveBridgeUploadResult> {
  if (blob.size > MAX_BRIDGE_ORIGINAL_BYTES) {
    throw new Error('Original photo exceeds the 18 MB permanent Drive upload limit.');
  }
  const mimeType = inferMimeType(blob, options.originalFileName);
  const fileName = sanitizeUploadName(
    options.uploaderName,
    options.photoId,
    mimeType,
    options.quality
  );
  const [idToken, base64Data] = await Promise.all([user.getIdToken(), blobToBase64(blob)]);

  const res = await fetch('/api/drive-bridge/upload', {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${idToken}`,
    },
    body: JSON.stringify({
      photoId: options.photoId,
      fileName,
      mimeType,
      base64Data,
      uploaderName: options.uploaderName.trim().slice(0, 40),
      caption: options.caption.trim().slice(0, 100),
      quality: options.quality,
    }),
  });

  const data = (await res.json().catch(() => ({}))) as Record<string, unknown>;
  if (!res.ok || data.ok !== true || !isSafeDriveFileId(data.fileId) || !isSafeDriveViewUrl(data.webViewLink)) {
    throw new Error(
      typeof data.error === 'string' && data.error
        ? data.error
        : getHttpErrorFallback(res.status, 'Permanent Google Drive upload failed.')
    );
  }

  return {
    fileId: data.fileId,
    webViewLink: data.webViewLink,
    folderUrl: isSafeDriveViewUrl(data.folderUrl) ? data.folderUrl : '',
  };
}

export async function listDriveBridgeLinks(
  user: User,
  photoIds: string[]
): Promise<{ items: DriveBridgeListItem[]; folderUrl: string }> {
  const idToken = await user.getIdToken();
  const res = await fetch('/api/drive-bridge/list', {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${idToken}`,
    },
    body: JSON.stringify({ photoIds: photoIds.slice(0, 100) }),
  });

  const data = (await res.json().catch(() => ({}))) as Record<string, unknown>;
  if (!res.ok || data.ok !== true) {
    throw new Error(
      typeof data.error === 'string' && data.error
        ? data.error
        : getHttpErrorFallback(res.status, 'Could not sync links from Google Drive.')
    );
  }

  const rawItems = Array.isArray(data.items) ? data.items : [];
  const items: DriveBridgeListItem[] = [];
  for (const entry of rawItems) {
    if (!entry || typeof entry !== 'object') continue;
    const rec = entry as Record<string, unknown>;
    if (
      typeof rec.photoId === 'string' &&
      isSafeDriveFileId(rec.fileId) &&
      isSafeDriveViewUrl(rec.webViewLink)
    ) {
      items.push({
        photoId: rec.photoId,
        fileId: rec.fileId,
        webViewLink: rec.webViewLink,
      });
    }
  }

  return {
    items,
    folderUrl: isSafeDriveViewUrl(data.folderUrl) ? data.folderUrl : '',
  };
}

export async function deleteFileViaDriveBridge(
  user: User,
  fileId: string
): Promise<'deleted' | 'unavailable'> {
  if (!isSafeDriveFileId(fileId)) return 'unavailable';
  const idToken = await user.getIdToken();
  const res = await fetch('/api/drive-bridge/delete', {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${idToken}`,
    },
    body: JSON.stringify({ fileId }),
  });
  if (!res.ok) return 'unavailable';
  const data = (await res.json().catch(() => ({}))) as { outcome?: unknown };
  return data.outcome === 'deleted' ? 'deleted' : 'unavailable';
}

export const GOOGLE_APPS_SCRIPT_CODE = `// Paste this into https://script.google.com while signed in as Dilrubarafid@gmail.com
// 1. Replace PASTE_A_STRONG_SECRET_HERE below with a random secret phrase (matching DRIVE_WEBHOOK_SECRET in AI Studio Secrets).
// 2. Click Deploy -> New deployment -> Web app -> Execute as: Me -> Who has access: Anyone -> Deploy.
// 3. Copy the Web App URL (https://script.google.com/macros/s/.../exec) into AI Studio Secret DRIVE_WEBHOOK_URL.

const WEBHOOK_SECRET = 'PASTE_A_STRONG_SECRET_HERE';
const FOLDER_NAME = 'Rafid & Dilruba Reception Photos';
const ALLOWED_MIME = [
  'image/jpeg',
  'image/png',
  'image/webp',
  'image/heic',
  'image/heif',
  'image/gif',
  'image/avif',
  'video/mp4',
  'video/webm',
  'video/quicktime',
  'video/x-m4v',
  'video/3gpp',
  'video/ogg',
];

function getOrCreateFolder_() {
  const existing = DriveApp.getFoldersByName(FOLDER_NAME);
  let folder;
  if (existing.hasNext()) {
    folder = existing.next();
  } else {
    folder = DriveApp.createFolder(FOLDER_NAME);
  }
  folder.setSharing(DriveApp.Access.ANYONE_WITH_LINK, DriveApp.Permission.VIEW);
  return folder;
}

function jsonOut_(obj) {
  return ContentService
    .createTextOutput(JSON.stringify(obj))
    .setMimeType(ContentService.MimeType.JSON);
}

function doGet() {
  return jsonOut_({ ok: true, bridge: 'ready' });
}

function doPost(e) {
  try {
    const data = JSON.parse((e && e.postData && e.postData.contents) || '{}');
    if (!data.secret || data.secret !== WEBHOOK_SECRET) {
      return jsonOut_({ ok: false, error: 'Secret mismatch. Check DRIVE_WEBHOOK_SECRET matches WEBHOOK_SECRET.' });
    }

    const folder = getOrCreateFolder_();
    const action = data.action;

    if (action === 'info') {
      return jsonOut_({
        ok: true,
        folderId: folder.getId(),
        folderUrl: folder.getUrl(),
        accountEmail: Session.getEffectiveUser().getEmail() || '',
      });
    }

    if (action === 'upload') {
      const mimeType = String(data.mimeType || 'image/jpeg').toLowerCase();
      if (ALLOWED_MIME.indexOf(mimeType) === -1) {
        return jsonOut_({ ok: false, error: 'Unsupported photo or video format.' });
      }
      const b64 = String(data.base64Data || '');
      if (b64.length < 100 || b64.length > 25000000) {
        return jsonOut_({ ok: false, error: 'Invalid or oversized file.' });
      }
      const fileName = String(data.fileName || 'reception-photo.jpg')
        .replace(/[^a-zA-Z0-9._\\-]/g, '-')
        .slice(0, 110);
      const photoId = String(data.photoId || '').replace(/[^a-zA-Z0-9_\\-]/g, '').slice(0, 128);
      const uploader = String(data.uploaderName || 'Guest').slice(0, 40);
      const caption = String(data.caption || '').slice(0, 100);

      const bytes = Utilities.base64Decode(b64);
      const blob = Utilities.newBlob(bytes, mimeType, fileName);
      const file = folder.createFile(blob);
      file.setSharing(DriveApp.Access.ANYONE_WITH_LINK, DriveApp.Permission.VIEW);
      file.setDescription(
        'photoId:' + photoId + ' | ' + (caption ? caption + ' — ' : '') + 'Captured by ' + uploader
      );

      return jsonOut_({
        ok: true,
        fileId: file.getId(),
        webViewLink: file.getUrl(),
        folderId: folder.getId(),
        folderUrl: folder.getUrl(),
      });
    }

    if (action === 'list') {
      const wanted = {};
      const ids = Array.isArray(data.photoIds) ? data.photoIds.slice(0, 100) : [];
      ids.forEach(function (id) {
        if (typeof id === 'string') wanted[id] = true;
      });
      const items = [];
      const files = folder.getFiles();
      let scanned = 0;
      while (files.hasNext() && scanned < 500) {
        const f = files.next();
        scanned++;
        if (f.isTrashed()) continue;
        const desc = f.getDescription() || '';
        const match = /^photoId:([a-zA-Z0-9_\\-]{1,128})/.exec(desc);
        if (match && (ids.length === 0 || wanted[match[1]])) {
          items.push({
            photoId: match[1],
            fileId: f.getId(),
            webViewLink: f.getUrl(),
          });
        }
      }
      return jsonOut_({ ok: true, folderUrl: folder.getUrl(), items: items });
    }

    if (action === 'delete') {
      const fileId = String(data.fileId || '');
      if (!/^[a-zA-Z0-9_\\-]{10,100}$/.test(fileId)) {
        return jsonOut_({ ok: false, outcome: 'unavailable' });
      }
      const file = DriveApp.getFileById(fileId);
      const parents = file.getParents();
      let insideFolder = false;
      const targetId = folder.getId();
      while (parents.hasNext()) {
        if (parents.next().getId() === targetId) {
          insideFolder = true;
          break;
        }
      }
      if (!insideFolder) {
        return jsonOut_({ ok: false, outcome: 'unavailable' });
      }
      file.setTrashed(true);
      return jsonOut_({ ok: true, outcome: 'deleted' });
    }

    return jsonOut_({ ok: false, error: 'Unknown action.' });
  } catch (err) {
    return jsonOut_({ ok: false, error: String(err && err.message ? err.message : err) });
  }
}
`;
