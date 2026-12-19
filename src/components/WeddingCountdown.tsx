import React, { useEffect, useState } from 'react';

interface TimeLeft {
  days: number;
  hours: number;
  minutes: number;
  seconds: number;
  isToday: boolean;
  hasPassed: boolean;
}

const TARGET_YEAR = 2027;
const TARGET_MONTH_INDEX = 0; // January (0-indexed)
const TARGET_DAY = 10;
const TARGET_HOUR = 19; // 7:00 PM

function computeTimeLeft(): TimeLeft {
  const now = new Date();
  const targetStart = new Date(TARGET_YEAR, TARGET_MONTH_INDEX, TARGET_DAY, TARGET_HOUR, 0, 0, 0);
  const targetEnd = new Date(TARGET_YEAR, TARGET_MONTH_INDEX, TARGET_DAY, 23, 59, 59, 999);

  if (now >= targetStart && now <= targetEnd) {
    return { days: 0, hours: 0, minutes: 0, seconds: 0, isToday: true, hasPassed: false };
  }

  if (now > targetEnd) {
    return { days: 0, hours: 0, minutes: 0, seconds: 0, isToday: false, hasPassed: true };
  }

  const diffMs = targetStart.getTime() - now.getTime();
  const totalSeconds = Math.max(0, Math.floor(diffMs / 1000));

  const days = Math.floor(totalSeconds / 86400);
  const hours = Math.floor((totalSeconds % 86400) / 3600);
  const minutes = Math.floor((totalSeconds % 3600) / 60);
  const seconds = totalSeconds % 60;

  return { days, hours, minutes, seconds, isToday: false, hasPassed: false };
}

function padTwo(n: number): string {
  return String(n).padStart(2, '0');
}

export const WeddingCountdown: React.FC = () => {
  const [timeLeft, setTimeLeft] = useState<TimeLeft>(computeTimeLeft);

  useEffect(() => {
    const timer = window.setInterval(() => {
      setTimeLeft(computeTimeLeft());
    }, 1000);
    return () => window.clearInterval(timer);
  }, []);

  if (timeLeft.isToday) {
    return (
      <div className="mt-4 text-center">
        <p className="font-serif text-lg sm:text-xl italic font-medium text-[#8B1E3F]">
          Today is our wedding reception!
        </p>
      </div>
    );
  }

  if (timeLeft.hasPassed) {
    return (
      <div className="mt-4 text-center">
        <p className="font-serif text-lg sm:text-xl italic font-medium text-[#8B1E3F]">
          Celebrating our wedding reception &amp; forever together
        </p>
      </div>
    );
  }

  const units = [
    { label: timeLeft.days === 1 ? 'Day' : 'Days', value: padTwo(timeLeft.days) },
    { label: timeLeft.hours === 1 ? 'Hour' : 'Hours', value: padTwo(timeLeft.hours) },
    { label: timeLeft.minutes === 1 ? 'Minute' : 'Minutes', value: padTwo(timeLeft.minutes) },
    { label: timeLeft.seconds === 1 ? 'Second' : 'Seconds', value: padTwo(timeLeft.seconds) },
  ];

  return (
    <div
      aria-label="Countdown to our wedding reception"
      className="mx-auto mt-5 flex flex-col items-center"
    >
      <p className="mb-2.5 text-xs font-medium tracking-wider text-[#8C646B]">
        Counting down to our reception evening
      </p>
      <div className="grid grid-cols-4 divide-x divide-[#D8B48A]/45 rounded-2xl border border-[#D8B48A]/50 bg-[#FFFDF9]/90 px-2 py-2.5 sm:px-4 sm:py-3 shadow-xs">
        {units.map((unit) => (
          <div
            key={unit.label}
            className="flex min-w-[64px] sm:min-w-[80px] flex-col items-center justify-center px-2 sm:px-3"
          >
            <span className="font-serif text-2xl sm:text-3xl font-semibold leading-none text-[#7A1C38] tabular-nums">
              {unit.value}
            </span>
            <span className="mt-1 font-sans text-[11px] sm:text-xs font-medium text-[#6B4C52]">
              {unit.label}
            </span>
          </div>
        ))}
      </div>
    </div>
  );
};
