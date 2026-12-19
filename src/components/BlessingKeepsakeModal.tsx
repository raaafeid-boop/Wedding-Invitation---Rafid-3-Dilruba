import React, { useEffect, useState } from 'react';
import { Download, Flame, Heart, Share2, X } from 'lucide-react';
import { LANTERN_THEMES, type SentBlessingReceipt } from '../utils/lanternThemes';
import { RealisticSkyLantern } from './RealisticSkyLantern';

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

  // Soft warm atmospheric halo behind lantern
  const halo = ctx.createRadialGradient(width / 2, 275, 18, width / 2, 275, 172);
  halo.addColorStop(0, 'rgba(255, 240, 198, 0.92)');
  halo.addColorStop(0.52, theme.halo);
  halo.addColorStop(1, 'rgba(255, 255, 255, 0)');
  ctx.fillStyle = halo;
  ctx.beginPath();
  ctx.arc(width / 2, 275, 172, 0, Math.PI * 2);
  ctx.fill();

  // Draw realistic glowing rice-paper sky lantern
  ctx.save();
  ctx.translate(width / 2, 175);

  const traceBody = () => {
    ctx.beginPath();
    ctx.moveTo(-64, 58);
    ctx.bezierCurveTo(-66, 18, -36, 0, 0, 0);
    ctx.bezierCurveTo(36, 0, 66, 18, 64, 58);
    ctx.lineTo(42, 156);
    ctx.bezierCurveTo(40, 166, 20, 172, 0, 172);
    ctx.bezierCurveTo(-20, 172, -40, 166, -42, 156);
    ctx.closePath();
  };

  // Downward golden light spill beneath open mouth
  const mouthSpill = ctx.createRadialGradient(0, 174, 4, 0, 174, 52);
  mouthSpill.addColorStop(0, 'rgba(255, 244, 205, 0.78)');
  mouthSpill.addColorStop(0.6, 'rgba(255, 184, 92, 0.22)');
  mouthSpill.addColorStop(1, 'rgba(255, 184, 92, 0)');
  ctx.fillStyle = mouthSpill;
  ctx.beginPath();
  ctx.ellipse(0, 174, 52, 20, 0, 0, Math.PI * 2);
  ctx.fill();

  // Base rice-paper gradient (warmer & brighter near lower candle heat)
  traceBody();
  const paperGrad = ctx.createLinearGradient(0, 0, 0, 172);
  paperGrad.addColorStop(0, theme.bottom);
  paperGrad.addColorStop(0.48, theme.mid);
  paperGrad.addColorStop(0.86, theme.top);
  paperGrad.addColorStop(1, '#FFE6AE');
  ctx.fillStyle = paperGrad;
  ctx.fill();

  // Internal candle heat bloom radiating through stretched rice paper
  ctx.save();
  traceBody();
  ctx.clip();

  const innerHeat = ctx.createRadialGradient(0, 126, 6, 0, 122, 118);
  innerHeat.addColorStop(0, 'rgba(255, 255, 255, 0.92)');
  innerHeat.addColorStop(0.32, 'rgba(255, 231, 163, 0.68)');
  innerHeat.addColorStop(0.7, 'rgba(255, 212, 150, 0.16)');
  innerHeat.addColorStop(1, 'rgba(255, 212, 150, 0)');
  ctx.fillStyle = innerHeat;
  ctx.fillRect(-70, 0, 140, 175);

  // Subtle 3D cylindrical side shading
  const sideFacet = ctx.createLinearGradient(-64, 80, 64, 80);
  sideFacet.addColorStop(0, 'rgba(255, 255, 255, 0.28)');
  sideFacet.addColorStop(0.24, 'rgba(255, 255, 255, 0.06)');
  sideFacet.addColorStop(0.68, 'rgba(0, 0, 0, 0)');
  sideFacet.addColorStop(1, 'rgba(85, 36, 20, 0.16)');
  ctx.fillStyle = sideFacet;
  ctx.fillRect(-70, 0, 140, 175);

  // Horizontal rice-paper glued seams
  ctx.strokeStyle = theme.rib;
  ctx.globalAlpha = 0.24;
  ctx.lineWidth = 1.6;
  ctx.beginPath();
  ctx.moveTo(-63, 56);
  ctx.quadraticCurveTo(0, 68, 63, 56);
  ctx.stroke();

  ctx.beginPath();
  ctx.moveTo(-52, 108);
  ctx.quadraticCurveTo(0, 119, 52, 108);
  ctx.stroke();

  // Vertical curved bamboo frame ribs
  ctx.globalAlpha = 0.45;
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(-31, 6);
  ctx.bezierCurveTo(-39, 52, -37, 110, -27, 169);
  ctx.stroke();

  ctx.beginPath();
  ctx.moveTo(31, 6);
  ctx.bezierCurveTo(39, 52, 37, 110, 27, 169);
  ctx.stroke();

  ctx.globalAlpha = 0.26;
  ctx.beginPath();
  ctx.moveTo(0, 0);
  ctx.lineTo(0, 172);
  ctx.stroke();

  // Crisp left fold highlight
  ctx.globalAlpha = 0.58;
  ctx.strokeStyle = '#FFFFFF';
  ctx.lineWidth = 2.6;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(-53, 42);
  ctx.bezierCurveTo(-56, 62, -51, 98, -42, 138);
  ctx.stroke();
  ctx.restore();

  // Outer silhouette border
  traceBody();
  ctx.lineWidth = 2.2;
  ctx.strokeStyle = theme.stroke;
  ctx.stroke();

  // Open bamboo burner ring & glowing dark inner throat
  ctx.fillStyle = theme.rim;
  ctx.beginPath();
  ctx.ellipse(0, 164, 41, 10.5, 0, 0, Math.PI * 2);
  ctx.fill();

  const throatGrad = ctx.createRadialGradient(0, 164, 2, 0, 164, 34);
  throatGrad.addColorStop(0, 'rgba(255, 244, 208, 0.96)');
  throatGrad.addColorStop(0.58, 'rgba(140, 61, 24, 0.9)');
  throatGrad.addColorStop(1, 'rgba(59, 26, 13, 0.96)');
  ctx.fillStyle = throatGrad;
  ctx.beginPath();
  ctx.ellipse(0, 164, 34, 7.6, 0, 0, Math.PI * 2);
  ctx.fill();

  // Crossed thin metal burner wires + wax fuel cell
  ctx.strokeStyle = 'rgba(77, 41, 24, 0.85)';
  ctx.lineWidth = 1.8;
  ctx.beginPath();
  ctx.moveTo(-32, 162.5);
  ctx.lineTo(32, 165.5);
  ctx.moveTo(-32, 165.5);
  ctx.lineTo(32, 162.5);
  ctx.stroke();

  ctx.fillStyle = '#462212';
  ctx.fillRect(-7, 155, 14, 8);

  // Layered realistic teardrop flame
  const flameHalo = ctx.createRadialGradient(0, 136, 4, 0, 136, 34);
  flameHalo.addColorStop(0, '#FFFFFF');
  flameHalo.addColorStop(0.45, 'rgba(255, 224, 130, 0.72)');
  flameHalo.addColorStop(1, 'rgba(255, 158, 61, 0)');
  ctx.fillStyle = flameHalo;
  ctx.beginPath();
  ctx.arc(0, 136, 34, 0, Math.PI * 2);
  ctx.fill();

  ctx.fillStyle = 'rgba(255, 173, 59, 0.78)';
  ctx.beginPath();
  ctx.moveTo(0, 114);
  ctx.bezierCurveTo(10, 129, 13, 143, 10, 152);
  ctx.bezierCurveTo(7.5, 158, 3.5, 160, 0, 160);
  ctx.bezierCurveTo(-3.5, 160, -7.5, 158, -10, 152);
  ctx.bezierCurveTo(-13, 143, -10, 129, 0, 114);
  ctx.closePath();
  ctx.fill();

  ctx.fillStyle = 'rgba(255, 228, 145, 0.95)';
  ctx.beginPath();
  ctx.moveTo(0, 122);
  ctx.bezierCurveTo(6.5, 133, 8.5, 144, 6.5, 151);
  ctx.bezierCurveTo(4.8, 156, 2.2, 157.5, 0, 157.5);
  ctx.bezierCurveTo(-2.2, 157.5, -4.8, 156, -6.5, 151);
  ctx.bezierCurveTo(-8.5, 144, -6.5, 133, 0, 122);
  ctx.closePath();
  ctx.fill();

  ctx.fillStyle = '#FFFFFF';
  ctx.beginPath();
  ctx.ellipse(0, 146, 4, 8.5, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();

  // Header
  ctx.textAlign = 'center';
  ctx.fillStyle = '#9C2144';
  ctx.font = '600 24px "Plus Jakarta Sans", sans-serif';
  ctx.fillText('A Reception Blessing For', width / 2, 424);

  // Dead-center Heart + optically balanced "Rafid ♥ Dilruba" lockup
  ctx.fillStyle = '#7A1C38';
  ctx.font = 'italic 600 76px "Cormorant Garamond", Georgia, serif';
  const dilrubaTracking = 1.6;
  const dilrubaW = measureTrackedText(ctx, 'Dilruba', dilrubaTracking);
  const rafidRawW = measureTrackedText(ctx, 'Rafid', 0);
  const rafidTracking = Math.min(13.5, Math.max(8, ((dilrubaW - rafidRawW) / 4) * 0.85));
  const heartGap = 32;

  drawVectorHeart(ctx, width / 2, 494, 24, '#A6264B');
  drawTrackedText(ctx, 'Rafid', width / 2 - heartGap, 514, rafidTracking, 'right');
  drawTrackedText(ctx, 'Dilruba', width / 2 + heartGap, 514, dilrubaTracking, 'left');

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
      a.download = 'rafid-dilruba-reception-keepsake.png';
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
      const file = new File([blob], 'rafid-dilruba-reception-keepsake.png', { type: 'image/png' });
      const nav = navigator as Navigator & {
        canShare?: (data: ShareData) => boolean;
      };
      if (typeof nav.share === 'function') {
        const fileData: ShareData = {
          title: 'Reception Blessing for Rafid & Dilruba',
          text: `“${blessing.text}” — ${blessing.sender} · 10 January 2027`,
          files: [file],
        };
        if (typeof nav.canShare === 'function' && nav.canShare(fileData)) {
          await nav.share(fileData);
          setFeedback('Shared keepsake card.');
          return;
        }
        await nav.share({
          title: 'Reception Blessing for Rafid & Dilruba',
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
      aria-label="Shareable wedding reception blessing keepsake card"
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

        {/* Illuminated Realistic Rice-Paper Lantern */}
        <div className="relative mx-auto flex h-24 w-24 items-center justify-center">
          <span
            aria-hidden="true"
            style={{
              background: `radial-gradient(circle, rgba(255,240,194,0.9) 0%, ${theme.halo} 54%, transparent 76%)`,
            }}
            className="absolute inset-0 -m-3 rounded-full"
          />
          <RealisticSkyLantern
            theme={theme}
            intenseGlow
            className="relative h-20 w-18 drop-shadow-[0_10px_18px_rgba(227,143,76,0.42)]"
          />
        </div>

        <p className="relative mt-1.5 font-sans text-xs font-semibold tracking-[0.12em] text-[#A6264B]">
          Wedding Reception Keepsake
        </p>

        {/* Dead-center Heart; optical tracking balances Rafid (5) with Dilruba (7) */}
        <div className="relative mt-1.5 grid w-full grid-cols-[1fr_auto_1fr] items-center gap-2 sm:gap-3 font-serif text-[1.7rem] sm:text-[2.1rem] italic font-semibold leading-tight text-[#7A1C38]">
          <span className="text-right tracking-[0.14em] mr-[-0.12em]">
            Rafid
          </span>
          <span className="inline-flex items-center justify-center pt-0.5">
            <Heart className="h-4 w-4 sm:h-[18px] sm:w-[18px] fill-[#A6264B] text-[#A6264B]" aria-hidden="true" />
          </span>
          <span className="text-left tracking-[0.02em]">
            Dilruba
          </span>
        </div>

        <div
          aria-hidden="true"
          className="relative mx-auto mt-2 flex w-36 sm:w-44 items-center justify-center gap-2"
        >
          <span className="h-px flex-1 bg-gradient-to-r from-transparent to-[#C99870]/85" />
          <span className="h-1 w-1 rotate-45 bg-[#C99870]" />
          <span className="h-px flex-1 bg-gradient-to-l from-transparent to-[#C99870]/85" />
        </div>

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
