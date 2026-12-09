import React, { useEffect, useState } from 'react';
import { Check, Download, Moon, Share2, Sun, X } from 'lucide-react';
import {
  renderPostcardDataUrl,
  type PostcardPayload,
  type PostcardTheme,
} from '../utils/postcardCanvas';
import { spawnTapRipple } from '../utils/tapRipple';

interface PostcardModalProps {
  payload: PostcardPayload | null;
  defaultTheme: PostcardTheme;
  onClose: () => void;
}

export const PostcardModal: React.FC<PostcardModalProps> = ({
  payload,
  defaultTheme,
  onClose,
}) => {
  const [cardTheme, setCardTheme] = useState<PostcardTheme>(defaultTheme);
  const [dataUrl, setDataUrl] = useState<string>('');
  const [statusMsg, setStatusMsg] = useState<string | null>(null);

  useEffect(() => {
    setCardTheme(defaultTheme);
  }, [defaultTheme, payload]);

  useEffect(() => {
    if (!payload) {
      setDataUrl('');
      return;
    }
    setDataUrl(renderPostcardDataUrl(payload, cardTheme));
  }, [payload, cardTheme]);

  useEffect(() => {
    if (!payload) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [payload, onClose]);

  if (!payload) return null;

  const fileName =
    payload.kind === 'dream'
      ? `lumen-dream-${payload.dream.title.toLowerCase().replace(/[^a-z0-9]+/g, '-').slice(0, 32)}.png`
      : `lumen-week-${payload.weekEndKey}.png`;

  const handleDownload = () => {
    if (!dataUrl) return;
    const link = document.createElement('a');
    link.href = dataUrl;
    link.download = fileName;
    document.body.appendChild(link);
    link.click();
    link.remove();
    setStatusMsg('PNG downloaded!');
    window.setTimeout(() => setStatusMsg(null), 2200);
  };

  const handleShare = async () => {
    if (!dataUrl) return;
    try {
      const res = await fetch(dataUrl);
      const blob = await res.blob();
      const file = new File([blob], fileName, { type: 'image/png' });
      if (navigator.share && navigator.canShare?.({ files: [file] })) {
        await navigator.share({
          title: payload.kind === 'dream' ? payload.dream.title : `${payload.userName}'s Weekly Reset`,
          files: [file],
        });
        setStatusMsg('Shared!');
        window.setTimeout(() => setStatusMsg(null), 2200);
        return;
      }
    } catch {
      // Fallback to download below
    }
    handleDownload();
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-black/60 backdrop-blur-[2px] p-0 sm:p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="postcard-modal-title"
      onClick={onClose}
    >
      <div
        className="neo-card animate-sheet-pop w-full sm:max-w-md rounded-t-[8px] sm:rounded-[4px] bg-[#FAF7F0] dark:bg-[#1B1B20] p-5 space-y-4 max-h-[94vh] overflow-y-auto"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between gap-3">
          <div>
            <p className="text-[10px] font-mono tracking-[0.14em] font-bold opacity-65">
              SHAREABLE POSTCARD · 1080×1350 PNG
            </p>
            <h2 id="postcard-modal-title" className="text-lg font-display font-extrabold">
              {payload.kind === 'dream' ? 'Dream Postcard' : 'Weekly Reset Card'}
            </h2>
          </div>
          <button
            type="button"
            onPointerDown={spawnTapRipple}
            onClick={onClose}
            aria-label="Close postcard preview"
            className="neo-btn w-9 h-9 rounded-[4px] bg-white dark:bg-[#2A2A32] flex items-center justify-center"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Theme Switch */}
        <div className="flex items-center justify-between gap-2">
          <span className="text-xs font-mono font-bold opacity-70">CARD STYLE</span>
          <div className="flex items-center gap-1.5">
            <button
              type="button"
              onPointerDown={spawnTapRipple}
              onClick={() => setCardTheme('light')}
              className={`px-3 py-1.5 rounded-[4px] border-2 border-[#18181A] text-xs font-bold flex items-center gap-1.5 ${
                cardTheme === 'light'
                  ? 'bg-[#FCE166] text-[#18181A] shadow-[2px_2px_0px_#18181A]'
                  : 'bg-white dark:bg-[#26262F]'
              }`}
            >
              <Sun className="w-3.5 h-3.5" />
              Light
            </button>
            <button
              type="button"
              onPointerDown={spawnTapRipple}
              onClick={() => setCardTheme('dark')}
              className={`px-3 py-1.5 rounded-[4px] border-2 border-[#18181A] text-xs font-bold flex items-center gap-1.5 ${
                cardTheme === 'dark'
                  ? 'bg-[#B4A4FF] text-[#18181A] shadow-[2px_2px_0px_#18181A]'
                  : 'bg-white dark:bg-[#26262F]'
              }`}
            >
              <Moon className="w-3.5 h-3.5" />
              Dark
            </button>
          </div>
        </div>

        {/* Live Canvas PNG Preview */}
        <div className="rounded-[4px] border-2 border-[#18181A] dark:border-white/20 bg-white dark:bg-[#121216] p-2 flex justify-center">
          {dataUrl ? (
            <img
              src={dataUrl}
              alt="Rendered postcard preview"
              className="w-full max-h-[420px] object-contain rounded-[2px]"
            />
          ) : (
            <div className="h-72 flex items-center justify-center text-xs font-mono opacity-60">
              Rendering postcard...
            </div>
          )}
        </div>

        {statusMsg && (
          <p role="status" className="text-center text-xs font-mono font-bold text-[#1F7A3E] dark:text-[#B9F27C] flex items-center justify-center gap-1.5">
            <Check className="w-3.5 h-3.5" />
            {statusMsg}
          </p>
        )}

        <div className="grid grid-cols-2 gap-3">
          <button
            type="button"
            onPointerDown={spawnTapRipple}
            onClick={handleDownload}
            className="neo-btn rounded-[4px] bg-[#B9F27C] text-[#18181A] py-2.5 text-xs font-display font-extrabold flex items-center justify-center gap-1.5"
          >
            <Download className="w-4 h-4" />
            Download PNG
          </button>
          <button
            type="button"
            onPointerDown={spawnTapRipple}
            onClick={handleShare}
            className="neo-btn rounded-[4px] bg-[#80EFE6] text-[#18181A] py-2.5 text-xs font-display font-extrabold flex items-center justify-center gap-1.5"
          >
            <Share2 className="w-4 h-4" />
            Share Card
          </button>
        </div>
      </div>
    </div>
  );
};
