import React, { useCallback, useEffect, useRef, useState } from 'react';
import { Lock, Mic, Play, RotateCcw, Square, Trash2, Volume2, X } from 'lucide-react';
import {
  DEFAULT_PUT_TEMPLATE,
  SpeechTokenGroup,
  getSpeechToken,
  getSpeechTokensForLanguage,
} from '../data/speechGameData';
import { useLanguage } from '../i18n/LanguageContext';
import { Language, UiTextKey, tUi } from '../i18n/translations';
import {
  clearAllCustomTokenVoices,
  deleteCustomTokenVoice,
  listCustomTokenIds,
  saveCustomTokenVoice,
} from '../storage/speechVoiceDb';
import {
  clearSpeechTokenCache,
  invalidateSpeechTokenCache,
  playSpeechToken,
  playSpeechTokenSequence,
  stopSpeechSequence,
  unlockSpeechAudio,
} from '../audio/speechTokenPlayer';
import { playPop } from '../audio/sfx';
import { ConfirmDialog } from './ConfirmDialog';

interface SpeechVoiceRecorderModalProps {
  open: boolean;
  onClose: () => void;
  onVoicesChanged?: () => void;
}

const GROUPS: { id: SpeechTokenGroup; emoji: string; labelKey: UiTextKey }[] = [
  { id: 'actor', emoji: '👤', labelKey: 'voiceStudioTabActors' },
  { id: 'object', emoji: '🍎', labelKey: 'voiceStudioTabObjects' },
  { id: 'container', emoji: '🍽️', labelKey: 'voiceStudioTabContainers' },
  { id: 'grammar', emoji: '🔗', labelKey: 'voiceStudioTabGrammar' },
];

const MAX_RECORD_MS = 3500;

function pickBestMimeType(): string | undefined {
  if (typeof MediaRecorder === 'undefined' || typeof MediaRecorder.isTypeSupported !== 'function') {
    return undefined;
  }
  const candidates = [
    'audio/mp4',
    'audio/webm;codecs=opus',
    'audio/webm',
    'audio/ogg;codecs=opus',
  ];
  return candidates.find((m) => MediaRecorder.isTypeSupported(m));
}

export const SpeechVoiceRecorderModal: React.FC<SpeechVoiceRecorderModalProps> = ({
  open,
  onClose,
  onVoicesChanged,
}) => {
  const { lang } = useLanguage();
  const [editLang, setEditLang] = useState<Language>(lang);
  const [group, setGroup] = useState<SpeechTokenGroup>('actor');
  const [customIds, setCustomIds] = useState<Set<string>>(() => new Set());

  const [recordingTokenId, setRecordingTokenId] = useState<string | null>(null);
  const [recordElapsedMs, setRecordElapsedMs] = useState(0);
  const [playingTokenId, setPlayingTokenId] = useState<string | null>(null);
  const [testSeqTokens, setTestSeqTokens] = useState<string[] | null>(null);
  const [testActiveIdx, setTestActiveIdx] = useState(-1);
  const [micError, setMicError] = useState(false);
  const [confirmResetOpen, setConfirmResetOpen] = useState(false);

  const recorderRef = useRef<MediaRecorder | null>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const chunksRef = useRef<BlobPart[]>([]);
  const maxTimerRef = useRef<number | null>(null);
  const tickTimerRef = useRef<number | null>(null);
  const mountedRef = useRef(true);
  const cancelSaveRef = useRef(false);

  const refreshCustomIds = useCallback(async (targetLang: Language) => {
    const ids = await listCustomTokenIds(targetLang);
    if (mountedRef.current) {
      setCustomIds(new Set(ids));
    }
  }, []);

  const stopActiveRecording = useCallback((discard = false) => {
    if (maxTimerRef.current !== null) {
      window.clearTimeout(maxTimerRef.current);
      maxTimerRef.current = null;
    }
    if (tickTimerRef.current !== null) {
      window.clearInterval(tickTimerRef.current);
      tickTimerRef.current = null;
    }
    if (discard) {
      cancelSaveRef.current = true;
    }
    const rec = recorderRef.current;
    if (rec && rec.state !== 'inactive') {
      try {
        rec.stop();
      } catch {
        // ignore
      }
    }
    recorderRef.current = null;
    if (streamRef.current) {
      streamRef.current.getTracks().forEach((tr) => tr.stop());
      streamRef.current = null;
    }
    setRecordingTokenId(null);
    setRecordElapsedMs(0);
  }, []);

  useEffect(() => {
    mountedRef.current = true;
    return () => {
      mountedRef.current = false;
      stopActiveRecording(true);
      stopSpeechSequence();
    };
  }, [stopActiveRecording]);

  useEffect(() => {
    if (open) {
      setEditLang(lang);
      setMicError(false);
      setTestSeqTokens(null);
      setTestActiveIdx(-1);
      setPlayingTokenId(null);
      refreshCustomIds(lang);
    } else {
      stopActiveRecording(true);
      stopSpeechSequence();
      setConfirmResetOpen(false);
    }
  }, [open, lang, refreshCustomIds, stopActiveRecording]);

  useEffect(() => {
    if (open) {
      stopActiveRecording(true);
      stopSpeechSequence();
      setTestSeqTokens(null);
      setTestActiveIdx(-1);
      setPlayingTokenId(null);
      refreshCustomIds(editLang);
    }
  }, [open, editLang, refreshCustomIds, stopActiveRecording]);

  if (!open) return null;

  const langTokens = getSpeechTokensForLanguage(editLang);
  const recordedCount = langTokens.filter((t) => customIds.has(t.id)).length;
  const sampleIds = DEFAULT_PUT_TEMPLATE.buildTokens(
    {
      actorId: 'chick',
      objectId: 'apple',
      recipientId: 'you',
      containerId: 'plate',
    },
    editLang,
  );

  const handleToggleRecord = async (tokenId: string) => {
    if (recordingTokenId === tokenId) {
      playPop(1);
      stopActiveRecording(false);
      return;
    }

    stopActiveRecording(true);
    stopSpeechSequence();
    setPlayingTokenId(null);
    setTestSeqTokens(null);
    setTestActiveIdx(-1);
    setMicError(false);
    unlockSpeechAudio();

    if (
      (typeof window !== 'undefined' && !window.isSecureContext) ||
      !navigator.mediaDevices?.getUserMedia ||
      typeof MediaRecorder === 'undefined'
    ) {
      setMicError(true);
      return;
    }

    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true, video: false });
      if (!mountedRef.current) {
        stream.getTracks().forEach((tr) => tr.stop());
        return;
      }
      streamRef.current = stream;
      chunksRef.current = [];
      cancelSaveRef.current = false;

      const mimeType = pickBestMimeType();
      const rec = mimeType ? new MediaRecorder(stream, { mimeType }) : new MediaRecorder(stream);
      recorderRef.current = rec;

      rec.ondataavailable = (ev) => {
        if (ev.data && ev.data.size > 0) {
          chunksRef.current.push(ev.data);
        }
      };

      rec.onstop = async () => {
        stream.getTracks().forEach((tr) => tr.stop());
        if (streamRef.current === stream) {
          streamRef.current = null;
        }
        const shouldSave = !cancelSaveRef.current;
        const blobType = rec.mimeType || mimeType || 'audio/webm';
        const blob = new Blob(chunksRef.current, { type: blobType });
        chunksRef.current = [];

        if (shouldSave && blob.size > 120) {
          await saveCustomTokenVoice(editLang, tokenId, blob);
          invalidateSpeechTokenCache(editLang, tokenId);
          await refreshCustomIds(editLang);
          onVoicesChanged?.();
          if (mountedRef.current) {
            playPop(3);
          }
        }
        if (mountedRef.current) {
          setRecordingTokenId(null);
          setRecordElapsedMs(0);
        }
      };

      const startedAt = performance.now();
      setRecordingTokenId(tokenId);
      setRecordElapsedMs(0);
      rec.start();

      tickTimerRef.current = window.setInterval(() => {
        if (mountedRef.current) {
          setRecordElapsedMs(Math.min(MAX_RECORD_MS, performance.now() - startedAt));
        }
      }, 100);

      maxTimerRef.current = window.setTimeout(() => {
        stopActiveRecording(false);
      }, MAX_RECORD_MS);
    } catch {
      stopActiveRecording(true);
      setMicError(true);
    }
  };

  const handlePlayToken = (tokenId: string) => {
    stopActiveRecording(true);
    stopSpeechSequence();
    setTestSeqTokens(null);
    setTestActiveIdx(-1);
    unlockSpeechAudio();
    setPlayingTokenId(tokenId);
    const { promise } = playSpeechToken(tokenId, editLang);
    promise.then(() => {
      if (mountedRef.current) {
        setPlayingTokenId((curr) => (curr === tokenId ? null : curr));
      }
    });
  };

  const handleTestSentence = () => {
    stopActiveRecording(true);
    stopSpeechSequence();
    setPlayingTokenId(null);
    unlockSpeechAudio();
    setTestSeqTokens(sampleIds);
    setTestActiveIdx(-1);
    const { promise } = playSpeechTokenSequence(sampleIds, editLang, {
      pace: 'normal',
      onTokenIndex: (idx) => {
        if (mountedRef.current) setTestActiveIdx(idx);
      },
    });
    promise.then(() => {
      if (mountedRef.current) {
        setTestActiveIdx(-1);
      }
    });
  };

  const handleDeleteToken = async (tokenId: string) => {
    playPop(0);
    await deleteCustomTokenVoice(editLang, tokenId);
    invalidateSpeechTokenCache(editLang, tokenId);
    await refreshCustomIds(editLang);
    onVoicesChanged?.();
  };

  const handleResetAllConfirmed = async () => {
    setConfirmResetOpen(false);
    stopActiveRecording(true);
    stopSpeechSequence();
    await clearAllCustomTokenVoices();
    clearSpeechTokenCache();
    await refreshCustomIds(editLang);
    onVoicesChanged?.();
    playPop(1);
  };

  const visibleTokens = langTokens.filter((t) => t.group === group);

  return (
    <div
      className="fixed inset-0 z-[60] flex items-center justify-center bg-slate-900/60 backdrop-blur-sm p-3 sm:p-4"
      onPointerDown={(e) => e.stopPropagation()}
    >
      <div className="animate-pop-in w-full max-w-2xl max-h-[92dvh] flex flex-col rounded-[2rem] bg-white border-4 border-teal-300 shadow-2xl overflow-hidden">
        {/* Modal Header */}
        <div className="flex items-center justify-between gap-2 bg-gradient-to-r from-teal-50 to-sky-50 border-b-2 border-teal-200 px-4 py-3 shrink-0">
          <div className="min-w-0">
            <h3 className="text-lg sm:text-xl font-black text-teal-950 truncate">
              🎤 {tUi('voiceStudioTitle', lang)}
            </h3>
            <div className="flex flex-wrap items-center gap-2 mt-0.5">
              <span className="inline-flex items-center gap-1 text-[11px] sm:text-xs font-bold text-emerald-700">
                <Lock className="w-3 h-3 shrink-0" />
                <span>{tUi('voiceStudioPrivacy', lang)}</span>
              </span>
            </div>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            {/* Inline Language Switcher for Recording Target */}
            <div className="flex items-center rounded-xl bg-white p-0.5 border-2 border-teal-300 shadow-inner">
              {(['yue', 'en'] as Language[]).map((l) => (
                <button
                  key={l}
                  type="button"
                  onClick={() => {
                    playPop(1);
                    setEditLang(l);
                  }}
                  className={`rounded-lg px-2 py-1 text-xs font-black cursor-pointer transition-all ${
                    editLang === l
                      ? 'bg-teal-500 text-white shadow'
                      : 'text-teal-800 hover:bg-teal-50'
                  }`}
                >
                  {l === 'yue' ? '廣東話' : 'EN'}
                </button>
              ))}
            </div>

            <button
              type="button"
              onClick={() => {
                stopActiveRecording(true);
                stopSpeechSequence();
                onClose();
              }}
              className="flex items-center justify-center w-9 h-9 rounded-xl bg-white border-2 border-slate-200 hover:bg-slate-100 text-slate-600 cursor-pointer"
              aria-label={tUi('close', lang)}
            >
              <X className="w-5 h-5" />
            </button>
          </div>
        </div>

        {/* Test Full Sentence Strip + Custom Count */}
        <div className="bg-teal-50/70 border-b border-teal-100 px-4 py-2.5 flex flex-col gap-2 shrink-0">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <span className="rounded-full bg-white border border-teal-300 px-3 py-0.5 text-xs font-black text-teal-900">
              ✨ {tUi('voiceStudioRecordedCount', lang)}: {recordedCount} / {langTokens.length}
            </span>
            <button
              type="button"
              onClick={handleTestSentence}
              className="kid-btn inline-flex items-center gap-1.5 rounded-xl bg-teal-500 hover:bg-teal-400 text-white font-black text-xs sm:text-sm px-3.5 py-1.5 border-2 border-teal-600 cursor-pointer"
            >
              <Volume2 className="w-4 h-4" />
              <span>{tUi('voiceStudioTestSentence', lang)}</span>
            </button>
          </div>

          <div className="flex flex-wrap items-center gap-1.5">
            {(testSeqTokens ?? sampleIds).map((id, idx) => {
              const tok = getSpeechToken(id);
              const isCustom = customIds.has(id);
              const isActive = idx === testActiveIdx;
              return (
                <span
                  key={`${id}_${idx}`}
                  className={`inline-flex items-center gap-1 rounded-xl px-2 py-0.5 text-xs font-black border transition-all ${
                    isActive
                      ? 'bg-yellow-300 border-amber-500 text-amber-950 scale-110 shadow'
                      : isCustom
                        ? 'bg-emerald-100 border-emerald-400 text-emerald-900'
                        : 'bg-white border-slate-200 text-slate-700'
                  }`}
                >
                  <span>
                    {editLang === 'yue' ? `（${tok.labelYue}）` : `(${tok.labelEn})`}
                  </span>
                </span>
              );
            })}
          </div>
        </div>

        {/* Mic Error Banner */}
        {micError && (
          <div className="mx-4 mt-3 rounded-xl bg-amber-100 border-2 border-amber-300 px-3 py-2 text-xs font-bold text-amber-950 shrink-0">
            ⚠️ {tUi('voiceStudioMicError', lang)}
          </div>
        )}

        {/* Group Filter Tabs */}
        <div className="flex items-center gap-1.5 overflow-x-auto px-4 py-2.5 border-b border-slate-100 shrink-0">
          {GROUPS.map((g) => {
            const count = langTokens.filter((t) => t.group === g.id).length;
            const active = group === g.id;
            return (
              <button
                key={g.id}
                type="button"
                onClick={() => {
                  playPop(1);
                  setGroup(g.id);
                }}
                className={`kid-btn inline-flex items-center gap-1 rounded-xl px-3 py-1.5 text-xs sm:text-sm font-black border-2 cursor-pointer shrink-0 ${
                  active
                    ? 'bg-sky-500 text-white border-sky-600 shadow'
                    : 'bg-slate-50 text-slate-700 border-slate-200 hover:bg-sky-50'
                }`}
              >
                <span>{g.emoji}</span>
                <span>{tUi(g.labelKey, lang)}</span>
                <span
                  className={`rounded-full px-1.5 py-0.2 text-[11px] ${
                    active ? 'bg-white/25 text-white' : 'bg-slate-200 text-slate-600'
                  }`}
                >
                  {count}
                </span>
              </button>
            );
          })}
        </div>

        {/* Token List */}
        <div className="flex-1 min-h-0 overflow-y-auto touch-pan-y px-4 py-3 space-y-2">
          {visibleTokens.map((tok) => {
            const isCustom = customIds.has(tok.id);
            const isRecording = recordingTokenId === tok.id;
            const isPlaying = playingTokenId === tok.id;
            const displayLabel = editLang === 'yue' ? tok.labelYue : tok.labelEn;
            const secondaryLabel = editLang === 'yue' ? tok.labelEn : tok.labelYue;

            return (
              <div
                key={tok.id}
                className={`flex items-center justify-between gap-2 rounded-2xl border-2 px-3 py-2 transition-colors ${
                  isRecording
                    ? 'bg-rose-50 border-rose-400'
                    : isCustom
                      ? 'bg-emerald-50/70 border-emerald-300'
                      : 'bg-slate-50/80 border-slate-200'
                }`}
              >
                <div className="flex items-center gap-2.5 min-w-0">
                  <span className="text-2xl shrink-0">{tok.emoji || '💬'}</span>
                  <div className="min-w-0">
                    <div className="flex items-center gap-1.5">
                      <span className="font-black text-sm sm:text-base text-slate-800 truncate">
                        {displayLabel}
                      </span>
                      <span
                        className={`rounded-full px-2 py-0.5 text-[10px] font-black ${
                          isCustom
                            ? 'bg-emerald-500 text-white'
                            : 'bg-slate-200 text-slate-600'
                        }`}
                      >
                        {isCustom
                          ? `✨ ${tUi('voiceStudioCustomBadge', lang)}`
                          : tUi('voiceStudioDefaultBadge', lang)}
                      </span>
                    </div>
                    <div className="text-[11px] font-bold text-slate-400 truncate">
                      {secondaryLabel}
                    </div>
                  </div>
                </div>

                <div className="flex items-center gap-1.5 shrink-0">
                  <button
                    type="button"
                    onClick={() => handleToggleRecord(tok.id)}
                    className={`kid-btn inline-flex items-center gap-1 rounded-xl px-2.5 py-1.5 text-xs font-black border-2 cursor-pointer ${
                      isRecording
                        ? 'bg-rose-500 text-white border-rose-600 animate-pulse'
                        : 'bg-white hover:bg-rose-50 text-rose-600 border-rose-300'
                    }`}
                  >
                    {isRecording ? (
                      <>
                        <Square className="w-3.5 h-3.5 fill-current" />
                        <span>
                          {tUi('voiceStudioStop', lang)} {(recordElapsedMs / 1000).toFixed(1)}s
                        </span>
                      </>
                    ) : (
                      <>
                        <Mic className="w-3.5 h-3.5" />
                        <span>{tUi('voiceStudioRecord', lang)}</span>
                      </>
                    )}
                  </button>

                  <button
                    type="button"
                    onClick={() => handlePlayToken(tok.id)}
                    className={`kid-btn flex items-center justify-center w-9 h-9 rounded-xl border-2 cursor-pointer ${
                      isPlaying
                        ? 'bg-amber-400 border-amber-500 text-amber-950'
                        : 'bg-sky-100 hover:bg-sky-200 border-sky-300 text-sky-800'
                    }`}
                    aria-label={`Play ${displayLabel}`}
                  >
                    <Play className="w-4 h-4 fill-current" />
                  </button>

                  {isCustom && (
                    <button
                      type="button"
                      onClick={() => handleDeleteToken(tok.id)}
                      className="kid-btn flex items-center justify-center w-9 h-9 rounded-xl bg-white hover:bg-rose-100 border-2 border-slate-200 text-slate-500 hover:text-rose-600 cursor-pointer"
                      aria-label={`Reset ${displayLabel} to default`}
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  )}
                </div>
              </div>
            );
          })}
        </div>

        {/* Footer Actions */}
        <div className="flex flex-wrap items-center justify-between gap-2 bg-slate-50 border-t border-slate-200 px-4 py-3 shrink-0">
          <button
            type="button"
            disabled={customIds.size === 0}
            onClick={() => {
              playPop(0);
              setConfirmResetOpen(true);
            }}
            className="inline-flex items-center gap-1.5 rounded-xl bg-white hover:bg-rose-50 disabled:opacity-40 text-rose-600 font-black text-xs sm:text-sm px-3 py-2 border-2 border-rose-200 cursor-pointer disabled:cursor-not-allowed"
          >
            <RotateCcw className="w-4 h-4" />
            <span>{tUi('voiceStudioResetAll', lang)}</span>
          </button>

          <button
            type="button"
            onClick={() => {
              stopActiveRecording(true);
              stopSpeechSequence();
              onClose();
            }}
            className="kid-btn rounded-xl bg-teal-500 hover:bg-teal-400 text-white font-black text-sm px-5 py-2 border-2 border-teal-600 cursor-pointer"
          >
            {tUi('close', lang)}
          </button>
        </div>
      </div>

      <ConfirmDialog
        open={confirmResetOpen}
        title={tUi('voiceStudioResetConfirmTitle', lang)}
        message={tUi('voiceStudioResetConfirmMsg', lang)}
        confirmLabel={tUi('confirmResetBtn', lang)}
        cancelLabel={tUi('cancel', lang)}
        onConfirm={handleResetAllConfirmed}
        onCancel={() => setConfirmResetOpen(false)}
      />
    </div>
  );
};
