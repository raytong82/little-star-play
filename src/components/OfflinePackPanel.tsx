import React, { useCallback, useEffect, useRef, useState } from 'react';
import { CheckCircle2, CloudDownload, RefreshCw, Trash2, WifiOff } from 'lucide-react';
import { useLanguage } from '../i18n/LanguageContext';
import { tUi } from '../i18n/translations';
import { playPop } from '../audio/sfx';
import {
  OfflineCacheStatus,
  OfflineDownloadProgress,
  clearOfflinePack,
  downloadOfflinePack,
  getOfflineCacheStatus,
} from '../utils/offlineCache';

interface OfflinePackPanelProps {
  active: boolean;
}

export const OfflinePackPanel: React.FC<OfflinePackPanelProps> = ({ active }) => {
  const { lang } = useLanguage();
  const [status, setStatus] = useState<OfflineCacheStatus | null>(null);
  const [includeCameraAi, setIncludeCameraAi] = useState(true);
  const [downloading, setDownloading] = useState(false);
  const [progress, setProgress] = useState<OfflineDownloadProgress | null>(null);
  const [message, setMessage] = useState<{ kind: 'ok' | 'err'; text: string } | null>(null);
  const abortRef = useRef<AbortController | null>(null);

  const refreshStatus = useCallback(async () => {
    const next = await getOfflineCacheStatus();
    setStatus(next);
  }, []);

  useEffect(() => {
    if (!active) return;
    refreshStatus();
  }, [active, refreshStatus]);

  useEffect(() => {
    return () => {
      abortRef.current?.abort();
    };
  }, []);

  const handleDownload = async () => {
    if (downloading) return;
    playPop(2);
    setDownloading(true);
    setMessage(null);
    setProgress({ done: 0, total: 1, pct: 0 });
    const controller = new AbortController();
    abortRef.current = controller;

    try {
      const res = await downloadOfflinePack({
        includeCameraAi,
        signal: controller.signal,
        onProgress: (p) => setProgress(p),
      });
      await refreshStatus();
      if (res.failed > 0) {
        setMessage({ kind: 'err', text: tUi('offlineDownloadFailed', lang) });
      } else if (res.skipped > 0) {
        setMessage({
          kind: 'ok',
          text: `${tUi('offlineDeltaDone', lang)} ${tUi('offlineDeltaDownloaded', lang)} ${res.downloaded} ${tUi('offlineDeltaFiles', lang)}（${res.skipped} ${tUi('offlineDeltaSkipped', lang)}）`,
        });
      } else {
        setMessage({ kind: 'ok', text: tUi('offlineReadyBadge', lang) });
      }
    } catch {
      setMessage({ kind: 'err', text: tUi('offlineDownloadFailed', lang) });
    } finally {
      setDownloading(false);
      abortRef.current = null;
    }
  };

  const handleClear = async () => {
    if (downloading) return;
    playPop(0);
    await clearOfflinePack();
    setMessage(null);
    setProgress(null);
    await refreshStatus();
  };

  const pendingCount = status
    ? status.pendingCore + status.pendingAudio + (includeCameraAi ? status.pendingMediapipe : 0)
    : 0;
  const audioReady = Boolean(status && status.audioTotal > 0 && status.audioCached >= status.audioTotal);
  const cameraAiReady = Boolean(
    status && status.mediapipeTotal > 0 && status.mediapipeCached >= status.mediapipeTotal,
  );
  const coreReady = Boolean(status && status.coreTotal > 0 && status.coreCached >= status.coreTotal);
  const allRequestedReady = coreReady && audioReady && (!includeCameraAi || cameraAiReady);
  const hasAnyCached = Boolean(
    status && (status.coreCached > 0 || status.audioCached > 0 || status.mediapipeCached > 0),
  );
  const isIncrementalUpdate = hasAnyCached && pendingCount > 0;

  return (
    <div
      data-testid="offline-pack-panel"
      className="mb-4 rounded-2xl bg-emerald-50 border-2 border-emerald-200 p-4 text-left space-y-3"
    >
      <div className="flex items-center justify-between gap-2">
        <div className="flex items-center gap-2 text-emerald-950 font-black text-sm sm:text-base">
          <WifiOff className="w-5 h-5 text-emerald-600 shrink-0" />
          <span>{tUi('offlinePackTitle', lang)}</span>
        </div>
        {allRequestedReady && (
          <span
            data-testid="offline-ready-badge"
            className="inline-flex items-center gap-1 rounded-full bg-emerald-500 text-white text-[11px] font-black px-2.5 py-0.5 shrink-0"
          >
            <CheckCircle2 className="w-3.5 h-3.5" />
            <span>{tUi('offlineReadyBadge', lang)}</span>
          </span>
        )}
      </div>

      <p className="text-xs sm:text-sm text-emerald-900/85 font-semibold leading-relaxed">
        {tUi('offlinePackDesc', lang)}
      </p>

      {status && status.audioTotal > 0 && (
        <div className="flex flex-wrap gap-2 text-xs font-extrabold text-emerald-900">
          <span className="rounded-full bg-white border border-emerald-200 px-2.5 py-1">
            🎵 {tUi('offlineStatusAudio', lang)}: {status.audioCached}/{status.audioTotal}
          </span>
          {status.mediapipeTotal > 0 && (
            <span className="rounded-full bg-white border border-emerald-200 px-2.5 py-1">
              📷 {tUi('offlineStatusCameraAi', lang)}: {status.mediapipeCached}/{status.mediapipeTotal}
            </span>
          )}
        </div>
      )}

      <label className="flex items-center gap-2.5 rounded-xl bg-white border border-emerald-200 px-3 py-2 text-xs sm:text-sm font-bold text-emerald-950 cursor-pointer select-none">
        <input
          type="checkbox"
          data-testid="offline-include-camera-checkbox"
          checked={includeCameraAi}
          disabled={downloading}
          onChange={(e) => setIncludeCameraAi(e.target.checked)}
          className="w-4 h-4 accent-emerald-600 cursor-pointer"
        />
        <span>{tUi('offlineIncludeCameraAi', lang)}</span>
      </label>

      {downloading && progress && (
        <div data-testid="offline-download-progress" className="space-y-1">
          <div className="flex items-center justify-between text-xs font-black text-emerald-800">
            <span>{tUi('offlineDownloading', lang)}</span>
            <span>
              {progress.pct}% ({progress.done}/{progress.total})
            </span>
          </div>
          <div className="w-full h-3 rounded-full bg-white border border-emerald-200 overflow-hidden">
            <div
              className="h-full rounded-full bg-gradient-to-r from-emerald-400 to-teal-500 transition-all duration-150"
              style={{ width: `${progress.pct}%` }}
            />
          </div>
        </div>
      )}

      {message && !downloading && (
        <div
          data-testid="offline-pack-status"
          className={`rounded-xl px-3 py-2 text-xs font-extrabold ${
            message.kind === 'ok'
              ? 'bg-emerald-100 text-emerald-900 border border-emerald-300'
              : 'bg-amber-100 text-amber-900 border border-amber-300'
          }`}
        >
          {message.text}
        </div>
      )}

      <div className="flex flex-wrap items-center gap-2">
        <button
          type="button"
          data-testid="offline-download-btn"
          disabled={downloading || (status !== null && !status.supported)}
          onClick={handleDownload}
          className="kid-btn flex-1 min-w-[160px] flex items-center justify-center gap-2 rounded-xl bg-emerald-500 hover:bg-emerald-400 disabled:opacity-50 text-white font-black text-xs sm:text-sm py-2.5 px-3 border-2 border-emerald-600 cursor-pointer disabled:cursor-not-allowed"
        >
          {isIncrementalUpdate ? (
            <RefreshCw className="w-4 h-4 shrink-0" />
          ) : (
            <CloudDownload className="w-4 h-4 shrink-0" />
          )}
          <span>
            {downloading
              ? tUi('offlineDownloading', lang)
              : isIncrementalUpdate
                ? `${tUi('offlineUpdateBtn', lang)} (${pendingCount})`
                : tUi('offlineDownloadBtn', lang)}
          </span>
        </button>

        {hasAnyCached && (
          <button
            type="button"
            data-testid="offline-clear-btn"
            disabled={downloading}
            onClick={handleClear}
            className="kid-btn flex items-center justify-center gap-1.5 rounded-xl bg-white hover:bg-rose-50 disabled:opacity-50 text-rose-700 font-black text-xs sm:text-sm py-2.5 px-3 border-2 border-rose-200 cursor-pointer"
          >
            <Trash2 className="w-4 h-4 shrink-0" />
            <span>{tUi('offlineClearBtn', lang)}</span>
          </button>
        )}
      </div>

      <p className="rounded-xl bg-white/80 border border-emerald-200 px-3 py-2 text-[11px] sm:text-xs text-emerald-900 font-semibold leading-relaxed">
        {tUi('offlineIosTip', lang)}
      </p>
    </div>
  );
};
