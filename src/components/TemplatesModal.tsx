import React, { useState } from 'react';
import { Layers, Plus, Trash2, X } from 'lucide-react';
import type { DayTemplate, PlannerTask } from '../types';
import { formatDuration, formatTime12h } from '../utils/plannerLogic';
import { spawnTapRipple } from '../utils/tapRipple';
import { LumenIcon, TEMPLATE_ICON_OPTIONS } from './LumenIcon';

interface TemplatesModalProps {
  isOpen: boolean;
  targetDateKey: string;
  targetDayTasks: PlannerTask[];
  templates: DayTemplate[];
  onApplyTemplate: (template: DayTemplate, dateKey: string) => void;
  onSaveDayAsTemplate: (name: string, icon: string, color: string, tasks: PlannerTask[]) => void;
  onDeleteTemplate: (templateId: string) => void;
  onClose: () => void;
}

const TEMPLATE_COLORS = ['#80EFE6', '#B9F27C', '#FCE166', '#FF94C2', '#B4A4FF'];

export const TemplatesModal: React.FC<TemplatesModalProps> = ({
  isOpen,
  targetDateKey,
  targetDayTasks,
  templates,
  onApplyTemplate,
  onSaveDayAsTemplate,
  onDeleteTemplate,
  onClose,
}) => {
  const [savingNew, setSavingNew] = useState(false);
  const [name, setName] = useState('');
  const [icon, setIcon] = useState<string>('zap');
  const [color, setColor] = useState(TEMPLATE_COLORS[0]);

  if (!isOpen) return null;

  const formattedDate = (() => {
    const [y, m, d] = targetDateKey.split('-').map(Number);
    if (!y || !m || !d) return targetDateKey;
    return new Date(y, m - 1, d).toLocaleDateString('en-US', {
      weekday: 'short',
      month: 'short',
      day: 'numeric',
    });
  })();

  const handleSaveCurrent = (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = name.trim();
    if (!trimmed || targetDayTasks.length === 0) return;
    onSaveDayAsTemplate(trimmed, icon, color, targetDayTasks);
    setName('');
    setSavingNew(false);
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-black/55 backdrop-blur-[2px] p-0 sm:p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="templates-modal-title"
      onClick={onClose}
    >
      <div
        className="neo-card animate-sheet-pop w-full sm:max-w-lg rounded-t-[8px] sm:rounded-[4px] bg-[#FAF7F0] dark:bg-[#1B1B20] p-5 sm:p-6 max-h-[90vh] overflow-y-auto space-y-4"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between gap-3 pb-2 border-b-2 border-[#18181A]/15 dark:border-white/15">
          <div>
            <p className="text-[10px] font-mono tracking-[0.14em] font-bold opacity-65">
              DAY TEMPLATES · {formattedDate.toUpperCase()}
            </p>
            <h2 id="templates-modal-title" className="text-xl font-display font-extrabold">
              Load a schedule routine
            </h2>
          </div>
          <button
            type="button"
            onPointerDown={spawnTapRipple}
            onClick={onClose}
            aria-label="Close templates dialog"
            className="neo-btn w-9 h-9 rounded-[4px] bg-white dark:bg-[#2A2A32] flex items-center justify-center"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Save current day as template */}
        {targetDayTasks.length > 0 && (
          <div className="rounded-[4px] border-2 border-dashed border-[#18181A]/40 dark:border-white/25 bg-white/80 dark:bg-[#22222A] p-3.5">
            {!savingNew ? (
              <div className="flex items-center justify-between gap-3">
                <div>
                  <p className="text-xs font-display font-extrabold">Save {formattedDate} as a template</p>
                  <p className="text-[11px] font-mono opacity-65">
                    Captures all {targetDayTasks.length} scheduled blocks for reuse
                  </p>
                </div>
                <button
                  type="button"
                  onPointerDown={spawnTapRipple}
                  onClick={() => setSavingNew(true)}
                  className="neo-btn rounded-[4px] bg-[#FCE166] text-[#18181A] px-3 py-1.5 text-xs font-display font-bold flex items-center gap-1 whitespace-nowrap"
                >
                  <Plus className="w-3.5 h-3.5" />
                  Save day
                </button>
              </div>
            ) : (
              <form onSubmit={handleSaveCurrent} className="space-y-2.5">
                <div className="flex items-center gap-2">
                  <input
                    type="text"
                    value={name}
                    onChange={(e) => setName(e.target.value)}
                    placeholder="Template name (e.g. Exam Prep Day)"
                    aria-label="New template name"
                    className="neo-input flex-1 rounded-[4px] bg-white dark:bg-[#141418] px-3 py-1.5 text-xs"
                    autoFocus
                  />
                  <button
                    type="submit"
                    onPointerDown={spawnTapRipple}
                    className="neo-btn rounded-[4px] bg-[#B9F27C] text-[#18181A] px-3 py-1.5 text-xs font-bold"
                  >
                    Save
                  </button>
                  <button
                    type="button"
                    onClick={() => setSavingNew(false)}
                    className="px-2 py-1.5 text-xs font-bold opacity-65"
                  >
                    Cancel
                  </button>
                </div>
                <div className="flex items-center justify-between gap-2 flex-wrap">
                  <div className="flex items-center gap-1">
                    {TEMPLATE_ICON_OPTIONS.map((opt) => (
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
                    {TEMPLATE_COLORS.map((hex) => (
                      <button
                        key={hex}
                        type="button"
                        onClick={() => setColor(hex)}
                        aria-label={`Template color ${hex}`}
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
          </div>
        )}

        {/* Saved Templates List */}
        {templates.length === 0 ? (
          <div className="py-8 text-center">
            <Layers className="w-8 h-8 mx-auto opacity-45" />
            <p className="mt-2 text-sm font-semibold">No day templates saved yet.</p>
          </div>
        ) : (
          <div className="space-y-3" data-testid="templates-list">
            {templates.map((tpl) => {
              const totalMins = tpl.blocks.reduce((sum, b) => sum + b.durationMinutes, 0);
              return (
                <article
                  key={tpl.id}
                  className="neo-card-sm rounded-[4px] bg-white dark:bg-[#22222A] p-4 space-y-3"
                >
                  <div className="flex items-start justify-between gap-3">
                    <div className="flex items-center gap-2.5 min-w-0">
                      <span
                        className="w-10 h-10 rounded-[4px] border-2 border-[#18181A] flex items-center justify-center text-[#18181A] shrink-0"
                        style={{ backgroundColor: tpl.color }}
                      >
                        <LumenIcon name={tpl.icon} className="w-5 h-5" />
                      </span>
                      <div className="min-w-0">
                        <h3 className="text-sm font-display font-extrabold truncate">{tpl.name}</h3>
                        <p className="text-[11px] font-mono opacity-65 tabular-nums">
                          {tpl.blocks.length} blocks · {formatDuration(totalMins)}
                        </p>
                      </div>
                    </div>

                    <div className="flex items-center gap-1.5 shrink-0">
                      <button
                        type="button"
                        onPointerDown={spawnTapRipple}
                        onClick={() => {
                          onApplyTemplate(tpl, targetDateKey);
                          onClose();
                        }}
                        className="neo-btn rounded-[4px] bg-[#B9F27C] text-[#18181A] px-3 py-1.5 text-xs font-display font-extrabold whitespace-nowrap"
                      >
                        Apply
                      </button>
                      <button
                        type="button"
                        onClick={() => onDeleteTemplate(tpl.id)}
                        aria-label={`Delete template "${tpl.name}"`}
                        className="w-8 h-8 rounded-[4px] hover:bg-[#FF94C2] hover:text-[#18181A] flex items-center justify-center"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </div>

                  <ul className="space-y-1 pl-1">
                    {tpl.blocks.slice(0, 4).map((b, i) => (
                      <li
                        key={`${tpl.id}-b-${i}`}
                        className="text-xs flex items-center justify-between gap-2 opacity-80"
                      >
                        <span className="flex items-center gap-1.5 truncate">
                          <LumenIcon name={b.icon} className="w-3.5 h-3.5 shrink-0 opacity-75" />
                          <span className="truncate">{b.title}</span>
                        </span>
                        <span className="font-mono text-[11px] opacity-70 tabular-nums shrink-0">
                          {formatTime12h(b.startTime)}
                        </span>
                      </li>
                    ))}
                    {tpl.blocks.length > 4 && (
                      <li className="text-[11px] font-mono opacity-55">
                        +{tpl.blocks.length - 4} more blocks
                      </li>
                    )}
                  </ul>
                </article>
              );
            })}
          </div>
        )}
      </div>
    </div>
  );
};
