import dotenv from 'dotenv';
import express, { type Request, type Response } from 'express';
import { getApp, getApps, initializeApp } from 'firebase-admin/app';
import { getAuth, type DecodedIdToken } from 'firebase-admin/auth';
import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';

dotenv.config();

const PORT = 3000;
const HOST = '0.0.0.0';
const ADMIN_EMAIL = 'raaafeid@gmail.com';
const MAX_UPLOAD_BASE64_LENGTH = 25_000_000;
const MIN_UPLOAD_BASE64_LENGTH = 100;
const MAX_PHOTO_ID_LIST = 100;
const RATE_LIMIT_WINDOW_MS = 60_000;
const RATE_LIMIT_MAX_UPLOADS = 40;

const PHOTO_ID_RE = /^[a-zA-Z0-9_\-]{1,128}$/;
const DRIVE_FILE_ID_RE = /^[a-zA-Z0-9_\-]{10,100}$/;
const DRIVE_URL_RE = /^https:\/\/drive\.google\.com\/[a-zA-Z0-9_\-/?=&%.]+$/;
const BASE64_RE = /^[A-Za-z0-9+/=]+$/;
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

interface FirebaseClientConfig {
  projectId?: string;
}

function loadFirebaseProjectId(): string {
  const configPath = path.resolve(process.cwd(), 'firebase-applet-config.json');
  const raw = fs.readFileSync(configPath, 'utf8');
  const parsed = JSON.parse(raw) as FirebaseClientConfig;
  if (!parsed.projectId || typeof parsed.projectId !== 'string') {
    throw new Error('Missing projectId in firebase-applet-config.json');
  }
  return parsed.projectId;
}

const projectId = loadFirebaseProjectId();
const adminApp = getApps().length ? getApp() : initializeApp({ projectId });
const adminAuth = getAuth(adminApp);

const uploadRateMap = new Map<string, { count: number; resetAt: number }>();

function checkUploadRateLimit(uid: string): boolean {
  const now = Date.now();
  const entry = uploadRateMap.get(uid);
  if (!entry || now >= entry.resetAt) {
    uploadRateMap.set(uid, { count: 1, resetAt: now + RATE_LIMIT_WINDOW_MS });
    return true;
  }
  if (entry.count >= RATE_LIMIT_MAX_UPLOADS) {
    return false;
  }
  entry.count += 1;
  return true;
}

function getValidatedBridgeConfig(): { webhookUrl: string; secret: string } | null {
  const rawUrl = (process.env.DRIVE_WEBHOOK_URL ?? '').trim();
  const secret = (process.env.DRIVE_WEBHOOK_SECRET ?? '').trim();
  if (!rawUrl || !secret) return null;

  try {
    const parsed = new URL(rawUrl);
    if (
      parsed.protocol !== 'https:' ||
      parsed.hostname !== 'script.google.com' ||
      !parsed.pathname.startsWith('/macros/s/')
    ) {
      return null;
    }
    return { webhookUrl: parsed.toString(), secret };
  } catch {
    return null;
  }
}

function isSafeDriveUrl(value: unknown): value is string {
  return (
    typeof value === 'string' &&
    value.length >= 25 &&
    value.length <= 260 &&
    DRIVE_URL_RE.test(value)
  );
}

function isSafeDriveFileId(value: unknown): value is string {
  return typeof value === 'string' && DRIVE_FILE_ID_RE.test(value);
}

function sanitizeFileName(raw: unknown, mimeType: string): string {
  const isVideo = mimeType.startsWith('video/');
  const fallbackExt =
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
  const prefix = isVideo ? 'reception-video' : 'reception-photo';
  if (typeof raw !== 'string') {
    return `${prefix}-${crypto.randomUUID().slice(0, 8)}.${fallbackExt}`;
  }
  const base = path.basename(raw).replace(/[^a-zA-Z0-9._\-]/g, '-').slice(0, 110);
  if (!base || base === '.' || base === '..') {
    return `${prefix}-${crypto.randomUUID().slice(0, 8)}.${fallbackExt}`;
  }
  return base;
}

async function verifyBearerUser(req: Request): Promise<DecodedIdToken | null> {
  const authHeader = req.headers.authorization;
  if (!authHeader || !authHeader.startsWith('Bearer ')) {
    return null;
  }
  const idToken = authHeader.slice('Bearer '.length).trim();
  if (!idToken || idToken.length > 8192) {
    return null;
  }
  try {
    const decoded = await adminAuth.verifyIdToken(idToken);
    if (!decoded.email_verified) {
      return null;
    }
    return decoded;
  } catch {
    return null;
  }
}

async function callAppsScript(
  webhookUrl: string,
  payload: Record<string, unknown>,
  timeoutMs = 45_000
): Promise<Record<string, unknown>> {
  const initialUrl = new URL(webhookUrl);
  if (initialUrl.pathname.endsWith('/dev')) {
    throw new Error(
      'DRIVE_WEBHOOK_URL ends with /dev (test mode). Copy the live /exec Web app URL from Deploy → Manage deployments.'
    );
  }
  if (!initialUrl.pathname.endsWith('/exec')) {
    throw new Error(
      'DRIVE_WEBHOOK_URL must end with /exec (copy the Web app URL from Deploy → Manage deployments).'
    );
  }

  let response = await fetch(initialUrl.toString(), {
    method: 'POST',
    redirect: 'manual',
    headers: {
      'Content-Type': 'text/plain;charset=utf-8',
      Accept: 'application/json, text/plain, */*',
    },
    body: JSON.stringify(payload),
    signal: AbortSignal.timeout(timeoutMs),
  });

  // Google Apps Script runs doPost and responds with 302 -> GET script.googleusercontent.com/macros/echo
  let hops = 0;
  let stage: 'post' | 'redirect' = 'post';
  while (
    [301, 302, 303, 307, 308].includes(response.status) &&
    hops < 4
  ) {
    const location = response.headers.get('location');
    if (!location) {
      throw new Error('Google Drive bridge returned an empty redirect.');
    }
    let nextUrl: URL;
    try {
      nextUrl = new URL(location, initialUrl);
    } catch {
      throw new Error('Google Drive bridge returned an invalid redirect.');
    }
    if (nextUrl.hostname === 'accounts.google.com') {
      throw new Error(
        'Google Drive bridge asked for Google login. Set "Execute as: Me" and "Who has access: Anyone" on your Apps Script deployment, then deploy a New version.'
      );
    }
    if (
      nextUrl.protocol !== 'https:' ||
      (nextUrl.hostname !== 'script.google.com' &&
        nextUrl.hostname !== 'script.googleusercontent.com')
    ) {
      throw new Error(`Unexpected redirect host from Google Drive bridge (${nextUrl.hostname}).`);
    }
    stage = 'redirect';
    response = await fetch(nextUrl.toString(), {
      method: 'GET',
      redirect: 'manual',
      headers: {
        Accept: 'application/json, text/plain, */*',
      },
      signal: AbortSignal.timeout(timeoutMs),
    });
    hops += 1;
  }

  if (response.status === 413) {
    throw new Error(
      'Photo file is too large for Google Apps Script (413). Try a smaller photo.'
    );
  }

  if (response.status === 401 || response.status === 403) {
    const stageNote = stage === 'redirect' ? 'on echo redirect' : 'on POST';
    throw new Error(
      `Google Drive bridge returned status ${response.status} ${stageNote}. Open script.google.com → Deploy → Manage deployments → Edit → set "Execute as: Me", "Who has access: Anyone", Version: "New version", and click Deploy.`
    );
  }

  if (!response.ok) {
    throw new Error(`Google Drive bridge returned status ${response.status}.`);
  }

  const text = await response.text();
  let json: unknown;
  try {
    json = JSON.parse(text);
  } catch {
    throw new Error(
      'Google Drive bridge returned an HTML page instead of JSON. Check that "Execute as: Me" and "Who has access: Anyone" are set on your active deployment.'
    );
  }
  if (!json || typeof json !== 'object' || Array.isArray(json)) {
    throw new Error('Google Drive bridge returned an unexpected payload.');
  }
  return json as Record<string, unknown>;
}

async function startServer(): Promise<void> {
  const app = express();
  app.disable('x-powered-by');
  app.set('trust proxy', 1);

  const smallJson = express.json({ limit: '64kb' });
  const uploadJson = express.json({ limit: '28mb' });

  app.get('/api/drive-bridge/status', (_req: Request, res: Response) => {
    const config = getValidatedBridgeConfig();
    res.setHeader('Cache-Control', 'no-store');
    res.json({
      configured: Boolean(config),
    });
  });

  app.post('/api/drive-bridge/info', smallJson, async (req: Request, res: Response) => {
    const decoded = await verifyBearerUser(req);
    if (!decoded || decoded.email !== ADMIN_EMAIL) {
      res.status(403).json({ error: 'Admin access required.' });
      return;
    }
    const config = getValidatedBridgeConfig();
    if (!config) {
      res.status(503).json({ error: 'Permanent Drive bridge is not configured yet.' });
      return;
    }

    try {
      const result = await callAppsScript(
        config.webhookUrl,
        {
          secret: config.secret,
          action: 'info',
        },
        15_000
      );
      if (result.ok !== true) {
        res.status(502).json({
          error:
            typeof result.error === 'string' && result.error.length <= 200
              ? result.error
              : 'Drive bridge rejected the check.',
        });
        return;
      }
      const folderUrl = isSafeDriveUrl(result.folderUrl) ? result.folderUrl : '';
      const folderId = isSafeDriveFileId(result.folderId) ? result.folderId : '';
      const accountEmail =
        typeof result.accountEmail === 'string' && result.accountEmail.length <= 120
          ? result.accountEmail
          : null;
      res.json({ ok: true, folderUrl, folderId, accountEmail });
    } catch (err) {
      const msg =
        err instanceof Error && err.message
          ? err.message
          : 'Could not reach the Google Drive bridge.';
      console.error('[drive-bridge:info] failed:', msg);
      res.status(502).json({ error: msg });
    }
  });

  app.post('/api/drive-bridge/upload', uploadJson, async (req: Request, res: Response) => {
    const decoded = await verifyBearerUser(req);
    if (!decoded) {
      res.status(401).json({ error: 'Please sign in with a verified Google account to upload photos.' });
      return;
    }
    if (!checkUploadRateLimit(decoded.uid)) {
      res.status(429).json({ error: 'Too many uploads right now. Please wait a moment and try again.' });
      return;
    }
    const config = getValidatedBridgeConfig();
    if (!config) {
      res.status(503).json({ error: 'Permanent Drive bridge is not configured.' });
      return;
    }

    const body = (req.body ?? {}) as Record<string, unknown>;
    const photoId = typeof body.photoId === 'string' ? body.photoId.trim() : '';
    const rawMime = typeof body.mimeType === 'string' ? body.mimeType.trim().toLowerCase() : '';
    const mimeType =
      rawMime === 'image/jpg'
        ? 'image/jpeg'
        : rawMime === 'video/mov'
        ? 'video/quicktime'
        : rawMime;
    const base64Data = typeof body.base64Data === 'string' ? body.base64Data.trim() : '';
    const uploaderName =
      typeof body.uploaderName === 'string' ? body.uploaderName.trim().slice(0, 40) : 'Guest';
    const caption =
      typeof body.caption === 'string' ? body.caption.trim().slice(0, 100) : '';
    const quality = body.quality === 'preview' ? 'preview' : 'original';

    if (!PHOTO_ID_RE.test(photoId)) {
      res.status(400).json({ error: 'Invalid media identifier.' });
      return;
    }
    if (!ALLOWED_MIME_TYPES.has(mimeType)) {
      console.error('[drive-bridge:upload] rejected unsupported mime:', mimeType || '(empty)');
      res.status(400).json({ error: `Unsupported photo or video format (${mimeType || 'unknown'}).` });
      return;
    }
    if (
      base64Data.length < MIN_UPLOAD_BASE64_LENGTH ||
      base64Data.length > MAX_UPLOAD_BASE64_LENGTH ||
      !BASE64_RE.test(base64Data)
    ) {
      res.status(400).json({ error: 'Invalid or oversized photo/video payload.' });
      return;
    }

    const fileName = sanitizeFileName(body.fileName, mimeType);

    try {
      const result = await callAppsScript(config.webhookUrl, {
        secret: config.secret,
        action: 'upload',
        photoId,
        fileName,
        mimeType,
        base64Data,
        uploaderName: uploaderName || 'Guest',
        caption,
        quality,
      });

      if (result.ok !== true) {
        const msg =
          typeof result.error === 'string' && result.error.length <= 200
            ? result.error
            : 'Google Drive upload failed.';
        console.error('[drive-bridge:upload] Apps Script error:', msg);
        res.status(502).json({ error: msg });
        return;
      }

      const fileId = result.fileId;
      const webViewLink = result.webViewLink;
      const folderUrl = result.folderUrl;

      if (!isSafeDriveFileId(fileId) || !isSafeDriveUrl(webViewLink)) {
        console.error('[drive-bridge:upload] invalid file link returned from Apps Script');
        res.status(502).json({ error: 'Google Drive bridge returned an invalid file link.' });
        return;
      }

      res.json({
        ok: true,
        fileId,
        webViewLink,
        folderUrl: isSafeDriveUrl(folderUrl) ? folderUrl : '',
      });
    } catch (err) {
      const msg =
        err instanceof Error && err.message
          ? err.message
          : 'Could not upload photo to Google Drive right now.';
      console.error('[drive-bridge:upload] failed:', msg);
      res.status(502).json({ error: msg });
    }
  });

  app.post('/api/drive-bridge/list', smallJson, async (req: Request, res: Response) => {
    const decoded = await verifyBearerUser(req);
    if (!decoded || decoded.email !== ADMIN_EMAIL) {
      res.status(403).json({ error: 'Admin access required.' });
      return;
    }
    const config = getValidatedBridgeConfig();
    if (!config) {
      res.status(503).json({ error: 'Permanent Drive bridge is not configured.' });
      return;
    }

    const body = (req.body ?? {}) as Record<string, unknown>;
    const rawIds = Array.isArray(body.photoIds) ? body.photoIds : [];
    const photoIds = rawIds
      .filter((id): id is string => typeof id === 'string' && PHOTO_ID_RE.test(id))
      .slice(0, MAX_PHOTO_ID_LIST);

    try {
      const result = await callAppsScript(
        config.webhookUrl,
        {
          secret: config.secret,
          action: 'list',
          photoIds,
        },
        20_000
      );

      if (result.ok !== true) {
        res.status(502).json({
          error:
            typeof result.error === 'string' && result.error.length <= 200
              ? result.error
              : 'Could not read Google Drive folder index.',
        });
        return;
      }

      const rawItems = Array.isArray(result.items) ? result.items : [];
      const items = rawItems
        .map((entry) => {
          if (!entry || typeof entry !== 'object') return null;
          const rec = entry as Record<string, unknown>;
          if (
            typeof rec.photoId !== 'string' ||
            !PHOTO_ID_RE.test(rec.photoId) ||
            !isSafeDriveFileId(rec.fileId) ||
            !isSafeDriveUrl(rec.webViewLink)
          ) {
            return null;
          }
          return {
            photoId: rec.photoId,
            fileId: rec.fileId,
            webViewLink: rec.webViewLink,
          };
        })
        .filter((x): x is { photoId: string; fileId: string; webViewLink: string } => x !== null);

      res.json({
        ok: true,
        items,
        folderUrl: isSafeDriveUrl(result.folderUrl) ? result.folderUrl : '',
      });
    } catch (err) {
      const msg =
        err instanceof Error && err.message
          ? err.message
          : 'Could not check Google Drive folder.';
      console.error('[drive-bridge:list] failed:', msg);
      res.status(502).json({ error: msg });
    }
  });

  app.post('/api/drive-bridge/delete', smallJson, async (req: Request, res: Response) => {
    const decoded = await verifyBearerUser(req);
    if (!decoded || decoded.email !== ADMIN_EMAIL) {
      res.status(403).json({ error: 'Admin access required.' });
      return;
    }
    const config = getValidatedBridgeConfig();
    if (!config) {
      res.status(503).json({ error: 'Permanent Drive bridge is not configured.' });
      return;
    }

    const body = (req.body ?? {}) as Record<string, unknown>;
    const fileId = typeof body.fileId === 'string' ? body.fileId.trim() : '';
    if (!isSafeDriveFileId(fileId)) {
      res.status(400).json({ error: 'Invalid Google Drive file ID.' });
      return;
    }

    try {
      const result = await callAppsScript(
        config.webhookUrl,
        {
          secret: config.secret,
          action: 'delete',
          fileId,
        },
        15_000
      );
      if (result.ok !== true) {
        res.json({ outcome: 'unavailable' });
        return;
      }
      res.json({ outcome: result.outcome === 'deleted' ? 'deleted' : 'unavailable' });
    } catch {
      res.json({ outcome: 'unavailable' });
    }
  });

  app.use(
    '/api/drive-bridge',
    (
      err: { type?: string; status?: number; statusCode?: number; message?: string },
      _req: Request,
      res: Response,
      next: express.NextFunction
    ) => {
      if (!err) {
        next();
        return;
      }
      if (err.type === 'entity.too.large' || err.status === 413 || err.statusCode === 413) {
        console.error('[drive-bridge] request body too large (413)');
        res.status(413).json({
          error: 'Photo file is too large for the upload server (413). Try a smaller photo.',
        });
        return;
      }
      if (err.type === 'entity.parse.failed' || err.status === 400 || err.statusCode === 400) {
        res.status(400).json({ error: 'Invalid upload request payload.' });
        return;
      }
      console.error('[drive-bridge] middleware error:', err.message || 'unknown');
      res.status(500).json({ error: 'Unexpected error while reaching Google Drive bridge.' });
    }
  );

  const isProd = process.env.NODE_ENV === 'production';
  if (!isProd) {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: {
        middlewareMode: true,
      },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(process.cwd(), 'dist');
    app.use(express.static(distDir));
    app.get('*', (req: Request, res: Response) => {
      if (req.path.startsWith('/api/')) {
        res.status(404).json({ error: 'Not found.' });
        return;
      }
      res.sendFile(path.join(distDir, 'index.html'));
    });
  }

  app.listen(PORT, HOST, () => {
    console.log(`Server listening on http://${HOST}:${PORT}`);
  });
}

startServer().catch((err) => {
  console.error('Failed to start server:', err instanceof Error ? err.message : err);
  process.exit(1);
});
