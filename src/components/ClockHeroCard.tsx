import React, { useEffect, useState } from 'react';
import { Flame } from 'lucide-react';
import type { PlannerTask } from '../types';
import { calculateDayCyclePercent } from '../utils/plannerLogic';

interface ClockHeroCardProps {
  streakDays: number;
  completedCount: number;
  totalCount: number;
  dayStartHour: number;
  dayEndHour: number;
  todayTasks: PlannerTask[];
}

function polarToCartesian(cx: number, cy: number, r: number, angleDeg: number) {
  const rad = (angleDeg * Math.PI) / 180;
  return {
    x: cx + r * Math.cos(rad),
    y: cy + r * Math.sin(rad),
  };
}

function describeDirectionalArc(
  cx: number,
  cy: number,
  r: number,
  startAngleDeg: number,
  endAngleDeg: number,
  clockwise: boolean
): string {
  const delta = clockwise ? endAngleDeg - startAngleDeg : startAngleDeg - endAngleDeg;
  if (delta <= 0.3) return '';
  const start = polarToCartesian(cx, cy, r, startAngleDeg);
  const end = polarToCartesian(cx, cy, r, endAngleDeg);
  const largeArc = delta > 180 ? 1 : 0;
  const sweepFlag = clockwise ? 1 : 0;
  return `M ${start.x.toFixed(2)} ${start.y.toFixed(2)} A ${r} ${r} 0 ${largeArc} ${sweepFlag} ${end.x.toFixed(2)} ${end.y.toFixed(2)}`;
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

  const hours24 = now.getHours();
  const minutes = now.getMinutes();
  const seconds = now.getSeconds();

  // Standard 12-hour convention for both analog dial and separated digital readout
  const hours12 = hours24 % 12 || 12;
  const meridiem = hours24 >= 12 ? 'PM' : 'AM';
  const hh12 = String(hours12).padStart(2, '0');
  const mm = String(minutes).padStart(2, '0');
  const ss = String(seconds).padStart(2, '0');

  const cx = 136;
  const cy = 106;
  const faceR = 72;
  const curveR = 93;

  // Authentic 12-hour analog hand angles (12 o'clock = -90 deg)
  const hourAngleDeg = ((hours24 % 12) + minutes / 60 + seconds / 3600) * 30 - 90;
  const minuteAngleDeg = (minutes + seconds / 60) * 6 - 90;
  const secondAngleDeg = seconds * 6 - 90;

  const hourTip = polarToCartesian(cx, cy, 36, hourAngleDeg);
  const minuteTip = polarToCartesian(cx, cy, 50, minuteAngleDeg);
  const secondTip = polarToCartesian(cx, cy, 57, secondAngleDeg);
  const secondTail = polarToCartesian(cx, cy, 13, secondAngleDeg + 180);

  // 12-hour tick marks (non-cardinal hours only so 12, 3, 6, 9 stay unobstructed)
  const hourTicks = Array.from({ length: 12 }, (_, idx) => {
    const angle = idx * 30 - 90;
    const isCardinal = idx % 3 === 0;
    const p1 = polarToCartesian(cx, cy, 60, angle);
    const p2 = polarToCartesian(cx, cy, 66, angle);
    return { idx, isCardinal, p1, p2 };
  }).filter((t) => !t.isCardinal);

  // Subtle 60-minute perimeter dots (skipping every 5-minute hour mark)
  const minuteDots = Array.from({ length: 60 }, (_, m) => {
    const angle = m * 6 - 90;
    const pt = polarToCartesian(cx, cy, 64.5, angle);
    return { m, pt };
  }).filter((d) => d.m % 5 !== 0);

  // Dynamic Curve 1 (Left Crescent): Waking Day Elapsed (135 deg bottom-left -> 225 deg top-left, clockwise)
  const dayElapsedPct = calculateDayCyclePercent(now, dayStartHour, dayEndHour);
  const leftStartDeg = 132;
  const leftEndDeg = 228;
  const leftActiveEndDeg = leftStartDeg + ((leftEndDeg - leftStartDeg) * dayElapsedPct) / 100;
  const leftTrackPath = describeDirectionalArc(cx, cy, curveR, leftStartDeg, leftEndDeg, true);
  const leftFillPath = describeDirectionalArc(cx, cy, curveR, leftStartDeg, leftActiveEndDeg, true);
  const leftTipPt = polarToCartesian(cx, cy, curveR, leftActiveEndDeg);

  // Dynamic Curve 2 (Right Crescent): Task Completion Momentum (48 deg bottom-right -> -48 deg top-right, counter-clockwise)
  const completionPct = totalCount > 0 ? Math.round((completedCount / totalCount) * 100) : 0;
  const rightStartDeg = 48;
  const rightEndDeg = -48;
  const rightActiveEndDeg = rightStartDeg - ((rightStartDeg - rightEndDeg) * completionPct) / 100;
  const rightTrackPath = describeDirectionalArc(cx, cy, curveR, rightStartDeg, rightEndDeg, false);
  const rightFillPath = describeDirectionalArc(cx, cy, curveR, rightStartDeg, rightActiveEndDeg, false);
  const rightTipPt = polarToCartesian(cx, cy, curveR, rightActiveEndDeg);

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
      <div className="flex flex-col items-center text-center gap-3.5">
        {/* Pure 12-Hour Analog Dial flanked by 2 Symmetric Dynamic Curves */}
        <div className="relative w-full max-w-[264px] mx-auto">
          <svg
            viewBox="0 0 272 212"
            className="w-full h-auto overflow-visible"
            role="img"
            aria-label={`Analog clock showing ${hh12}:${mm} ${meridiem}, ${dayElapsedPct}% day elapsed, ${completionPct}% tasks complete`}
            data-testid="dynamic-clock-svg"
          >
            {/* LEFT DYNAMIC CURVE: Day-Cycle Progress */}
            <path
              d={leftTrackPath}
              fill="none"
              className="stroke-[#18181A] dark:stroke-[#FAF7F0]/35"
              strokeWidth="12"
              strokeLinecap="round"
            />
            <path
              d={leftTrackPath}
              fill="none"
              className="stroke-[#FAF7F0] dark:stroke-[#17171B]"
              strokeWidth="8"
              strokeLinecap="round"
            />
            {leftFillPath && (
              <path
                d={leftFillPath}
                fill="none"
                stroke="#E07A18"
                strokeWidth="8"
                strokeLinecap="round"
                className="transition-all duration-700 ease-out"
              />
            )}
            <g className="transition-all duration-700 ease-out">
              {dayElapsedPct > 0 && (
                <circle cx={leftTipPt.x} cy={leftTipPt.y} r="8" fill="#E07A18" opacity="0.25">
                  <animate
                    attributeName="r"
                    values="6;10.5;6"
                    dur="2.4s"
                    repeatCount="indefinite"
                  />
                  <animate
                    attributeName="opacity"
                    values="0.34;0.08;0.34"
                    dur="2.4s"
                    repeatCount="indefinite"
                  />
                </circle>
              )}
              <circle
                cx={leftTipPt.x}
                cy={leftTipPt.y}
                r="4.6"
                fill={dayElapsedPct > 0 ? '#F59E0B' : '#FAF7F0'}
                stroke="#18181A"
                strokeWidth="1.8"
              />
            </g>

            {/* RIGHT DYNAMIC CURVE: Plan Completion Progress */}
            <path
              d={rightTrackPath}
              fill="none"
              className="stroke-[#18181A] dark:stroke-[#FAF7F0]/35"
              strokeWidth="12"
              strokeLinecap="round"
            />
            <path
              d={rightTrackPath}
              fill="none"
              className="stroke-[#FAF7F0] dark:stroke-[#17171B]"
              strokeWidth="8"
              strokeLinecap="round"
            />
            {rightFillPath && (
              <path
                d={rightFillPath}
                fill="none"
                stroke={completionPct === 100 ? '#52B748' : '#0E8F85'}
                strokeWidth="8"
                strokeLinecap="round"
                className="transition-all duration-700 ease-out"
              />
            )}
            <circle
              cx={rightTipPt.x}
              cy={rightTipPt.y}
              r="4.6"
              fill={
                completionPct === 100
                  ? '#B9F27C'
                  : completionPct > 0
                    ? '#80EFE6'
                    : '#FAF7F0'
              }
              stroke="#18181A"
              strokeWidth="1.8"
              className="transition-all duration-700 ease-out"
            />

            {/* Pure 12-Hour Analog Watch Face (Hard Neo-Brutalist Shadow) */}
            <circle
              cx={cx + 3}
              cy={cy + 3}
              r={faceR}
              className="fill-[#18181A] dark:fill-black/70"
            />
            <circle
              cx={cx}
              cy={cy}
              r={faceR}
              className="fill-[#FAF7F0] dark:fill-[#17171B] stroke-[#18181A] dark:stroke-[#F5F3EE]"
              strokeWidth="3.5"
            />

            {/* Minute dots */}
            {minuteDots.map((dot) => (
              <circle
                key={dot.m}
                cx={dot.pt.x}
                cy={dot.pt.y}
                r="0.9"
                className="fill-[#18181A]/25 dark:fill-white/25"
              />
            ))}

            {/* Non-cardinal hour markers */}
            {hourTicks.map((tick) => (
              <line
                key={tick.idx}
                x1={tick.p1.x}
                y1={tick.p1.y}
                x2={tick.p2.x}
                y2={tick.p2.y}
                className="stroke-[#18181A]/65 dark:stroke-[#FAF7F0]/65"
                strokeWidth="2"
                strokeLinecap="round"
              />
            ))}

            {/* Classic 12-Hour Cardinal Numbers: 12, 3, 6, 9 */}
            <text
              x={cx}
              y={cy - 53}
              textAnchor="middle"
              dominantBaseline="central"
              className="fill-[#18181A] dark:fill-[#FAF7F0] font-display text-[13px] font-extrabold"
            >
              12
            </text>
            <text
              x={cx + 55}
              y={cy + 0.5}
              textAnchor="middle"
              dominantBaseline="central"
              className="fill-[#18181A] dark:fill-[#FAF7F0] font-display text-[13px] font-extrabold"
            >
              3
            </text>
            <text
              x={cx}
              y={cy + 55}
              textAnchor="middle"
              dominantBaseline="central"
              className="fill-[#18181A] dark:fill-[#FAF7F0] font-display text-[13px] font-extrabold"
            >
              6
            </text>
            <text
              x={cx - 55}
              y={cy + 0.5}
              textAnchor="middle"
              dominantBaseline="central"
              className="fill-[#18181A] dark:fill-[#FAF7F0] font-display text-[13px] font-extrabold"
            >
              9
            </text>

            {/* Hour Hand */}
            <line
              x1={cx}
              y1={cy}
              x2={hourTip.x}
              y2={hourTip.y}
              className="stroke-[#18181A] dark:stroke-[#FAF7F0]"
              strokeWidth="4.6"
              strokeLinecap="round"
            />

            {/* Minute Hand */}
            <line
              x1={cx}
              y1={cy}
              x2={minuteTip.x}
              y2={minuteTip.y}
              className="stroke-[#18181A] dark:stroke-[#FAF7F0]"
              strokeWidth="3.2"
              strokeLinecap="round"
            />

            {/* Live Sweeping Second Hand */}
            <line
              x1={secondTail.x}
              y1={secondTail.y}
              x2={secondTip.x}
              y2={secondTip.y}
              stroke="#FF5C9E"
              strokeWidth="1.8"
              strokeLinecap="round"
            />

            {/* Center Watch Pivot Pin */}
            <circle
              cx={cx}
              cy={cy}
              r="5"
              className="fill-[#18181A] dark:fill-[#FAF7F0]"
            />
            <circle cx={cx} cy={cy} r="2.2" fill="#FF78B3" />
          </svg>
        </div>

        {/* Cleanly Separated Digital Time Pill */}
        <div
          data-testid="digital-clock-readout"
          className="inline-flex items-baseline gap-1.5 rounded-[4px] border-2 border-[#18181A] dark:border-white/25 bg-[#FAF7F0] dark:bg-[#17171B] shadow-[2px_2px_0px_#18181A] px-3.5 py-1.5 font-mono tabular-nums"
        >
          <span className="text-lg font-extrabold tracking-tight leading-none">
            {hh12}:{mm}
          </span>
          <span className="text-xs font-bold opacity-65 leading-none">{ss}</span>
          <span className="ml-1 rounded-[2px] bg-[#18181A] text-[#FAF7F0] dark:bg-[#FCE166] dark:text-[#18181A] px-1.5 py-0.5 text-[10px] font-extrabold leading-none">
            {meridiem}
          </span>
        </div>

        {/* Live Legend for the 2 Flanking Dynamic Curves */}
        <div className="w-full grid grid-cols-2 gap-2">
          <div className="rounded-[4px] border-2 border-[#18181A] dark:border-white/20 bg-[#FAF7F0] dark:bg-[#17171B] px-2.5 py-1.5 flex items-center justify-between text-[11px] font-mono font-bold tabular-nums">
            <span className="flex items-center gap-1.5 opacity-80">
              <span className="w-2.5 h-2.5 rounded-full bg-[#E07A18] border border-[#18181A]" />
              DAY
            </span>
            <span>{dayElapsedPct}%</span>
          </div>
          <div className="rounded-[4px] border-2 border-[#18181A] dark:border-white/20 bg-[#FAF7F0] dark:bg-[#17171B] px-2.5 py-1.5 flex items-center justify-between text-[11px] font-mono font-bold tabular-nums">
            <span className="flex items-center gap-1.5 opacity-80">
              <span className="w-2.5 h-2.5 rounded-full bg-[#0E8F85] border border-[#18181A]" />
              DONE
            </span>
            <span>{completionPct}%</span>
          </div>
        </div>

        <div className="w-full text-center">
          <p className="text-[11px] font-mono tracking-[0.16em] text-[#18181A]/75 dark:text-[#FCE166] font-bold">
            MAKE ROOM FOR YOUR DAY.
          </p>

          <div
            data-testid="home-streak-badge"
            className="mt-3 inline-flex items-center gap-2 rounded-[4px] bg-[#FF94C2] text-[#18181A] border-2 border-[#18181A] shadow-[3px_3px_0px_#18181A] px-3.5 py-1.5 -rotate-1"
          >
            <Flame
              className={`w-4 h-4 ${
                streakDays > 0 ? 'fill-[#FF5A1F] text-[#18181A]' : 'text-[#18181A]/60'
              }`}
              aria-hidden="true"
            />
            <span className="text-sm font-display font-bold tabular-nums">
              {streakDays === 1 ? '1 day streak' : `${streakDays} day streak`}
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
