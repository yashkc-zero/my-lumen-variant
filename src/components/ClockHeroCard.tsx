import React, { useEffect, useState } from 'react';
import { Flame } from 'lucide-react';

interface ClockHeroCardProps {
  streakDays: number;
  completedCount: number;
  totalCount: number;
  dayStartHour: number;
  dayEndHour: number;
}

export const ClockHeroCard: React.FC<ClockHeroCardProps> = ({
  streakDays,
  completedCount,
  totalCount,
  dayStartHour,
  dayEndHour,
}) => {
  const [now, setNow] = useState(() => new Date());

  useEffect(() => {
    const id = window.setInterval(() => setNow(new Date()), 1000);
    return () => window.clearInterval(id);
  }, []);

  const hours = now.getHours();
  const minutes = now.getMinutes();
  const seconds = now.getSeconds();

  const hh = String(hours).padStart(2, '0');
  const mm = String(minutes).padStart(2, '0');
  const ss = String(seconds).padStart(2, '0');

  // 24h dial: 00 top (-90 deg), 06 right (0 deg), 12 bottom (90 deg), 18 left (180 deg)
  const totalDayMinutes = hours * 60 + minutes + seconds / 60;
  const currentAngleDeg = (totalDayMinutes / 1440) * 360 - 90;
  const currentRad = (currentAngleDeg * Math.PI) / 180;
  const cx = 100;
  const cy = 100;
  const handR = 76;
  const handX = cx + handR * Math.cos(currentRad);
  const handY = cy + handR * Math.sin(currentRad);

  const arcR = 66;
  const startAngle = ((dayStartHour * 60) / 1440) * 360 - 90;
  const endAngle = ((dayEndHour * 60) / 1440) * 360 - 90;
  const startRad = (startAngle * Math.PI) / 180;
  const endRad = (endAngle * Math.PI) / 180;
  const ax1 = cx + arcR * Math.cos(startRad);
  const ay1 = cy + arcR * Math.sin(startRad);
  const ax2 = cx + arcR * Math.cos(endRad);
  const ay2 = cy + arcR * Math.sin(endRad);
  const largeArc = endAngle - startAngle > 180 ? 1 : 0;

  let headline = "Let's plan your day.";
  if (totalCount > 0 && completedCount === totalCount) {
    headline = 'Everything wrapped for today.';
  } else if (totalCount > 0 && completedCount > 0) {
    headline = 'Keep your momentum going.';
  } else if (totalCount > 0) {
    headline = 'Ready to dive into your plan.';
  }

  return (
    <section
      aria-label="Daily local clock and streak"
      className="neo-card rounded-[4px] bg-[#FCE166] dark:bg-[#232015] p-5 sm:p-6 text-[#18181A] dark:text-[#FAF7F0]"
    >
      <div className="flex flex-col items-center text-center lg:items-start lg:text-left gap-5">
        <div className="relative shrink-0 w-48 h-48 mx-auto">
          <svg
            viewBox="0 0 200 200"
            className="w-full h-full drop-shadow-[3px_3px_0px_#18181A]"
            role="img"
            aria-label={`Local 24-hour clock showing ${hh}:${mm}`}
          >
            <circle
              cx={cx}
              cy={cy}
              r="92"
              className="fill-[#FAF7F0] dark:fill-[#17171B] stroke-[#18181A] dark:stroke-[#F5F3EE]"
              strokeWidth="4"
            />
            <circle
              cx={cx}
              cy={cy}
              r="66"
              fill="none"
              className="stroke-[#18181A]/15 dark:stroke-white/15"
              strokeWidth="4"
            />
            <path
              d={`M ${ax1} ${ay1} A ${arcR} ${arcR} 0 ${largeArc} 1 ${ax2} ${ay2}`}
              fill="none"
              stroke="#B48126"
              strokeWidth="5"
              strokeLinecap="round"
            />
            <circle cx={ax1} cy={ay1} r="4" fill="#B48126" />
            <circle cx={ax2} cy={ay2} r="4" fill="#B48126" />

            <text
              x="100"
              y="24"
              textAnchor="middle"
              className="fill-[#18181A] dark:fill-[#F5F3EE] font-mono text-[10px] font-bold"
            >
              00
            </text>
            <text
              x="179"
              y="103.5"
              textAnchor="middle"
              className="fill-[#18181A] dark:fill-[#F5F3EE] font-mono text-[10px] font-bold"
            >
              06
            </text>
            <text
              x="100"
              y="182"
              textAnchor="middle"
              className="fill-[#18181A] dark:fill-[#F5F3EE] font-mono text-[10px] font-bold"
            >
              12
            </text>
            <text
              x="21"
              y="103.5"
              textAnchor="middle"
              className="fill-[#18181A] dark:fill-[#F5F3EE] font-mono text-[10px] font-bold"
            >
              18
            </text>

            <line
              x1={cx}
              y1={cy}
              x2={handX}
              y2={handY}
              stroke="#FF78B3"
              strokeWidth="3"
              strokeLinecap="round"
            />
            <circle cx={handX} cy={handY} r="5.5" fill="#FF78B3" stroke="#18181A" strokeWidth="1.5" />
          </svg>

          <div className="pointer-events-none absolute inset-0 flex flex-col items-center justify-center">
            <div className="flex items-baseline font-mono tabular-nums font-bold text-[#18181A] dark:text-[#FAF7F0] tracking-tight">
              <span className="text-2xl leading-none">{hh}:{mm}</span>
              <span className="text-xs ml-1 opacity-75">{ss}</span>
            </div>
            <span className="mt-1 text-[10px] font-mono tracking-[0.2em] text-[#18181A]/70 dark:text-[#FAF7F0]/70">
              LOCAL
            </span>
          </div>
        </div>

        <div className="w-full text-center">
          <p className="text-[11px] font-mono tracking-[0.16em] text-[#18181A]/75 dark:text-[#FCE166] font-bold">
            MAKE ROOM FOR YOUR DAY.
          </p>

          <div className="mt-3 inline-flex items-center gap-2 rounded-[4px] bg-[#FF94C2] text-[#18181A] border-2 border-[#18181A] shadow-[3px_3px_0px_#18181A] px-3.5 py-1.5 -rotate-1">
            <Flame className="w-4 h-4 fill-[#FF5A1F] text-[#18181A]" aria-hidden="true" />
            <span className="text-sm font-display font-bold tabular-nums">
              {streakDays} day streak
            </span>
          </div>

          <h2 className="mt-4 text-xl sm:text-2xl font-display font-extrabold tracking-tight text-balance">
            {headline}
          </h2>
          <p className="mt-1 text-sm text-[#18181A]/80 dark:text-[#FAF7F0]/75">
            {totalCount === 0
              ? 'Add your first block to map out your focus hours.'
              : `${completedCount} of ${totalCount} scheduled blocks complete today.`}
          </p>
        </div>
      </div>
    </section>
  );
};
