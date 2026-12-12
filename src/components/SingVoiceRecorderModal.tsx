import React, { useCallback, useEffect, useRef, useState } from 'react';
import {
  Lock,
  Mic,
  Music,
  Play,
  RotateCcw,
  Square,
  Trash2,
  Upload,
  Volume2,
  X,
} from 'lucide-react';
import { KIDS_SONGS } from '../data/songs';
import { useLanguage } from '../i18n/LanguageContext';
import { Language, tUi } from '../i18n/translations';
import {
  clearAllCustomSongVoices,
  deleteCustomSongVoice,
  listAllCustomSongKeys,
  resolveSongVoiceLang,
  saveCustomSongVoice,
} from '../storage/songVoiceDb';
import { playMergedPhraseGuide, playPhraseMelody, stopAllMelody, unlockMelodyAudio } from '../audio/melodyPlayer';
import { playPop } from '../audio/sfx';
import { ConfirmDialog } from './ConfirmDialog';

interface SingVoiceRecorderModalProps {
  open: boolean;
  initialSongId?: string;
  onClose: () => void;
  onVoicesChanged?: () => void;
}

const MAX_RECORD_MS = 15000;
const MAX_UPLOAD_BYTES = 15 * 1024 * 1024;
const TOTAL_PHRASES = KIDS_SONGS.reduce((sum, song) => sum + song.phrases.length, 0);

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

function isSupportedAudioFile(file: File): boolean {
  if (file.type && file.type.startsWith('audio/')) return true;
  return /\.(mp3|wav|m4a|aac|ogg|opus|webm|flac)$/i.test(file.name);
}

export const SingVoiceRecorderModal: React.FC<SingVoiceRecorderModalProps> = ({
  open,
  initialSongId,
  onClose,
  onVoicesChanged,
}) => {
  const { lang } = useLanguage();
  const [editLang, setEditLang] = useState<Language>(lang);
  const [selectedSongId, setSelectedSongId] = useState<string>(
    () => initialSongId || KIDS_SONGS[0].id,
  );
  const [customKeySet, setCustomKeySet] = useState<Set<string>>(() => new Set());

  const [recordingPhraseId, setRecordingPhraseId] = useState<string | null>(null);
  const [recordElapsedMs, setRecordElapsedMs] = useState(0);
  const [playingPhraseId, setPlayingPhraseId] = useState<string | null>(null);
  const [playingMelodyPhraseId, setPlayingMelodyPhraseId] = useState<string | null>(null);
  const [testingFullSong, setTestingFullSong] = useState(false);
  const [micError, setMicError] = useState(false);
  const [uploadError, setUploadError] = useState(false);
  const [confirmResetOpen, setConfirmResetOpen] = useState(false);

  const recorderRef = useRef<MediaRecorder | null>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const chunksRef = useRef<BlobPart[]>([]);
  const maxTimerRef = useRef<number | null>(null);
  const tickTimerRef = useRef<number | null>(null);
  const mountedRef = useRef(true);
  const cancelSaveRef = useRef(false);
  const fullSongTokenRef = useRef(0);

  const refreshCustomKeys = useCallback(async () => {
    const keys = await listAllCustomSongKeys();
    if (mountedRef.current) {
      setCustomKeySet(new Set(keys));
    }
  }, []);

  const stopPlaybackPreview = useCallback(() => {
    fullSongTokenRef.current++;
    stopAllMelody();
    setTestingFullSong(false);
    setPlayingPhraseId(null);
    setPlayingMelodyPhraseId(null);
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
    setRecordingPhraseId(null);
    setRecordElapsedMs(0);
  }, []);

  useEffect(() => {
    mountedRef.current = true;
    return () => {
      mountedRef.current = false;
      stopActiveRecording(true);
      fullSongTokenRef.current++;
      stopAllMelody();
    };
  }, [stopActiveRecording]);

  useEffect(() => {
    if (open) {
      setEditLang(lang);
      setSelectedSongId(
        initialSongId && KIDS_SONGS.some((s) => s.id === initialSongId)
          ? initialSongId
          : KIDS_SONGS[0].id,
      );
      setMicError(false);
      setUploadError(false);
      stopPlaybackPreview();
      refreshCustomKeys();
    } else {
      stopActiveRecording(true);
      stopPlaybackPreview();
      setConfirmResetOpen(false);
    }
  }, [open, lang, initialSongId, refreshCustomKeys, stopActiveRecording, stopPlaybackPreview]);

  useEffect(() => {
    if (open) {
      stopActiveRecording(true);
      stopPlaybackPreview();
      setUploadError(false);
      setMicError(false);
    }
  }, [open, editLang, selectedSongId, stopActiveRecording, stopPlaybackPreview]);

  if (!open) return null;

  const selectedSong = KIDS_SONGS.find((s) => s.id === selectedSongId) ?? KIDS_SONGS[0];
  const effectiveVoiceLang = resolveSongVoiceLang(editLang, selectedSong.bilingualSingable);
  const showCantoneseOnlyNote = editLang === 'en' && !selectedSong.bilingualSingable;

  const totalCustomCount = KIDS_SONGS.reduce((sum, song) => {
    const vLang = resolveSongVoiceLang(editLang, song.bilingualSingable);
    return sum + song.phrases.filter((p) => customKeySet.has(`${vLang}:${p.id}`)).length;
  }, 0);

  const handleToggleRecord = async (phraseId: string) => {
    if (recordingPhraseId === phraseId) {
      playPop(1);
      stopActiveRecording(false);
      return;
    }

    stopActiveRecording(true);
    stopPlaybackPreview();
    setMicError(false);
    setUploadError(false);
    unlockMelodyAudio();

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
          await saveCustomSongVoice(effectiveVoiceLang, phraseId, blob);
          await refreshCustomKeys();
          onVoicesChanged?.();
          if (mountedRef.current) {
            playPop(3);
          }
        }
        if (mountedRef.current) {
          setRecordingPhraseId(null);
          setRecordElapsedMs(0);
        }
      };

      const startedAt = performance.now();
      setRecordingPhraseId(phraseId);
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

  const handleUploadFile = async (phraseId: string, ev: React.ChangeEvent<HTMLInputElement>) => {
    const file = ev.target.files?.[0];
    ev.target.value = '';
    if (!file) return;

    stopActiveRecording(true);
    stopPlaybackPreview();
    setUploadError(false);
    setMicError(false);

    if (!isSupportedAudioFile(file) || file.size <= 0 || file.size > MAX_UPLOAD_BYTES) {
      setUploadError(true);
      return;
    }

    await saveCustomSongVoice(effectiveVoiceLang, phraseId, file);
    await refreshCustomKeys();
    onVoicesChanged?.();
    if (mountedRef.current) {
      playPop(3);
    }
  };

  const handlePlayPhrase = (phraseId: string) => {
    const wasSame = playingPhraseId === phraseId && !testingFullSong;
    stopActiveRecording(true);
    stopPlaybackPreview();
    if (wasSame) return;

    const phrase = selectedSong.phrases.find((p) => p.id === phraseId);
    if (!phrase) return;

    unlockMelodyAudio();
    setPlayingPhraseId(phraseId);
    const { promise } = playMergedPhraseGuide(phrase, selectedSong.bpm, {
      lang: effectiveVoiceLang,
      bilingualSingable: selectedSong.bilingualSingable,
      tempoScale: 0.9,
      withVoiceGuide: true,
      preferCustom: true,
    });
    promise.then(() => {
      if (mountedRef.current) {
        setPlayingPhraseId((curr) => (curr === phraseId ? null : curr));
      }
    });
  };

  const handlePlayMelodyCue = (phraseId: string) => {
    const wasSame = playingMelodyPhraseId === phraseId;
    stopActiveRecording(true);
    stopPlaybackPreview();
    if (wasSame) return;

    const phrase = selectedSong.phrases.find((p) => p.id === phraseId);
    if (!phrase) return;

    unlockMelodyAudio();
    setPlayingMelodyPhraseId(phraseId);
    const { promise } = playPhraseMelody(phrase, selectedSong.bpm, { tempoScale: 0.9 });
    promise.then(() => {
      if (mountedRef.current) {
        setPlayingMelodyPhraseId((curr) => (curr === phraseId ? null : curr));
      }
    });
  };

  const handleToggleFullSong = async () => {
    if (testingFullSong) {
      stopPlaybackPreview();
      return;
    }

    stopActiveRecording(true);
    stopPlaybackPreview();
    unlockMelodyAudio();

    const seqToken = ++fullSongTokenRef.current;
    setTestingFullSong(true);

    for (const phrase of selectedSong.phrases) {
      if (!mountedRef.current || fullSongTokenRef.current !== seqToken) return;
      setPlayingPhraseId(phrase.id);
      const { promise } = playMergedPhraseGuide(phrase, selectedSong.bpm, {
        lang: effectiveVoiceLang,
        bilingualSingable: selectedSong.bilingualSingable,
        tempoScale: 0.9,
        withVoiceGuide: true,
        preferCustom: true,
      });
      const completed = await promise;
      if (!completed || !mountedRef.current || fullSongTokenRef.current !== seqToken) return;
    }

    if (mountedRef.current && fullSongTokenRef.current === seqToken) {
      setTestingFullSong(false);
      setPlayingPhraseId(null);
    }
  };

  const handleDeletePhrase = async (phraseId: string) => {
    playPop(0);
    stopPlaybackPreview();
    await deleteCustomSongVoice(effectiveVoiceLang, phraseId);
    await refreshCustomKeys();
    onVoicesChanged?.();
  };

  const handleResetAllConfirmed = async () => {
    setConfirmResetOpen(false);
    stopActiveRecording(true);
    stopPlaybackPreview();
    await clearAllCustomSongVoices();
    await refreshCustomKeys();
    onVoicesChanged?.();
    playPop(1);
  };

  return (
    <div
      data-testid="sing-voice-recorder-modal"
      className="fixed inset-0 z-[60] flex items-center justify-center bg-slate-900/60 backdrop-blur-sm p-3 sm:p-4"
      onPointerDown={(e) => e.stopPropagation()}
    >
      <div className="animate-pop-in w-full max-w-2xl max-h-[92dvh] flex flex-col rounded-[2rem] bg-white border-4 border-pink-300 shadow-2xl overflow-hidden">
        {/* Modal Header */}
        <div className="flex items-center justify-between gap-2 bg-gradient-to-r from-pink-50 to-amber-50 border-b-2 border-pink-200 px-4 py-3 shrink-0">
          <div className="min-w-0">
            <h3 className="text-lg sm:text-xl font-black text-pink-950 truncate">
              🎤 {tUi('singVoiceStudioTitle', lang)}
            </h3>
            <div className="flex flex-wrap items-center gap-2 mt-0.5">
              <span className="inline-flex items-center gap-1 text-[11px] sm:text-xs font-bold text-emerald-700">
                <Lock className="w-3 h-3 shrink-0" />
                <span>{tUi('voiceStudioPrivacy', lang)}</span>
              </span>
            </div>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            <div className="flex items-center rounded-xl bg-white p-0.5 border-2 border-pink-300 shadow-inner">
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
                      ? 'bg-pink-500 text-white shadow'
                      : 'text-pink-800 hover:bg-pink-50'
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
                stopPlaybackPreview();
                onClose();
              }}
              className="flex items-center justify-center w-9 h-9 rounded-xl bg-white border-2 border-slate-200 hover:bg-slate-100 text-slate-600 cursor-pointer"
              aria-label={tUi('close', lang)}
            >
              <X className="w-5 h-5" />
            </button>
          </div>
        </div>

        {/* Song Selector Strip */}
        <div className="flex items-center gap-1.5 overflow-x-auto px-4 py-2.5 bg-slate-50/80 border-b border-slate-200 shrink-0">
          {KIDS_SONGS.map((song) => {
            const vLang = resolveSongVoiceLang(editLang, song.bilingualSingable);
            const customHere = song.phrases.filter((p) =>
              customKeySet.has(`${vLang}:${p.id}`),
            ).length;
            const active = song.id === selectedSong.id;
            return (
              <button
                key={song.id}
                type="button"
                data-testid={`song-studio-tab-${song.id}`}
                onClick={() => {
                  playPop(1);
                  setSelectedSongId(song.id);
                }}
                className={`kid-btn inline-flex items-center gap-1.5 rounded-xl px-2.5 py-1.5 text-xs font-black border-2 cursor-pointer shrink-0 ${
                  active
                    ? 'bg-pink-500 text-white border-pink-600 shadow'
                    : 'bg-white text-slate-700 border-slate-200 hover:bg-pink-50'
                }`}
              >
                <span>{song.emoji}</span>
                <span>{lang === 'yue' ? song.titleYue : song.titleEn}</span>
                <span
                  className={`rounded-full px-1.5 py-0.2 text-[10px] ${
                    active
                      ? 'bg-white/25 text-white'
                      : customHere > 0
                        ? 'bg-emerald-100 text-emerald-700'
                        : 'bg-slate-200 text-slate-600'
                  }`}
                >
                  {customHere}/{song.phrases.length}
                </span>
              </button>
            );
          })}
        </div>

        {/* Summary & Full Song Preview Bar */}
        <div className="bg-pink-50/70 border-b border-pink-100 px-4 py-2.5 flex flex-col gap-1.5 shrink-0">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <span
              data-testid="sing-voice-custom-count"
              className="rounded-full bg-white border border-pink-300 px-3 py-0.5 text-xs font-black text-pink-900"
            >
              ✨ {tUi('singVoiceStudioRecordedCount', lang)}: {totalCustomCount} / {TOTAL_PHRASES}
            </span>

            <button
              type="button"
              onClick={handleToggleFullSong}
              className={`kid-btn inline-flex items-center gap-1.5 rounded-xl font-black text-xs sm:text-sm px-3.5 py-1.5 border-2 cursor-pointer ${
                testingFullSong
                  ? 'bg-amber-400 hover:bg-amber-300 text-amber-950 border-amber-500'
                  : 'bg-pink-500 hover:bg-pink-400 text-white border-pink-600'
              }`}
            >
              {testingFullSong ? (
                <>
                  <Square className="w-3.5 h-3.5 fill-current" />
                  <span>{tUi('singVoiceStudioStopPreview', lang)}</span>
                </>
              ) : (
                <>
                  <Volume2 className="w-4 h-4" />
                  <span>{tUi('singVoiceStudioTestSong', lang)}</span>
                </>
              )}
            </button>
          </div>

          {showCantoneseOnlyNote && (
            <div className="rounded-xl bg-sky-50 border border-sky-200 px-2.5 py-1 text-[11px] font-bold text-sky-900">
              ℹ️ {tUi('singVoiceStudioCantoneseOnlyNote', lang)}
            </div>
          )}
        </div>

        {/* Mic / Upload Error Banners */}
        {micError && (
          <div className="mx-4 mt-2.5 rounded-xl bg-amber-100 border-2 border-amber-300 px-3 py-2 text-xs font-bold text-amber-950 shrink-0">
            ⚠️ {tUi('voiceStudioMicError', lang)}
          </div>
        )}
        {uploadError && (
          <div className="mx-4 mt-2.5 rounded-xl bg-rose-100 border-2 border-rose-300 px-3 py-2 text-xs font-bold text-rose-900 shrink-0">
            ⚠️ {tUi('singVoiceStudioUploadError', lang)}
          </div>
        )}

        {/* Phrase List */}
        <div className="flex-1 min-h-0 overflow-y-auto touch-pan-y px-4 py-3 space-y-2">
          {selectedSong.phrases.map((phrase, idx) => {
            const isCustom = customKeySet.has(`${effectiveVoiceLang}:${phrase.id}`);
            const isRecording = recordingPhraseId === phrase.id;
            const isPlaying = playingPhraseId === phrase.id;
            const isPlayingMelody = playingMelodyPhraseId === phrase.id;
            const primaryLyrics = effectiveVoiceLang === 'en' ? phrase.lyricsEn : phrase.lyricsYue;
            const secondaryLyrics =
              effectiveVoiceLang === 'en' ? phrase.lyricsYue : phrase.lyricsEn;

            return (
              <div
                key={phrase.id}
                data-testid={`song-phrase-row-${phrase.id}`}
                className={`flex flex-wrap sm:flex-nowrap items-center justify-between gap-2 rounded-2xl border-2 px-3 py-2.5 transition-colors ${
                  isRecording
                    ? 'bg-rose-50 border-rose-400'
                    : isPlaying
                      ? 'bg-amber-50 border-amber-400 shadow-sm'
                      : isCustom
                        ? 'bg-emerald-50/70 border-emerald-300'
                        : 'bg-slate-50/80 border-slate-200'
                }`}
              >
                <div className="flex items-center gap-2.5 min-w-0 flex-1">
                  <span className="w-6 h-6 rounded-full bg-white border border-slate-300 text-xs font-black text-slate-600 flex items-center justify-center shrink-0">
                    {idx + 1}
                  </span>
                  <span className="text-xl shrink-0">{phrase.emoji}</span>
                  <div className="min-w-0">
                    <div className="flex flex-wrap items-center gap-1.5">
                      <span className="font-black text-sm sm:text-base text-slate-800">
                        {primaryLyrics}
                      </span>
                      <span
                        className={`rounded-full px-2 py-0.5 text-[10px] font-black shrink-0 ${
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
                      {secondaryLyrics}
                    </div>
                  </div>
                </div>

                <div className="flex items-center gap-1.5 shrink-0 ml-auto">
                  <button
                    type="button"
                    onClick={() => handleToggleRecord(phrase.id)}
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

                  <label
                    className="kid-btn inline-flex items-center justify-center gap-1 rounded-xl bg-white hover:bg-violet-50 text-violet-700 border-2 border-violet-300 px-2 py-1.5 text-xs font-black cursor-pointer"
                    title={tUi('singVoiceStudioUploadAudio', lang)}
                  >
                    <Upload className="w-3.5 h-3.5" />
                    <span className="hidden sm:inline">{tUi('singVoiceStudioUploadAudio', lang)}</span>
                    <input
                      type="file"
                      accept="audio/*"
                      data-testid={`upload-song-phrase-${phrase.id}`}
                      onChange={(ev) => handleUploadFile(phrase.id, ev)}
                      className="sr-only"
                    />
                  </label>

                  <button
                    type="button"
                    onClick={() => handlePlayMelodyCue(phrase.id)}
                    title={tUi('singVoiceStudioMelodyCue', lang)}
                    aria-label={`${tUi('singVoiceStudioMelodyCue', lang)} ${primaryLyrics}`}
                    className={`kid-btn flex items-center justify-center w-8 h-8 rounded-xl border-2 cursor-pointer ${
                      isPlayingMelody
                        ? 'bg-amber-400 border-amber-500 text-amber-950'
                        : 'bg-amber-50 hover:bg-amber-100 border-amber-300 text-amber-800'
                    }`}
                  >
                    <Music className="w-4 h-4" />
                  </button>

                  <button
                    type="button"
                    data-testid={`play-song-phrase-${phrase.id}`}
                    onClick={() => handlePlayPhrase(phrase.id)}
                    aria-label={`Play ${primaryLyrics}`}
                    className={`kid-btn flex items-center justify-center w-8 h-8 rounded-xl border-2 cursor-pointer ${
                      isPlaying
                        ? 'bg-amber-400 border-amber-500 text-amber-950'
                        : 'bg-sky-100 hover:bg-sky-200 border-sky-300 text-sky-800'
                    }`}
                  >
                    <Play className="w-4 h-4 fill-current" />
                  </button>

                  {isCustom && (
                    <button
                      type="button"
                      data-testid={`delete-song-phrase-${phrase.id}`}
                      onClick={() => handleDeletePhrase(phrase.id)}
                      className="kid-btn flex items-center justify-center w-8 h-8 rounded-xl bg-white hover:bg-rose-100 border-2 border-slate-200 text-slate-500 hover:text-rose-600 cursor-pointer"
                      aria-label={`Reset ${primaryLyrics} to default`}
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
            disabled={customKeySet.size === 0}
            onClick={() => {
              playPop(0);
              setConfirmResetOpen(true);
            }}
            className="inline-flex items-center gap-1.5 rounded-xl bg-white hover:bg-rose-50 disabled:opacity-40 text-rose-600 font-black text-xs sm:text-sm px-3 py-2 border-2 border-rose-200 cursor-pointer disabled:cursor-not-allowed"
          >
            <RotateCcw className="w-4 h-4" />
            <span>{tUi('singVoiceStudioResetAll', lang)}</span>
          </button>

          <button
            type="button"
            onClick={() => {
              stopActiveRecording(true);
              stopPlaybackPreview();
              onClose();
            }}
            className="kid-btn rounded-xl bg-pink-500 hover:bg-pink-400 text-white font-black text-sm px-5 py-2 border-2 border-pink-600 cursor-pointer"
          >
            {tUi('close', lang)}
          </button>
        </div>
      </div>

      <ConfirmDialog
        open={confirmResetOpen}
        title={tUi('singVoiceStudioResetConfirmTitle', lang)}
        message={tUi('singVoiceStudioResetConfirmMsg', lang)}
        confirmLabel={tUi('confirmResetBtn', lang)}
        cancelLabel={tUi('cancel', lang)}
        onConfirm={handleResetAllConfirmed}
        onCancel={() => setConfirmResetOpen(false)}
      />
    </div>
  );
};
