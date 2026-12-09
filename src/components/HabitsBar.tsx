import React, { useState } from 'react';
import { Check, ChevronDown, ChevronUp, Flame, Plus, Snowflake, Trash2, X } from 'lucide-react';
import type { DailyHabit } from '../types';
import { computeHabitStreak } from '../utils/plannerLogic';
import { spawnTapRipple } from '../utils/tapRipple';
import { HABIT_ICON_OPTIONS, LumenIcon } from './LumenIcon';

interface HabitsBarProps {
  todayKey: string;
  habits: DailyHabit[];
  onToggleHabitToday: (habitId: string) => void;
  onToggleFreezeToday: (habitId: string) => void;
  onAddHabit: (habit: Omit<DailyHabit, 'id' | 'completedDates' | 'freezeDates'>) => void;
  onDeleteHabit: (habitId: string) => void;
}

const HABIT_COLORS = ['#FCE166', '#80EFE6', '#B4A4FF', '#FF94C2', '#B9F27C', '#FFBA92'];

export const HabitsBar: React.FC<HabitsBarProps> = ({
  todayKey,
  habits,
  onToggleHabitToday,
  onToggleFreezeToday,
  onAddHabit,
  onDeleteHabit,
}) => {
  const [collapsed, setCollapsed] = useState(false);
  const [showAdd, setShowAdd] = useState(false);
  const [managing, setManaging] = useState(false);
  const [title, setTitle] = useState('');
  const [icon, setIcon] = useState<string>('sun');
  const [color, setColor] = useState(HABIT_COLORS[0]);

  const completedTodayCount = habits.filter((h) => h.completedDates.includes(todayKey)).length;

  const handleCreate = (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = title.trim();
    if (!trimmed) return;
    onAddHabit({ title: trimmed, icon, color });
    setTitle('');
    setShowAdd(false);
    setCollapsed(false);
  };

  return (
    <section
      aria-labelledby="daily-habits-heading"
      className="neo-card-sm rounded-[4px] bg-white dark:bg-[#1E1E24] p-3.5 space-y-3"
    >
      {/* Slim Header Bar */}
      <div className="flex items-center justify-between gap-2">
        <button
          type="button"
          onClick={() => setCollapsed((c) => !c)}
          aria-expanded={!collapsed}
          className="flex items-center gap-2 text-left min-w-0"
        >
          <span
            id="daily-habits-heading"
            className="text-[11px] font-mono tracking-[0.16em] font-bold text-[#18181A]/85 dark:text-[#FAF7F0]/85"
          >
            DAILY HABITS
          </span>
          <span className="rounded-[4px] border-2 border-[#18181A] dark:border-white/25 bg-[#FCE166] text-[#18181A] px-1.5 py-0.5 text-[10px] font-mono font-extrabold tabular-nums">
            {completedTodayCount}/{habits.length}
          </span>
          {collapsed ? (
            <ChevronDown className="w-3.5 h-3.5 opacity-60" />
          ) : (
            <ChevronUp className="w-3.5 h-3.5 opacity-60" />
          )}
        </button>

        <div className="flex items-center gap-1.5 shrink-0">
          {habits.length > 0 && !collapsed && (
            <button
              type="button"
              onClick={() => setManaging((m) => !m)}
              className={`px-2 py-1 rounded-[4px] border-2 text-[10px] font-mono font-bold transition-colors ${
                managing
                  ? 'border-[#18181A] bg-[#FF94C2] text-[#18181A]'
                  : 'border-transparent hover:border-[#18181A]/30 opacity-65 hover:opacity-100'
              }`}
            >
              {managing ? 'Done' : 'Edit'}
            </button>
          )}
          <button
            type="button"
            onPointerDown={spawnTapRipple}
            onClick={() => {
              setShowAdd((v) => !v);
              setCollapsed(false);
            }}
            aria-label="Add daily habit"
            className="neo-btn w-7 h-7 rounded-[4px] bg-[#FAF7F0] dark:bg-[#2A2A33] text-[#18181A] dark:text-[#FAF7F0] flex items-center justify-center"
          >
            {showAdd ? <X className="w-3.5 h-3.5" /> : <Plus className="w-3.5 h-3.5" />}
          </button>
        </div>
      </div>

      {/* Inline Quick-Add Form */}
      {showAdd && !collapsed && (
        <form
          onSubmit={handleCreate}
          className="rounded-[4px] border-2 border-[#18181A] dark:border-white/20 bg-[#FAF7F0] dark:bg-[#151519] p-3 space-y-2.5 animate-sheet-pop"
        >
          <div className="flex items-center gap-2">
            <input
              type="text"
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder="e.g. Walk 10k steps, Meditate 10m..."
              aria-label="New habit title"
              maxLength={80}
              className="neo-input flex-1 rounded-[4px] bg-white dark:bg-[#1E1E24] px-2.5 py-1.5 text-xs font-medium"
              autoFocus
            />
            <button
              type="submit"
              onPointerDown={spawnTapRipple}
              className="neo-btn rounded-[4px] bg-[#B9F27C] text-[#18181A] px-3 py-1.5 text-xs font-display font-extrabold whitespace-nowrap"
            >
              Add
            </button>
          </div>
          <div className="flex items-center justify-between gap-2 flex-wrap">
            <div className="flex items-center gap-1 flex-wrap">
              {HABIT_ICON_OPTIONS.map((opt) => (
                <button
                  key={opt.id}
                  type="button"
                  onClick={() => setIcon(opt.id)}
                  aria-label={`Select ${opt.label} icon`}
                  title={opt.label}
                  className={`w-7 h-7 rounded-[4px] flex items-center justify-center border-2 ${
                    icon === opt.id
                      ? 'border-[#18181A] bg-[#FCE166] text-[#18181A]'
                      : 'border-transparent hover:bg-black/5 dark:hover:bg-white/10'
                  }`}
                >
                  <LumenIcon name={opt.id} className="w-3.5 h-3.5" />
                </button>
              ))}
            </div>
            <div className="flex items-center gap-1">
              {HABIT_COLORS.map((hex) => (
                <button
                  key={hex}
                  type="button"
                  onClick={() => setColor(hex)}
                  aria-label={`Habit color ${hex}`}
                  className={`w-5 h-5 rounded-[3px] border-2 ${
                    color === hex ? 'border-[#18181A] scale-110' : 'border-[#18181A]/40'
                  }`}
                  style={{ backgroundColor: hex }}
                />
              ))}
            </div>
          </div>
        </form>
      )}

      {/* Tactile Habit Tiles */}
      {!collapsed && (
        habits.length === 0 ? (
          <p className="text-xs opacity-65 py-1">
            No daily habits yet — tap + to track micro-streaks.
          </p>
        ) : (
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2" data-testid="habits-grid">
            {habits.map((habit) => {
              const streak = computeHabitStreak(habit, todayKey);
              return (
                <div
                  key={habit.id}
                  className={`rounded-[4px] border-2 border-[#18181A] dark:border-[#3A3A44] px-2.5 py-2 flex items-center justify-between gap-2 transition-colors ${
                    streak.completedToday
                      ? 'text-[#18181A] shadow-[2px_2px_0px_#18181A]'
                      : streak.frozenToday
                        ? 'bg-[#DDF5FF] dark:bg-[#172A33] text-[#18181A] dark:text-[#E9FAFF]'
                        : 'bg-[#FAF7F0] dark:bg-[#151519]'
                  }`}
                  style={streak.completedToday ? { backgroundColor: habit.color } : undefined}
                >
                  <button
                    type="button"
                    onPointerDown={spawnTapRipple}
                    onClick={() => onToggleHabitToday(habit.id)}
                    aria-pressed={streak.completedToday}
                    aria-label={`Toggle habit "${habit.title}" for today`}
                    className="relative overflow-hidden rounded-[3px] flex items-center gap-2 min-w-0 flex-1 text-left"
                  >
                    <span
                      className={`w-6 h-6 rounded-[3px] border-2 border-[#18181A] flex items-center justify-center shrink-0 text-xs ${
                        streak.completedToday
                          ? 'bg-[#18181A] text-white'
                          : 'bg-white dark:bg-[#23232B]'
                      }`}
                    >
                      {streak.completedToday ? (
                        <Check className="w-3.5 h-3.5 stroke-[3]" />
                      ) : (
                        <LumenIcon name={habit.icon} className="w-3.5 h-3.5" />
                      )}
                    </span>
                    <span
                      className={`text-xs font-display font-bold truncate ${
                        streak.completedToday ? 'line-through opacity-85' : ''
                      }`}
                    >
                      {habit.title}
                    </span>
                  </button>

                  <div className="flex items-center gap-1 shrink-0">
                    <span
                      title={
                        streak.frozenToday
                          ? 'Rest day active — streak protected'
                          : `Current streak: ${streak.currentStreak} days (Best: ${streak.bestStreak})`
                      }
                      className={`px-1.5 py-0.5 rounded-[3px] text-[10px] font-mono font-extrabold tabular-nums flex items-center gap-0.5 ${
                        streak.completedToday
                          ? 'bg-white/80 text-[#18181A]'
                          : 'bg-white dark:bg-[#25252E] border border-[#18181A]/20'
                      }`}
                    >
                      <Flame className="w-3 h-3 text-[#E65100]" />
                      {streak.currentStreak}d
                    </span>

                    {!streak.completedToday && (
                      <button
                        type="button"
                        onClick={() => onToggleFreezeToday(habit.id)}
                        title={streak.frozenToday ? 'Cancel rest day' : 'Take a guilt-free rest day (keeps streak)'}
                        aria-label={`Toggle rest day for "${habit.title}"`}
                        aria-pressed={streak.frozenToday}
                        className={`w-6 h-6 rounded-[3px] flex items-center justify-center border transition-colors ${
                          streak.frozenToday
                            ? 'border-[#18181A] bg-[#8FE3F9] text-[#18181A]'
                            : 'border-transparent hover:border-[#18181A]/30 opacity-55 hover:opacity-100'
                        }`}
                      >
                        <Snowflake className="w-3 h-3" />
                      </button>
                    )}

                    {managing && (
                      <button
                        type="button"
                        onClick={() => onDeleteHabit(habit.id)}
                        aria-label={`Delete habit "${habit.title}"`}
                        className="w-6 h-6 rounded-[3px] bg-[#FF94C2] text-[#18181A] border border-[#18181A] flex items-center justify-center"
                      >
                        <Trash2 className="w-3 h-3" />
                      </button>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        )
      )}
    </section>
  );
};
