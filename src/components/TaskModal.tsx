import React, { useEffect, useMemo, useState } from 'react';
import { AlertTriangle, Bell, Plus, X } from 'lucide-react';
import type { PlannerTask, RepeatRule } from '../types';
import {
  computeDurationBetween,
  findTaskTimeConflicts,
  formatTime12h,
  minutesToTime24,
  timeToMinutes,
} from '../utils/plannerLogic';
import { LumenIcon, TASK_ICON_OPTIONS } from './LumenIcon';

interface TaskModalProps {
  isOpen: boolean;
  defaultDate: string;
  existingTasks: PlannerTask[];
  customCategories: string[];
  onAddCustomCategory: (cat: string) => void;
  onClose: () => void;
  onSave: (task: Omit<PlannerTask, 'id' | 'completed' | 'order'>) => void;
}

const DEFAULT_CATEGORIES = [
  'Health', 'Learn', 'Personal', 'Finance',
  'Fitness', 'Family', 'Social', 'Hobby',
  'Travel', 'Shopping', 'Home', 'Food',
  'Chill', 'Sleep', 'Read', 'Music', 'Game',
  'Code', 'Write', 'Meditate', 'Clean',
  'Growth', 'Project',
];

const REPEAT_OPTIONS: RepeatRule[] = ['None', 'Daily', 'Weekly', 'Monthly', 'Custom'];

export const TaskModal: React.FC<TaskModalProps> = ({
  isOpen,
  defaultDate,
  existingTasks,
  customCategories,
  onAddCustomCategory,
  onClose,
  onSave,
}) => {
  const [title, setTitle] = useState('');
  const [icon, setIcon] = useState<string>('star');
  const [showIconPicker, setShowIconPicker] = useState(false);
  const [notes, setNotes] = useState('');
  const [date, setDate] = useState(defaultDate);
  const [startTime, setStartTime] = useState('09:00');
  const [endTime, setEndTime] = useState('10:00');
  const [category, setCategory] = useState('Personal');
  const [addingCat, setAddingCat] = useState(false);
  const [newCatInput, setNewCatInput] = useState('');
  const [repeat, setRepeat] = useState<RepeatRule>('None');
  const [alarmEnabled, setAlarmEnabled] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    if (isOpen) {
      setDate(defaultDate);
      setError('');
      setAddingCat(false);
      setShowIconPicker(false);
    }
  }, [isOpen, defaultDate]);

  const conflicts = useMemo(
    () => findTaskTimeConflicts(existingTasks, date, startTime, endTime),
    [existingTasks, date, startTime, endTime]
  );

  if (!isOpen) return null;

  const allCategories = [...DEFAULT_CATEGORIES, ...customCategories];

  const handleStartChange = (val: string) => {
    setStartTime(val);
    const startMins = timeToMinutes(val);
    const endMins = timeToMinutes(endTime);
    if (endMins <= startMins) {
      setEndTime(minutesToTime24(startMins + 60));
    }
  };

  const handleAddCategory = () => {
    const trimmed = newCatInput.trim();
    if (!trimmed) return;
    if (!allCategories.includes(trimmed)) {
      onAddCustomCategory(trimmed);
    }
    setCategory(trimmed);
    setNewCatInput('');
    setAddingCat(false);
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = title.trim();
    if (!trimmed) {
      setError('Please enter what needs doing.');
      return;
    }

    const durationMinutes = computeDurationBetween(startTime, endTime);

    onSave({
      title: trimmed,
      icon,
      notes: notes.trim() || undefined,
      date,
      startTime,
      endTime,
      durationMinutes,
      category,
      repeat,
      alarmEnabled,
    });

    setTitle('');
    setNotes('');
    setError('');
    onClose();
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-black/55 backdrop-blur-[2px] p-0 sm:p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="add-task-title"
    >
      <div className="neo-card animate-sheet-pop w-full sm:max-w-lg rounded-t-[8px] sm:rounded-[4px] bg-[#FAF7F0] dark:bg-[#1E1E24] p-5 sm:p-6 max-h-[92vh] overflow-y-auto">
        <div className="w-10 h-1 bg-[#18181A]/25 dark:bg-white/25 mx-auto mb-3 sm:hidden" />

        <div className="flex items-center justify-between gap-4 pb-3">
          <h2 id="add-task-title" className="text-xl font-display font-extrabold">
            New task
          </h2>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close new task modal"
            className="neo-btn w-10 h-10 rounded-[4px] bg-white dark:bg-[#2A2A32] flex items-center justify-center text-[#18181A] dark:text-[#FAF7F0]"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="mt-2 space-y-4">
          {/* Icon + Title */}
          <div>
            <div className="flex items-center gap-2.5">
              <button
                type="button"
                onClick={() => setShowIconPicker((v) => !v)}
                aria-label="Choose task icon"
                className="neo-btn w-12 h-12 rounded-xl bg-white dark:bg-[#25252D] flex items-center justify-center shrink-0"
              >
                <LumenIcon name={icon} className="w-5 h-5" />
              </button>
              <input
                id="task-title-input"
                aria-label="Task title"
                type="text"
                value={title}
                onChange={(e) => {
                  setTitle(e.target.value);
                  if (error) setError('');
                }}
                placeholder="What needs doing?"
                className="neo-input flex-1 h-12 rounded-xl bg-white dark:bg-[#141418] px-3.5 text-sm font-medium text-[#18181A] dark:text-[#FAF7F0] placeholder:text-[#18181A]/45 dark:placeholder:text-white/40"
                autoFocus
              />
            </div>

            {showIconPicker && (
              <div className="mt-2.5 p-2.5 rounded-xl border-2 border-[#18181A] dark:border-white/20 bg-white dark:bg-[#25252D] flex flex-wrap gap-1.5">
                {TASK_ICON_OPTIONS.map((opt) => (
                  <button
                    key={opt.id}
                    type="button"
                    onClick={() => {
                      setIcon(opt.id);
                      setShowIconPicker(false);
                    }}
                    aria-label={`Select ${opt.label} icon`}
                    title={opt.label}
                    className={`w-9 h-9 rounded-lg flex items-center justify-center border-2 ${
                      icon === opt.id
                        ? 'border-[#18181A] bg-[#FCE166] text-[#18181A]'
                        : 'border-transparent hover:bg-[#FAF7F0] dark:hover:bg-[#30303B]'
                    }`}
                  >
                    <LumenIcon name={opt.id} className="w-4 h-4" />
                  </button>
                ))}
              </div>
            )}

            {error && (
              <p role="alert" className="mt-1.5 text-xs font-semibold text-[#C81E4B] dark:text-[#FF85A2]">
                {error}
              </p>
            )}
          </div>

          {/* Notes */}
          <div>
            <textarea
              id="task-notes-input"
              aria-label="Task notes"
              rows={2}
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              placeholder="Add notes..."
              className="neo-input w-full rounded-xl bg-white dark:bg-[#141418] px-3.5 py-2.5 text-sm resize-none"
            />
          </div>

          {/* Date */}
          <div>
            <label htmlFor="task-date-input" className="block text-[11px] font-mono tracking-[0.12em] font-bold opacity-70 mb-1.5">
              DATE
            </label>
            <input
              id="task-date-input"
              type="date"
              value={date}
              onChange={(e) => setDate(e.target.value)}
              className="neo-input w-full rounded-xl bg-white dark:bg-[#141418] px-3.5 py-2.5 text-sm font-mono tabular-nums"
            />
          </div>

          {/* Time Start -> End */}
          <div>
            <span className="block text-[11px] font-mono tracking-[0.12em] font-bold opacity-70 mb-1.5">
              TIME
            </span>
            <div className="grid grid-cols-[1fr_auto_1fr] items-center gap-2">
              <div className="rounded-xl border-2 border-[#18181A] dark:border-white/25 bg-white dark:bg-[#141418] p-2">
                <label htmlFor="task-start-input" className="block text-[10px] font-mono opacity-60 mb-0.5">
                  START
                </label>
                <input
                  id="task-start-input"
                  type="time"
                  value={startTime}
                  onChange={(e) => handleStartChange(e.target.value)}
                  className="w-full bg-transparent text-sm font-mono font-bold tabular-nums focus:outline-none"
                />
              </div>
              <span className="font-mono font-bold opacity-60">&rarr;</span>
              <div className="rounded-xl border-2 border-[#18181A] dark:border-white/25 bg-white dark:bg-[#141418] p-2">
                <label htmlFor="task-end-input" className="block text-[10px] font-mono opacity-60 mb-0.5">
                  END
                </label>
                <input
                  id="task-end-input"
                  type="time"
                  value={endTime}
                  onChange={(e) => setEndTime(e.target.value)}
                  className="w-full bg-transparent text-sm font-mono font-bold tabular-nums focus:outline-none"
                />
              </div>
            </div>

            {conflicts.length > 0 && (
              <div
                role="alert"
                data-testid="task-conflict-warning"
                className="mt-2.5 rounded-[4px] border-2 border-[#18181A] bg-[#FCE166] text-[#18181A] px-3 py-2 flex items-start gap-2 text-xs"
              >
                <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5" />
                <div className="min-w-0">
                  <p className="font-display font-extrabold">
                    Overlaps with {conflicts.length === 1 ? 'an existing block' : `${conflicts.length} blocks`}
                  </p>
                  <p className="font-mono text-[11px] opacity-85 truncate">
                    {conflicts
                      .slice(0, 2)
                      .map((c) => `${c.title} (${formatTime12h(c.startTime)}–${formatTime12h(c.endTime)})`)
                      .join(', ')}
                  </p>
                </div>
              </div>
            )}
          </div>

          {/* Categories Grid */}
          <div>
            <span className="block text-[11px] font-mono tracking-[0.12em] font-bold opacity-70 mb-1.5">
              CATEGORY
            </span>
            <div className="flex flex-wrap gap-2">
              {allCategories.map((cat) => (
                <button
                  key={cat}
                  type="button"
                  onClick={() => setCategory(cat)}
                  className={`px-3 py-1.5 rounded-lg text-xs font-semibold border-2 border-[#18181A] transition-all whitespace-nowrap shrink-0 ${
                    category === cat
                      ? 'bg-[#80EFE6] text-[#18181A] shadow-[2px_2px_0px_#18181A]'
                      : 'bg-white dark:bg-[#25252D] text-[#18181A] dark:text-[#FAF7F0] hover:bg-[#FAF7F0] dark:hover:bg-[#30303B]'
                  }`}
                >
                  {cat}
                </button>
              ))}
              {!addingCat ? (
                <button
                  type="button"
                  onClick={() => setAddingCat(true)}
                  className="px-3 py-1.5 rounded-lg text-xs font-bold border-2 border-[#18181A] bg-white dark:bg-[#25252D] text-[#0E8F85] dark:text-[#80EFE6] flex items-center gap-1 whitespace-nowrap shrink-0"
                >
                  <Plus className="w-3.5 h-3.5" />
                  New
                </button>
              ) : (
                <div className="flex items-center gap-1.5">
                  <input
                    type="text"
                    value={newCatInput}
                    onChange={(e) => setNewCatInput(e.target.value)}
                    onKeyDown={(e) => {
                      if (e.key === 'Enter') {
                        e.preventDefault();
                        handleAddCategory();
                      }
                    }}
                    placeholder="Category name"
                    className="neo-input h-8 w-32 rounded-lg bg-white dark:bg-[#141418] px-2 text-xs"
                    autoFocus
                  />
                  <button
                    type="button"
                    onClick={handleAddCategory}
                    className="h-8 px-2.5 rounded-lg border-2 border-[#18181A] bg-[#B9F27C] text-[#18181A] text-xs font-bold"
                  >
                    Add
                  </button>
                </div>
              )}
            </div>
          </div>

          {/* Repeat */}
          <div>
            <span className="block text-[11px] font-mono tracking-[0.12em] font-bold opacity-70 mb-1.5">
              REPEAT
            </span>
            <div className="flex flex-wrap gap-2">
              {REPEAT_OPTIONS.map((opt) => (
                <button
                  key={opt}
                  type="button"
                  onClick={() => setRepeat(opt)}
                  className={`px-3 py-1.5 rounded-lg text-xs font-semibold border-2 border-[#18181A] transition-all whitespace-nowrap shrink-0 ${
                    repeat === opt
                      ? 'bg-[#80EFE6] text-[#18181A] shadow-[2px_2px_0px_#18181A]'
                      : 'bg-white dark:bg-[#25252D] text-[#18181A] dark:text-[#FAF7F0]'
                  }`}
                >
                  {opt}
                </button>
              ))}
            </div>
          </div>

          {/* Alarm toggle */}
          <div className="rounded-xl border-2 border-[#18181A] dark:border-white/20 bg-white dark:bg-[#25252D] px-3.5 py-3 flex items-center justify-between gap-3">
            <div className="flex items-center gap-2.5">
              <Bell className="w-4 h-4 text-[#0E8F85] dark:text-[#80EFE6]" />
              <span className="text-sm font-medium">Alarm at start time</span>
            </div>
            <button
              type="button"
              role="switch"
              aria-checked={alarmEnabled}
              aria-label="Toggle alarm at start time"
              onClick={() => setAlarmEnabled((v) => !v)}
              className={`w-12 h-7 rounded-lg border-2 border-[#18181A] p-0.5 transition-colors flex items-center ${
                alarmEnabled ? 'bg-[#80EFE6] justify-end' : 'bg-[#E7E4DC] dark:bg-[#17171A] justify-start'
              }`}
            >
              <span className="w-5 h-5 rounded-md bg-white border-2 border-[#18181A]" />
            </button>
          </div>

          <button
            type="submit"
            className="neo-btn w-full rounded-xl bg-[#80EFE6] text-[#18181A] py-3 text-sm font-display font-extrabold"
          >
            Add task
          </button>
        </form>
      </div>
    </div>
  );
};
