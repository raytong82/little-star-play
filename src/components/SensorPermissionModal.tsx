import React from 'react';
import { Camera, Lock, Mic, ShieldCheck, Touchpad, X } from 'lucide-react';
import { useLanguage } from '../i18n/LanguageContext';
import { tUi } from '../i18n/translations';
import { SensorKind } from '../data/gameCatalog';
import { playPop } from '../audio/sfx';

interface SensorPermissionModalProps {
  open: boolean;
  gameTitle: string;
  gameEmoji: string;
  sensors: SensorKind[];
  onProceed: () => void;
  onSwitchToTouch: () => void;
  onCancel: () => void;
}

export const SensorPermissionModal: React.FC<SensorPermissionModalProps> = ({
  open,
  gameTitle,
  gameEmoji,
  sensors,
  onProceed,
  onSwitchToTouch,
  onCancel,
}) => {
  const { lang } = useLanguage();

  if (!open) return null;

  const needsCam = sensors.includes('camera');
  const needsMic = sensors.includes('mic');

  const titleKey =
    needsCam && needsMic
      ? 'sensorScreenTitleBoth'
      : needsCam
        ? 'sensorScreenTitleCamera'
        : 'sensorScreenTitleMic';

  return (
    <div
      data-testid="sensor-permission-modal"
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/60 backdrop-blur-sm p-4"
      onPointerDown={(e) => e.stopPropagation()}
    >
      <div className="animate-pop-in relative w-full max-w-md rounded-[2rem] bg-white border-4 border-sky-300 shadow-2xl p-5 sm:p-6 text-center">
        <button
          type="button"
          onClick={() => {
            playPop(0);
            onCancel();
          }}
          className="absolute top-3.5 right-3.5 w-10 h-10 rounded-full bg-slate-100 hover:bg-slate-200 flex items-center justify-center text-slate-600 cursor-pointer"
          aria-label={tUi('close', lang)}
        >
          <X className="w-5 h-5" />
        </button>

        <div className="flex items-center justify-center gap-2 mb-3">
          {needsCam && (
            <div className="w-12 h-12 rounded-2xl bg-sky-100 border-2 border-sky-300 flex items-center justify-center text-sky-600">
              <Camera className="w-6 h-6" />
            </div>
          )}
          {needsMic && (
            <div className="w-12 h-12 rounded-2xl bg-pink-100 border-2 border-pink-300 flex items-center justify-center text-pink-600">
              <Mic className="w-6 h-6" />
            </div>
          )}
        </div>

        <div className="inline-flex items-center gap-2 rounded-full bg-amber-50 border-2 border-amber-300 px-3.5 py-1 text-sm font-black text-amber-900 mb-2">
          <span>{gameEmoji}</span>
          <span>{gameTitle}</span>
        </div>

        <h3 className="text-xl sm:text-2xl font-black text-slate-800 mb-2">
          {tUi(titleKey, lang)}
        </h3>

        <p className="text-xs sm:text-sm font-semibold text-slate-600 leading-relaxed mb-3">
          {tUi('sensorScreenDesc', lang)}
        </p>

        <div className="flex items-center justify-center gap-2 rounded-2xl bg-emerald-50 border-2 border-emerald-200 px-3 py-2.5 text-emerald-900 text-xs sm:text-sm font-extrabold mb-4 text-left">
          <Lock className="w-4 h-4 text-emerald-600 shrink-0" />
          <span>{tUi('sensorScreenPrivacy', lang)}</span>
        </div>

        <div className="flex flex-col gap-2.5">
          <button
            type="button"
            data-testid="sensor-proceed-btn"
            onClick={() => {
              playPop(3);
              onProceed();
            }}
            className="kid-btn w-full flex items-center justify-center gap-2 rounded-2xl bg-emerald-400 hover:bg-emerald-300 text-emerald-950 font-black text-base sm:text-lg py-3.5 px-4 border-4 border-emerald-500 cursor-pointer"
          >
            <ShieldCheck className="w-5 h-5" />
            <span>{tUi('sensorReadyBtn', lang)}</span>
          </button>

          <button
            type="button"
            data-testid="sensor-switch-touch-btn"
            onClick={() => {
              playPop(1);
              onSwitchToTouch();
            }}
            className="kid-btn w-full flex items-center justify-center gap-2 rounded-2xl bg-sky-100 hover:bg-sky-200 text-sky-900 font-black text-sm sm:text-base py-3 px-4 border-2 border-sky-300 cursor-pointer"
          >
            <Touchpad className="w-5 h-5" />
            <span>{tUi('sensorSwitchTouchBtn', lang)}</span>
          </button>
        </div>
      </div>
    </div>
  );
};
