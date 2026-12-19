import React, { useEffect, useState } from 'react';
import {
  Clock,
  Eye,
  Hammer,
  LayoutGrid,
  Mic,
  Minus,
  Music,
  Plus,
  Search,
  Sparkles,
  Timer,
  Trash2,
} from 'lucide-react';
import { useLanguage } from '../i18n/LanguageContext';
import { tUi } from '../i18n/translations';
import {
  MAX_BUBBLE_DURATION_SECONDS,
  MAX_DECORATE_ORNAMENT_COUNT,
  MAX_MEMORY_PAIRS,
  MAX_MEMORY_PREVIEW_SECONDS,
  MAX_SPOT_DIFF_SECONDS,
  MAX_WHACK_SHOW_SECONDS,
  MIN_BUBBLE_DURATION_SECONDS,
  MIN_DECORATE_ORNAMENT_COUNT,
  MIN_MEMORY_PAIRS,
  MIN_MEMORY_PREVIEW_SECONDS,
  MIN_SPOT_DIFF_SECONDS,
  MIN_WHACK_SHOW_SECONDS,
} from '../storage/progressStore';
import {
  AR_OPACITY_PRESETS,
  MAX_AR_OPACITY_PCT,
  MIN_AR_OPACITY_PCT,
} from '../storage/arOpacityStore';
import { SessionSoundCard } from '../storage/sessionSoundCards';
import { DECORATE_THEMES, DecorateThemeId } from '../data/decorateThemes';
import { ConfirmDialog } from './ConfirmDialog';
import { SoundCardManagerPanel } from './SoundCardStudioModal';
import { playPop } from '../audio/sfx';

interface ParentSettingsModalProps {
  open: boolean;
  arOpacityPct: number;
  bubbleDurationSeconds: number;
  memoryPairs: number;
  memoryPreviewSeconds: number;
  whackShowSeconds: number;
  spotDiffSeconds: number;
  talkPlaceSkipDemo: boolean;
  enabledDecorateThemes: DecorateThemeId[];
  decorateOrnamentCount: number;
  soundCards: SessionSoundCard[];
  onChangeArOpacityPct: (pct: number) => void;
  onChangeBubbleDuration: (seconds: number) => void;
  onChangeMemoryPairs: (pairs: number) => void;
  onChangeMemoryPreviewSeconds: (seconds: number) => void;
  onChangeWhackShowSeconds: (seconds: number) => void;
  onChangeSpotDiffSeconds: (seconds: number) => void;
  onChangeTalkPlaceSkipDemo: (skip: boolean) => void;
  onToggleDecorateTheme: (themeId: DecorateThemeId) => void;
  onChangeDecorateOrnamentCount: (count: number) => void;
  onAddSoundCard: (imageFile: File, audioFile: File, label: string) => Promise<void>;
  onDeleteSoundCard: (id: string) => void;
  onOpenVoiceStudio: () => void;
  onOpenSingVoiceStudio?: () => void;
  onResetProgress: () => void;
  onClose: () => void;
}

const BUBBLE_DURATION_PRESETS = [10, 20, 30, 45, 60];
const MEMORY_PAIR_PRESETS = [2, 3, 4, 5, 6];
const MEMORY_PREVIEW_PRESETS = [0, 3, 5, 8, 10];
const WHACK_SHOW_PRESETS = [1.5, 2, 3, 4, 5];
const SPOT_DIFF_PRESETS = [15, 30, 45, 60, 90];
const DECORATE_ORNAMENT_PRESETS = [2, 4, 6, 8];

export const ParentSettingsModal: React.FC<ParentSettingsModalProps> = ({
  open,
  arOpacityPct,
  bubbleDurationSeconds,
  memoryPairs,
  memoryPreviewSeconds,
  whackShowSeconds,
  spotDiffSeconds,
  talkPlaceSkipDemo,
  enabledDecorateThemes,
  decorateOrnamentCount,
  soundCards,
  onChangeArOpacityPct,
  onChangeBubbleDuration,
  onChangeMemoryPairs,
  onChangeMemoryPreviewSeconds,
  onChangeWhackShowSeconds,
  onChangeSpotDiffSeconds,
  onChangeTalkPlaceSkipDemo,
  onToggleDecorateTheme,
  onChangeDecorateOrnamentCount,
  onAddSoundCard,
  onDeleteSoundCard,
  onOpenVoiceStudio,
  onOpenSingVoiceStudio,
  onResetProgress,
  onClose,
}) => {
  const { lang } = useLanguage();
  const [resetMessage, setResetMessage] = useState(false);
  const [confirmResetOpen, setConfirmResetOpen] = useState(false);

  useEffect(() => {
    if (!open) {
      setConfirmResetOpen(false);
    }
  }, [open]);

  if (!open) return null;

  const buildDate = new Date(__APP_BUILD_TIME__);
  const formattedBuildTime = Number.isNaN(buildDate.getTime())
    ? __APP_BUILD_TIME__
    : buildDate.toLocaleString(lang === 'yue' ? 'zh-HK' : 'en-US', {
        year: 'numeric',
        month: 'short',
        day: 'numeric',
        hour: '2-digit',
        minute: '2-digit',
      });

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/55 backdrop-blur-sm p-4"
      onPointerDown={(e) => e.stopPropagation()}
    >
      <div className="animate-pop-in w-full max-w-md max-h-[90dvh] overflow-y-auto touch-pan-y rounded-3xl bg-white border-4 border-slate-200 shadow-2xl p-5 sm:p-6 text-center">
        <h3 className="text-xl font-black text-slate-800 mb-1.5">
          {tUi('parentSettings', lang)}
        </h3>
        <p className="text-xs sm:text-sm text-slate-500 mb-2">{tUi('privacyNote', lang)}</p>

        <div
          data-testid="build-deploy-time"
          className="mb-4 inline-flex items-center justify-center gap-1.5 rounded-full bg-slate-100 border border-slate-200 px-3 py-1 text-[11px] sm:text-xs font-bold text-slate-600"
        >
          <Clock className="w-3.5 h-3.5 text-slate-500 shrink-0" />
          <span>
            {tUi('buildDeployLabel', lang)}: {formattedBuildTime}
            {__APP_BUILD_COMMIT__ ? ` (${__APP_BUILD_COMMIT__})` : ''}
          </span>
        </div>

        {/* 0. Seasonal Turn-Taking Decorating Themes (disabled by default) */}
        <div
          data-testid="decorate-themes-setting"
          className="mb-4 rounded-2xl bg-emerald-50 border-2 border-emerald-200 p-4 text-left"
        >
          <div className="flex items-center justify-between gap-2 mb-1.5">
            <div className="flex items-center gap-2 text-emerald-950 font-black text-sm sm:text-base">
              <span className="text-lg leading-none" aria-hidden="true">🎄</span>
              <span>{tUi('decorateSettingsTitle', lang)}</span>
            </div>
            {enabledDecorateThemes.length === 0 && (
              <span className="shrink-0 rounded-full bg-white border border-emerald-200 px-2 py-0.5 text-[10px] font-black text-slate-500">
                {tUi('settingOff', lang)}
              </span>
            )}
          </div>
          <p className="text-xs text-emerald-900/85 font-semibold mb-3 leading-snug">
            {tUi('decorateSettingsDesc', lang)}
          </p>

          <div className="space-y-2">
            {DECORATE_THEMES.map((theme) => {
              const enabled = enabledDecorateThemes.includes(theme.id);
              return (
                <div
                  key={theme.id}
                  className="rounded-xl bg-white/95 border border-emerald-200 px-3 py-2 flex items-center justify-between gap-3"
                >
                  <div className="flex items-center gap-2 min-w-0">
                    <span className="text-xl shrink-0" aria-hidden="true">{theme.emoji}</span>
                    <span className="text-xs sm:text-sm font-black text-emerald-950 truncate">
                      {tUi(theme.titleKey, lang)}
                    </span>
                  </div>
                  <button
                    type="button"
                    role="switch"
                    aria-checked={enabled}
                    data-testid={`toggle-decorate-theme-${theme.id}`}
                    onClick={() => {
                      playPop(enabled ? 1 : 3);
                      onToggleDecorateTheme(theme.id);
                    }}
                    className={`shrink-0 flex items-center gap-1.5 rounded-full px-2.5 py-1.5 font-black text-xs border-2 transition-colors cursor-pointer ${
                      enabled
                        ? 'bg-emerald-500 border-emerald-600 text-white'
                        : 'bg-slate-200 border-slate-300 text-slate-700'
                    }`}
                  >
                    <span
                      className={`w-3.5 h-3.5 rounded-full bg-white shadow transition-transform ${
                        enabled ? 'translate-x-0.5' : ''
                      }`}
                    />
                    <span>{tUi(enabled ? 'settingOn' : 'settingOff', lang)}</span>
                  </button>
                </div>
              );
            })}
          </div>

          {/* Ornament Choices Count Setting (default 4, range 2–8) */}
          <div
            data-testid="decorate-ornament-count-setting"
            className="mt-3 pt-3 border-t border-emerald-200/90"
          >
            <div className="flex items-center justify-between gap-2 mb-2">
              <span className="text-xs sm:text-sm font-black text-emerald-950">
                {tUi('decorateOrnamentCountSetting', lang)}
              </span>
              <span className="rounded-full bg-white border border-emerald-200 px-2 py-0.5 text-[11px] font-black text-emerald-800">
                {decorateOrnamentCount} {tUi('decorateOrnamentUnit', lang)}
              </span>
            </div>

            <div className="grid grid-cols-4 gap-1.5 mb-2">
              {DECORATE_ORNAMENT_PRESETS.map((count) => {
                const active = decorateOrnamentCount === count;
                return (
                  <button
                    key={count}
                    type="button"
                    data-testid={`decorate-ornament-preset-${count}`}
                    onClick={() => {
                      playPop(2);
                      onChangeDecorateOrnamentCount(count);
                    }}
                    className={`rounded-xl py-1.5 font-black text-xs sm:text-sm border-2 transition-all cursor-pointer ${
                      active
                        ? 'bg-emerald-500 text-white border-emerald-600 shadow'
                        : 'bg-white text-emerald-900 border-emerald-200 hover:bg-emerald-100'
                    }`}
                  >
                    {count}
                  </button>
                );
              })}
            </div>

            <div className="flex items-center justify-between gap-3 bg-white rounded-xl border-2 border-emerald-200 px-3 py-1.5">
              <button
                type="button"
                data-testid="decorate-ornament-minus"
                disabled={decorateOrnamentCount <= MIN_DECORATE_ORNAMENT_COUNT}
                onClick={() => {
                  playPop(1);
                  onChangeDecorateOrnamentCount(decorateOrnamentCount - 1);
                }}
                className="flex items-center justify-center w-9 h-9 rounded-xl bg-emerald-100 hover:bg-emerald-200 disabled:opacity-40 text-emerald-900 font-black cursor-pointer disabled:cursor-not-allowed"
                aria-label="Decrease ornament choices"
              >
                <Minus className="w-4 h-4" />
              </button>

              <span
                data-testid="decorate-ornament-value"
                className="font-black text-lg text-emerald-950"
              >
                {decorateOrnamentCount}
              </span>

              <button
                type="button"
                data-testid="decorate-ornament-plus"
                disabled={decorateOrnamentCount >= MAX_DECORATE_ORNAMENT_COUNT}
                onClick={() => {
                  playPop(3);
                  onChangeDecorateOrnamentCount(decorateOrnamentCount + 1);
                }}
                className="flex items-center justify-center w-9 h-9 rounded-xl bg-emerald-100 hover:bg-emerald-200 disabled:opacity-40 text-emerald-900 font-black cursor-pointer disabled:cursor-not-allowed"
                aria-label="Increase ornament choices"
              >
                <Plus className="w-4 h-4" />
              </button>
            </div>

            <p className="text-[11px] text-emerald-900/80 font-semibold mt-1.5 leading-snug">
              {tUi('decorateOrnamentCountNote', lang)}
            </p>
          </div>
        </div>

        {/* 1. AR Object Visibility / Opacity Setting */}
        <div
          data-testid="ar-opacity-setting"
          className="mb-4 rounded-2xl bg-sky-50 border-2 border-sky-200 p-4 text-left"
        >
          <div className="flex items-center justify-between gap-2 mb-2.5">
            <div className="flex items-center gap-2 text-sky-900 font-black text-sm sm:text-base">
              <Sparkles className="w-5 h-5 text-sky-500 shrink-0" />
              <span>{tUi('arOpacitySetting', lang)}</span>
            </div>
            <div
              className="flex items-center gap-1 rounded-xl bg-slate-800/80 px-2.5 py-1 border border-sky-300"
              aria-hidden="true"
            >
              <span
                data-testid="ar-opacity-preview"
                className="text-base sm:text-lg leading-none"
                style={{ opacity: arOpacityPct / 100 }}
              >
                🦋 🎈 ⭐
              </span>
            </div>
          </div>

          <div className="grid grid-cols-5 gap-1.5 mb-3">
            {AR_OPACITY_PRESETS.map((pct) => {
              const active = arOpacityPct === pct;
              return (
                <button
                  key={pct}
                  type="button"
                  data-testid={`ar-opacity-preset-${pct}`}
                  onClick={() => {
                    playPop(2);
                    onChangeArOpacityPct(pct);
                  }}
                  className={`rounded-xl py-2 font-black text-xs sm:text-sm border-2 transition-all cursor-pointer ${
                    active
                      ? 'bg-sky-500 text-white border-sky-600 shadow'
                      : 'bg-white text-sky-800 border-sky-200 hover:bg-sky-100'
                  }`}
                >
                  {pct}%
                </button>
              );
            })}
          </div>

          <div className="flex items-center justify-between gap-3 bg-white rounded-xl border-2 border-sky-200 px-3 py-2">
            <button
              type="button"
              data-testid="ar-opacity-minus"
              disabled={arOpacityPct <= MIN_AR_OPACITY_PCT}
              onClick={() => {
                playPop(1);
                onChangeArOpacityPct(arOpacityPct - 5);
              }}
              className="flex items-center justify-center w-10 h-10 rounded-xl bg-sky-100 hover:bg-sky-200 disabled:opacity-40 text-sky-800 font-black cursor-pointer disabled:cursor-not-allowed"
              aria-label="Decrease AR object opacity by 5%"
            >
              <Minus className="w-5 h-5" />
            </button>

            <span
              data-testid="ar-opacity-value"
              className="font-black text-lg text-sky-950"
            >
              {arOpacityPct}%
            </span>

            <button
              type="button"
              data-testid="ar-opacity-plus"
              disabled={arOpacityPct >= MAX_AR_OPACITY_PCT}
              onClick={() => {
                playPop(3);
                onChangeArOpacityPct(arOpacityPct + 5);
              }}
              className="flex items-center justify-center w-10 h-10 rounded-xl bg-sky-100 hover:bg-sky-200 disabled:opacity-40 text-sky-800 font-black cursor-pointer disabled:cursor-not-allowed"
              aria-label="Increase AR object opacity by 5%"
            >
              <Plus className="w-5 h-5" />
            </button>
          </div>

          <p className="text-xs text-sky-800/80 font-semibold mt-2">
            {tUi('arOpacityNote', lang)}
          </p>
        </div>

        {/* 2. Per-session Bubble Game Countdown Setting */}
        <div className="mb-4 rounded-2xl bg-purple-50 border-2 border-purple-200 p-4 text-left">
          <div className="flex items-center gap-2 text-purple-900 font-black text-sm sm:text-base mb-2.5">
            <Timer className="w-5 h-5 text-purple-500 shrink-0" />
            <span>{tUi('bubbleTimerSetting', lang)}</span>
          </div>

          <div className="grid grid-cols-5 gap-1.5 mb-3">
            {BUBBLE_DURATION_PRESETS.map((sec) => {
              const active = bubbleDurationSeconds === sec;
              return (
                <button
                  key={sec}
                  type="button"
                  onClick={() => {
                    playPop(2);
                    onChangeBubbleDuration(sec);
                  }}
                  className={`rounded-xl py-2 font-black text-sm border-2 transition-all cursor-pointer ${
                    active
                      ? 'bg-purple-500 text-white border-purple-600 shadow'
                      : 'bg-white text-purple-800 border-purple-200 hover:bg-purple-100'
                  }`}
                >
                  {sec}
                  {tUi('secondsShort', lang)}
                </button>
              );
            })}
          </div>

          <div className="flex items-center justify-between gap-3 bg-white rounded-xl border-2 border-purple-200 px-3 py-2">
            <button
              type="button"
              disabled={bubbleDurationSeconds <= MIN_BUBBLE_DURATION_SECONDS}
              onClick={() => {
                playPop(1);
                onChangeBubbleDuration(bubbleDurationSeconds - 5);
              }}
              className="flex items-center justify-center w-10 h-10 rounded-xl bg-purple-100 hover:bg-purple-200 disabled:opacity-40 text-purple-800 font-black cursor-pointer disabled:cursor-not-allowed"
              aria-label="Decrease countdown by 5 seconds"
            >
              <Minus className="w-5 h-5" />
            </button>

            <span className="font-black text-lg text-purple-950">
              {bubbleDurationSeconds}
              {tUi('secondsShort', lang)}
            </span>

            <button
              type="button"
              disabled={bubbleDurationSeconds >= MAX_BUBBLE_DURATION_SECONDS}
              onClick={() => {
                playPop(3);
                onChangeBubbleDuration(bubbleDurationSeconds + 5);
              }}
              className="flex items-center justify-center w-10 h-10 rounded-xl bg-purple-100 hover:bg-purple-200 disabled:opacity-40 text-purple-800 font-black cursor-pointer disabled:cursor-not-allowed"
              aria-label="Increase countdown by 5 seconds"
            >
              <Plus className="w-5 h-5" />
            </button>
          </div>

          <p className="text-xs text-purple-700/80 font-semibold mt-2">
            {tUi('bubbleTimerNote', lang)}
          </p>
        </div>

        {/* 2. Memory Match Pairs Setting */}
        <div className="mb-4 rounded-2xl bg-indigo-50 border-2 border-indigo-200 p-4 text-left">
          <div className="flex items-center gap-2 text-indigo-900 font-black text-sm sm:text-base mb-2.5">
            <LayoutGrid className="w-5 h-5 text-indigo-500 shrink-0" />
            <span>{tUi('memoryPairsSetting', lang)}</span>
          </div>

          <div className="grid grid-cols-5 gap-1.5 mb-3">
            {MEMORY_PAIR_PRESETS.map((pairs) => {
              const active = memoryPairs === pairs;
              return (
                <button
                  key={pairs}
                  type="button"
                  onClick={() => {
                    playPop(2);
                    onChangeMemoryPairs(pairs);
                  }}
                  className={`rounded-xl py-2 font-black text-sm border-2 transition-all cursor-pointer ${
                    active
                      ? 'bg-indigo-500 text-white border-indigo-600 shadow'
                      : 'bg-white text-indigo-800 border-indigo-200 hover:bg-indigo-100'
                  }`}
                >
                  {pairs}
                </button>
              );
            })}
          </div>

          <div className="flex items-center justify-between gap-3 bg-white rounded-xl border-2 border-indigo-200 px-3 py-2">
            <button
              type="button"
              disabled={memoryPairs <= MIN_MEMORY_PAIRS}
              onClick={() => {
                playPop(1);
                onChangeMemoryPairs(memoryPairs - 1);
              }}
              className="flex items-center justify-center w-10 h-10 rounded-xl bg-indigo-100 hover:bg-indigo-200 disabled:opacity-40 text-indigo-800 font-black cursor-pointer disabled:cursor-not-allowed"
              aria-label="Decrease memory pairs"
            >
              <Minus className="w-5 h-5" />
            </button>

            <span className="font-black text-base sm:text-lg text-indigo-950">
              {memoryPairs} {tUi('pairsUnit', lang)} ({memoryPairs * 2} {tUi('cardsUnit', lang)})
            </span>

            <button
              type="button"
              disabled={memoryPairs >= MAX_MEMORY_PAIRS}
              onClick={() => {
                playPop(3);
                onChangeMemoryPairs(memoryPairs + 1);
              }}
              className="flex items-center justify-center w-10 h-10 rounded-xl bg-indigo-100 hover:bg-indigo-200 disabled:opacity-40 text-indigo-800 font-black cursor-pointer disabled:cursor-not-allowed"
              aria-label="Increase memory pairs"
            >
              <Plus className="w-5 h-5" />
            </button>
          </div>

          <p className="text-xs text-indigo-700/80 font-semibold mt-2">
            {tUi('memoryPairsNote', lang)}
          </p>

          {/* Initial Card Preview Time */}
          <div className="mt-4 pt-4 border-t border-indigo-200">
            <div className="flex items-center gap-2 text-indigo-900 font-black text-sm sm:text-base mb-2.5">
              <Eye className="w-5 h-5 text-indigo-500 shrink-0" />
              <span>{tUi('memoryPreviewSetting', lang)}</span>
            </div>

            <div className="grid grid-cols-5 gap-1.5 mb-3">
              {MEMORY_PREVIEW_PRESETS.map((sec) => {
                const active = memoryPreviewSeconds === sec;
                return (
                  <button
                    key={sec}
                    type="button"
                    onClick={() => {
                      playPop(2);
                      onChangeMemoryPreviewSeconds(sec);
                    }}
                    className={`rounded-xl py-2 font-black text-sm border-2 transition-all cursor-pointer ${
                      active
                        ? 'bg-indigo-500 text-white border-indigo-600 shadow'
                        : 'bg-white text-indigo-800 border-indigo-200 hover:bg-indigo-100'
                    }`}
                  >
                    {sec}
                    {tUi('secondsShort', lang)}
                  </button>
                );
              })}
            </div>

            <div className="flex items-center justify-between gap-3 bg-white rounded-xl border-2 border-indigo-200 px-3 py-2">
              <button
                type="button"
                disabled={memoryPreviewSeconds <= MIN_MEMORY_PREVIEW_SECONDS}
                onClick={() => {
                  playPop(1);
                  onChangeMemoryPreviewSeconds(memoryPreviewSeconds - 1);
                }}
                className="flex items-center justify-center w-10 h-10 rounded-xl bg-indigo-100 hover:bg-indigo-200 disabled:opacity-40 text-indigo-800 font-black cursor-pointer disabled:cursor-not-allowed"
                aria-label="Decrease initial card preview seconds"
              >
                <Minus className="w-5 h-5" />
              </button>

              <span className="font-black text-base sm:text-lg text-indigo-950">
                {memoryPreviewSeconds === 0
                  ? `0${tUi('secondsShort', lang)} (${tUi('previewOff', lang)})`
                  : `${memoryPreviewSeconds}${tUi('secondsShort', lang)}`}
              </span>

              <button
                type="button"
                disabled={memoryPreviewSeconds >= MAX_MEMORY_PREVIEW_SECONDS}
                onClick={() => {
                  playPop(3);
                  onChangeMemoryPreviewSeconds(memoryPreviewSeconds + 1);
                }}
                className="flex items-center justify-center w-10 h-10 rounded-xl bg-indigo-100 hover:bg-indigo-200 disabled:opacity-40 text-indigo-800 font-black cursor-pointer disabled:cursor-not-allowed"
                aria-label="Increase initial card preview seconds"
              >
                <Plus className="w-5 h-5" />
              </button>
            </div>

            <p className="text-xs text-indigo-700/80 font-semibold mt-2">
              {tUi('memoryPreviewNote', lang)}
            </p>
          </div>
        </div>

        {/* 3. Whack-a-Mole Show Duration Setting */}
        <div className="mb-4 rounded-2xl bg-emerald-50 border-2 border-emerald-200 p-4 text-left">
          <div className="flex items-center gap-2 text-emerald-900 font-black text-sm sm:text-base mb-2.5">
            <Hammer className="w-5 h-5 text-emerald-600 shrink-0" />
            <span>{tUi('whackShowTimeSetting', lang)}</span>
          </div>

          <div className="grid grid-cols-5 gap-1.5 mb-3">
            {WHACK_SHOW_PRESETS.map((sec) => {
              const active = whackShowSeconds === sec;
              return (
                <button
                  key={sec}
                  type="button"
                  onClick={() => {
                    playPop(2);
                    onChangeWhackShowSeconds(sec);
                  }}
                  className={`rounded-xl py-2 font-black text-sm border-2 transition-all cursor-pointer ${
                    active
                      ? 'bg-emerald-500 text-white border-emerald-600 shadow'
                      : 'bg-white text-emerald-800 border-emerald-200 hover:bg-emerald-100'
                  }`}
                >
                  {sec}
                  {tUi('secondsShort', lang)}
                </button>
              );
            })}
          </div>

          <div className="flex items-center justify-between gap-3 bg-white rounded-xl border-2 border-emerald-200 px-3 py-2">
            <button
              type="button"
              disabled={whackShowSeconds <= MIN_WHACK_SHOW_SECONDS}
              onClick={() => {
                playPop(1);
                onChangeWhackShowSeconds(whackShowSeconds - 0.5);
              }}
              className="flex items-center justify-center w-10 h-10 rounded-xl bg-emerald-100 hover:bg-emerald-200 disabled:opacity-40 text-emerald-800 font-black cursor-pointer disabled:cursor-not-allowed"
              aria-label="Decrease mole show time by 0.5 seconds"
            >
              <Minus className="w-5 h-5" />
            </button>

            <span className="font-black text-base sm:text-lg text-emerald-950">
              {whackShowSeconds}
              {tUi('secondsShort', lang)}
            </span>

            <button
              type="button"
              disabled={whackShowSeconds >= MAX_WHACK_SHOW_SECONDS}
              onClick={() => {
                playPop(3);
                onChangeWhackShowSeconds(whackShowSeconds + 0.5);
              }}
              className="flex items-center justify-center w-10 h-10 rounded-xl bg-emerald-100 hover:bg-emerald-200 disabled:opacity-40 text-emerald-800 font-black cursor-pointer disabled:cursor-not-allowed"
              aria-label="Increase mole show time by 0.5 seconds"
            >
              <Plus className="w-5 h-5" />
            </button>
          </div>

          <p className="text-xs text-emerald-800/80 font-semibold mt-2">
            {tUi('whackShowTimeNote', lang)}
          </p>
        </div>

        {/* 4. Spot the Difference Countdown Setting */}
        <div className="mb-4 rounded-2xl bg-amber-50 border-2 border-amber-200 p-4 text-left">
          <div className="flex items-center gap-2 text-amber-900 font-black text-sm sm:text-base mb-2.5">
            <Search className="w-5 h-5 text-amber-600 shrink-0" />
            <span>{tUi('spotDiffTimerSetting', lang)}</span>
          </div>

          <div className="grid grid-cols-5 gap-1.5 mb-3">
            {SPOT_DIFF_PRESETS.map((sec) => {
              const active = spotDiffSeconds === sec;
              return (
                <button
                  key={sec}
                  type="button"
                  onClick={() => {
                    playPop(2);
                    onChangeSpotDiffSeconds(sec);
                  }}
                  className={`rounded-xl py-2 font-black text-sm border-2 transition-all cursor-pointer ${
                    active
                      ? 'bg-amber-500 text-white border-amber-600 shadow'
                      : 'bg-white text-amber-800 border-amber-200 hover:bg-amber-100'
                  }`}
                >
                  {sec}
                  {tUi('secondsShort', lang)}
                </button>
              );
            })}
          </div>

          <div className="flex items-center justify-between gap-3 bg-white rounded-xl border-2 border-amber-200 px-3 py-2">
            <button
              type="button"
              disabled={spotDiffSeconds <= MIN_SPOT_DIFF_SECONDS}
              onClick={() => {
                playPop(1);
                onChangeSpotDiffSeconds(spotDiffSeconds - 5);
              }}
              className="flex items-center justify-center w-10 h-10 rounded-xl bg-amber-100 hover:bg-amber-200 disabled:opacity-40 text-amber-800 font-black cursor-pointer disabled:cursor-not-allowed"
              aria-label="Decrease spot diff countdown by 5 seconds"
            >
              <Minus className="w-5 h-5" />
            </button>

            <span className="font-black text-base sm:text-lg text-amber-950">
              {spotDiffSeconds}
              {tUi('secondsShort', lang)}
            </span>

            <button
              type="button"
              disabled={spotDiffSeconds >= MAX_SPOT_DIFF_SECONDS}
              onClick={() => {
                playPop(3);
                onChangeSpotDiffSeconds(spotDiffSeconds + 5);
              }}
              className="flex items-center justify-center w-10 h-10 rounded-xl bg-amber-100 hover:bg-amber-200 disabled:opacity-40 text-amber-800 font-black cursor-pointer disabled:cursor-not-allowed"
              aria-label="Increase spot diff countdown by 5 seconds"
            >
              <Plus className="w-5 h-5" />
            </button>
          </div>

          <p className="text-xs text-amber-800/80 font-semibold mt-2">
            {tUi('spotDiffTimerNote', lang)}
          </p>
        </div>

        {/* 5. Speech Game Custom Voice Studio */}
        <div
          data-testid="voice-studio-settings-card"
          className="mb-4 rounded-2xl bg-teal-50 border-2 border-teal-200 p-4 text-left"
        >
          <div className="flex items-center gap-2 text-teal-900 font-black text-sm sm:text-base mb-1.5">
            <Mic className="w-5 h-5 text-teal-600 shrink-0" />
            <span>{tUi('voiceStudioSettingsTitle', lang)}</span>
          </div>
          <p className="text-xs text-teal-800/90 font-semibold mb-3">
            {tUi('voiceStudioSettingsDesc', lang)}
          </p>

          {/* Skip Stage 1 Intro Demo Switch */}
          <div className="mb-3 rounded-xl bg-white/90 border border-teal-200 p-3 flex items-center justify-between gap-3">
            <div className="min-w-0">
              <div className="text-xs sm:text-sm font-black text-teal-950">
                {tUi('talkPlaceSkipIntroSetting', lang)}
              </div>
              <p className="text-[11px] font-semibold text-teal-800/80 mt-0.5 leading-snug">
                {tUi('talkPlaceSkipIntroDesc', lang)}
              </p>
            </div>
            <button
              type="button"
              role="switch"
              aria-checked={talkPlaceSkipDemo}
              data-testid="toggle-talkplace-skip-demo"
              onClick={() => {
                playPop(talkPlaceSkipDemo ? 1 : 3);
                onChangeTalkPlaceSkipDemo(!talkPlaceSkipDemo);
              }}
              className={`shrink-0 flex items-center gap-2 rounded-full px-2.5 py-1.5 font-black text-xs border-2 transition-colors cursor-pointer ${
                talkPlaceSkipDemo
                  ? 'bg-teal-500 border-teal-600 text-white'
                  : 'bg-slate-200 border-slate-300 text-slate-700'
              }`}
            >
              <span
                className={`w-4 h-4 rounded-full bg-white shadow transition-transform ${
                  talkPlaceSkipDemo ? 'translate-x-0.5' : ''
                }`}
              />
              <span>{tUi(talkPlaceSkipDemo ? 'settingOn' : 'settingOff', lang)}</span>
            </button>
          </div>

          <button
            type="button"
            data-testid="open-voice-studio-btn"
            onClick={() => {
              playPop(2);
              onOpenVoiceStudio();
            }}
            className="kid-btn w-full flex items-center justify-center gap-2 rounded-xl bg-teal-500 hover:bg-teal-400 text-white font-black text-sm py-2.5 border-2 border-teal-600 cursor-pointer"
          >
            <Mic className="w-4 h-4" />
            <span>{tUi('voiceStudioOpenBtn', lang)}</span>
          </button>
        </div>

        {/* 5b. Sing-Along Custom Voice Studio */}
        {onOpenSingVoiceStudio && (
          <div
            data-testid="sing-voice-studio-settings-card"
            className="mb-4 rounded-2xl bg-pink-50 border-2 border-pink-200 p-4 text-left"
          >
            <div className="flex items-center gap-2 text-pink-900 font-black text-sm sm:text-base mb-1.5">
              <Music className="w-5 h-5 text-pink-600 shrink-0" />
              <span>{tUi('singVoiceStudioSettingsTitle', lang)}</span>
            </div>
            <p className="text-xs text-pink-800/90 font-semibold mb-3">
              {tUi('singVoiceStudioSettingsDesc', lang)}
            </p>
            <button
              type="button"
              data-testid="open-sing-voice-studio-btn"
              onClick={() => {
                playPop(2);
                onOpenSingVoiceStudio();
              }}
              className="kid-btn w-full flex items-center justify-center gap-2 rounded-xl bg-pink-500 hover:bg-pink-400 text-white font-black text-sm py-2.5 border-2 border-pink-600 cursor-pointer"
            >
              <Mic className="w-4 h-4" />
              <span>{tUi('singVoiceStudioOpenBtn', lang)}</span>
            </button>
          </div>
        )}

        {/* 6. Custom Sound Cards (Session Only, Private) */}
        <SoundCardManagerPanel
          active={open}
          soundCards={soundCards}
          onAddSoundCard={onAddSoundCard}
          onDeleteSoundCard={onDeleteSoundCard}
          embedded={true}
        />

        {resetMessage && (
          <div className="mb-3 rounded-xl bg-emerald-100 text-emerald-800 font-bold py-2 text-sm">
            {tUi('resetDone', lang)}
          </div>
        )}

        <button
          type="button"
          onClick={() => {
            playPop(0);
            setConfirmResetOpen(true);
          }}
          className="kid-btn w-full flex items-center justify-center gap-2 rounded-2xl bg-rose-500 text-white font-black py-3.5 border-2 border-rose-600 mb-3 cursor-pointer"
        >
          <Trash2 className="w-5 h-5" />
          <span>{tUi('resetProgress', lang)}</span>
        </button>

        <button
          type="button"
          onClick={() => {
            playPop(0);
            onClose();
          }}
          className="w-full rounded-2xl bg-slate-100 text-slate-700 font-bold py-3 cursor-pointer"
        >
          {tUi('close', lang)}
        </button>
      </div>

      <ConfirmDialog
        open={confirmResetOpen}
        title={tUi('confirmResetTitle', lang)}
        message={tUi('confirmResetMessage', lang)}
        confirmLabel={tUi('confirmResetBtn', lang)}
        cancelLabel={tUi('cancel', lang)}
        onConfirm={() => {
          setConfirmResetOpen(false);
          onResetProgress();
          setResetMessage(true);
          window.setTimeout(() => setResetMessage(false), 2500);
        }}
        onCancel={() => setConfirmResetOpen(false)}
      />
    </div>
  );
};
