import React, { useEffect, useState } from 'react';
import { Download, Flame, Heart, Share2, X } from 'lucide-react';
import { LANTERN_THEMES, type SentBlessingReceipt } from '../utils/lanternThemes';

interface BlessingKeepsakeModalProps {
  blessing: SentBlessingReceipt | null;
  onClose: () => void;
  onLaunchLantern: (blessing: SentBlessingReceipt) => void;
}

function wrapCanvasLines(
  ctx: CanvasRenderingContext2D,
  text: string,
  maxWidth: number,
  maxLines: number
): string[] {
  const words = text.trim().split(/\s+/).filter(Boolean);
  const lines: string[] = [];
  let current = '';

  for (let i = 0; i < words.length; i++) {
    const next = current ? `${current} ${words[i]}` : words[i];
    if (ctx.measureText(next).width <= maxWidth) {
      current = next;
    } else {
      if (current) lines.push(current);
      current = words[i];
      if (lines.length === maxLines - 1) {
        while (i + 1 < words.length && ctx.measureText(`${current} ${words[i + 1]}…`).width <= maxWidth) {
          i++;
          current = `${current} ${words[i]}`;
        }
        if (i < words.length - 1) current = `${current}…`;
        break;
      }
    }
  }
  if (current && lines.length < maxLines) lines.push(current);
  return lines;
}

async function renderKeepsakePngBlob(blessing: SentBlessingReceipt): Promise<Blob> {
  if (document.fonts?.ready) {
    await document.fonts.ready.catch(() => {});
  }

  const width = 1080;
  const height = 1350;
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext('2d');
  if (!ctx) throw new Error('Canvas unavailable');

  const theme = LANTERN_THEMES[blessing.colorIndex % LANTERN_THEMES.length];

  // Warm Ivory Background
  const bg = ctx.createRadialGradient(width * 0.5, height * 0.35, 80, width * 0.5, height * 0.5, width * 0.95);
  bg.addColorStop(0, '#FFFDF9');
  bg.addColorStop(0.55, '#FDF4EC');
  bg.addColorStop(1, '#F6E2DA');
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, width, height);

  // Outer & inner champagne frames
  ctx.strokeStyle = 'rgba(201, 152, 112, 0.72)';
  ctx.lineWidth = 3;
  ctx.strokeRect(46, 46, width - 92, height - 92);

  ctx.strokeStyle = 'rgba(201, 152, 112, 0.36)';
  ctx.lineWidth = 1.5;
  ctx.strokeRect(66, 66, width - 132, height - 132);

  // Soft lantern halo
  const halo = ctx.createRadialGradient(width / 2, 275, 16, width / 2, 275, 155);
  halo.addColorStop(0, 'rgba(255, 240, 200, 0.9)');
  halo.addColorStop(0.55, theme.halo);
  halo.addColorStop(1, 'rgba(255, 255, 255, 0)');
  ctx.fillStyle = halo;
  ctx.beginPath();
  ctx.arc(width / 2, 275, 155, 0, Math.PI * 2);
  ctx.fill();

  // Draw glowing papercraft lantern
  ctx.save();
  ctx.translate(width / 2, 185);
  const paperGrad = ctx.createLinearGradient(0, 0, 0, 156);
  paperGrad.addColorStop(0, theme.top);
  paperGrad.addColorStop(0.55, theme.mid);
  paperGrad.addColorStop(1, theme.bottom);

  ctx.beginPath();
  ctx.moveTo(-62, 42);
  ctx.bezierCurveTo(-62, 14, -34, 0, 0, 0);
  ctx.bezierCurveTo(34, 0, 62, 14, 62, 42);
  ctx.lineTo(44, 142);
  ctx.bezierCurveTo(42, 155, 22, 162, 0, 162);
  ctx.bezierCurveTo(-22, 162, -42, 155, -44, 142);
  ctx.closePath();
  ctx.fillStyle = paperGrad;
  ctx.fill();
  ctx.lineWidth = 2.5;
  ctx.strokeStyle = theme.stroke;
  ctx.stroke();

  // Flame
  const flameGlow = ctx.createRadialGradient(0, 108, 4, 0, 108, 36);
  flameGlow.addColorStop(0, '#FFFFFF');
  flameGlow.addColorStop(0.6, 'rgba(255, 242, 190, 0.65)');
  flameGlow.addColorStop(1, 'rgba(255, 242, 190, 0)');
  ctx.fillStyle = flameGlow;
  ctx.beginPath();
  ctx.arc(0, 108, 36, 0, Math.PI * 2);
  ctx.fill();

  ctx.fillStyle = '#FFFDF8';
  ctx.beginPath();
  ctx.ellipse(0, 114, 9, 15, 0, 0, Math.PI * 2);
  ctx.fill();

  // Rim & tassel
  ctx.fillStyle = theme.rim;
  ctx.beginPath();
  ctx.ellipse(0, 155, 32, 8, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();

  // Header
  ctx.textAlign = 'center';
  ctx.fillStyle = '#9C2144';
  ctx.font = '600 24px "Plus Jakarta Sans", sans-serif';
  ctx.fillText('A WEDDING BLESSING FOR', width / 2, 430);

  ctx.fillStyle = '#7A1C38';
  ctx.font = 'italic 600 74px "Cormorant Garamond", Georgia, serif';
  ctx.fillText('Rafid  ♥  Dilruba', width / 2, 515);

  // Ornamental divider
  ctx.strokeStyle = 'rgba(201, 152, 112, 0.75)';
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  ctx.moveTo(width / 2 - 210, 560);
  ctx.lineTo(width / 2 + 210, 560);
  ctx.stroke();

  // Blessing Quote
  ctx.fillStyle = '#5E1128';
  ctx.font = 'italic 600 50px "Cormorant Garamond", Georgia, serif';
  const lines = wrapCanvasLines(ctx, `“${blessing.text}”`, width - 220, 6);
  const startY = 665 + Math.max(0, (4 - lines.length) * 28);
  lines.forEach((line, idx) => {
    ctx.fillText(line, width / 2, startY + idx * 66);
  });

  // Sender signature
  const sigY = startY + lines.length * 66 + 46;
  ctx.fillStyle = '#8C5B62';
  ctx.font = '600 28px "Plus Jakarta Sans", sans-serif';
  ctx.fillText(`— Blessed by ${blessing.sender}`, width / 2, sigY);

  // Event footer
  ctx.strokeStyle = 'rgba(201, 152, 112, 0.55)';
  ctx.beginPath();
  ctx.moveTo(width / 2 - 240, 1125);
  ctx.lineTo(width / 2 + 240, 1125);
  ctx.stroke();

  ctx.fillStyle = '#7A1C38';
  ctx.font = '600 34px "Cormorant Garamond", Georgia, serif';
  ctx.fillText('10 January 2027  ·  7:00 PM', width / 2, 1182);

  ctx.fillStyle = '#5D4247';
  ctx.font = '500 24px "Plus Jakarta Sans", sans-serif';
  ctx.fillText("Officer's Club, Bailey Road (Ground Floor)", width / 2, 1228);

  return new Promise<Blob>((resolve, reject) => {
    canvas.toBlob((blob) => {
      if (blob) resolve(blob);
      else reject(new Error('Failed to export image'));
    }, 'image/png');
  });
}

export const BlessingKeepsakeModal: React.FC<BlessingKeepsakeModalProps> = ({
  blessing,
  onClose,
  onLaunchLantern,
}) => {
  const [exporting, setExporting] = useState(false);
  const [feedback, setFeedback] = useState<string | null>(null);

  useEffect(() => {
    if (!blessing) return;
    setFeedback(null);
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [blessing, onClose]);

  if (!blessing) return null;

  const theme = LANTERN_THEMES[blessing.colorIndex % LANTERN_THEMES.length];

  const handleDownload = async () => {
    if (exporting) return;
    setExporting(true);
    setFeedback(null);
    try {
      const blob = await renderKeepsakePngBlob(blessing);
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = 'rafid-dilruba-blessing-keepsake.png';
      document.body.appendChild(a);
      a.click();
      document.body.removeChild(a);
      window.setTimeout(() => URL.revokeObjectURL(url), 4000);
      setFeedback('Keepsake card saved.');
    } catch {
      setFeedback('Could not generate image on this browser.');
    } finally {
      setExporting(false);
    }
  };

  const handleShare = async () => {
    if (exporting) return;
    setExporting(true);
    setFeedback(null);
    try {
      const blob = await renderKeepsakePngBlob(blessing);
      const file = new File([blob], 'rafid-dilruba-blessing-keepsake.png', { type: 'image/png' });
      const nav = navigator as Navigator & {
        canShare?: (data: ShareData) => boolean;
      };
      if (typeof nav.share === 'function') {
        const fileData: ShareData = {
          title: 'Wedding Blessing for Rafid & Dilruba',
          text: `“${blessing.text}” — ${blessing.sender} · 10 January 2027`,
          files: [file],
        };
        if (typeof nav.canShare === 'function' && nav.canShare(fileData)) {
          await nav.share(fileData);
          setFeedback('Shared keepsake card.');
          return;
        }
        await nav.share({
          title: 'Wedding Blessing for Rafid & Dilruba',
          text: `“${blessing.text}” — Blessed by ${blessing.sender} · 10 January 2027 at Officer's Club, Bailey Road`,
          url: window.location.href,
        });
        setFeedback('Shared keepsake note.');
        return;
      }
      await handleDownload();
    } catch (err) {
      if ((err as { name?: string })?.name !== 'AbortError') {
        await handleDownload();
      }
    } finally {
      setExporting(false);
    }
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="Shareable wedding blessing keepsake card"
      onClick={onClose}
      className="fixed inset-0 z-50 flex items-center justify-center bg-[#23101C]/65 p-4 backdrop-blur-xs select-none"
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="relative w-full max-w-md rounded-3xl border border-[#D8B48A]/80 bg-gradient-to-b from-[#FFFDF9] via-[#FDF5ED] to-[#F8E7DF] p-6 sm:p-8 text-center shadow-[0_28px_70px_-14px_rgba(32,10,20,0.6)]"
      >
        {/* Subtle inner champagne frame */}
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-3 rounded-[20px] border border-[#D8B48A]/45"
        />

        <button
          type="button"
          onClick={onClose}
          aria-label="Close keepsake card"
          className="absolute right-4 top-4 z-10 flex h-10 w-10 cursor-pointer items-center justify-center rounded-full border border-[#D8B48A]/60 bg-white/90 text-[#7A1C38] transition-colors hover:bg-white focus-visible:outline-2 focus-visible:outline-[#8B1E3F]"
        >
          <X className="h-4 w-4" aria-hidden="true" />
        </button>

        {/* Illuminated Keepsake Lantern */}
        <div className="relative mx-auto flex h-20 w-20 items-center justify-center">
          <span
            aria-hidden="true"
            style={{
              background: `radial-gradient(circle, rgba(255,244,210,0.85) 0%, ${theme.halo} 54%, transparent 76%)`,
            }}
            className="absolute inset-0 -m-3 rounded-full"
          />
          <svg viewBox="0 0 40 48" className="relative h-14 w-12" fill="none" aria-hidden="true">
            <path
              d="M7 13C7 6.8 12.6 3 20 3C27.4 3 33 6.8 33 13L29.2 34.5C28.7 37.1 24.8 39 20 39C15.2 39 11.3 37.1 10.8 34.5L7 13Z"
              fill={theme.mid}
              stroke={theme.stroke}
              strokeWidth="1.4"
            />
            <ellipse cx="20" cy="25" rx="3" ry="4.2" fill="#FFFDF8" opacity="0.95" />
            <ellipse cx="20" cy="37.2" rx="7.2" ry="2.1" fill={theme.rim} />
          </svg>
        </div>

        <p className="relative mt-2 font-sans text-[11px] font-semibold tracking-[0.16em] text-[#A6264B]">
          CELEBRATORY KEEPSAKE
        </p>
        <p className="relative mt-1 flex items-center justify-center gap-2 font-serif text-2xl sm:text-3xl italic font-semibold text-[#7A1C38]">
          <span>Rafid</span>
          <Heart className="h-4 w-4 fill-[#A6264B] text-[#A6264B]" aria-hidden="true" />
          <span>Dilruba</span>
        </p>

        <blockquote className="relative mt-4 font-serif text-xl sm:text-2xl font-semibold leading-relaxed text-[#5E1128] break-words">
          &ldquo;{blessing.text}&rdquo;
        </blockquote>
        <p className="relative mt-2.5 font-sans text-xs sm:text-sm font-medium text-[#7A545C]">
          — Blessed by {blessing.sender}
        </p>

        <div className="relative mt-5 border-t border-[#D8B48A]/45 pt-4 text-xs text-[#6B4C52]">
          <p className="font-serif text-base font-semibold text-[#7A1C38]">
            10 January 2027 · 7:00 PM
          </p>
          <p className="mt-0.5">Officer&apos;s Club, Bailey Road (Ground Floor)</p>
        </div>

        <div className="relative mt-5 flex flex-wrap items-center justify-center gap-2">
          <button
            type="button"
            disabled={exporting}
            onClick={() => void handleDownload()}
            className="inline-flex min-h-[44px] cursor-pointer items-center gap-1.5 rounded-xl bg-gradient-to-r from-[#8B1E3F] to-[#A6264B] px-4 py-2 text-xs sm:text-sm font-semibold text-white shadow-xs transition-transform hover:scale-[1.02] active:scale-95 disabled:opacity-60 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#8B1E3F] whitespace-nowrap shrink-0"
          >
            <Download className="h-3.5 w-3.5" aria-hidden="true" />
            <span>{exporting ? 'Preparing...' : 'Download Card'}</span>
          </button>

          {typeof navigator !== 'undefined' && typeof navigator.share === 'function' && (
            <button
              type="button"
              disabled={exporting}
              onClick={() => void handleShare()}
              className="inline-flex min-h-[44px] cursor-pointer items-center gap-1.5 rounded-xl border border-[#D8B48A]/75 bg-white px-4 py-2 text-xs sm:text-sm font-medium text-[#7A1C38] shadow-2xs transition-colors hover:bg-[#FAF0E6] disabled:opacity-60 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#8B1E3F] whitespace-nowrap shrink-0"
            >
              <Share2 className="h-3.5 w-3.5 text-[#A6264B]" aria-hidden="true" />
              <span>Share</span>
            </button>
          )}

          <button
            type="button"
            onClick={() => {
              onClose();
              onLaunchLantern(blessing);
            }}
            className="inline-flex min-h-[44px] cursor-pointer items-center gap-1.5 rounded-xl border border-[#D8B48A]/75 bg-white px-4 py-2 text-xs sm:text-sm font-medium text-[#7A1C38] shadow-2xs transition-colors hover:bg-[#FAF0E6] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#8B1E3F] whitespace-nowrap shrink-0"
          >
            <Flame className="h-3.5 w-3.5 text-[#C8783A]" aria-hidden="true" />
            <span>Light Sky Lantern</span>
          </button>
        </div>

        {feedback && (
          <p role="status" className="relative mt-2.5 font-sans text-xs font-medium text-[#7A1C38]">
            {feedback}
          </p>
        )}
      </div>
    </div>
  );
};
