import {
  clearGoogleDriveAccessToken,
  RECEPTION_PHOTO_DRIVE_FILE_ID_MAX_LENGTH,
  RECEPTION_PHOTO_DRIVE_FILE_ID_MIN_LENGTH,
  RECEPTION_PHOTO_DRIVE_FILE_ID_PATTERN,
  RECEPTION_PHOTO_DRIVE_URL_MAX_LENGTH,
  RECEPTION_PHOTO_DRIVE_URL_MIN_LENGTH,
  RECEPTION_PHOTO_DRIVE_URL_PATTERN,
} from '../firebase';

const DRIVE_FILES_API = 'https://www.googleapis.com/drive/v3/files';
const DRIVE_UPLOAD_API = 'https://www.googleapis.com/upload/drive/v3/files';
const FOLDER_MIME_TYPE = 'application/vnd.google-apps.folder';
const RECEPTION_FOLDER_NAME = 'Rafid & Dilruba Reception Photos';
const APP_FOLDER_PROPERTY_KEY = 'weddingPhotoWall';
const APP_FOLDER_PROPERTY_VALUE = 'rafid-dilruba-2027';

export class GoogleDriveAuthError extends Error {
  constructor(message = 'Your Google Drive session expired. Please reconnect.') {
    super(message);
    this.name = 'GoogleDriveAuthError';
  }
}

export interface DriveFolderInfo {
  folderId: string;
  folderUrl: string;
}

export interface DriveUploadResult {
  fileId: string;
  webViewLink: string;
  folderId: string;
  folderUrl: string;
}

export function isSafeDriveFileId(value: unknown): value is string {
  if (typeof value !== 'string') return false;
  return (
    value.length >= RECEPTION_PHOTO_DRIVE_FILE_ID_MIN_LENGTH &&
    value.length <= RECEPTION_PHOTO_DRIVE_FILE_ID_MAX_LENGTH &&
    RECEPTION_PHOTO_DRIVE_FILE_ID_PATTERN.test(value)
  );
}

export function isSafeDriveViewUrl(value: unknown): value is string {
  if (typeof value !== 'string') return false;
  return (
    value.length >= RECEPTION_PHOTO_DRIVE_URL_MIN_LENGTH &&
    value.length <= RECEPTION_PHOTO_DRIVE_URL_MAX_LENGTH &&
    RECEPTION_PHOTO_DRIVE_URL_PATTERN.test(value)
  );
}

function sanitizeFileSegment(raw: string): string {
  const cleaned = raw
    .trim()
    .replace(/[^a-zA-Z0-9\s\-_]/g, '')
    .replace(/\s+/g, '-')
    .slice(0, 32);
  return cleaned || 'guest';
}

function extensionForMime(mimeType: string, originalFileName?: string): string {
  if (mimeType === 'image/png') return 'png';
  if (mimeType === 'image/webp') return 'webp';
  if (mimeType === 'image/heic' || mimeType === 'image/heif') return 'heic';
  if (mimeType === 'image/gif') return 'gif';
  if (mimeType === 'image/avif') return 'avif';
  if (mimeType === 'video/mp4') return 'mp4';
  if (mimeType === 'video/webm') return 'webm';
  if (mimeType === 'video/quicktime') return 'mov';
  if (mimeType === 'video/x-m4v') return 'm4v';
  if (mimeType === 'video/3gpp') return '3gp';
  if (mimeType === 'video/ogg') return 'ogv';
  if (originalFileName) {
    const dot = originalFileName.lastIndexOf('.');
    if (dot !== -1) {
      const ext = originalFileName.slice(dot + 1).toLowerCase().replace(/[^a-z0-9]/g, '');
      if (['jpg', 'jpeg', 'png', 'webp', 'heic', 'heif', 'gif', 'avif', 'dng', 'tiff', 'mp4', 'webm', 'mov', 'm4v', '3gp', 'ogv'].includes(ext)) {
        return ext === 'jpeg' ? 'jpg' : ext;
      }
    }
  }
  return mimeType.startsWith('video/') ? 'mp4' : 'jpg';
}

function normalizeViewUrl(fileId: string, apiWebViewLink?: string): string {
  if (apiWebViewLink && isSafeDriveViewUrl(apiWebViewLink)) {
    return apiWebViewLink;
  }
  return `https://drive.google.com/file/d/${encodeURIComponent(fileId)}/view`;
}

function normalizeFolderUrl(folderId: string, apiWebViewLink?: string): string {
  if (apiWebViewLink && isSafeDriveViewUrl(apiWebViewLink)) {
    return apiWebViewLink;
  }
  return `https://drive.google.com/drive/folders/${encodeURIComponent(folderId)}`;
}

async function handleDriveResponse(res: Response): Promise<Response> {
  if (res.status === 401) {
    clearGoogleDriveAccessToken();
    throw new GoogleDriveAuthError();
  }
  if (res.status === 403) {
    throw new Error(
      'Google Drive denied access (403). Make sure the Drive permission box was checked when connecting and Google Drive API is enabled for this project.'
    );
  }
  if (!res.ok) {
    throw new Error(`Google Drive request failed (status ${res.status}).`);
  }
  return res;
}

export async function fetchGoogleDriveAccountEmail(accessToken: string): Promise<string | null> {
  try {
    const res = await fetch(
      'https://www.googleapis.com/drive/v3/about?fields=user(displayName,emailAddress)',
      {
        headers: {
          Authorization: `Bearer ${accessToken}`,
        },
      }
    );
    if (!res.ok) return null;
    const data = (await res.json()) as {
      user?: { emailAddress?: string; displayName?: string };
    };
    const email = data.user?.emailAddress?.trim();
    return email || null;
  } catch {
    return null;
  }
}

export async function ensureReceptionDriveFolder(
  accessToken: string
): Promise<DriveFolderInfo> {
  const query = encodeURIComponent(
    `mimeType = '${FOLDER_MIME_TYPE}' and trashed = false and appProperties has { key='${APP_FOLDER_PROPERTY_KEY}' and value='${APP_FOLDER_PROPERTY_VALUE}' }`
  );
  const searchRes = await handleDriveResponse(
    await fetch(
      `${DRIVE_FILES_API}?q=${query}&fields=files(id,name,webViewLink)&pageSize=5&orderBy=createdTime`,
      {
        headers: {
          Authorization: `Bearer ${accessToken}`,
        },
      }
    )
  );
  const searchData = (await searchRes.json()) as {
    files?: Array<{ id?: string; webViewLink?: string }>;
  };
  const existing = searchData.files?.find((f) => typeof f.id === 'string' && f.id.length > 0);
  if (existing?.id) {
    return {
      folderId: existing.id,
      folderUrl: normalizeFolderUrl(existing.id, existing.webViewLink),
    };
  }

  const createRes = await handleDriveResponse(
    await fetch(`${DRIVE_FILES_API}?fields=id,webViewLink`, {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${accessToken}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        name: RECEPTION_FOLDER_NAME,
        mimeType: FOLDER_MIME_TYPE,
        appProperties: {
          [APP_FOLDER_PROPERTY_KEY]: APP_FOLDER_PROPERTY_VALUE,
        },
      }),
    })
  );
  const created = (await createRes.json()) as { id?: string; webViewLink?: string };
  if (!created.id) {
    throw new Error('Could not create the Google Drive photo folder.');
  }
  return {
    folderId: created.id,
    folderUrl: normalizeFolderUrl(created.id, created.webViewLink),
  };
}

export async function makeDriveItemPublicReadable(
  accessToken: string,
  itemId: string
): Promise<boolean> {
  if (!isSafeDriveFileId(itemId)) {
    return false;
  }

  try {
    const checkRes = await fetch(
      `${DRIVE_FILES_API}/${encodeURIComponent(itemId)}/permissions?fields=permissions(id,type,role)`,
      {
        headers: {
          Authorization: `Bearer ${accessToken}`,
        },
      }
    );
    if (checkRes.status === 401) {
      clearGoogleDriveAccessToken();
      throw new GoogleDriveAuthError();
    }
    if (checkRes.ok) {
      const existing = (await checkRes.json()) as {
        permissions?: Array<{ type?: string; role?: string }>;
      };
      if (
        existing.permissions?.some(
          (p) => p.type === 'anyone' && (p.role === 'reader' || p.role === 'writer' || p.role === 'commenter')
        )
      ) {
        return true;
      }
    }
  } catch (err) {
    if (err instanceof GoogleDriveAuthError) throw err;
    // Continue and attempt POST below
  }

  const res = await fetch(`${DRIVE_FILES_API}/${encodeURIComponent(itemId)}/permissions`, {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${accessToken}`,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({
      role: 'reader',
      type: 'anyone',
    }),
  });
  if (res.status === 401) {
    clearGoogleDriveAccessToken();
    throw new GoogleDriveAuthError();
  }
  return res.ok;
}

export async function uploadPhotoToGoogleDrive(
  accessToken: string,
  blob: Blob,
  options: {
    uploaderName: string;
    caption?: string;
    folderId?: string;
    folderUrl?: string;
    makePublic?: boolean;
    photoId?: string;
    originalFileName?: string;
    quality?: 'original' | 'preview';
  }
): Promise<DriveUploadResult> {
  const folder =
    options.folderId && options.folderUrl
      ? { folderId: options.folderId, folderUrl: options.folderUrl }
      : await ensureReceptionDriveFolder(accessToken);

  const rawType = (blob.type || '').toLowerCase();
  const mimeType =
    rawType.startsWith('image/') || rawType.startsWith('video/')
      ? rawType === 'video/mov'
        ? 'video/quicktime'
        : rawType
      : 'image/jpeg';
  const isVideo = mimeType.startsWith('video/');
  const ext = extensionForMime(mimeType, options.originalFileName);
  const stamp = new Date().toISOString().replace(/[:.]/g, '-').slice(0, 19);
  const safeName = sanitizeFileSegment(options.uploaderName);
  const qualityTag = options.quality === 'original' ? 'original' : 'preview';
  const fileName = `${isVideo ? 'reception-video' : 'reception'}-${safeName}-${stamp}-${qualityTag}.${ext}`;

  const metadata: Record<string, unknown> = {
    name: fileName,
    parents: [folder.folderId],
    description: options.caption
      ? `${options.caption.trim()} — Captured by ${options.uploaderName.trim()}`
      : `Captured by ${options.uploaderName.trim()} at Rafid & Dilruba's Wedding Reception`,
    appProperties: {
      [APP_FOLDER_PROPERTY_KEY]: APP_FOLDER_PROPERTY_VALUE,
      quality: qualityTag,
      ...(options.photoId ? { photoId: options.photoId.slice(0, 100) } : {}),
    },
  };

  const form = new FormData();
  form.append(
    'metadata',
    new Blob([JSON.stringify(metadata)], { type: 'application/json' })
  );
  form.append('file', blob, fileName);

  const uploadRes = await handleDriveResponse(
    await fetch(`${DRIVE_UPLOAD_API}?uploadType=multipart&fields=id,webViewLink`, {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${accessToken}`,
      },
      body: form,
    })
  );

  const uploaded = (await uploadRes.json()) as { id?: string; webViewLink?: string };
  if (!uploaded.id || !isSafeDriveFileId(uploaded.id)) {
    throw new Error('Google Drive did not return a valid file ID.');
  }

  if (options.makePublic !== false) {
    await makeDriveItemPublicReadable(accessToken, uploaded.id);
  }

  return {
    fileId: uploaded.id,
    webViewLink: normalizeViewUrl(uploaded.id, uploaded.webViewLink),
    folderId: folder.folderId,
    folderUrl: folder.folderUrl,
  };
}

export async function deleteGoogleDriveFile(
  accessToken: string,
  fileId: string
): Promise<'deleted' | 'unavailable'> {
  if (!isSafeDriveFileId(fileId)) {
    return 'unavailable';
  }
  const res = await fetch(`${DRIVE_FILES_API}/${encodeURIComponent(fileId)}`, {
    method: 'DELETE',
    headers: {
      Authorization: `Bearer ${accessToken}`,
    },
  });
  if (res.status === 401) {
    clearGoogleDriveAccessToken();
    throw new GoogleDriveAuthError();
  }
  if (res.status === 403 || res.status === 404) {
    // File was created under another user's Drive account or already deleted
    return 'unavailable';
  }
  if (!res.ok) {
    throw new Error(`Could not delete file from Google Drive (${res.status}).`);
  }
  return 'deleted';
}

export function dataUrlToBlob(dataUrl: string): Blob {
  const commaIdx = dataUrl.indexOf(',');
  if (commaIdx === -1) {
    throw new Error('Invalid image data URL.');
  }
  const header = dataUrl.slice(0, commaIdx);
  const base64 = dataUrl.slice(commaIdx + 1);
  const mimeMatch = /^data:(image\/[a-zA-Z0-9+.\-]+);base64$/.exec(header);
  const mimeType = mimeMatch ? mimeMatch[1] : 'image/jpeg';
  const binary = atob(base64);
  const bytes = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i++) {
    bytes[i] = binary.charCodeAt(i);
  }
  return new Blob([bytes], { type: mimeType });
}
