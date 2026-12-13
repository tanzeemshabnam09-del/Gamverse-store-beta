import React, { useState } from 'react';
import { Download, Gamepad2, WifiOff, X } from 'lucide-react';
import { usePWAInstall } from '../hooks/usePWAInstall';
import { useOnlineStatus } from '../hooks/useOnlineStatus';

export const GameverseLogo: React.FC<{ compact?: boolean }> = ({ compact = false }) => (
  <div className="flex items-center gap-2.5 shrink-0">
    <svg
      width="28"
      height="28"
      viewBox="0 0 64 64"
      fill="none"
      aria-hidden="true"
      className="shrink-0"
    >
      <defs>
        <linearGradient id="gvLogoGrad" x1="8" y1="8" x2="56" y2="56" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#A855F7" />
          <stop offset="100%" stopColor="#00D4FF" />
        </linearGradient>
      </defs>
      <rect width="64" height="64" rx="16" fill="#0B0B14" stroke="url(#gvLogoGrad)" strokeWidth="2.5" />
      <path
        d="M32 13L49 22.8V41.2L32 51L15 41.2V22.8L32 13Z"
        stroke="url(#gvLogoGrad)"
        strokeWidth="3.2"
        strokeLinejoin="round"
      />
      <path
        d="M24 27H40C42.8 27 45 29.2 45 32V34.5C45 37.3 42.8 39.5 40 39.5H35.5L32 35.8L28.5 39.5H24C21.2 39.5 19 37.3 19 34.5V32C19 29.2 21.2 27 24 27Z"
        fill="url(#gvLogoGrad)"
      />
      <circle cx="25" cy="33" r="1.7" fill="#05050A" />
      <circle cx="39" cy="33" r="1.7" fill="#05050A" />
    </svg>
    {!compact && (
      <span className="font-display text-base sm:text-lg font-bold tracking-tight text-slate-900 dark:text-white whitespace-nowrap shrink-0">
        GAMEVERSE STORE
      </span>
    )}
  </div>
);

interface GameCoverImageProps {
  src: string;
  alt: string;
  title: string;
  accentColor?: string;
  className?: string;
}

export const GameCoverImage: React.FC<GameCoverImageProps> = ({
  src,
  alt,
  title,
  accentColor = '#A855F7',
  className = 'w-full h-full object-cover',
}) => {
  const [failed, setFailed] = useState(false);

  if (!src || failed) {
    return (
      <div
        className={`flex flex-col items-center justify-center bg-gradient-to-br from-[#0F1020] via-[#0A0A14] to-[#05050A] p-4 text-center ${className}`}
        style={{
          backgroundImage: `radial-gradient(circle at 25% 25%, ${accentColor}30, transparent 55%)`,
        }}
      >
        <Gamepad2 className="w-8 h-8 text-purple-400 mb-2" aria-hidden="true" />
        <span className="font-display text-xs font-semibold text-slate-200 line-clamp-2 max-w-[16ch]">
          {title}
        </span>
      </div>
    );
  }

  return (
    <img
      src={src}
      alt={alt}
      referrerPolicy="no-referrer"
      onError={() => setFailed(true)}
      className={className}
    />
  );
};

export const SplashLoader: React.FC = () => (
  <div className="fixed inset-0 z-50 flex flex-col items-center justify-center bg-[#05050A] text-white px-6">
    <div className="relative flex flex-col items-center">
      <div className="w-16 h-16 rounded-2xl bg-[#0D0D18] border border-purple-500/40 flex items-center justify-center shadow-lg shadow-purple-500/20 mb-5">
        <GameverseLogo compact />
      </div>
      <h1 className="font-display text-2xl font-bold tracking-tight text-white">
        GAMEVERSE STORE
      </h1>
      <p className="mt-1.5 font-mono text-xs tracking-[0.2em] text-cyan-400">
        DISCOVER. DOWNLOAD. PLAY.
      </p>
      <div className="mt-6 w-44 h-1 rounded-full bg-white/10 overflow-hidden">
        <div className="h-full w-1/2 rounded-full bg-gradient-to-r from-purple-500 to-cyan-400 animate-[slide_1s_ease-in-out_infinite]" />
      </div>
    </div>
    <style>{`@keyframes slide { 0% { transform: translateX(-100%); } 100% { transform: translateX(200%); } }`}</style>
  </div>
);

export const PWAInstallButton: React.FC<{ fullWidth?: boolean }> = ({ fullWidth = false }) => {
  const { isInstallable, isInstalled, isIOS, install } = usePWAInstall();
  const [showIOSGuide, setShowIOSGuide] = useState(false);

  if (isInstalled) return null;

  if (isInstallable) {
    return (
      <button
        type="button"
        onClick={install}
        className={`${
          fullWidth ? 'w-full justify-center' : ''
        } inline-flex items-center gap-2 rounded-xl bg-gradient-to-r from-purple-600 to-cyan-500 px-3.5 py-2 min-h-[44px] text-xs font-semibold text-white shadow-sm hover:opacity-95 active:scale-[0.98] transition whitespace-nowrap shrink-0`}
      >
        <Download className="w-4 h-4" />
        Install App
      </button>
    );
  }

  if (isIOS) {
    return (
      <>
        <button
          type="button"
          onClick={() => setShowIOSGuide(true)}
          className={`${
            fullWidth ? 'w-full justify-center' : ''
          } inline-flex items-center gap-2 rounded-xl border border-white/15 bg-white/5 px-3.5 py-2 min-h-[44px] text-xs font-medium text-slate-200 hover:bg-white/10 transition whitespace-nowrap shrink-0`}
        >
          <Download className="w-4 h-4 text-cyan-400" />
          Install on iOS
        </button>

        {showIOSGuide && (
          <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 backdrop-blur-sm p-4">
            <div className="w-full max-w-sm rounded-2xl bg-[#0E0E18] border border-white/15 p-6 shadow-2xl text-slate-100">
              <div className="flex items-center justify-between">
                <h3 className="font-display text-lg font-semibold">Install GAMEVERSE STORE</h3>
                <button
                  type="button"
                  onClick={() => setShowIOSGuide(false)}
                  aria-label="Close install guide"
                  className="min-h-[44px] min-w-[44px] flex items-center justify-center rounded-xl text-slate-400 hover:text-white"
                >
                  <X className="w-5 h-5" />
                </button>
              </div>
              <p className="mt-2 text-sm text-slate-300 leading-relaxed">
                1. Tap the <strong>Share</strong> icon in Safari&apos;s toolbar.
                <br />
                2. Scroll down and select <strong>Add to Home Screen</strong>.
                <br />
                3. Launch directly from your home screen in standalone app mode.
              </p>
              <button
                type="button"
                onClick={() => setShowIOSGuide(false)}
                className="mt-5 w-full min-h-[44px] rounded-xl bg-purple-600 text-sm font-semibold text-white hover:bg-purple-500 transition"
              >
                Got it
              </button>
            </div>
          </div>
        )}
      </>
    );
  }

  return null;
};

export const OfflineIndicator: React.FC = () => {
  const isOnline = useOnlineStatus();
  if (isOnline) return null;

  return (
    <div className="fixed bottom-20 lg:bottom-5 left-4 z-40 flex items-center gap-2 rounded-xl bg-amber-500/95 px-3.5 py-2 text-xs font-semibold text-slate-950 shadow-lg backdrop-blur-md">
      <WifiOff className="w-4 h-4 shrink-0" />
      <span>Offline Mode — Showing cached catalog</span>
    </div>
  );
};
