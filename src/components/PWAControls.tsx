import React, { useState } from 'react';
import { Download, Smartphone, WifiOff, X } from 'lucide-react';
import { usePWAInstall } from '../hooks/usePWAInstall';
import { useOnlineStatus } from '../hooks/useOnlineStatus';

interface PWAInstallButtonProps {
  compact?: boolean;
}

export const PWAInstallButton: React.FC<PWAInstallButtonProps> = ({ compact = false }) => {
  const { isInstallable, isInstalled, isIOS, install } = usePWAInstall();
  const [showGuide, setShowGuide] = useState(false);

  if (isInstalled) return null;

  const handleClick = async () => {
    if (isInstallable) {
      await install();
    } else {
      setShowGuide(true);
    }
  };

  return (
    <>
      <button
        type="button"
        onClick={handleClick}
        className={`neo-btn rounded-[4px] bg-[#FCE166] text-[#18181A] font-display font-bold flex items-center gap-2 whitespace-nowrap shrink-0 ${
          compact ? 'px-3 py-2 text-xs min-h-[40px]' : 'px-4 py-2.5 text-sm min-h-[44px]'
        }`}
      >
        {isIOS ? <Smartphone className="w-4 h-4" /> : <Download className="w-4 h-4" />}
        <span>{isIOS ? 'Install on iOS' : 'Install App'}</span>
      </button>

      {showGuide && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/55 backdrop-blur-[2px] p-4"
          role="dialog"
          aria-modal="true"
          aria-labelledby="pwa-install-title"
        >
          <div className="neo-card w-full max-w-sm rounded-[4px] bg-[#FAF7F0] dark:bg-[#1E1E24] p-5 text-[#18181A] dark:text-[#FAF7F0]">
            <div className="flex items-center justify-between gap-3">
              <h3 id="pwa-install-title" className="text-lg font-display font-extrabold">
                Install Lumen on your device
              </h3>
              <button
                type="button"
                onClick={() => setShowGuide(false)}
                aria-label="Close install instructions"
                className="neo-btn w-9 h-9 rounded-lg bg-white dark:bg-[#2A2A32] flex items-center justify-center"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <div className="mt-3 space-y-2.5 text-sm leading-relaxed opacity-90">
              {isIOS ? (
                <>
                  <p>1. Tap the <strong>Share</strong> icon in Safari&apos;s toolbar.</p>
                  <p>2. Scroll down and tap <strong>Add to Home Screen</strong>.</p>
                  <p>3. Tap <strong>Add</strong> to launch Lumen full-screen offline.</p>
                </>
              ) : (
                <>
                  <p>1. Open your browser menu (<strong>⋮</strong> on Android Chrome or install icon in the desktop address bar).</p>
                  <p>2. Select <strong>Install app</strong> or <strong>Add to Home screen</strong>.</p>
                  <p>3. Lumen runs full-screen and saves all data locally on your device.</p>
                </>
              )}
            </div>
            <button
              type="button"
              onClick={() => setShowGuide(false)}
              className="neo-btn mt-5 w-full rounded-[4px] bg-[#B9F27C] text-[#18181A] py-2.5 text-sm font-display font-bold"
            >
              Got it
            </button>
          </div>
        </div>
      )}
    </>
  );
};

export const OfflineIndicator: React.FC = () => {
  const isOnline = useOnlineStatus();
  if (isOnline) return null;

  return (
    <div
      role="status"
      className="fixed bottom-20 md:bottom-5 left-4 z-50 neo-card-sm rounded-[4px] bg-[#FCE166] text-[#18181A] px-3.5 py-2 flex items-center gap-2 text-xs font-bold"
    >
      <WifiOff className="w-4 h-4 shrink-0" />
      <span>Offline mode — local data active</span>
    </div>
  );
};
