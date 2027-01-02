import type { Language } from '../i18n/translations';

/**
 * Formats accumulated play seconds into a compact bilingual label (seconds, minutes, hours).
 */
export function formatPlayDuration(totalSeconds: number, lang: Language): string {
  const sec = Math.max(0, Math.floor(Number.isFinite(totalSeconds) ? totalSeconds : 0));
  if (sec === 0) {
    return lang === 'yue' ? '0 分鐘' : '0m';
  }
  if (sec < 60) {
    return lang === 'yue' ? `${sec} 秒` : `${sec}s`;
  }
  if (sec < 3600) {
    const minutes = Math.floor(sec / 60);
    return lang === 'yue' ? `${minutes} 分鐘` : `${minutes}m`;
  }
  const hours = Math.floor(sec / 3600);
  const minutes = Math.floor((sec % 3600) / 60);
  if (minutes === 0) {
    return lang === 'yue' ? `${hours} 小時` : `${hours}h`;
  }
  return lang === 'yue' ? `${hours} 小時 ${minutes} 分鐘` : `${hours}h ${minutes}m`;
}

/**
 * Formats a last-played epoch millisecond timestamp into a friendly relative or short date label.
 */
export function formatLastPlayed(
  timestampMs: number | null,
  lang: Language,
  now = Date.now(),
): string {
  if (!timestampMs || !Number.isFinite(timestampMs)) {
    return lang === 'yue' ? '未玩過' : 'Never';
  }
  const diffSec = Math.max(0, Math.floor((now - timestampMs) / 1000));
  if (diffSec < 60) {
    return lang === 'yue' ? '啱啱' : 'Just now';
  }
  if (diffSec < 3600) {
    const minutes = Math.floor(diffSec / 60);
    return lang === 'yue' ? `${minutes} 分鐘前` : `${minutes}m ago`;
  }
  if (diffSec < 86400) {
    const hours = Math.floor(diffSec / 3600);
    return lang === 'yue' ? `${hours} 小時前` : `${hours}h ago`;
  }
  if (diffSec < 7 * 86400) {
    const days = Math.floor(diffSec / 86400);
    return lang === 'yue' ? `${days} 日前` : `${days}d ago`;
  }
  const date = new Date(timestampMs);
  const sameYear = date.getFullYear() === new Date(now).getFullYear();
  return date.toLocaleDateString(
    lang === 'yue' ? 'zh-HK' : 'en-US',
    sameYear
      ? { month: 'short', day: 'numeric' }
      : { year: 'numeric', month: 'short', day: 'numeric' },
  );
}

/**
 * Formats an exact localized timestamp string for hover tooltips.
 */
export function formatExactTimestamp(
  timestampMs: number | null,
  lang: Language,
): string | undefined {
  if (!timestampMs || !Number.isFinite(timestampMs)) return undefined;
  const date = new Date(timestampMs);
  if (Number.isNaN(date.getTime())) return undefined;
  return date.toLocaleString(lang === 'yue' ? 'zh-HK' : 'en-US', {
    year: 'numeric',
    month: 'short',
    day: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  });
}
