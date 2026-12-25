import React, { useEffect, useRef, useState } from 'react';
import { Pause, Play, Volume2 } from 'lucide-react';
import { formatAudioDuration, isSafeVoiceNoteDataUrl } from '../utils/voiceNote';

interface VoiceNotePlayerProps {
  src: string;
  durationSec?: number;
  variant?: 'light' | 'dark' | 'compact';
  label?: string;
}

const BAR_HEIGHTS = [34, 58, 86, 48, 72, 95, 56, 42, 78, 64, 90, 50, 68, 40, 82, 54];

export const VoiceNotePlayer: React.FC<VoiceNotePlayerProps> = ({
  src,
  durationSec = 0,
  variant = 'light',
  label = 'Voice Wish',
}) => {
  const audioRef = useRef<HTMLAudioElement | null>(null);
  const [playing, setPlaying] = useState(false);
  const [currentSec, setCurrentSec] = useState(0);
  const [totalSec, setTotalSec] = useState(durationSec > 0 ? durationSec : 0);
  const [errorText, setErrorText] = useState<string | null>(null);

  const safeSrc = isSafeVoiceNoteDataUrl(src) ? src : '';

  useEffect(() => {
    setPlaying(false);
    setCurrentSec(0);
    setTotalSec(durationSec > 0 ? durationSec : 0);
    setErrorText(null);
  }, [safeSrc, durationSec]);

  useEffect(() => {
    const audio = audioRef.current;
    return () => {
      if (audio) {
        audio.pause();
      }
    };
  }, []);

  if (!safeSrc) return null;

  const progressRatio =
    totalSec > 0 ? Math.min(1, Math.max(0, currentSec / totalSec)) : 0;

  const togglePlay = async () => {
    const audio = audioRef.current;
    if (!audio) return;
    setErrorText(null);
    if (playing) {
      audio.pause();
      return;
    }
    try {
      if (totalSec > 0 && audio.currentTime >= totalSec - 0.1) {
        audio.currentTime = 0;
      }
      await audio.play();
    } catch {
      setErrorText('Tap play again to listen to this voice note.');
    }
  };

  const handleScrub = (e: React.ChangeEvent<HTMLInputElement>) => {
    const audio = audioRef.current;
    const nextTime = Number(e.target.value);
    if (!audio || !Number.isFinite(nextTime)) return;
    audio.currentTime = nextTime;
    setCurrentSec(nextTime);
  };

  const isDark = variant === 'dark';
  const isCompact = variant === 'compact';

  return (
    <div
      className={`flex w-full items-center gap-3 rounded-2xl border px-3 py-2.5 ${
        isDark
          ? 'border-[#F3D5A6]/35 bg-[#2A1320]/85 text-[#FFF5EA]'
          : 'border-[#D8B48A]/70 bg-gradient-to-r from-[#FFF9F2] via-[#FFFDF9] to-[#FDF1E4] text-[#6B1630]'
      } ${isCompact ? 'py-2' : ''}`}
    >
      <audio
        ref={audioRef}
        src={safeSrc}
        preload="metadata"
        onPlay={() => setPlaying(true)}
        onPause={() => setPlaying(false)}
        onEnded={() => {
          setPlaying(false);
          setCurrentSec(0);
        }}
        onLoadedMetadata={(e) => {
          const d = e.currentTarget.duration;
          if (Number.isFinite(d) && d > 0) {
            setTotalSec(d);
          }
        }}
        onTimeUpdate={(e) => {
          setCurrentSec(e.currentTarget.currentTime);
        }}
        onError={() => {
          setPlaying(false);
          setErrorText('Audio format unavailable on this browser.');
        }}
      />

      <button
        type="button"
        onClick={() => void togglePlay()}
        aria-label={playing ? `Pause ${label}` : `Play ${label}`}
        className={`flex h-10 w-10 shrink-0 cursor-pointer items-center justify-center rounded-full transition-transform active:scale-95 focus-visible:outline-2 focus-visible:outline-offset-2 ${
          isDark
            ? 'bg-gradient-to-br from-[#F3D5A6] to-[#C99870] text-[#451123] focus-visible:outline-[#F3D5A6]'
            : 'bg-gradient-to-br from-[#8B1E3F] to-[#A6264B] text-white shadow-xs focus-visible:outline-[#8B1E3F]'
        }`}
      >
        {playing ? (
          <Pause className="h-4 w-4 fill-current" aria-hidden="true" />
        ) : (
          <Play className="ml-0.5 h-4 w-4 fill-current" aria-hidden="true" />
        )}
      </button>

      <div className="min-w-0 flex-1 text-left">
        <div className="flex items-center justify-between gap-2">
          <span
            className={`inline-flex items-center gap-1 font-sans text-[11px] font-semibold ${
              isDark ? 'text-[#F3D5A6]' : 'text-[#7A1C38]'
            }`}
          >
            <Volume2 className="h-3 w-3 shrink-0" aria-hidden="true" />
            <span className="truncate">{label}</span>
          </span>
          <span
            className={`font-sans text-[11px] font-medium tabular-nums ${
              isDark ? 'text-[#E7C9BC]' : 'text-[#7A545C]'
            }`}
          >
            {formatAudioDuration(playing || currentSec > 0 ? currentSec : totalSec)}
            {playing && totalSec > 0 ? ` / ${formatAudioDuration(totalSec)}` : ''}
          </span>
        </div>

        {/* Waveform progress scrubber */}
        <div className="relative mt-1.5 flex h-5 items-center gap-[3px]">
          {BAR_HEIGHTS.map((heightPct, idx) => {
            const barPos = (idx + 0.5) / BAR_HEIGHTS.length;
            const active = progressRatio >= barPos;
            return (
              <span
                key={idx}
                aria-hidden="true"
                style={{ height: `${heightPct}%` }}
                className={`flex-1 rounded-full transition-colors duration-150 ${
                  active
                    ? isDark
                      ? 'bg-[#F3D5A6]'
                      : 'bg-[#A6264B]'
                    : isDark
                    ? 'bg-white/25'
                    : 'bg-[#D8B48A]/55'
                }`}
              />
            );
          })}
          <input
            type="range"
            min={0}
            max={totalSec > 0 ? totalSec : 1}
            step={0.1}
            value={Math.min(currentSec, totalSec > 0 ? totalSec : 1)}
            onChange={handleScrub}
            aria-label={`Seek ${label}`}
            className="absolute inset-0 h-full w-full cursor-pointer opacity-0"
          />
        </div>

        {errorText && (
          <p className={`mt-1 font-sans text-[10px] ${isDark ? 'text-[#FFB4C2]' : 'text-[#A6264B]'}`}>
            {errorText}
          </p>
        )}
      </div>
    </div>
  );
};
