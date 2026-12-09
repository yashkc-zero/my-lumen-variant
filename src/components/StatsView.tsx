import React, { useMemo, useState } from 'react';
import { ArrowRight, ChevronLeft, ChevronRight, Flame, Sparkles } from 'lucide-react';
import type { DailyHabit, PlannerSettings, PlannerTask } from '../types';
import {
  buildHabitHeatmap,
  computeCategoryStats,
  computeFocusPulse,
  computeHabitStreak,
  computeTodaySummary,
  formatDuration,
  formatDurationFull,
  toDateKey,
} from '../utils/plannerLogic';
import { spawnTapRipple } from '../utils/tapRipple';
import { LumenIcon } from './LumenIcon';

interface StatsViewProps {
  todayKey: string;
  tasks: PlannerTask[];
  habits: DailyHabit[];
  settings: PlannerSettings;
  onOpenWeeklyReview: () => void;
}

const SLICE_COLORS = ['#B4A4FF', '#8FE3F9', '#B9F27C', '#FFBA92', '#FF94C2', '#FCE166', '#80EFE6'];

export const StatsView: React.FC<StatsViewProps> = ({
  todayKey,
  tasks,
  habits,
  settings,
  onOpenWeeklyReview,
}) => {
  const [selectedDate, setSelectedDate] = useState(todayKey);

  const anchorDate = useMemo(() => {
    const [y, m, d] = selectedDate.split('-').map(Number);
    return new Date(y, m - 1, d);
  }, [selectedDate]);

  const daySummary = useMemo(
    () => computeTodaySummary(tasks, selectedDate, settings.dayStartHour, settings.dayEndHour),
    [tasks, selectedDate, settings.dayStartHour, settings.dayEndHour]
  );

  const categoryStats = useMemo(() => computeCategoryStats(tasks), [tasks]);
  const totalPlannedAll = useMemo(
    () => tasks.reduce((sum, t) => sum + t.durationMinutes, 0),
    [tasks]
  );
  const totalCompletedAll = useMemo(
    () => tasks.filter((t) => t.completed).reduce((sum, t) => sum + t.durationMinutes, 0),
    [tasks]
  );

  const pulsePoints = useMemo(() => computeFocusPulse(tasks, anchorDate, 7), [tasks, anchorDate]);

  const weeklyAvg = useMemo(() => {
    if (pulsePoints.length === 0) return 0;
    const sum = pulsePoints.reduce((acc, p) => acc + p.completionRate, 0);
    return Math.round(sum / pulsePoints.length);
  }, [pulsePoints]);

  const bestDayRate = useMemo(
    () => Math.max(0, ...pulsePoints.map((p) => p.completionRate)),
    [pulsePoints]
  );

  const topTasks = useMemo(
    () =>
      [...tasks]
        .sort((a, b) => b.durationMinutes - a.durationMinutes)
        .slice(0, 5),
    [tasks]
  );

  const maxPulseHours = Math.max(
    1,
    ...pulsePoints.map((p) => Math.max(p.plannedHours, p.completedHours))
  );

  const heatmapCells = useMemo(
    () => buildHabitHeatmap(habits, new Date(), 12),
    [habits]
  );

  const heatmapWeeks = useMemo(() => {
    const cols: typeof heatmapCells[] = [];
    for (let w = 0; w < 12; w++) {
      cols.push(heatmapCells.slice(w * 7, w * 7 + 7));
    }
    return cols;
  }, [heatmapCells]);

  const habitStreaks = useMemo(
    () => habits.map((h) => ({ habit: h, info: computeHabitStreak(h, todayKey) })),
    [habits, todayKey]
  );

  const heatmapSummary = useMemo(() => {
    let totalCheckins = 0;
    let activeDays = 0;
    for (const cell of heatmapCells) {
      if (cell.isFuture) continue;
      totalCheckins += cell.completedCount;
      if (cell.completedCount > 0) activeDays += 1;
    }
    const bestStreak = Math.max(0, ...habitStreaks.map((h) => h.info.currentStreak));
    return { totalCheckins, activeDays, bestStreak };
  }, [heatmapCells, habitStreaks]);

  const levelBg = (level: 0 | 1 | 2 | 3 | 4, isFuture: boolean) => {
    if (isFuture) return 'bg-transparent border-dashed border-[#18181A]/15 dark:border-white/10';
    switch (level) {
      case 0:
        return 'bg-[#FAF7F0] dark:bg-[#17171C] border-[#18181A]/20 dark:border-white/15';
      case 1:
        return 'bg-[#DDF9D2] dark:bg-[#1E331B] border-[#18181A]/40';
      case 2:
        return 'bg-[#80EFE6] dark:bg-[#1E5954] border-[#18181A]/60';
      case 3:
        return 'bg-[#B9F27C] dark:bg-[#4F8A24] border-[#18181A]';
      case 4:
        return 'lumen-accent-bg border-[#18181A]';
    }
  };

  const shiftDay = (delta: number) => {
    const next = new Date(anchorDate.getFullYear(), anchorDate.getMonth(), anchorDate.getDate() + delta);
    setSelectedDate(toDateKey(next));
  };

  const dateSubtitle = anchorDate.toLocaleDateString('en-US', {
    weekday: 'long',
    month: 'short',
    day: 'numeric',
  });
  const monthLabel = anchorDate.toLocaleDateString('en-US', { month: 'long' }).toUpperCase();

  // Build SVG Donut arcs for Categories
  const categorySegments = useMemo(() => {
    const radius = 56;
    const circumference = 2 * Math.PI * radius;
    let offset = 0;
    return categoryStats.map((stat, idx) => {
      const length = totalPlannedAll > 0 ? (stat.plannedMinutes / totalPlannedAll) * circumference : 0;
      const seg = {
        ...stat,
        color: SLICE_COLORS[idx % SLICE_COLORS.length],
        dasharray: `${length} ${circumference - length}`,
        dashoffset: -offset,
      };
      offset += length;
      return seg;
    });
  }, [categoryStats, totalPlannedAll]);

  // Build SVG Donut arcs for Top Tasks
  const taskSegments = useMemo(() => {
    const radius = 56;
    const circumference = 2 * Math.PI * radius;
    const topSum = topTasks.reduce((s, t) => s + t.durationMinutes, 0);
    let offset = 0;
    return topTasks.map((task, idx) => {
      const length = topSum > 0 ? (task.durationMinutes / topSum) * circumference : 0;
      const seg = {
        task,
        color: SLICE_COLORS[(idx + 2) % SLICE_COLORS.length],
        dasharray: `${length} ${circumference - length}`,
        dashoffset: -offset,
      };
      offset += length;
      return seg;
    });
  }, [topTasks]);

  const cycleHours = Math.max(1, settings.dayEndHour - settings.dayStartHour);

  return (
    <div className="space-y-6">
      {/* Insights Header */}
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <p className="text-xs font-mono tracking-[0.14em] font-bold text-[#18181A]/65 dark:text-[#FAF7F0]/65">
            INSIGHTS
          </p>
          <h1 className="mt-1 text-3xl font-display font-extrabold tracking-tight">
            Today stats
          </h1>
          <p className="mt-0.5 text-sm text-[#18181A]/70 dark:text-[#FAF7F0]/70">
            {dateSubtitle} · {daySummary.totalCount} scheduled
          </p>
        </div>

        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => shiftDay(-1)}
            aria-label="Previous day"
            className="neo-btn w-10 h-10 rounded-[4px] bg-white dark:bg-[#23232A] flex items-center justify-center"
          >
            <ChevronLeft className="w-4 h-4" />
          </button>
          <input
            type="date"
            aria-label="Select stats date"
            value={selectedDate}
            onChange={(e) => setSelectedDate(e.target.value)}
            className="neo-input h-10 rounded-[4px] bg-white dark:bg-[#23232A] px-3 text-xs font-mono font-bold tabular-nums"
          />
          <button
            type="button"
            onClick={() => setSelectedDate(todayKey)}
            className="neo-btn rounded-[4px] bg-[#80EFE6] text-[#18181A] px-3 h-10 text-xs font-display font-bold whitespace-nowrap shrink-0"
          >
            Today
          </button>
          <button
            type="button"
            onClick={() => shiftDay(1)}
            aria-label="Next day"
            className="neo-btn w-10 h-10 rounded-[4px] bg-white dark:bg-[#23232A] flex items-center justify-center"
          >
            <ChevronRight className="w-4 h-4" />
          </button>
        </div>
      </div>

      {/* Top 3 KPI Tiles (Completion, Focus Time, Free Time) */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        <div className="neo-card rounded-[4px] bg-[#8FE3F9] dark:bg-[#193038] p-4 text-[#18181A] dark:text-[#E9FAFF]">
          <p className="text-[11px] font-mono tracking-[0.12em] font-bold opacity-80">COMPLETION</p>
          <p className="mt-1.5 text-3xl font-display font-extrabold font-mono tabular-nums">
            {daySummary.completionPercent}%
          </p>
          <p className="mt-1 text-xs font-mono tabular-nums opacity-80">
            {daySummary.completedCount}/{daySummary.totalCount} done
          </p>
        </div>

        <div className="neo-card rounded-[4px] bg-[#B9F27C] dark:bg-[#233317] p-4 text-[#18181A] dark:text-[#EFFCE0]">
          <p className="text-[11px] font-mono tracking-[0.12em] font-bold opacity-80">FOCUS TIME</p>
          <p className="mt-1.5 text-3xl font-display font-extrabold font-mono tabular-nums">
            {formatDurationFull(daySummary.completedMinutes)}
          </p>
          <p className="mt-1 text-xs font-mono tabular-nums opacity-80">
            Planned: {formatDurationFull(daySummary.plannedMinutes)}
          </p>
        </div>

        <div className="neo-card rounded-[4px] bg-[#FFBA92] dark:bg-[#3A2419] p-4 text-[#18181A] dark:text-[#FFF0E6]">
          <p className="text-[11px] font-mono tracking-[0.12em] font-bold opacity-80">FREE TIME</p>
          <p className="mt-1.5 text-3xl font-display font-extrabold font-mono tabular-nums">
            {formatDurationFull(daySummary.freeMinutes)}
          </p>
          <p className="mt-1 text-xs font-mono tabular-nums opacity-80">
            Cycle: {cycleHours}h 0m · Open space
          </p>
        </div>
      </div>

      {/* Weekly Reset / Sunday Review Launcher Card */}
      <section className="neo-card rounded-[4px] bg-[#FCE166] dark:bg-[#2B2718] p-4 sm:p-5 text-[#18181A] dark:text-[#FAF7F0] flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div className="flex items-start gap-3">
          <span className="w-11 h-11 rounded-[4px] bg-[#FAF7F0] dark:bg-[#1E1E24] border-2 border-[#18181A] flex items-center justify-center shrink-0">
            <Sparkles className="w-5 h-5 text-[#18181A] dark:text-[#FCE166]" />
          </span>
          <div>
            <p className="text-[10px] font-mono tracking-[0.16em] font-bold opacity-75">
              SUNDAY RESET RITUAL
            </p>
            <h2 className="text-lg font-display font-extrabold leading-tight">
              Run your Weekly Review
            </h2>
            <p className="mt-0.5 text-xs opacity-80">
              Sweep unfinished tasks, fund a Dream Vault, set next week&apos;s intention &amp; export a postcard.
            </p>
          </div>
        </div>
        <button
          type="button"
          onPointerDown={spawnTapRipple}
          onClick={onOpenWeeklyReview}
          className="neo-btn rounded-[4px] bg-[#FAF7F0] text-[#18181A] px-4 py-2.5 text-xs font-display font-extrabold flex items-center justify-center gap-1.5 whitespace-nowrap shrink-0"
        >
          Start Weekly Review
          <ArrowRight className="w-4 h-4" />
        </button>
      </section>

      {/* Weekly Completion Bar Card */}
      <section className="neo-card rounded-[4px] bg-white dark:bg-[#202026] p-5">
        <div className="flex flex-wrap items-center justify-between gap-2 pb-3 border-b-2 border-[#18181A]/15 dark:border-white/15">
          <div>
            <h2 className="text-xs font-mono tracking-[0.14em] font-bold">WEEKLY COMPLETION</h2>
            <p className="mt-1 text-sm font-mono tabular-nums opacity-75">
              {weeklyAvg}% daily average
            </p>
          </div>
          <div className="rounded-lg bg-[#FCE166] text-[#18181A] border-2 border-[#18181A] shadow-[2px_2px_0px_#18181A] px-3 py-1 text-xs font-mono font-bold tabular-nums">
            BEST {bestDayRate}%
          </div>
        </div>

        <div className="mt-5 grid grid-cols-7 gap-2 items-end h-44 pt-4">
          {pulsePoints.map((pt) => (
            <div key={pt.dateKey} className="flex flex-col items-center gap-2 h-full justify-end">
              <span className="text-[10px] font-mono font-bold tabular-nums opacity-80">
                {pt.completionRate}%
              </span>
              <div className="w-full max-w-[44px] h-28 rounded-lg border-2 border-[#18181A] dark:border-white/25 bg-[#FAF7F0] dark:bg-[#17171A] flex items-end overflow-hidden">
                <div
                  className={`w-full transition-all duration-300 ${
                    pt.isToday ? 'bg-[#FF94C2]' : 'bg-[#80EFE6]'
                  }`}
                  style={{ height: `${Math.max(4, pt.completionRate)}%` }}
                />
              </div>
              <span
                className={`text-xs font-mono font-bold px-2 py-0.5 rounded-md ${
                  pt.isToday
                    ? 'bg-[#18181A] text-white dark:bg-[#FCE166] dark:text-[#18181A]'
                    : 'opacity-75'
                }`}
              >
                {pt.weekdayInitial}
              </span>
            </div>
          ))}
        </div>
      </section>

      {/* 12-Week Daily Habits Consistency Heatmap */}
      <section className="neo-card rounded-[4px] bg-white dark:bg-[#202026] p-5 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-2 pb-3 border-b-2 border-[#18181A]/15 dark:border-white/15">
          <div>
            <h2 className="text-xs font-mono tracking-[0.14em] font-bold">
              HABIT HEATMAP · LAST 12 WEEKS
            </h2>
            <p className="mt-1 text-xs opacity-70">
              Daily habit completion density across {habits.length} tracked habits
            </p>
          </div>
          <div className="flex items-center gap-1.5 text-[10px] font-mono opacity-75">
            <span>Less</span>
            {([0, 1, 2, 3, 4] as const).map((lvl) => (
              <span
                key={lvl}
                className={`w-3.5 h-3.5 rounded-[2px] border ${levelBg(lvl, false)}`}
              />
            ))}
            <span>More</span>
          </div>
        </div>

        <div className="flex flex-col lg:flex-row lg:items-center lg:justify-between gap-5">
          <div className="overflow-x-auto pb-1">
            <div className="inline-flex items-start gap-2">
              <div
                aria-hidden="true"
                className="grid grid-rows-7 gap-1.5 text-[10px] font-mono font-bold opacity-55 select-none"
              >
                {['M', '', 'W', '', 'F', '', 'S'].map((lbl, idx) => (
                  <span
                    key={idx}
                    className="h-5 sm:h-[22px] w-3.5 flex items-center justify-end pr-0.5 leading-none"
                  >
                    {lbl}
                  </span>
                ))}
              </div>
              <div
                className="grid grid-cols-12 gap-1.5 w-fit"
                data-testid="habit-heatmap-grid"
              >
                {heatmapWeeks.map((week, wIdx) => (
                  <div key={wIdx} className="grid grid-rows-7 gap-1.5">
                    {week.map((cell) => (
                      <div
                        key={cell.dateKey}
                        title={
                          cell.isFuture
                            ? cell.dateKey
                            : `${cell.dateKey}: ${cell.completedCount}/${cell.totalHabits} habits`
                        }
                        className={`w-5 h-5 sm:w-[22px] sm:h-[22px] rounded-[3px] border transition-transform ${levelBg(
                          cell.level,
                          cell.isFuture
                        )} ${cell.isToday ? 'ring-2 ring-[#18181A] dark:ring-[#FCE166] ring-offset-1' : ''}`}
                      />
                    ))}
                  </div>
                ))}
              </div>
            </div>
          </div>

          <div className="grid grid-cols-3 lg:grid-cols-1 gap-2.5 lg:w-56 shrink-0">
            <div className="rounded-[4px] border-2 border-[#18181A]/20 dark:border-white/15 bg-[#FAF7F0] dark:bg-[#151519] px-3 py-2 flex flex-col lg:flex-row lg:items-center lg:justify-between gap-0.5">
              <span className="text-[10px] font-mono font-bold tracking-[0.1em] opacity-65">
                CHECK-INS
              </span>
              <span className="text-base font-display font-extrabold font-mono tabular-nums">
                {heatmapSummary.totalCheckins}
              </span>
            </div>
            <div className="rounded-[4px] border-2 border-[#18181A]/20 dark:border-white/15 bg-[#FAF7F0] dark:bg-[#151519] px-3 py-2 flex flex-col lg:flex-row lg:items-center lg:justify-between gap-0.5">
              <span className="text-[10px] font-mono font-bold tracking-[0.1em] opacity-65">
                ACTIVE DAYS
              </span>
              <span className="text-base font-display font-extrabold font-mono tabular-nums">
                {heatmapSummary.activeDays}d
              </span>
            </div>
            <div className="rounded-[4px] border-2 border-[#18181A]/20 dark:border-white/15 bg-[#FAF7F0] dark:bg-[#151519] px-3 py-2 flex flex-col lg:flex-row lg:items-center lg:justify-between gap-0.5">
              <span className="text-[10px] font-mono font-bold tracking-[0.1em] opacity-65">
                BEST STREAK
              </span>
              <span className="text-base font-display font-extrabold font-mono tabular-nums flex items-center gap-1">
                <Flame className="w-3.5 h-3.5 text-[#E65100]" />
                {heatmapSummary.bestStreak}d
              </span>
            </div>
          </div>
        </div>

        {habitStreaks.length > 0 && (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-2.5 pt-1">
            {habitStreaks.map(({ habit, info }) => (
              <div
                key={habit.id}
                className="rounded-[4px] border-2 border-[#18181A]/20 dark:border-white/15 bg-[#FAF7F0] dark:bg-[#151519] px-3 py-2 flex items-center justify-between gap-2"
              >
                <div className="flex items-center gap-2 min-w-0">
                  <span
                    className="w-6 h-6 rounded-[3px] border border-[#18181A] flex items-center justify-center text-[#18181A] shrink-0"
                    style={{ backgroundColor: habit.color }}
                  >
                    <LumenIcon name={habit.icon} className="w-3.5 h-3.5" />
                  </span>
                  <span className="text-xs font-bold truncate">{habit.title}</span>
                </div>
                <span className="text-xs font-mono font-extrabold tabular-nums flex items-center gap-0.5 shrink-0">
                  <Flame className="w-3.5 h-3.5 text-[#E65100]" />
                  {info.currentStreak}d
                </span>
              </div>
            ))}
          </div>
        )}
      </section>

      {/* Categories & Tasks by Title Split */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* Categories Card */}
        <section className="neo-card rounded-[4px] bg-[#DFD8FF] dark:bg-[#231F36] p-5 text-[#18181A] dark:text-[#F1EEFF]">
          <h2 className="text-xs font-mono tracking-[0.14em] font-bold pb-3 border-b-2 border-[#18181A]/20 dark:border-white/15">
            CATEGORIES
          </h2>
          <div className="mt-5 flex flex-col sm:flex-row items-center gap-6">
            <div className="relative w-40 h-40 shrink-0">
              <svg viewBox="0 0 140 140" className="w-full h-full -rotate-90">
                <circle
                  cx="70"
                  cy="70"
                  r="56"
                  className="fill-[#FAF7F0] dark:fill-[#18181F] stroke-[#18181A] dark:stroke-white/25"
                  strokeWidth="16"
                />
                {categorySegments.map((seg) => (
                  <circle
                    key={seg.category}
                    cx="70"
                    cy="70"
                    r="56"
                    fill="none"
                    stroke={seg.color}
                    strokeWidth="14"
                    strokeDasharray={seg.dasharray}
                    strokeDashoffset={seg.dashoffset}
                  />
                ))}
              </svg>
              <div className="absolute inset-0 flex flex-col items-center justify-center text-center">
                <span className="font-mono font-bold text-sm tabular-nums">
                  {formatDurationFull(totalPlannedAll)}
                </span>
                <span className="text-[10px] font-mono opacity-70">PLANNED</span>
              </div>
            </div>

            <div className="flex-1 min-w-0 w-full space-y-2">
              {categoryStats.length === 0 ? (
                <p className="text-sm opacity-75">Add a task to see how your time is planned.</p>
              ) : (
                categoryStats.slice(0, 6).map((stat, idx) => (
                  <div
                    key={stat.category}
                    className="flex items-center justify-between gap-3 text-sm"
                  >
                    <div className="flex items-center gap-2 min-w-0 flex-1">
                      <span
                        className="w-3 h-3 rounded-sm border border-[#18181A] shrink-0"
                        style={{ backgroundColor: SLICE_COLORS[idx % SLICE_COLORS.length] }}
                      />
                      <span className="font-semibold truncate">{stat.category}</span>
                    </div>
                    <span className="font-mono text-xs tabular-nums font-bold shrink-0">
                      {formatDuration(stat.plannedMinutes)} · {stat.sharePercent}%
                    </span>
                  </div>
                ))
              )}
            </div>
          </div>
        </section>

        {/* Tasks by Title Card */}
        <section className="neo-card rounded-[4px] bg-[#D5F6A8] dark:bg-[#223018] p-5 text-[#18181A] dark:text-[#EFFCE0]">
          <h2 className="text-xs font-mono tracking-[0.14em] font-bold pb-3 border-b-2 border-[#18181A]/20 dark:border-white/15">
            TASKS BY TITLE
          </h2>
          <div className="mt-5 flex flex-col sm:flex-row items-center gap-6">
            <div className="relative w-40 h-40 shrink-0">
              <svg viewBox="0 0 140 140" className="w-full h-full -rotate-90">
                <circle
                  cx="70"
                  cy="70"
                  r="56"
                  className="fill-[#FAF7F0] dark:fill-[#181F15] stroke-[#18181A] dark:stroke-white/25"
                  strokeWidth="18"
                />
                {taskSegments.map((seg) => (
                  <circle
                    key={seg.task.id}
                    cx="70"
                    cy="70"
                    r="56"
                    fill="none"
                    stroke={seg.color}
                    strokeWidth="14"
                    strokeDasharray={seg.dasharray}
                    strokeDashoffset={seg.dashoffset}
                  />
                ))}
              </svg>
              <div className="absolute inset-0 flex flex-col items-center justify-center text-center">
                <span className="font-mono font-bold text-sm tabular-nums">
                  {formatDurationFull(totalPlannedAll)}
                </span>
                <span className="text-[10px] font-mono opacity-70">PLANNED</span>
              </div>
            </div>

            <div className="flex-1 min-w-0 w-full space-y-2">
              {topTasks.length === 0 ? (
                <p className="text-sm opacity-75">Add a task to see how your time is planned.</p>
              ) : (
                topTasks.map((task, idx) => (
                  <div
                    key={task.id}
                    className="flex items-center justify-between gap-3 text-sm"
                  >
                    <div className="flex items-center gap-2 min-w-0 flex-1">
                      <span
                        className="w-3 h-3 rounded-sm border border-[#18181A] shrink-0"
                        style={{ backgroundColor: SLICE_COLORS[(idx + 2) % SLICE_COLORS.length] }}
                      />
                      <span className="font-semibold truncate">{task.title}</span>
                    </div>
                    <span className="font-mono text-xs tabular-nums font-bold shrink-0">
                      {formatDuration(task.durationMinutes)}
                    </span>
                  </div>
                ))
              )}
            </div>
          </div>
        </section>
      </div>

      {/* Focus Pulse Card */}
      <section className="neo-card rounded-[4px] bg-[#FFE0CC] dark:bg-[#352319] p-5 text-[#18181A] dark:text-[#FFF0E6]">
        <div className="flex flex-wrap items-center justify-between gap-2 pb-3 border-b-2 border-[#18181A]/20 dark:border-white/15">
          <h2 className="text-xs font-mono tracking-[0.14em] font-bold">
            FOCUS PULSE · {monthLabel}
          </h2>
          <div className="flex items-center gap-4 text-xs font-semibold">
            <span className="flex items-center gap-1.5">
              <span className="w-3 h-3 bg-[#80EFE6] border-2 border-[#18181A] inline-block" />
              Completed
            </span>
            <span className="flex items-center gap-1.5">
              <span className="w-3 h-3 border-2 border-dashed border-[#18181A] dark:border-white/60 inline-block" />
              Planned
            </span>
          </div>
        </div>

        <p className="mt-3 text-lg font-mono font-bold tabular-nums">
          {formatDurationFull(totalCompletedAll)}{' '}
          <span className="font-sans text-sm font-normal opacity-80">completed</span>
        </p>

        <div className="mt-4 rounded-[4px] border-2 border-[#18181A] dark:border-white/20 bg-white dark:bg-[#1C1A19] p-4">
          <div className="grid grid-cols-7 gap-2 items-end h-44">
            {pulsePoints.map((pt) => {
              const plannedPct = Math.round((pt.plannedHours / maxPulseHours) * 100);
              const completedPct = Math.round((pt.completedHours / maxPulseHours) * 100);
              return (
                <div key={pt.dateKey} className="flex flex-col items-center gap-1.5 h-full justify-end">
                  <div className="relative w-full max-w-[38px] h-28 flex items-end justify-center">
                    {pt.plannedHours > 0 && (
                      <div
                        className="absolute bottom-0 w-full rounded-t-md border-2 border-dashed border-[#18181A]/70 dark:border-white/50"
                        style={{ height: `${Math.max(10, plannedPct)}%` }}
                      />
                    )}
                    {pt.completedHours > 0 && (
                      <div
                        className="relative z-10 w-full rounded-t-md bg-[#80EFE6] border-2 border-[#18181A]"
                        style={{ height: `${Math.max(10, completedPct)}%` }}
                      />
                    )}
                  </div>
                  <span className="text-[11px] font-mono tabular-nums text-[#18181A]/75 dark:text-[#FAF7F0]/75">
                    {pt.completedHours}h
                  </span>
                  <span
                    className={`w-7 h-7 rounded-md flex items-center justify-center text-xs font-mono font-bold tabular-nums ${
                      pt.isToday
                        ? 'lumen-accent-bg border-2 border-[#18181A] shadow-[2px_2px_0px_#18181A]'
                        : 'text-[#18181A] dark:text-[#FAF7F0]'
                    }`}
                  >
                    {pt.dayNumber}
                  </span>
                </div>
              );
            })}
          </div>
        </div>
      </section>
    </div>
  );
};
