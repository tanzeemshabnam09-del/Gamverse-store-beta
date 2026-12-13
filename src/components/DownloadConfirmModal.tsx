import React, { useState } from 'react';
import { ExternalLink, ShieldCheck, X } from 'lucide-react';
import type { GameItem } from '../types/gameverse';
import { api } from '../lib/api';

interface DownloadConfirmModalProps {
  game: GameItem;
  onClose: () => void;
  onRecordedClick?: (gameId: string, newCount: number) => void;
}

export const DownloadConfirmModal: React.FC<DownloadConfirmModalProps> = ({
  game,
  onClose,
  onRecordedClick,
}) => {
  const [submitting, setSubmitting] = useState(false);
  const [launched, setLaunched] = useState(false);

  let hostLabel = 'Official External Source';
  try {
    hostLabel = new URL(game.downloadUrl).hostname;
  } catch {
    hostLabel = 'Official External Source';
  }

  const handleConfirmDownload = async () => {
    setSubmitting(true);
    try {
      const res = await api.recordDownloadClick(game.id);
      onRecordedClick?.(game.id, res.downloadClicks);
    } catch {
      // Allow opening legitimate store page even if metric call is offline
    } finally {
      setSubmitting(false);
      setLaunched(true);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-black/75 backdrop-blur-sm p-0 sm:p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="download-confirm-title"
    >
      <div className="w-full sm:max-w-md rounded-t-3xl sm:rounded-3xl bg-white dark:bg-[#0D0D18] border border-slate-200 dark:border-white/15 p-6 shadow-2xl">
        <div className="w-10 h-1.5 bg-slate-300 dark:bg-white/20 rounded-full mx-auto mb-4 sm:hidden" />

        <div className="flex items-start justify-between gap-4">
          <div className="flex items-center gap-3">
            <div className="w-11 h-11 rounded-2xl bg-cyan-500/15 border border-cyan-500/30 flex items-center justify-center text-cyan-500 shrink-0">
              <ShieldCheck className="w-6 h-6" />
            </div>
            <div>
              <h3 id="download-confirm-title" className="font-display text-lg font-bold text-slate-900 dark:text-white">
                Confirm Official Download
              </h3>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                {game.downloadSourceType} · {hostLabel}
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close confirmation"
            className="min-h-[44px] min-w-[44px] flex items-center justify-center rounded-xl text-slate-400 hover:text-slate-900 dark:hover:text-white"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="mt-5 rounded-2xl bg-slate-50 dark:bg-white/5 border border-slate-200 dark:border-white/10 p-4 text-sm text-slate-600 dark:text-slate-300 space-y-2">
          <p className="font-semibold text-slate-900 dark:text-white">{game.name}</p>
          <p className="text-xs text-slate-500 dark:text-slate-400">
            Developer: {game.developer} · Size: {game.size} · Platform: {game.platforms.join(', ')}
          </p>
          <p className="text-xs leading-relaxed pt-1">
            You are being directed to an authorized official release destination ({hostLabel}). GAMEVERSE STORE links only to legitimate stores, authorized APKs, and browser portals.
          </p>
        </div>

        <div className="mt-5 flex flex-col sm:flex-row gap-3">
          <button
            type="button"
            onClick={onClose}
            className="w-full sm:w-1/2 min-h-[46px] rounded-2xl border border-slate-200 dark:border-white/15 text-sm font-medium text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-white/5 transition"
          >
            Cancel
          </button>
          <a
            href={game.downloadUrl}
            target="_blank"
            rel="noopener noreferrer"
            onClick={handleConfirmDownload}
            className="w-full sm:w-1/2 min-h-[46px] rounded-2xl bg-gradient-to-r from-purple-600 to-cyan-500 text-sm font-semibold text-white flex items-center justify-center gap-2 hover:opacity-95 active:scale-[0.98] transition"
          >
            <span>{submitting ? 'Opening...' : launched ? 'Open Again' : 'Continue'}</span>
            <ExternalLink className="w-4 h-4" />
          </a>
        </div>
      </div>
    </div>
  );
};
