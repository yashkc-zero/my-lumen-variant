import React, { useEffect } from 'react';
import { AlertTriangle, X } from 'lucide-react';
import { spawnTapRipple } from '../utils/tapRipple';

export interface ConfirmDialogState {
  title: string;
  message: string;
  confirmLabel?: string;
  tone?: 'danger' | 'accent';
  onConfirm: () => void;
}

interface ConfirmDialogProps {
  dialog: ConfirmDialogState | null;
  onClose: () => void;
}

export const ConfirmDialog: React.FC<ConfirmDialogProps> = ({ dialog, onClose }) => {
  useEffect(() => {
    if (!dialog) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [dialog, onClose]);

  if (!dialog) return null;

  const isDanger = (dialog.tone ?? 'danger') === 'danger';

  return (
    <div
      className="fixed inset-0 z-[70] flex items-center justify-center bg-black/55 backdrop-blur-[1px] p-4"
      role="alertdialog"
      aria-modal="true"
      aria-labelledby="confirm-dialog-title"
      aria-describedby="confirm-dialog-desc"
      onClick={onClose}
    >
      <div
        className="animate-sheet-pop neo-card w-full max-w-md rounded-[4px] bg-[#FAF7F0] dark:bg-[#1B1B20] p-5 sm:p-6 space-y-4"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-start justify-between gap-3">
          <div className="flex items-center gap-3 min-w-0">
            <span
              className={`w-10 h-10 rounded-[4px] border-2 border-[#18181A] flex items-center justify-center shrink-0 text-[#18181A] ${
                isDanger ? 'bg-[#FF94C2]' : 'bg-[#FCE166]'
              }`}
            >
              <AlertTriangle className="w-5 h-5" />
            </span>
            <h2
              id="confirm-dialog-title"
              className="text-lg font-display font-extrabold leading-snug"
            >
              {dialog.title}
            </h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Cancel confirmation"
            className="w-8 h-8 rounded-[4px] hover:bg-black/10 dark:hover:bg-white/10 flex items-center justify-center shrink-0"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <p
          id="confirm-dialog-desc"
          className="text-sm text-[#18181A]/80 dark:text-[#FAF7F0]/80 leading-relaxed"
        >
          {dialog.message}
        </p>

        <div className="flex items-center justify-end gap-2.5 pt-2">
          <button
            type="button"
            onClick={onClose}
            className="neo-btn rounded-[4px] bg-white dark:bg-[#2A2A33] text-[#18181A] dark:text-[#FAF7F0] px-4 py-2 text-xs font-display font-bold"
          >
            Cancel
          </button>
          <button
            type="button"
            onPointerDown={spawnTapRipple}
            onClick={() => {
              const fn = dialog.onConfirm;
              onClose();
              fn();
            }}
            data-testid="confirm-dialog-accept"
            className={`neo-btn rounded-[4px] text-[#18181A] px-4 py-2 text-xs font-display font-extrabold ${
              isDanger ? 'bg-[#FF94C2]' : 'bg-[#B9F27C]'
            }`}
          >
            {dialog.confirmLabel ?? 'Delete'}
          </button>
        </div>
      </div>
    </div>
  );
};
