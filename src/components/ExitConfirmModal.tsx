import React, { useEffect } from 'react';
import { Home, Play } from 'lucide-react';
import { useLanguage } from '../i18n/LanguageContext';
import { tUi } from '../i18n/translations';
import { MascotId } from '../storage/progressStore';
import { MascotSvg } from './Mascots';
import { playPop } from '../audio/sfx';

interface ExitConfirmModalProps {
  open: boolean;
  mascot: MascotId;
  onStay: () => void;
  onConfirmLeave: () => void;
}

export const ExitConfirmModal: React.FC<ExitConfirmModalProps> = ({
  open,
  mascot,
  onStay,
  onConfirmLeave,
}) => {
  const { lang, speak } = useLanguage();

  useEffect(() => {
    if (open) {
      speak('exit_confirm', false);
    }
  }, [open, speak]);

  if (!open) return null;

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/55 backdrop-blur-sm p-4"
      onPointerDown={(e) => e.stopPropagation()}
    >
      <div className="animate-pop-in w-full max-w-md rounded-[2rem] bg-white border-4 border-sky-300 shadow-2xl p-6 text-center">
        <div className="flex justify-center mb-2">
          <MascotSvg id={mascot} mood="idle" size={104} />
        </div>
        <h2 className="text-2xl sm:text-3xl font-black text-sky-900 mb-1">
          {tUi('exitTitle', lang)}
        </h2>
        <p className="text-base sm:text-lg font-bold text-slate-500 mb-6">
          {tUi('exitSubtitle', lang)}
        </p>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          {/* Big bright GREEN button to stay & play */}
          <button
            type="button"
            onPointerDown={(e) => {
              e.stopPropagation();
              playPop(3);
              onStay();
            }}
            className="kid-btn flex items-center justify-center gap-2 rounded-3xl bg-emerald-400 hover:bg-emerald-300 text-emerald-950 font-black text-xl py-5 px-4 border-4 border-emerald-500 cursor-pointer"
          >
            <Play className="w-7 h-7 fill-emerald-950" />
            <span>{tUi('stayBtn', lang)}</span>
          </button>

          {/* Distinct coral button to confirm going home */}
          <button
            type="button"
            onPointerDown={(e) => {
              e.stopPropagation();
              playPop(0);
              onConfirmLeave();
            }}
            className="kid-btn flex items-center justify-center gap-2 rounded-3xl bg-rose-400 hover:bg-rose-300 text-white font-black text-xl py-5 px-4 border-4 border-rose-500 cursor-pointer"
          >
            <Home className="w-7 h-7" />
            <span>{tUi('leaveBtn', lang)}</span>
          </button>
        </div>
      </div>
    </div>
  );
};
