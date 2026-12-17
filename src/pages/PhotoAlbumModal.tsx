import React, { useEffect, useState } from 'react';
import { Download, Trash2, X } from 'lucide-react';
import { useLanguage } from '../i18n/LanguageContext';
import { tUi } from '../i18n/translations';
import { SavedPhoto, deletePhoto, listPhotos } from '../storage/photoDb';
import { ConfirmDialog } from '../components/ConfirmDialog';
import { ParentGateModal } from '../components/ParentGateModal';
import { playPop } from '../audio/sfx';

interface PhotoAlbumModalProps {
  open: boolean;
  refreshKey: number;
  onClose: () => void;
}

export const PhotoAlbumModal: React.FC<PhotoAlbumModalProps> = ({ open, refreshKey, onClose }) => {
  const { lang } = useLanguage();
  const [photos, setPhotos] = useState<SavedPhoto[]>([]);
  const [pendingDeleteId, setPendingDeleteId] = useState<string | null>(null);
  const [gateTargetId, setGateTargetId] = useState<string | null>(null);
  const [parentUnlocked, setParentUnlocked] = useState(false);

  useEffect(() => {
    if (!open) {
      setPendingDeleteId(null);
      setGateTargetId(null);
      setParentUnlocked(false);
      return;
    }
    listPhotos().then(setPhotos);
  }, [open, refreshKey]);

  if (!open) return null;

  const handleDownload = (photo: SavedPhoto) => {
    const a = document.createElement('a');
    a.href = photo.dataUrl;
    a.download = `little-star-selfie-${photo.createdAt}.jpg`;
    a.click();
  };

  const handleRequestDelete = (photoId: string) => {
    playPop(0);
    if (parentUnlocked) {
      setPendingDeleteId(photoId);
    } else {
      setGateTargetId(photoId);
    }
  };

  const handleConfirmDelete = async () => {
    if (!pendingDeleteId) return;
    const id = pendingDeleteId;
    setPendingDeleteId(null);
    await deletePhoto(id);
    setPhotos((prev) => prev.filter((p) => p.id !== id));
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/60 backdrop-blur-sm p-4"
      onPointerDown={(e) => e.stopPropagation()}
    >
      <div className="animate-pop-in relative w-full max-w-2xl max-h-[88dvh] flex flex-col rounded-[2.5rem] bg-white border-4 border-amber-300 shadow-2xl p-5 sm:p-6">
        <div className="flex items-center justify-between mb-4">
          <h2 className="text-2xl sm:text-3xl font-black text-amber-700">
            🖼️ {tUi('photoAlbum', lang)}
          </h2>
          <button
            type="button"
            onPointerDown={() => {
              playPop(0);
              onClose();
            }}
            className="w-11 h-11 rounded-full bg-slate-100 hover:bg-slate-200 flex items-center justify-center text-slate-600 cursor-pointer"
            aria-label={tUi('close', lang)}
          >
            <X className="w-6 h-6" />
          </button>
        </div>

        <div className="flex-1 overflow-y-auto touch-pan-y pr-1">
          {photos.length === 0 ? (
            <div className="flex flex-col items-center justify-center py-14 text-center">
              <span className="text-6xl mb-3">📷</span>
              <p className="text-lg font-bold text-slate-500">{tUi('noPhotosYet', lang)}</p>
            </div>
          ) : (
            <div className="grid grid-cols-2 sm:grid-cols-3 gap-4">
              {photos.map((photo) => (
                <div
                  key={photo.id}
                  className="rounded-2xl overflow-hidden border-2 border-amber-200 bg-amber-50 shadow-sm"
                >
                  <img src={photo.dataUrl} alt="Saved selfie" className="w-full aspect-square object-cover" />
                  <div className="flex items-center justify-between p-2">
                    <button
                      type="button"
                      onClick={() => handleDownload(photo)}
                      className="flex items-center gap-1 rounded-xl bg-sky-500 text-white font-bold text-xs px-2.5 py-1.5 cursor-pointer"
                    >
                      <Download className="w-4 h-4" />
                      <span>{tUi('download', lang)}</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => handleRequestDelete(photo.id)}
                      className="rounded-xl bg-rose-100 hover:bg-rose-200 text-rose-600 p-1.5 cursor-pointer"
                      aria-label="Delete photo"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>

        <p className="text-xs font-semibold text-slate-400 text-center mt-3">
          {tUi('privacyNote', lang)}
        </p>
      </div>

      <ParentGateModal
        open={gateTargetId !== null}
        onUnlock={() => {
          const id = gateTargetId;
          setParentUnlocked(true);
          setGateTargetId(null);
          if (id) setPendingDeleteId(id);
        }}
        onCancel={() => setGateTargetId(null)}
      />

      <ConfirmDialog
        open={pendingDeleteId !== null}
        title={tUi('confirmDeletePhotoTitle', lang)}
        message={tUi('confirmDeletePhotoMessage', lang)}
        confirmLabel={tUi('confirmDeleteBtn', lang)}
        cancelLabel={tUi('cancel', lang)}
        onConfirm={handleConfirmDelete}
        onCancel={() => setPendingDeleteId(null)}
      />
    </div>
  );
};
