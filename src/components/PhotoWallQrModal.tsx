import React, { useEffect, useMemo, useState } from 'react';
import { createPortal } from 'react-dom';
import QRCode from 'qrcode';
import { Check, Copy, Download, Heart, QrCode, X } from 'lucide-react';

interface PhotoWallQrModalProps {
  open: boolean;
  onClose: () => void;
}

type QrTargetMode = 'photo-wall' | 'invitation';

function measureTrackedText(
  ctx: CanvasRenderingContext2D,
  text: string,
  spacingPx: number
): number {
  const chars = Array.from(text);
  if (chars.length === 0) return 0;
  let total = 0;
  for (let i = 0; i < chars.length; i++) {
    total += ctx.measureText(chars[i]).width;
    if (i < chars.length - 1) total += spacingPx;
  }
  return total;
}

function drawTrackedText(
  ctx: CanvasRenderingContext2D,
  text: string,
  anchorX: number,
  y: number,
  spacingPx: number,
  align: 'left' | 'right'
): void {
  const chars = Array.from(text);
  const totalWidth = measureTrackedText(ctx, text, spacingPx);
  const prevAlign = ctx.textAlign;
  ctx.textAlign = 'left';
  let cursorX = align === 'right' ? anchorX - totalWidth : anchorX;
  for (let i = 0; i < chars.length; i++) {
    const ch = chars[i];
    ctx.fillText(ch, cursorX, y);
    cursorX += ctx.measureText(ch).width + spacingPx;
  }
  ctx.textAlign = prevAlign;
}

function drawVectorHeart(
  ctx: CanvasRenderingContext2D,
  cx: number,
  cy: number,
  size: number,
  fillStyle: string
): void {
  ctx.save();
  ctx.translate(cx, cy);
  ctx.fillStyle = fillStyle;
  ctx.beginPath();
  ctx.moveTo(0, size * 0.42);
  ctx.bezierCurveTo(-size * 0.14, size * 0.12, -size * 0.62, -size * 0.04, -size * 0.62, -size * 0.36);
  ctx.bezierCurveTo(-size * 0.62, -size * 0.64, -size * 0.24, -size * 0.72, 0, -size * 0.44);
  ctx.bezierCurveTo(size * 0.24, -size * 0.72, size * 0.62, -size * 0.64, size * 0.62, -size * 0.36);
  ctx.bezierCurveTo(size * 0.62, -size * 0.04, size * 0.14, size * 0.12, 0, size * 0.42);
  ctx.closePath();
  ctx.fill();
  ctx.restore();
}

const PUBLIC_INVITATION_URL =
  'https://raaafeid-boop.github.io/Wedding-Invitation---Rafid-3-Dilruba/';

export const PhotoWallQrModal: React.FC<PhotoWallQrModalProps> = ({ open, onClose }) => {
  const [mode, setMode] = useState<QrTargetMode>('photo-wall');
  const [qrDataUrl, setQrDataUrl] = useState<string>('');
  const [copied, setCopied] = useState(false);
  const [downloading, setDownloading] = useState(false);
  const [note, setNote] = useState<string | null>(null);

  const targetUrl = useMemo(() => {
    return mode === 'photo-wall'
      ? `${PUBLIC_INVITATION_URL}#photo-wall`
      : PUBLIC_INVITATION_URL;
  }, [mode]);

  useEffect(() => {
    if (!open) return;
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    return () => {
      document.body.style.overflow = prevOverflow;
    };
  }, [open]);

  useEffect(() => {
    if (!open || !targetUrl) return;
    let cancelled = false;
    QRCode.toDataURL(targetUrl, {
      errorCorrectionLevel: 'M',
      margin: 2,
      width: 640,
      color: {
        dark: '#5E1128',
        light: '#FFFDF9',
      },
    })
      .then((url) => {
        if (!cancelled) setQrDataUrl(url);
      })
      .catch(() => {
        if (!cancelled) setQrDataUrl('');
      });
    return () => {
      cancelled = true;
    };
  }, [open, targetUrl]);

  useEffect(() => {
    if (!open) return;
    setCopied(false);
    setNote(null);
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [open, onClose]);

  if (!open) return null;

  const handleCopyLink = async () => {
    if (!targetUrl) return;
    try {
      await navigator.clipboard.writeText(targetUrl);
      setCopied(true);
      setNote('Link copied to clipboard.');
      window.setTimeout(() => setCopied(false), 2400);
    } catch {
      setNote('Select and copy the link below.');
    }
  };

  const handleDownloadPrintCard = async () => {
    if (!targetUrl || downloading) return;
    setDownloading(true);
    setNote(null);
    try {
      if (document.fonts?.ready) {
        await document.fonts.ready.catch(() => {});
      }

      const width = 1200;
      const height = 1800;
      const canvas = document.createElement('canvas');
      canvas.width = width;
      canvas.height = height;
      const ctx = canvas.getContext('2d');
      if (!ctx) throw new Error('Canvas unavailable');

      // Warm ivory & blush table card background
      const bg = ctx.createRadialGradient(width * 0.5, height * 0.28, 80, width * 0.5, height * 0.5, height * 0.72);
      bg.addColorStop(0, '#FFFDF9');
      bg.addColorStop(0.55, '#FDF5ED');
      bg.addColorStop(1, '#F6E2DA');
      ctx.fillStyle = bg;
      ctx.fillRect(0, 0, width, height);

      // Double champagne hairline frame
      ctx.strokeStyle = 'rgba(201, 152, 112, 0.78)';
      ctx.lineWidth = 4;
      ctx.strokeRect(52, 52, width - 104, height - 104);
      ctx.strokeStyle = 'rgba(201, 152, 112, 0.38)';
      ctx.lineWidth = 2;
      ctx.strokeRect(72, 72, width - 144, height - 144);

      // Top subtitle
      ctx.textAlign = 'center';
      ctx.fillStyle = '#A6264B';
      ctx.font = '600 28px "Plus Jakarta Sans", sans-serif';
      ctx.fillText('WEDDING RECEPTION', width / 2, 195);

      // Optically dead-center Rafid ♥ Dilruba lockup
      ctx.fillStyle = '#7A1C38';
      ctx.font = 'italic 600 92px "Cormorant Garamond", Georgia, serif';
      const dilrubaTracking = 1.8;
      const dilrubaW = measureTrackedText(ctx, 'Dilruba', dilrubaTracking);
      const rafidRawW = measureTrackedText(ctx, 'Rafid', 0);
      const rafidTracking = Math.min(16, Math.max(9, ((dilrubaW - rafidRawW) / 4) * 0.85));
      const heartGap = 36;

      drawVectorHeart(ctx, width / 2, 278, 28, '#A6264B');
      drawTrackedText(ctx, 'Rafid', width / 2 - heartGap, 304, rafidTracking, 'right');
      drawTrackedText(ctx, 'Dilruba', width / 2 + heartGap, 304, dilrubaTracking, 'left');

      // Ornamental divider
      ctx.strokeStyle = 'rgba(201, 152, 112, 0.7)';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(width / 2 - 210, 355);
      ctx.lineTo(width / 2 + 210, 355);
      ctx.stroke();

      // Call to action
      ctx.fillStyle = '#5E1128';
      ctx.font = '600 48px "Cormorant Garamond", Georgia, serif';
      ctx.fillText(
        mode === 'photo-wall'
          ? 'Scan to Snap & Share Photos'
          : 'Scan to Open Our Invitation',
        width / 2,
        445
      );
      ctx.fillStyle = '#6B4C52';
      ctx.font = '500 26px "Plus Jakarta Sans", sans-serif';
      ctx.fillText(
        mode === 'photo-wall'
          ? 'Capture tonight’s memories directly on our live photo wall'
          : 'Join us for blessings, sky lanterns, fireworks & photos',
        width / 2,
        498
      );

      // Render ultra-crisp QR onto white-mat frame
      const qrSize = 680;
      const qrCanvas = document.createElement('canvas');
      await QRCode.toCanvas(qrCanvas, targetUrl, {
        errorCorrectionLevel: 'M',
        margin: 2,
        width: qrSize,
        color: {
          dark: '#5E1128',
          light: '#FFFDF9',
        },
      });

      const matX = (width - (qrSize + 64)) / 2;
      const matY = 568;
      ctx.fillStyle = '#FFFDF9';
      ctx.fillRect(matX, matY, qrSize + 64, qrSize + 64);
      ctx.strokeStyle = 'rgba(201, 152, 112, 0.75)';
      ctx.lineWidth = 3;
      ctx.strokeRect(matX, matY, qrSize + 64, qrSize + 64);
      ctx.drawImage(qrCanvas, matX + 32, matY + 32, qrSize, qrSize);

      // Footer
      ctx.fillStyle = '#7A1C38';
      ctx.font = '600 38px "Cormorant Garamond", Georgia, serif';
      ctx.fillText('10 January 2027  ·  7:00 PM', width / 2, 1425);

      ctx.fillStyle = '#5D4247';
      ctx.font = '500 26px "Plus Jakarta Sans", sans-serif';
      ctx.fillText("Officer's Club, Bailey Road (Ground Floor)", width / 2, 1478);

      ctx.fillStyle = '#8C5B62';
      ctx.font = 'italic 500 32px "Cormorant Garamond", Georgia, serif';
      ctx.fillText('Point your phone camera at the code above', width / 2, 1568);

      const blob = await new Promise<Blob>((resolve, reject) => {
        canvas.toBlob((b) => {
          if (b) resolve(b);
          else reject(new Error('Export failed'));
        }, 'image/png');
      });

      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download =
        mode === 'photo-wall'
          ? 'rafid-dilruba-photo-wall-qr-card.png'
          : 'rafid-dilruba-invitation-qr-card.png';
      document.body.appendChild(a);
      a.click();
      document.body.removeChild(a);
      window.setTimeout(() => URL.revokeObjectURL(url), 4000);
      setNote('Printable table card saved (4×6 in PNG).');
    } catch {
      setNote('Could not generate printable card on this browser.');
    } finally {
      setDownloading(false);
    }
  };

  return createPortal(
    <div
      role="dialog"
      aria-modal="true"
      aria-label="Scan QR code to open photo wall or invitation"
      onClick={onClose}
      className="fixed inset-0 z-[100] flex items-center justify-center bg-[#23101C]/72 p-4 backdrop-blur-xs select-none"
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="relative max-h-[92svh] w-full max-w-sm overflow-y-auto rounded-3xl border border-[#D8B48A]/80 bg-gradient-to-b from-[#FFFDF9] via-[#FDF5ED] to-[#F8E7DF] p-5 sm:p-6 text-center shadow-[0_28px_70px_-14px_rgba(32,10,20,0.62)]"
      >
        <button
          type="button"
          onClick={onClose}
          aria-label="Close QR code modal"
          className="absolute right-3.5 top-3.5 z-10 flex h-10 w-10 cursor-pointer items-center justify-center rounded-full border border-[#D8B48A]/65 bg-white/95 text-[#7A1C38] shadow-xs transition-colors hover:bg-white focus-visible:outline-2 focus-visible:outline-[#8B1E3F]"
        >
          <X className="h-4 w-4" aria-hidden="true" />
        </button>

        <div className="mx-auto flex h-10 w-10 items-center justify-center rounded-full bg-[#FAF0E6] text-[#A6264B]">
          <QrCode className="h-5 w-5" aria-hidden="true" />
        </div>
        <h3 className="mt-2 font-serif text-2xl font-semibold text-[#7A1C38]">
          Scan to Share Photos
        </h3>
        <p className="mt-1 font-sans text-xs text-[#5D4247]">
          Guests can scan with any phone camera—great for reception table cards or screens.
        </p>

        {/* Target Switcher */}
        <div className="mt-3.5 inline-flex rounded-full border border-[#D8B48A]/65 bg-white/90 p-1">
          <button
            type="button"
            onClick={() => {
              setMode('photo-wall');
              setNote(null);
            }}
            className={`min-h-[34px] cursor-pointer rounded-full px-3.5 font-sans text-xs font-medium transition-colors whitespace-nowrap ${
              mode === 'photo-wall'
                ? 'bg-[#8B1E3F] text-white shadow-2xs'
                : 'text-[#692238] hover:bg-[#FAF0E6]'
            }`}
          >
            Direct to Photos
          </button>
          <button
            type="button"
            onClick={() => {
              setMode('invitation');
              setNote(null);
            }}
            className={`min-h-[34px] cursor-pointer rounded-full px-3.5 font-sans text-xs font-medium transition-colors whitespace-nowrap ${
              mode === 'invitation'
                ? 'bg-[#8B1E3F] text-white shadow-2xs'
                : 'text-[#692238] hover:bg-[#FAF0E6]'
            }`}
          >
            Full Invitation
          </button>
        </div>

        {/* Crisp QR Code Card */}
        <div className="mx-auto mt-4 w-fit rounded-2xl border border-[#D8B48A]/75 bg-[#FFFDF9] p-3.5 shadow-[0_12px_28px_-12px_rgba(122,28,56,0.22)]">
          {qrDataUrl ? (
            <img
              src={qrDataUrl}
              alt={
                mode === 'photo-wall'
                  ? 'QR code opening Rafid and Dilruba reception photo wall'
                  : 'QR code opening Rafid and Dilruba wedding reception invitation'
              }
              className="h-52 w-52 sm:h-56 sm:w-56 rounded-lg"
            />
          ) : (
            <div className="flex h-52 w-52 sm:h-56 sm:w-56 items-center justify-center rounded-lg bg-[#FAF0E6] text-xs text-[#8C646B]">
              Generating QR...
            </div>
          )}
          <div className="mt-2.5 grid w-full grid-cols-[1fr_auto_1fr] items-center gap-1.5 font-serif text-lg italic font-semibold leading-tight text-[#7A1C38]">
            <span className="text-right tracking-[0.12em] mr-[-0.1em]">Rafid</span>
            <Heart className="h-3.5 w-3.5 fill-[#A6264B] text-[#A6264B]" aria-hidden="true" />
            <span className="text-left tracking-[0.02em]">Dilruba</span>
          </div>
        </div>

        {/* Copyable URL */}
        <div className="mt-3 flex items-center gap-1.5 rounded-xl border border-[#D8B48A]/55 bg-white/90 px-2.5 py-1.5">
          <input
            type="text"
            readOnly
            value={targetUrl}
            aria-label="Shareable link URL"
            onFocus={(e) => e.currentTarget.select()}
            className="min-w-0 flex-1 select-all bg-transparent font-sans text-[11px] text-[#5D4247] focus:outline-none"
          />
          <button
            type="button"
            onClick={() => void handleCopyLink()}
            aria-label="Copy link"
            className="inline-flex h-8 shrink-0 cursor-pointer items-center gap-1 rounded-lg bg-[#FAF0E6] px-2.5 font-sans text-[11px] font-semibold text-[#7A1C38] hover:bg-[#F3E1CE] focus-visible:outline-2 focus-visible:outline-[#8B1E3F]"
          >
            {copied ? <Check className="h-3.5 w-3.5" aria-hidden="true" /> : <Copy className="h-3.5 w-3.5" aria-hidden="true" />}
            <span>{copied ? 'Copied' : 'Copy'}</span>
          </button>
        </div>

        {/* Printable Table Card Download */}
        <button
          type="button"
          disabled={downloading}
          onClick={() => void handleDownloadPrintCard()}
          className="mt-3 inline-flex min-h-[44px] w-full cursor-pointer items-center justify-center gap-2 rounded-xl bg-gradient-to-r from-[#8B1E3F] to-[#A6264B] px-4 py-2.5 font-sans text-xs sm:text-sm font-semibold text-white shadow-xs transition-transform hover:scale-[1.01] active:scale-95 disabled:cursor-wait disabled:opacity-60 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#8B1E3F]"
        >
          <Download className="h-4 w-4 text-[#FFE8B0]" aria-hidden="true" />
          <span>{downloading ? 'Preparing card...' : 'Download Printable Table Card'}</span>
        </button>

        {note && (
          <p role="status" aria-live="polite" className="mt-2 font-sans text-xs font-medium text-[#7A1C38]">
            {note}
          </p>
        )}
      </div>
    </div>,
    document.body
  );
};
