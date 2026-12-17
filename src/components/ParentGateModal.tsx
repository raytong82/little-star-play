import React, { useEffect, useState } from 'react';
import { Delete, Lock, X } from 'lucide-react';
import { useLanguage } from '../i18n/LanguageContext';
import { tUi } from '../i18n/translations';
import { playGentleTryAgain, playPop, playSuccessChime } from '../audio/sfx';

interface ParentGateModalProps {
  open: boolean;
  onUnlock: () => void;
  onCancel: () => void;
}

function generateEquation(): { a: number; b: number } {
  const a = 4 + Math.floor(Math.random() * 6); // 4..9
  const minB = Math.max(4, 10 - a); // ensures a + b >= 10
  const b = minB + Math.floor(Math.random() * (9 - minB + 1)); // minB..9
  return { a, b };
}

export const ParentGateModal: React.FC<ParentGateModalProps> = ({
  open,
  onUnlock,
  onCancel,
}) => {
  const { lang } = useLanguage();
  const [eq, setEq] = useState<{ a: number; b: number }>(() => generateEquation());
  const [input, setInput] = useState('');
  const [wrong, setWrong] = useState(false);

  useEffect(() => {
    if (open) {
      setEq(generateEquation());
      setInput('');
      setWrong(false);
    }
  }, [open]);

  if (!open) return null;

  const expected = eq.a + eq.b;

  const handleDigit = (digit: number) => {
    if (input.length >= 2) return;
    playPop(2);
    const next = `${input}${digit}`;
    setWrong(false);
    if (next.length >= 2) {
      if (Number(next) === expected) {
        playSuccessChime();
        setInput('');
        onUnlock();
      } else {
        playGentleTryAgain();
        setWrong(true);
        setInput('');
        setEq(generateEquation());
      }
    } else {
      setInput(next);
    }
  };

  const handleBackspace = () => {
    playPop(0);
    setWrong(false);
    setInput((prev) => prev.slice(0, -1));
  };

  const handleClear = () => {
    playPop(0);
    setWrong(false);
    setInput('');
  };

  return (
    <div
      data-testid="parent-gate-modal"
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/60 backdrop-blur-sm p-4"
      onPointerDown={(e) => e.stopPropagation()}
    >
      <div className="animate-pop-in relative w-full max-w-sm rounded-[2rem] bg-white border-4 border-sky-300 shadow-2xl p-5 sm:p-6 text-center">
        <button
          type="button"
          data-testid="parent-gate-cancel"
          onClick={() => {
            playPop(0);
            onCancel();
          }}
          className="absolute top-3.5 right-3.5 w-10 h-10 rounded-full bg-slate-100 hover:bg-slate-200 flex items-center justify-center text-slate-600 cursor-pointer"
          aria-label={tUi('cancel', lang)}
        >
          <X className="w-5 h-5" />
        </button>

        <div className="mx-auto mb-2 w-12 h-12 rounded-2xl bg-sky-100 border-2 border-sky-300 flex items-center justify-center text-sky-700">
          <Lock className="w-6 h-6" />
        </div>

        <h3 className="text-xl sm:text-2xl font-black text-slate-800">
          {tUi('parentGateTitle', lang)}
        </h3>
        <p className="text-xs sm:text-sm font-semibold text-slate-500 mt-1 mb-3">
          {tUi('parentGateSubtitle', lang)}
        </p>

        <div
          className={`mb-3 rounded-2xl border-2 px-4 py-3 flex items-center justify-center gap-3 ${
            wrong
              ? 'animate-wiggle bg-amber-50 border-amber-400'
              : 'bg-sky-50 border-sky-200'
          }`}
        >
          <span
            data-testid="parent-gate-question"
            className="text-2xl sm:text-3xl font-black text-sky-950 tracking-wide"
          >
            {eq.a} + {eq.b} =
          </span>
          <span className="min-w-[3.2rem] rounded-xl bg-white border-2 border-sky-300 px-3 py-1 text-2xl sm:text-3xl font-black text-sky-700 shadow-inner">
            {input || '__'}
          </span>
        </div>

        {wrong && (
          <div
            role="status"
            className="mb-3 rounded-xl bg-amber-100 border border-amber-300 text-amber-900 font-bold text-xs sm:text-sm py-1.5 px-3"
          >
            {tUi('parentGateWrong', lang)}
          </div>
        )}

        <div className="grid grid-cols-3 gap-2 mb-3">
          {[1, 2, 3, 4, 5, 6, 7, 8, 9].map((d) => (
            <button
              key={d}
              type="button"
              data-testid={`parent-gate-digit-${d}`}
              onClick={() => handleDigit(d)}
              className="kid-btn rounded-2xl bg-sky-50 hover:bg-sky-100 border-2 border-sky-200 py-3 text-xl font-black text-sky-900 cursor-pointer"
            >
              {d}
            </button>
          ))}
          <button
            type="button"
            onClick={handleClear}
            className="kid-btn rounded-2xl bg-slate-100 hover:bg-slate-200 border-2 border-slate-200 py-3 text-sm font-black text-slate-600 cursor-pointer"
          >
            {tUi('parentGateClear', lang)}
          </button>
          <button
            type="button"
            data-testid="parent-gate-digit-0"
            onClick={() => handleDigit(0)}
            className="kid-btn rounded-2xl bg-sky-50 hover:bg-sky-100 border-2 border-sky-200 py-3 text-xl font-black text-sky-900 cursor-pointer"
          >
            0
          </button>
          <button
            type="button"
            onClick={handleBackspace}
            className="kid-btn rounded-2xl bg-slate-100 hover:bg-slate-200 border-2 border-slate-200 py-3 flex items-center justify-center text-slate-700 cursor-pointer"
            aria-label="Backspace"
          >
            <Delete className="w-5 h-5" />
          </button>
        </div>

        <button
          type="button"
          onClick={() => {
            playPop(0);
            onCancel();
          }}
          className="w-full rounded-2xl bg-slate-100 hover:bg-slate-200 text-slate-700 font-bold py-2.5 text-sm cursor-pointer"
        >
          {tUi('cancel', lang)}
        </button>
      </div>
    </div>
  );
};
