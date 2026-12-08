import React from 'react';
import { AlertTriangle } from 'lucide-react';
import { playPop } from '../audio/sfx';

interface ConfirmDialogProps {
  open: boolean;
  title: string;
  message: string;
  confirmLabel: string;
  cancelLabel: string;
  onConfirm: () => void;
  onCancel: () => void;
}

export const ConfirmDialog: React.FC<ConfirmDialogProps> = ({
  open,
  title,
  message,
  confirmLabel,
  cancelLabel,
  onConfirm,
  onCancel,
}) => {
  if (!open) return null;

  return (
    <div
      className="fixed inset-0 z-[60] flex items-center justify-center bg-slate-900/65 backdrop-blur-sm p-4"
      onPointerDown={(e) => e.stopPropagation()}
      role="alertdialog"
      aria-modal="true"
      aria-labelledby="confirm-dialog-title"
      aria-describedby="confirm-dialog-msg"
    >
      <div className="animate-pop-in w-full max-w-sm rounded-3xl bg-white border-4 border-rose-300 shadow-2xl p-6 text-center">
        <div className="mx-auto mb-3 flex items-center justify-center w-14 h-14 rounded-full bg-rose-100 text-rose-600 border-2 border-rose-200">
          <AlertTriangle className="w-8 h-8" />
        </div>

        <h3 id="confirm-dialog-title" className="text-xl font-black text-slate-800 mb-2">
          {title}
        </h3>
        <p id="confirm-dialog-msg" className="text-sm font-semibold text-slate-600 leading-relaxed mb-5">
          {message}
        </p>

        <div className="grid grid-cols-2 gap-3">
          <button
            type="button"
            onClick={(e) => {
              e.stopPropagation();
              playPop(1);
              onCancel();
            }}
            className="kid-btn rounded-2xl bg-slate-100 hover:bg-slate-200 text-slate-700 font-black py-3 px-4 border-2 border-slate-300 cursor-pointer"
          >
            {cancelLabel}
          </button>
          <button
            type="button"
            onClick={(e) => {
              e.stopPropagation();
              playPop(0);
              onConfirm();
            }}
            className="kid-btn rounded-2xl bg-rose-500 hover:bg-rose-400 text-white font-black py-3 px-4 border-2 border-rose-600 cursor-pointer"
          >
            {confirmLabel}
          </button>
        </div>
      </div>
    </div>
  );
};
