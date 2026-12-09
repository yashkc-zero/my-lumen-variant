import React, { useState } from 'react';
import {
  ArrowDown,
  ArrowUp,
  Bell,
  CalendarClock,
  Check,
  Layers,
  Plus,
  Trash2,
} from 'lucide-react';
import type { DailyHabit, PlannerSettings, PlannerTask } from '../types';
import {
  computeDailyPlannerStreak,
  computeTodaySummary,
  formatDuration,
  formatTime12h,
} from '../utils/plannerLogic';
import { spawnTapRipple } from '../utils/tapRipple';
import { ClockHeroCard } from './ClockHeroCard';
import { HabitsBar } from './HabitsBar';
import { LumenIcon } from './LumenIcon';

interface TodayViewProps {
  todayKey: string;
  tasks: PlannerTask[];
  habits: DailyHabit[];
  settings: PlannerSettings;
  onToggleTask: (id: string) => void;
  onDeleteTask: (id: string) => void;
  onReorderTask: (id: string, direction: 'up' | 'down') => void;
  onRescheduleTaskToTomorrow: (id: string) => void;
  onUndoReschedule: (id: string, originalDate: string) => void;
  onToggleHabitToday: (habitId: string) => void;
  onToggleFreezeToday: (habitId: string) => void;
  onAddHabit: (habit: Omit<DailyHabit, 'id' | 'completedDates' | 'freezeDates'>) => void;
  onDeleteHabit: (habitId: string) => void;
  onOpenAddTask: () => void;
  onOpenTemplates: () => void;
}

export const TodayView: React.FC<TodayViewProps> = ({
  todayKey,
  tasks,
  habits,
  settings,
  onToggleTask,
  onDeleteTask,
  onReorderTask,
  onRescheduleTaskToTomorrow,
  onUndoReschedule,
  onToggleHabitToday,
  onToggleFreezeToday,
  onAddHabit,
  onDeleteHabit,
  onOpenAddTask,
  onOpenTemplates,
}) => {
  const [undoBanner, setUndoBanner] = useState<{ taskId: string; title: string } | null>(null);

  const now = new Date();
  const dateHeading = now.toLocaleDateString('en-US', {
    weekday: 'long',
    month: 'long',
    day: 'numeric',
  });

  const todayTasks = tasks
    .filter((t) => t.date === todayKey)
    .sort((a, b) => a.order - b.order || a.startTime.localeCompare(b.startTime));

  const summary = computeTodaySummary(tasks, todayKey, settings.dayStartHour, settings.dayEndHour);
  const realStreakDays = computeDailyPlannerStreak(tasks, habits, todayKey);

  const handlePushTomorrow = (task: PlannerTask) => {
    onRescheduleTaskToTomorrow(task.id);
    setUndoBanner({ taskId: task.id, title: task.title });
    window.setTimeout(() => {
      setUndoBanner((curr) => (curr?.taskId === task.id ? null : curr));
    }, 4500);
  };

  return (
    <div className="space-y-6">
      {/* Undo Reschedule Toast */}
      {undoBanner && (
        <div
          role="status"
          className="fixed bottom-20 lg:bottom-6 left-1/2 -translate-x-1/2 z-50 neo-card-sm rounded-[4px] bg-[#FCE166] text-[#18181A] px-4 py-2.5 flex items-center gap-3 text-xs font-display font-extrabold animate-sheet-pop"
        >
          <span className="truncate max-w-[200px] sm:max-w-xs">
            Moved “{undoBanner.title}” to tomorrow
          </span>
          <button
            type="button"
            onClick={() => {
              onUndoReschedule(undoBanner.taskId, todayKey);
              setUndoBanner(null);
            }}
            className="rounded-[4px] border-2 border-[#18181A] bg-white px-2.5 py-1 text-[11px] font-mono font-bold"
          >
            Undo
          </button>
        </div>
      )}

      {/* Minimal Greeting Header */}
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-3">
        <div>
          <p className="text-xs font-mono uppercase tracking-[0.14em] text-[#18181A]/65 dark:text-[#FAF7F0]/65 font-semibold">
            {dateHeading}
          </p>
          <h1 className="mt-1 text-3xl sm:text-4xl font-display font-extrabold tracking-tight text-balance">
            Hey, {settings.userName}
            <span className="text-[#FF78B3]">.</span>
          </h1>
          <p className="mt-1 text-sm sm:text-base text-[#18181A]/75 dark:text-[#FAF7F0]/75">
            You&apos;re{' '}
            <span className="font-mono font-bold tabular-nums text-[#18181A] dark:text-[#FAF7F0]">
              {summary.completedCount}/{summary.totalCount}
            </span>{' '}
            through today.
          </p>
        </div>

        {settings.weeklyIntention.trim().length > 0 && (
          <div className="neo-card-sm rounded-[4px] bg-[#FFF7D6] dark:bg-[#272419] px-3.5 py-2 max-w-sm">
            <p className="text-[10px] font-mono tracking-[0.14em] font-bold opacity-65">
              THIS WEEK&apos;S INTENTION
            </p>
            <p className="mt-0.5 text-xs font-display font-bold leading-snug">
              {settings.weeklyIntention}
            </p>
          </div>
        )}
      </div>

      {/* Minimal 2-Column Layout: Sticky Clock Hero + Habits Bar & Schedule */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        <div className="lg:col-span-5 lg:sticky lg:top-20">
          <ClockHeroCard
            streakDays={realStreakDays}
            completedCount={summary.completedCount}
            totalCount={summary.totalCount}
            dayStartHour={settings.dayStartHour}
            dayEndHour={settings.dayEndHour}
            todayTasks={todayTasks}
          />
        </div>

        <div className="lg:col-span-7 space-y-5">
          {/* Sleek Collapsible Daily Habits Bar */}
          <HabitsBar
            todayKey={todayKey}
            habits={habits}
            onToggleHabitToday={onToggleHabitToday}
            onToggleFreezeToday={onToggleFreezeToday}
            onAddHabit={onAddHabit}
            onDeleteHabit={onDeleteHabit}
          />

          {/* Schedule Section */}
          <section aria-labelledby="schedule-heading" className="space-y-3.5">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div className="flex items-baseline gap-3">
                <h2
                  id="schedule-heading"
                  className="text-xs font-mono tracking-[0.16em] font-bold text-[#18181A]/80 dark:text-[#FAF7F0]/80"
                >
                  SCHEDULE
                </h2>
                <span className="text-xs text-[#18181A]/55 dark:text-[#FAF7F0]/55">
                  {todayTasks.length} {todayTasks.length === 1 ? 'block' : 'blocks'}
                </span>
              </div>

              <div className="flex items-center gap-2 shrink-0">
                <button
                  type="button"
                  onPointerDown={spawnTapRipple}
                  onClick={onOpenTemplates}
                  className="neo-btn rounded-[4px] bg-white dark:bg-[#23232A] text-[#18181A] dark:text-[#FAF7F0] px-3 py-2 min-h-[42px] text-xs font-display font-bold flex items-center gap-1.5 whitespace-nowrap"
                >
                  <Layers className="w-3.5 h-3.5" />
                  Templates
                </button>
                <button
                  type="button"
                  onPointerDown={spawnTapRipple}
                  onClick={onOpenAddTask}
                  className="neo-btn lumen-accent-bg rounded-[4px] px-3.5 py-2 min-h-[42px] text-xs font-display font-bold flex items-center gap-1.5 whitespace-nowrap"
                >
                  <Plus className="w-4 h-4" />
                  Add task
                </button>
              </div>
            </div>

            {todayTasks.length === 0 ? (
              <div className="neo-card-sm rounded-[4px] bg-white dark:bg-[#1B1B20] p-8 text-center">
                <p className="text-sm font-medium text-[#18181A]/75 dark:text-[#FAF7F0]/75">
                  No tasks scheduled for today.
                </p>
                <div className="mt-4 flex items-center justify-center gap-2.5 flex-wrap">
                  <button
                    type="button"
                    onPointerDown={spawnTapRipple}
                    onClick={onOpenTemplates}
                    className="neo-btn rounded-[4px] bg-[#80EFE6] text-[#18181A] px-4 py-2.5 text-xs font-display font-extrabold"
                  >
                    Load a Day Template
                  </button>
                  <button
                    type="button"
                    onPointerDown={spawnTapRipple}
                    onClick={onOpenAddTask}
                    className="neo-btn rounded-[4px] bg-[#FCE166] text-[#18181A] px-4 py-2.5 text-xs font-display font-extrabold"
                  >
                    Create a block
                  </button>
                </div>
              </div>
            ) : (
              <ul className="space-y-3" data-testid="today-schedule-list">
                {todayTasks.map((task, idx) => (
                  <li
                    key={task.id}
                    className={`neo-card-sm rounded-[4px] p-4 transition-colors ${
                      task.completed
                        ? 'bg-[#F1EFE8] dark:bg-[#19191E] opacity-75'
                        : 'bg-white dark:bg-[#1E1E24]'
                    }`}
                  >
                    <div className="flex items-start gap-3">
                      <button
                        type="button"
                        onPointerDown={spawnTapRipple}
                        onClick={() => onToggleTask(task.id)}
                        aria-label={
                          task.completed
                            ? `Mark "${task.title}" incomplete`
                            : `Mark "${task.title}" complete`
                        }
                        aria-pressed={task.completed}
                        className={`tactile-tab mt-0.5 w-9 h-9 rounded-[4px] border-2 border-[#18181A] dark:border-[#3A3A44] flex items-center justify-center shrink-0 transition-colors ${
                          task.completed
                            ? 'bg-[#B9F27C] text-[#18181A]'
                            : 'bg-[#FAF7F0] dark:bg-[#141418] hover:bg-[#FCE166] hover:text-[#18181A]'
                        }`}
                      >
                        {task.completed ? (
                          <Check className="w-4 h-4 stroke-[3]" />
                        ) : (
                          <LumenIcon name={task.icon} className="w-4 h-4" />
                        )}
                      </button>

                      <div className="min-w-0 flex-1">
                        <h3
                          className={`text-[15px] font-display font-bold leading-snug ${
                            task.completed ? 'line-through opacity-65' : ''
                          }`}
                        >
                          {task.title}
                        </h3>

                        <div className="mt-1 flex flex-wrap items-center gap-2 text-xs text-[#18181A]/65 dark:text-[#FAF7F0]/65">
                          <span className="font-mono tabular-nums font-semibold">
                            {formatTime12h(task.startTime)} – {formatTime12h(task.endTime)}
                          </span>
                          <span aria-hidden="true">·</span>
                          <span className="font-mono tabular-nums">
                            {formatDuration(task.durationMinutes)}
                          </span>
                          <span aria-hidden="true">·</span>
                          <span>{task.category}</span>
                          {task.repeat !== 'None' && (
                            <>
                              <span aria-hidden="true">·</span>
                              <span>{task.repeat}</span>
                            </>
                          )}
                          {task.alarmEnabled && (
                            <Bell
                              className="w-3.5 h-3.5 text-[#0E8F85] dark:text-[#80EFE6]"
                              aria-label="Alarm enabled"
                            />
                          )}
                        </div>

                        {task.notes && (
                          <p className="mt-1.5 text-xs text-[#18181A]/70 dark:text-[#FAF7F0]/70">
                            {task.notes}
                          </p>
                        )}
                      </div>

                      <div className="flex items-center gap-0.5 shrink-0">
                        {!task.completed && (
                          <button
                            type="button"
                            onPointerDown={spawnTapRipple}
                            onClick={() => handlePushTomorrow(task)}
                            title="Push to tomorrow"
                            aria-label={`Move "${task.title}" to tomorrow`}
                            className="tactile-tab w-8 h-8 rounded-[4px] border-2 border-transparent hover:border-[#18181A] hover:bg-[#80EFE6] hover:text-[#18181A] flex items-center justify-center transition-colors"
                          >
                            <CalendarClock className="w-4 h-4" />
                          </button>
                        )}
                        <button
                          type="button"
                          onClick={() => onReorderTask(task.id, 'up')}
                          disabled={idx === 0}
                          aria-label={`Move "${task.title}" up`}
                          className="tactile-tab w-8 h-8 rounded-[4px] border-2 border-transparent hover:border-[#18181A] dark:hover:border-white/25 disabled:opacity-25 flex items-center justify-center transition-colors"
                        >
                          <ArrowUp className="w-4 h-4" />
                        </button>
                        <button
                          type="button"
                          onClick={() => onReorderTask(task.id, 'down')}
                          disabled={idx === todayTasks.length - 1}
                          aria-label={`Move "${task.title}" down`}
                          className="tactile-tab w-8 h-8 rounded-[4px] border-2 border-transparent hover:border-[#18181A] dark:hover:border-white/25 disabled:opacity-25 flex items-center justify-center transition-colors"
                        >
                          <ArrowDown className="w-4 h-4" />
                        </button>
                        <button
                          type="button"
                          onClick={() => onDeleteTask(task.id)}
                          aria-label={`Delete "${task.title}"`}
                          className="tactile-tab w-8 h-8 rounded-[4px] border-2 border-transparent hover:border-[#18181A] hover:bg-[#FF94C2] hover:text-[#18181A] flex items-center justify-center transition-colors"
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
                      </div>
                    </div>
                  </li>
                ))}
              </ul>
            )}
          </section>
        </div>
      </div>
    </div>
  );
};
