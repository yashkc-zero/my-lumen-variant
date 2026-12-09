import React, { useMemo, useState } from 'react';
import { Check, ChevronLeft, ChevronRight, Layers, Plus, Trash2 } from 'lucide-react';
import type { PlannerTask } from '../types';
import {
  buildMonthGrid,
  buildWeekGrid,
  formatDuration,
  formatTime12h,
  timeToMinutes,
  toDateKey,
} from '../utils/plannerLogic';
import { LumenIcon } from './LumenIcon';

interface CalendarViewProps {
  todayKey: string;
  tasks: PlannerTask[];
  onToggleTask: (id: string) => void;
  onDeleteTask: (id: string) => void;
  onAddTaskForDate: (dateKey: string) => void;
  onOpenTemplatesForDate: (dateKey: string) => void;
}

const WEEKDAYS = ['S', 'M', 'T', 'W', 'T', 'F', 'S'];
const HOUR_MARKS = [0, 4, 8, 12, 16, 20];

export const CalendarView: React.FC<CalendarViewProps> = ({
  todayKey,
  tasks,
  onToggleTask,
  onDeleteTask,
  onAddTaskForDate,
  onOpenTemplatesForDate,
}) => {
  const [selectedDate, setSelectedDate] = useState(todayKey);
  const [viewMode, setViewMode] = useState<'month' | 'week'>('month');

  const [initYear, initMonth] = useMemo(() => {
    const [y, m] = selectedDate.split('-').map(Number);
    return [y, m - 1];
  }, [selectedDate]);

  const [displayYear, setDisplayYear] = useState(initYear);
  const [displayMonth, setDisplayMonth] = useState(initMonth);

  const monthCells = useMemo(
    () => buildMonthGrid(displayYear, displayMonth),
    [displayYear, displayMonth]
  );
  const weekCells = useMemo(() => buildWeekGrid(selectedDate), [selectedDate]);

  const tasksByDate = useMemo(() => {
    const map = new Map<string, PlannerTask[]>();
    for (const task of tasks) {
      const list = map.get(task.date) ?? [];
      list.push(task);
      map.set(task.date, list);
    }
    return map;
  }, [tasks]);

  const selectedDayTasks = (tasksByDate.get(selectedDate) ?? []).sort(
    (a, b) => a.order - b.order || a.startTime.localeCompare(b.startTime)
  );

  const monthHeading = new Date(displayYear, displayMonth, 1).toLocaleDateString('en-US', {
    month: 'long',
    year: 'numeric',
  });

  const selectedHeading = useMemo(() => {
    const [y, m, d] = selectedDate.split('-').map(Number);
    return new Date(y, m - 1, d).toLocaleDateString('en-US', {
      month: 'long',
      day: 'numeric',
    });
  }, [selectedDate]);

  const shiftPeriod = (delta: number) => {
    if (viewMode === 'week') {
      const [y, m, d] = selectedDate.split('-').map(Number);
      const next = new Date(y, m - 1, d + delta * 7);
      const nextKey = toDateKey(next);
      setSelectedDate(nextKey);
      setDisplayYear(next.getFullYear());
      setDisplayMonth(next.getMonth());
    } else {
      const next = new Date(displayYear, displayMonth + delta, 1);
      setDisplayYear(next.getFullYear());
      setDisplayMonth(next.getMonth());
    }
  };

  const jumpToToday = () => {
    const [y, m] = todayKey.split('-').map(Number);
    setSelectedDate(todayKey);
    setDisplayYear(y);
    setDisplayMonth(m - 1);
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <p className="text-xs font-mono tracking-[0.14em] font-bold text-[#18181A]/65 dark:text-[#FAF7F0]/65">
            CALENDAR
          </p>
          <h1 className="mt-1 text-3xl font-display font-extrabold tracking-tight">
            {monthHeading}
          </h1>
        </div>

        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => setViewMode('month')}
            aria-pressed={viewMode === 'month'}
            className={`neo-btn rounded-[4px] px-4 py-2 min-h-[40px] text-xs font-display font-bold whitespace-nowrap shrink-0 ${
              viewMode === 'month'
                ? 'lumen-accent-bg'
                : 'bg-white dark:bg-[#23232A] text-[#18181A] dark:text-[#FAF7F0]'
            }`}
          >
            month
          </button>
          <button
            type="button"
            onClick={() => setViewMode('week')}
            aria-pressed={viewMode === 'week'}
            className={`neo-btn rounded-[4px] px-4 py-2 min-h-[40px] text-xs font-display font-bold whitespace-nowrap shrink-0 ${
              viewMode === 'week'
                ? 'lumen-accent-bg'
                : 'bg-white dark:bg-[#23232A] text-[#18181A] dark:text-[#FAF7F0]'
            }`}
          >
            week
          </button>
        </div>
      </div>

      <div className="flex items-center justify-between gap-3">
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => shiftPeriod(-1)}
            aria-label={viewMode === 'week' ? 'Previous week' : 'Previous month'}
            className="neo-btn w-10 h-10 rounded-[4px] bg-white dark:bg-[#23232A] flex items-center justify-center"
          >
            <ChevronLeft className="w-5 h-5" />
          </button>
          <button
            type="button"
            onClick={() => shiftPeriod(1)}
            aria-label={viewMode === 'week' ? 'Next week' : 'Next month'}
            className="neo-btn w-10 h-10 rounded-[4px] bg-white dark:bg-[#23232A] flex items-center justify-center"
          >
            <ChevronRight className="w-5 h-5" />
          </button>
        </div>

        <button
          type="button"
          onClick={jumpToToday}
          className="neo-btn rounded-[4px] bg-white dark:bg-[#23232A] px-4 py-2 min-h-[40px] text-xs font-display font-bold text-[#D94A8C] dark:text-[#FF94C2] whitespace-nowrap shrink-0"
        >
          Today
        </button>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        <div className="lg:col-span-7 space-y-4">
          {viewMode === 'month' ? (
            <div className="neo-card rounded-[4px] bg-white dark:bg-[#202026] p-4 sm:p-5">
              <div className="grid grid-cols-7 gap-1.5 text-center mb-3">
                {WEEKDAYS.map((day, idx) => (
                  <div
                    key={`${day}-${idx}`}
                    className="text-xs font-mono font-bold text-[#18181A]/55 dark:text-[#FAF7F0]/55 py-1"
                  >
                    {day}
                  </div>
                ))}
              </div>

              <div className="grid grid-cols-7 gap-2">
                {monthCells.map((cell) => {
                  const count = tasksByDate.get(cell.dateKey)?.length ?? 0;
                  const isSelected = cell.dateKey === selectedDate;
                  const isToday = cell.dateKey === todayKey;

                  return (
                    <button
                      key={cell.dateKey}
                      type="button"
                      onClick={() => setSelectedDate(cell.dateKey)}
                      aria-label={`${cell.dateKey}, ${count} scheduled tasks`}
                      aria-pressed={isSelected}
                      className={`min-h-[52px] rounded-[4px] flex flex-col items-center justify-center gap-1 font-mono text-sm font-bold tabular-nums transition-all ${
                        isSelected
                          ? 'lumen-accent-bg border-2 border-[#18181A] shadow-[3px_3px_0px_#18181A]'
                          : isToday
                            ? 'bg-[#FCE166] text-[#18181A] border-2 border-[#18181A]'
                            : cell.inCurrentMonth
                              ? 'hover:bg-[#FAF7F0] dark:hover:bg-[#2C2C35] text-[#18181A] dark:text-[#FAF7F0]'
                              : 'text-[#18181A]/30 dark:text-[#FAF7F0]/25 hover:bg-[#FAF7F0]/60 dark:hover:bg-[#25252D]'
                      }`}
                    >
                      <span>{cell.dayNumber}</span>
                      {count > 0 && (
                        <span
                          className={`text-[10px] leading-none font-mono ${
                            isSelected || isToday ? 'text-[#18181A]' : 'text-[#7C5CFF] dark:text-[#B4A4FF]'
                          }`}
                        >
                          {count}
                        </span>
                      )}
                    </button>
                  );
                })}
              </div>
            </div>
          ) : (
            <div className="space-y-3" data-testid="calendar-week-grid">
              {/* Day Pills Header (MON..SUN) */}
              <div className="grid grid-cols-7 gap-2">
                {weekCells.map((cell) => {
                  const isSelected = cell.dateKey === selectedDate;
                  return (
                    <button
                      key={cell.dateKey}
                      type="button"
                      onClick={() => setSelectedDate(cell.dateKey)}
                      aria-pressed={isSelected}
                      className={`neo-card-sm rounded-[4px] py-2.5 px-1 flex flex-col items-center justify-center font-mono transition-colors ${
                        isSelected
                          ? 'lumen-accent-bg'
                          : 'bg-white dark:bg-[#23232A] text-[#18181A] dark:text-[#FAF7F0]'
                      }`}
                    >
                      <span className="text-[10px] font-bold opacity-75">{cell.weekdayShort}</span>
                      <span className="text-base font-extrabold tabular-nums">{cell.dayNumber}</span>
                    </button>
                  );
                })}
              </div>

              {/* 24-hour Vertical Time-Blocking Grid */}
              <div className="neo-card rounded-[4px] bg-white dark:bg-[#202026] p-3 sm:p-4">
                <div className="grid grid-cols-[36px_1fr] gap-2">
                  {/* Hour Axis */}
                  <div className="relative h-[360px] font-mono text-[10px] font-bold text-[#18181A]/55 dark:text-[#FAF7F0]/55">
                    {HOUR_MARKS.map((hr) => (
                      <span
                        key={hr}
                        className="absolute left-0 -translate-y-1/2 tabular-nums"
                        style={{ top: `${(hr / 24) * 100}%` }}
                      >
                        {String(hr).padStart(2, '0')}
                      </span>
                    ))}
                  </div>

                  {/* 7 Day Columns */}
                  <div className="relative h-[360px] grid grid-cols-7 border-l border-t border-[#18181A]/20 dark:border-white/15">
                    {/* Horizontal 4-hour lines */}
                    {HOUR_MARKS.map((hr) => (
                      <div
                        key={hr}
                        className="pointer-events-none absolute left-0 right-0 border-t border-[#18181A]/15 dark:border-white/10"
                        style={{ top: `${(hr / 24) * 100}%` }}
                      />
                    ))}

                    {weekCells.map((cell) => {
                      const dayList = tasksByDate.get(cell.dateKey) ?? [];
                      const isSelected = cell.dateKey === selectedDate;
                      return (
                        <div
                          key={cell.dateKey}
                          onClick={() => setSelectedDate(cell.dateKey)}
                          className={`relative border-r border-[#18181A]/15 dark:border-white/10 cursor-pointer ${
                            isSelected ? 'bg-[#FF94C2]/15 dark:bg-[#FF94C2]/10' : ''
                          }`}
                        >
                          {dayList.map((task) => {
                            const startPct = (timeToMinutes(task.startTime) / 1440) * 100;
                            const heightPct = Math.max(5, (task.durationMinutes / 1440) * 100);
                            return (
                              <div
                                key={task.id}
                                title={`${task.title} (${formatTime12h(task.startTime)})`}
                                className={`absolute left-0.5 right-0.5 rounded-md border border-[#18181A] px-1 py-0.5 text-[9px] font-bold leading-tight overflow-hidden text-[#18181A] ${
                                  task.completed ? 'bg-[#B9F27C]' : 'bg-[#8FE3F9]'
                                }`}
                                style={{ top: `${startPct}%`, height: `${heightPct}%` }}
                              >
                                <span className="truncate block">{task.title}</span>
                              </div>
                            );
                          })}
                        </div>
                      );
                    })}
                  </div>
                </div>
              </div>
            </div>
          )}
        </div>

        {/* Selected Date Agenda */}
        <section
          aria-labelledby="selected-date-heading"
          className="lg:col-span-5 neo-card rounded-[4px] bg-[#FAF7F0] dark:bg-[#202026] p-5 space-y-4"
        >
          <div className="flex items-center justify-between gap-3">
            <div>
              <h2 id="selected-date-heading" className="text-lg font-display font-extrabold">
                {selectedHeading}
              </h2>
              <p className="text-xs font-mono tabular-nums text-[#18181A]/65 dark:text-[#FAF7F0]/65">
                {selectedDayTasks.length} {selectedDayTasks.length === 1 ? 'event' : 'events'}
              </p>
            </div>
            <div className="flex items-center gap-2 shrink-0">
              <button
                type="button"
                onClick={() => onOpenTemplatesForDate(selectedDate)}
                aria-label="Apply day template to selected date"
                className="neo-btn rounded-[4px] bg-white dark:bg-[#282831] text-[#18181A] dark:text-[#FAF7F0] px-2.5 py-2 min-h-[40px] text-xs font-display font-bold flex items-center gap-1 whitespace-nowrap"
              >
                <Layers className="w-3.5 h-3.5" />
                Templates
              </button>
              <button
                type="button"
                onClick={() => onAddTaskForDate(selectedDate)}
                className="neo-btn rounded-[4px] bg-[#B9F27C] text-[#18181A] px-3 py-2 min-h-[40px] text-xs font-display font-bold flex items-center gap-1 whitespace-nowrap"
              >
                <Plus className="w-4 h-4" />
                Add event
              </button>
            </div>
          </div>

          {selectedDayTasks.length === 0 ? (
            <p className="py-8 text-center text-sm text-[#18181A]/60 dark:text-[#FAF7F0]/60">
              No tasks scheduled for {selectedHeading}.
            </p>
          ) : (
            <ul className="space-y-2.5">
              {selectedDayTasks.map((task) => (
                <li
                  key={task.id}
                  className="neo-card-sm rounded-[4px] bg-white dark:bg-[#282831] p-3.5 flex items-center gap-3"
                >
                  <button
                    type="button"
                    onClick={() => onToggleTask(task.id)}
                    aria-label={
                      task.completed ? `Mark "${task.title}" incomplete` : `Mark "${task.title}" complete`
                    }
                    className={`w-7 h-7 rounded-md border-2 border-[#18181A] flex items-center justify-center shrink-0 ${
                      task.completed ? 'bg-[#B9F27C] text-[#18181A]' : 'bg-white dark:bg-[#17171A]'
                    }`}
                  >
                    {task.completed ? (
                      <Check className="w-3.5 h-3.5 stroke-[3]" />
                    ) : (
                      <LumenIcon name={task.icon} className="w-3.5 h-3.5" />
                    )}
                  </button>
                  <div className="min-w-0 flex-1">
                    <p className={`text-sm font-bold truncate ${task.completed ? 'line-through opacity-60' : ''}`}>
                      {task.title}
                    </p>
                    <p className="text-xs font-mono tabular-nums text-[#18181A]/60 dark:text-[#FAF7F0]/60">
                      {formatTime12h(task.startTime)} · {formatDuration(task.durationMinutes)} · {task.category}
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => onDeleteTask(task.id)}
                    aria-label={`Delete "${task.title}"`}
                    className="w-8 h-8 rounded-lg hover:bg-[#FF94C2] hover:text-[#18181A] flex items-center justify-center shrink-0 transition-colors"
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                </li>
              ))}
            </ul>
          )}
        </section>
      </div>
    </div>
  );
};
