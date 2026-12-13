import React, { useCallback, useEffect, useLayoutEffect, useRef, useState } from 'react';
import confetti from 'canvas-confetti';
import { Eye, EyeOff, Mic, Play, SkipForward, Volume2 } from 'lucide-react';
import {
  OBJECT_THEMES,
  ObjectThemeId,
  SpeechObject,
  SpeechRound,
  buildDemoTokens,
  buildTaskTokens,
  generateSpeechRound,
  getSpeechToken,
} from '../data/speechGameData';
import { computeTalkPlaceStageLayout } from './talkPlaceLayout';
import { useLanguage } from '../i18n/LanguageContext';
import { UiTextKey, tUi } from '../i18n/translations';
import {
  MascotId,
  ProgressState,
  loadProgress,
  updateProgress,
} from '../storage/progressStore';
import { MascotSvg } from '../components/Mascots';
import { RoundCompleteOverlay } from '../components/RoundCompleteOverlay';
import { SpeechVoiceRecorderModal } from '../components/SpeechVoiceRecorderModal';
import { playGentleTryAgain, playPop, playSuccessChime } from '../audio/sfx';
import { playRandomPraise, stopVoice } from '../audio/audioManager';
import {
  SpeechPace,
  playSpeechToken,
  playSpeechTokenSequence,
  stopSpeechSequence,
  unlockSpeechAudio,
} from '../audio/speechTokenPlayer';

interface TalkPlaceGameProps {
  mascot: MascotId;
  avatarDataUrl: string | null;
  paused: boolean;
  skipDemo: boolean;
  onChangeSkipDemo: (skip: boolean) => void;
  onEarnStar: () => void;
  onOpenPhotoBooth: () => void;
  onGoHome: () => void;
}

type GamePhase =
  | 'demo_speak'
  | 'demo_animate'
  | 'task_speak'
  | 'task_play'
  | 'feedback_correct'
  | 'complete';

const TOTAL_ROUNDS = 5;

const THEME_LABEL_KEYS: Record<ObjectThemeId | 'mixed', UiTextKey> = {
  fruits: 'talkPlaceThemeFruits',
  snacks: 'talkPlaceThemeSnacks',
  toys: 'talkPlaceThemeToys',
  everyday: 'talkPlaceThemeEveryday',
  mixed: 'talkPlaceThemeMixed',
};

interface DragState {
  obj: SpeechObject;
  x: number;
  y: number;
  isTouch: boolean;
}

export const TalkPlaceGame: React.FC<TalkPlaceGameProps> = ({
  mascot,
  avatarDataUrl,
  paused,
  skipDemo,
  onChangeSkipDemo,
  onEarnStar,
  onOpenPhotoBooth,
  onGoHome,
}) => {
  const { lang, setCurrentPrompt } = useLanguage();

  const initialPrefsRef = useRef<ProgressState | null>(null);
  if (!initialPrefsRef.current) {
    initialPrefsRef.current = loadProgress();
  }
  const initialPrefs = initialPrefsRef.current;

  const [theme, setTheme] = useState<ObjectThemeId | 'mixed'>(initialPrefs.talkPlaceTheme);
  const [choiceCount, setChoiceCount] = useState<2 | 3 | 4>(initialPrefs.talkPlaceChoiceCount);
  const [pace, setPace] = useState<SpeechPace>(initialPrefs.talkPlacePace);
  const [showTokenStrip, setShowTokenStrip] = useState<boolean>(initialPrefs.talkPlaceShowWords);
  const [recorderOpen, setRecorderOpen] = useState(false);

  const [roundNum, setRoundNum] = useState(1);
  const [round, setRound] = useState<SpeechRound>(() =>
    generateSpeechRound({
      theme: initialPrefs.talkPlaceTheme,
      choiceCount: initialPrefs.talkPlaceChoiceCount,
      containerId: 'plate',
    }),
  );
  const [phase, setPhase] = useState<GamePhase>(() => (skipDemo ? 'task_speak' : 'demo_speak'));
  const [activeTokenIdx, setActiveTokenIdx] = useState(-1);
  const [demoFlying, setDemoFlying] = useState(false);
  const [selectedObjectId, setSelectedObjectId] = useState<string | null>(null);
  const [placedPair, setPlacedPair] = useState<{ objectId: string; recipientId: string } | null>(
    null,
  );
  const [wrongAttempts, setWrongAttempts] = useState(0);
  const [feedbackMsg, setFeedbackMsg] = useState<string | null>(null);
  const [dragState, setDragState] = useState<DragState | null>(null);
  const [hoveredRecipientId, setHoveredRecipientId] = useState<string | null>(null);
  const [stageSize, setStageSize] = useState<{ width: number; height: number }>(() => {
    if (typeof window === 'undefined') return { width: 960, height: 480 };
    return {
      width: Math.min(1320, Math.max(280, window.innerWidth - 32)),
      height: Math.max(220, window.innerHeight - 210),
    };
  });

  const mountedRef = useRef(true);
  const langRef = useRef(lang);
  langRef.current = lang;
  const paceRef = useRef(pace);
  paceRef.current = pace;
  const pausedRef = useRef(paused || recorderOpen);
  pausedRef.current = paused || recorderOpen;
  const skipDemoRef = useRef(skipDemo);
  skipDemoRef.current = skipDemo;

  const roundRef = useRef(round);
  roundRef.current = round;
  const roundNumRef = useRef(roundNum);
  roundNumRef.current = roundNum;
  const phaseRef = useRef(phase);
  phaseRef.current = phase;
  const themeRef = useRef(theme);
  themeRef.current = theme;
  const choiceCountRef = useRef(choiceCount);
  choiceCountRef.current = choiceCount;
  const prevTargetKeyRef = useRef<string | undefined>(undefined);

  const runTokenRef = useRef(0);
  const timerRef = useRef<number | null>(null);
  const stageRef = useRef<HTMLDivElement | null>(null);
  const recipientRefs = useRef<Record<string, HTMLButtonElement | null>>({});
  const wasPausedRef = useRef(false);

  useLayoutEffect(() => {
    const el = stageRef.current;
    if (!el) return;

    const measure = () => {
      const nextW = el.clientWidth;
      const nextH = el.clientHeight;
      if (nextW > 0 && nextH > 0) {
        setStageSize((prev) =>
          prev.width === nextW && prev.height === nextH ? prev : { width: nextW, height: nextH },
        );
      }
    };

    measure();

    let ro: ResizeObserver | null = null;
    if (typeof ResizeObserver !== 'undefined') {
      ro = new ResizeObserver(measure);
      ro.observe(el);
    }
    window.addEventListener('resize', measure);

    return () => {
      ro?.disconnect();
      window.removeEventListener('resize', measure);
    };
  }, []);

  const clearPhaseRun = useCallback(() => {
    runTokenRef.current++;
    stopSpeechSequence();
    stopVoice();
    if (timerRef.current !== null) {
      window.clearTimeout(timerRef.current);
      timerRef.current = null;
    }
  }, []);

  const startTaskPhase = useCallback((targetRound: SpeechRound) => {
    if (!mountedRef.current || pausedRef.current) return;
    runTokenRef.current++;
    const token = runTokenRef.current;

    setPhase('task_speak');
    setActiveTokenIdx(-1);
    setSelectedObjectId(null);
    setPlacedPair(null);
    setFeedbackMsg(null);
    setDemoFlying(false);

    const tokens = buildTaskTokens(targetRound, langRef.current);
    const { promise } = playSpeechTokenSequence(tokens, langRef.current, {
      pace: paceRef.current,
      onTokenIndex: (idx) => {
        if (mountedRef.current && runTokenRef.current === token) {
          setActiveTokenIdx(idx);
        }
      },
    });

    promise.then((finished) => {
      if (!mountedRef.current || runTokenRef.current !== token || !finished) return;
      setActiveTokenIdx(-1);
      setPhase('task_play');
    });
  }, []);

  const startDemoPhase = useCallback(
    (targetRound: SpeechRound) => {
      if (!mountedRef.current || pausedRef.current) return;
      runTokenRef.current++;
      const token = runTokenRef.current;

      setPhase('demo_speak');
      setActiveTokenIdx(-1);
      setDemoFlying(false);
      setSelectedObjectId(null);
      setPlacedPair(null);
      setWrongAttempts(0);
      setFeedbackMsg(null);

      const tokens = buildDemoTokens(targetRound, langRef.current);
      const { promise } = playSpeechTokenSequence(tokens, langRef.current, {
        pace: paceRef.current,
        onTokenIndex: (idx) => {
          if (!mountedRef.current || runTokenRef.current !== token) return;
          setActiveTokenIdx(idx);
          if (idx >= 2) {
            setDemoFlying(true);
          }
        },
      });

      promise.then((finished) => {
        if (!mountedRef.current || runTokenRef.current !== token || !finished) return;
        setActiveTokenIdx(-1);
        setPhase('demo_animate');
        setDemoFlying(true);
        playPop(3);

        timerRef.current = window.setTimeout(() => {
          if (!mountedRef.current || runTokenRef.current !== token || pausedRef.current) return;
          startTaskPhase(targetRound);
        }, 1050);
      });
    },
    [startTaskPhase],
  );

  // Initial mount & cleanup
  useEffect(() => {
    mountedRef.current = true;
    setCurrentPrompt(null);
    unlockSpeechAudio();
    if (skipDemoRef.current) {
      startTaskPhase(roundRef.current);
    } else {
      startDemoPhase(roundRef.current);
    }

    return () => {
      mountedRef.current = false;
      clearPhaseRun();
      setCurrentPrompt(null);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Handle pause / Voice Studio modal open-close cleanly
  const effectivePaused = paused || recorderOpen;
  useEffect(() => {
    if (effectivePaused) {
      wasPausedRef.current = true;
      clearPhaseRun();
    } else if (wasPausedRef.current) {
      wasPausedRef.current = false;
      const currPhase = phaseRef.current;
      if (currPhase === 'demo_speak' || currPhase === 'demo_animate') {
        if (skipDemoRef.current) {
          startTaskPhase(roundRef.current);
        } else {
          startDemoPhase(roundRef.current);
        }
      } else if (currPhase === 'task_speak' || currPhase === 'task_play') {
        startTaskPhase(roundRef.current);
      }
    }
  }, [effectivePaused, clearPhaseRun, startDemoPhase, startTaskPhase]);

  const startFreshRound = useCallback(
    (nextNum: number, nextTheme: ObjectThemeId | 'mixed', nextChoices: 2 | 3 | 4) => {
      clearPhaseRun();
      const nextRound = generateSpeechRound({
        theme: nextTheme,
        choiceCount: nextChoices,
        containerId: nextNum === 1 ? 'plate' : undefined,
        previousTargetKey: prevTargetKeyRef.current,
      });
      prevTargetKeyRef.current = `${nextRound.task.targetObject.id}:${nextRound.task.targetRecipient.id}`;
      setWrongAttempts(0);
      setRoundNum(nextNum);
      setRound(nextRound);
      if (skipDemoRef.current) {
        startTaskPhase(nextRound);
      } else {
        startDemoPhase(nextRound);
      }
    },
    [clearPhaseRun, startDemoPhase, startTaskPhase],
  );

  const submitPlacement = useCallback(
    (objectId: string, recipientId: string) => {
      const currPhase = phaseRef.current;
      if (currPhase !== 'task_speak' && currPhase !== 'task_play') return;

      const currRound = roundRef.current;
      clearPhaseRun();
      const token = ++runTokenRef.current;
      setSelectedObjectId(null);
      setDragState(null);
      setHoveredRecipientId(null);

      const isObjCorrect = objectId === currRound.task.targetObject.id;
      const isRecCorrect = recipientId === currRound.task.targetRecipient.id;

      if (isObjCorrect && isRecCorrect) {
        setPhase('feedback_correct');
        setPlacedPair({ objectId, recipientId });
        setFeedbackMsg(null);
        setActiveTokenIdx(-1);
        playSuccessChime();
        confetti({
          particleCount: 55,
          spread: 70,
          origin: { y: 0.56 },
        });
        playRandomPraise(langRef.current);

        timerRef.current = window.setTimeout(() => {
          if (!mountedRef.current || runTokenRef.current !== token) return;
          const currNum = roundNumRef.current;
          if (currNum >= TOTAL_ROUNDS) {
            setPhase('complete');
            onEarnStar();
          } else {
            startFreshRound(currNum + 1, themeRef.current, choiceCountRef.current);
          }
        }, 1600);
        return;
      }

      // Gentle specific redirect + replay task audio
      playGentleTryAgain();
      setWrongAttempts((prev) => prev + 1);
      setPhase('task_play');
      setFeedbackMsg(
        !isObjCorrect
          ? tUi('talkPlaceWrongObject', langRef.current)
          : tUi('talkPlaceWrongRecipient', langRef.current),
      );

      timerRef.current = window.setTimeout(() => {
        if (!mountedRef.current || runTokenRef.current !== token || pausedRef.current) return;
        const tokens = buildTaskTokens(currRound, langRef.current);
        const { promise } = playSpeechTokenSequence(tokens, langRef.current, {
          pace: paceRef.current,
          onTokenIndex: (idx) => {
            if (mountedRef.current && runTokenRef.current === token) {
              setActiveTokenIdx(idx);
            }
          },
        });
        promise.then((finished) => {
          if (mountedRef.current && runTokenRef.current === token && finished) {
            setActiveTokenIdx(-1);
          }
        });
      }, 450);
    },
    [clearPhaseRun, onEarnStar, startFreshRound],
  );

  const findRecipientUnderPoint = (x: number, y: number): string | null => {
    const pad = 24;
    let bestId: string | null = null;
    let bestDistSq = Infinity;

    for (const rec of roundRef.current.task.candidateRecipients) {
      const el = recipientRefs.current[rec.id];
      if (!el) continue;
      const rect = el.getBoundingClientRect();
      if (
        x >= rect.left - pad &&
        x <= rect.right + pad &&
        y >= rect.top - pad &&
        y <= rect.bottom + pad
      ) {
        const cx = (rect.left + rect.right) / 2;
        const cy = (rect.top + rect.bottom) / 2;
        const distSq = (x - cx) ** 2 + (y - cy) ** 2;
        if (distSq < bestDistSq) {
          bestDistSq = distSq;
          bestId = rec.id;
        }
      }
    }
    return bestId;
  };

  const handleObjectPointerDown = (e: React.PointerEvent<HTMLButtonElement>, obj: SpeechObject) => {
    if (phase !== 'task_speak' && phase !== 'task_play') return;
    e.preventDefault();
    unlockSpeechAudio();

    const pointerId = e.pointerId;
    const isTouch = e.pointerType === 'touch';
    const captureTarget = e.currentTarget;
    try {
      captureTarget.setPointerCapture(pointerId);
    } catch {
      // Ignore synthetic events without active pointer capture support
    }

    const startX = e.clientX;
    const startY = e.clientY;
    let dragging = false;

    const findHit = (x: number, y: number) =>
      findRecipientUnderPoint(x, y) ?? (isTouch ? findRecipientUnderPoint(x, y - 28) : null);

    const handleMove = (ev: PointerEvent) => {
      if (ev.pointerId !== pointerId) return;
      const dist = Math.hypot(ev.clientX - startX, ev.clientY - startY);
      if (!dragging && dist > 6) {
        dragging = true;
      }
      if (dragging) {
        setDragState({ obj, x: ev.clientX, y: ev.clientY, isTouch });
        setHoveredRecipientId(findHit(ev.clientX, ev.clientY));
      }
    };

    const cleanupListeners = () => {
      window.removeEventListener('pointermove', handleMove);
      window.removeEventListener('pointerup', handleUp);
      window.removeEventListener('pointercancel', handleCancel);
      try {
        if (captureTarget.hasPointerCapture?.(pointerId)) {
          captureTarget.releasePointerCapture(pointerId);
        }
      } catch {
        // Ignore if capture already released
      }
    };

    const handleUp = (ev: PointerEvent) => {
      if (ev.pointerId !== pointerId) return;
      cleanupListeners();
      if (dragging) {
        const hitId = findHit(ev.clientX, ev.clientY);
        setDragState(null);
        setHoveredRecipientId(null);
        if (hitId) {
          submitPlacement(obj.id, hitId);
        }
        return;
      }

      // Tap interaction: select object and speak its name token
      playPop(2);
      setSelectedObjectId((prev) => {
        const next = prev === obj.id ? null : obj.id;
        if (next) {
          playSpeechToken(obj.id, langRef.current);
        }
        return next;
      });
    };

    const handleCancel = (ev: PointerEvent) => {
      if (ev.pointerId !== pointerId) return;
      cleanupListeners();
      setDragState(null);
      setHoveredRecipientId(null);
    };

    window.addEventListener('pointermove', handleMove);
    window.addEventListener('pointerup', handleUp);
    window.addEventListener('pointercancel', handleCancel);
  };

  const handleRecipientTap = (recipientId: string) => {
    if ((phase !== 'task_speak' && phase !== 'task_play') || !selectedObjectId) return;
    submitPlacement(selectedObjectId, recipientId);
  };

  const handleReplayTask = () => {
    if (phase === 'feedback_correct' || phase === 'complete') return;
    playPop(2);
    unlockSpeechAudio();
    startTaskPhase(round);
  };

  const handleWatchDemo = () => {
    if (phase === 'feedback_correct' || phase === 'complete') return;
    playPop(1);
    unlockSpeechAudio();
    clearPhaseRun();
    startDemoPhase(round);
  };

  const handleSkipDemo = () => {
    if (phase !== 'demo_speak' && phase !== 'demo_animate') return;
    playPop(2);
    unlockSpeechAudio();
    clearPhaseRun();
    startTaskPhase(round);
  };

  const handleToggleSkipDemo = () => {
    const next = !skipDemo;
    skipDemoRef.current = next;
    playPop(next ? 2 : 1);
    onChangeSkipDemo(next);
    if (next && (phase === 'demo_speak' || phase === 'demo_animate')) {
      unlockSpeechAudio();
      clearPhaseRun();
      startTaskPhase(round);
    }
  };

  const isDemoPhase = phase === 'demo_speak' || phase === 'demo_animate';
  const activeTokens = isDemoPhase ? buildDemoTokens(round, lang) : buildTaskTokens(round, lang);
  const stageLayout = computeTalkPlaceStageLayout(stageSize.width, stageSize.height, choiceCount);

  const showScaffoldGlow = wrongAttempts >= 2 && (phase === 'task_speak' || phase === 'task_play');

  return (
    <div
      className={`relative flex flex-col items-center justify-between h-full w-full max-w-7xl mx-auto px-2 sm:px-4 py-1 sm:py-1.5 gap-1 ${
        !isDemoPhase && stageSize.height >= 210
          ? 'overflow-hidden touch-none'
          : 'overflow-x-hidden overflow-y-auto touch-pan-y'
      }`}
    >
      {/* Top Control Bar: Theme, Difficulty, Pace, Word Strip, Voice Studio */}
      <div className="w-full flex flex-wrap items-center justify-between gap-1.5 bg-white/90 rounded-2xl border-2 border-teal-200 shadow-sm px-2 py-1 shrink-0">
        {/* Theme Selector Pills */}
        <div className="flex items-center gap-1 overflow-x-auto [scrollbar-width:none] [&::-webkit-scrollbar]:hidden max-w-full py-0.5">
          {OBJECT_THEMES.map((th) => {
            const active = theme === th.id;
            return (
              <button
                key={th.id}
                type="button"
                onClick={() => {
                  if (theme === th.id) return;
                  playPop(2);
                  setTheme(th.id);
                  updateProgress({ talkPlaceTheme: th.id });
                  startFreshRound(1, th.id, choiceCount);
                }}
                className={`kid-btn inline-flex items-center gap-1 rounded-xl px-2 py-0.5 text-[11px] sm:text-xs font-black border-2 cursor-pointer shrink-0 ${
                  active
                    ? 'bg-teal-500 text-white border-teal-600 shadow'
                    : 'bg-teal-50 text-teal-900 border-teal-200 hover:bg-teal-100'
                }`}
              >
                <span>{th.emoji}</span>
                <span>{tUi(THEME_LABEL_KEYS[th.id], lang)}</span>
              </button>
            );
          })}
        </div>

        {/* Round Stars */}
        <div className="flex items-center gap-1">
          {Array.from({ length: TOTAL_ROUNDS }).map((_, i) => {
            const rIdx = i + 1;
            const done = rIdx < roundNum || (rIdx === roundNum && phase === 'feedback_correct') || phase === 'complete';
            const current = rIdx === roundNum && !done;
            return (
              <div
                key={rIdx}
                className={`w-5 h-5 sm:w-6 sm:h-6 rounded-full flex items-center justify-center text-[11px] sm:text-xs font-black border-2 transition-all ${
                  done
                    ? 'bg-yellow-300 border-amber-500 text-amber-900'
                    : current
                      ? 'bg-teal-500 border-teal-600 text-white scale-110 shadow'
                      : 'bg-slate-100 border-slate-300 text-slate-400'
                }`}
              >
                {done ? '⭐' : rIdx}
              </div>
            );
          })}
        </div>

        {/* Choice Count, Pace, Words Toggle, Voice Studio */}
        <div className="flex flex-wrap items-center gap-1">
          <div className="flex items-center rounded-xl bg-sky-50 border-2 border-sky-200 p-0.5">
            {([2, 3, 4] as const).map((n) => (
              <button
                key={n}
                type="button"
                onClick={() => {
                  if (choiceCount === n) return;
                  playPop(1);
                  setChoiceCount(n);
                  updateProgress({ talkPlaceChoiceCount: n });
                  startFreshRound(roundNum, theme, n);
                }}
                className={`rounded-lg px-1.5 sm:px-2 py-0.5 text-[11px] sm:text-xs font-black cursor-pointer ${
                  choiceCount === n
                    ? 'bg-sky-500 text-white shadow'
                    : 'text-sky-800 hover:bg-sky-100'
                }`}
              >
                {n}
              </button>
            ))}
          </div>

          <button
            type="button"
            onClick={() => {
              playPop(1);
              const next = pace === 'normal' ? 'slow' : 'normal';
              setPace(next);
              updateProgress({ talkPlacePace: next });
            }}
            className={`kid-btn rounded-xl px-1.5 sm:px-2 py-0.5 text-[11px] sm:text-xs font-black border-2 cursor-pointer ${
              pace === 'slow'
                ? 'bg-emerald-100 border-emerald-400 text-emerald-900'
                : 'bg-slate-100 border-slate-300 text-slate-700'
            }`}
          >
            {pace === 'slow'
              ? `🐢 ${tUi('talkPlacePaceSlow', lang)}`
              : `🗣️ ${tUi('talkPlacePaceNormal', lang)}`}
          </button>

          <button
            type="button"
            onClick={() => {
              playPop(1);
              const next = !showTokenStrip;
              setShowTokenStrip(next);
              updateProgress({ talkPlaceShowWords: next });
            }}
            className={`kid-btn inline-flex items-center gap-1 rounded-xl px-1.5 sm:px-2 py-0.5 text-[11px] sm:text-xs font-black border-2 cursor-pointer ${
              showTokenStrip
                ? 'bg-violet-100 border-violet-400 text-violet-900'
                : 'bg-slate-100 border-slate-300 text-slate-600'
            }`}
          >
            {showTokenStrip ? <Eye className="w-3.5 h-3.5" /> : <EyeOff className="w-3.5 h-3.5" />}
            <span>
              {showTokenStrip ? tUi('talkPlaceShowWords', lang) : tUi('talkPlaceHideWords', lang)}
            </span>
          </button>

          <button
            type="button"
            data-testid="talkplace-toggle-skip-demo"
            aria-pressed={skipDemo}
            onClick={handleToggleSkipDemo}
            className={`kid-btn inline-flex items-center gap-1 rounded-xl px-1.5 sm:px-2 py-0.5 text-[11px] sm:text-xs font-black border-2 cursor-pointer ${
              skipDemo
                ? 'bg-amber-200 border-amber-400 text-amber-950'
                : 'bg-slate-100 border-slate-300 text-slate-700'
            }`}
          >
            <span>{skipDemo ? '⏭️' : '🎬'}</span>
            <span>{tUi(skipDemo ? 'talkPlaceSkipIntroOn' : 'talkPlaceSkipIntroOff', lang)}</span>
          </button>

          <button
            type="button"
            onClick={() => {
              playPop(2);
              setRecorderOpen(true);
            }}
            className="kid-btn inline-flex items-center gap-1 rounded-xl bg-rose-500 hover:bg-rose-400 text-white font-black text-[11px] sm:text-xs px-2 py-0.5 border-2 border-rose-600 cursor-pointer"
          >
            <Mic className="w-3.5 h-3.5" />
            <span>{tUi('talkPlaceVoiceStudioBtn', lang)}</span>
          </button>
        </div>
      </div>

      {/* Sentence Token Strip + Banner */}
      <div className="w-full flex flex-col items-center gap-1 my-0 shrink-0">
        <div
          className={`inline-flex items-center gap-1.5 rounded-full px-3 py-0.5 font-black text-[11px] sm:text-sm border-2 shadow-sm [@media(max-height:500px)]:hidden ${
            phase === 'feedback_correct'
              ? 'bg-emerald-400 border-emerald-500 text-emerald-950'
              : isDemoPhase
                ? 'bg-amber-300 border-amber-400 text-amber-950'
                : 'bg-sky-500 border-sky-600 text-white'
          }`}
        >
          <span>
            {phase === 'feedback_correct'
              ? tUi('talkPlaceCorrectBanner', lang)
              : isDemoPhase
                ? tUi('talkPlaceDemoBanner', lang)
                : tUi('talkPlaceTurnBanner', lang)}
          </span>
        </div>

        {/* Composable Bracketed Token Chips */}
        {showTokenStrip || isDemoPhase || phase === 'feedback_correct' ? (
          <div
            data-testid="speech-token-strip"
            className="flex flex-wrap items-center justify-center gap-1 px-1"
          >
            {activeTokens.map((tokId, idx) => {
              const tok = getSpeechToken(tokId);
              const isLit = idx === activeTokenIdx;
              const isPassed = activeTokenIdx > idx || phase === 'feedback_correct';
              return (
                <span
                  key={`${tokId}_${idx}`}
                  className={`inline-flex items-center rounded-lg sm:rounded-xl px-1.5 sm:px-2.5 py-0.5 font-black text-xs sm:text-sm border-2 transition-all duration-150 ${
                    isLit
                      ? 'bg-yellow-300 border-amber-500 text-amber-950 scale-110 -translate-y-0.5 shadow-md'
                      : isPassed
                        ? 'bg-teal-100 border-teal-300 text-teal-900'
                        : 'bg-white border-slate-200 text-slate-700'
                  }`}
                >
                  {lang === 'yue' ? `（${tok.labelYue}）` : `(${tok.labelEn})`}
                </span>
              );
            })}
          </div>
        ) : (
          <div className="rounded-full bg-violet-100 border border-violet-300 px-3 py-0.5 text-[11px] font-black text-violet-800">
            👂 {tUi('talkPlaceHideWords', lang)}
          </div>
        )}
      </div>

      {/* Floating Feedback Toast (never shifts layout) */}
      {feedbackMsg && (
        <div className="pointer-events-none absolute top-14 sm:top-16 left-1/2 -translate-x-1/2 z-30 animate-wiggle whitespace-nowrap rounded-full bg-amber-100 border-2 border-amber-400 px-3.5 py-1 text-xs sm:text-sm font-black text-amber-950 shadow-md">
          {feedbackMsg}
        </div>
      )}

      {/* Main Stage Area */}
      <div
        ref={stageRef}
        className="w-full flex-1 min-h-0 flex flex-col items-center justify-center my-0.5"
      >
        {isDemoPhase ? (
          /* ================= PART 1: ANIMATED MODEL DEMO ================= */
          <div
            data-testid="demo-stage"
            className="w-full max-w-3xl rounded-[2rem] bg-gradient-to-b from-amber-50/90 to-white border-4 border-amber-300 shadow-xl p-3 sm:p-5 flex flex-col items-center gap-3"
          >
            <div className="relative w-full grid grid-cols-3 items-center gap-2 sm:gap-4">
              {/* Demo Actor (e.g. Chick) */}
              <div
                className={`flex flex-col items-center gap-1 rounded-3xl bg-gradient-to-br ${round.demo.actor.color} border-4 border-white shadow-md p-2.5 sm:p-4`}
              >
                <span className="text-4xl sm:text-6xl drop-shadow animate-float-slow">
                  {round.demo.actor.emoji}
                </span>
                <span className="font-black text-sm sm:text-lg text-slate-900">
                  {lang === 'yue' ? round.demo.actor.labelYue : round.demo.actor.labelEn}
                </span>
              </div>

              {/* Animated Object Transfer Lane */}
              <div className="relative flex flex-col items-center justify-center h-24 sm:h-32">
                <div className="w-full border-t-4 border-dashed border-amber-300" />
                <div
                  className={`absolute flex flex-col items-center transition-all duration-700 ease-in-out ${
                    demoFlying
                      ? 'translate-x-[58%] sm:translate-x-[72%] -translate-y-1 scale-110'
                      : '-translate-x-[58%] sm:-translate-x-[72%] -translate-y-3 scale-100'
                  }`}
                >
                  <span className="text-4xl sm:text-6xl drop-shadow-lg">
                    {round.demo.object.emoji}
                  </span>
                </div>
              </div>

              {/* Player "You" + Container */}
              <div className="flex flex-col items-center gap-1 rounded-3xl bg-gradient-to-br from-sky-200 to-blue-300 border-4 border-sky-400 shadow-md p-2.5 sm:p-4">
                <div className="flex items-center gap-1.5">
                  {avatarDataUrl ? (
                    <img
                      src={avatarDataUrl}
                      alt="Player"
                      className="w-11 h-11 sm:w-14 sm:h-14 rounded-full object-cover border-4 border-white shadow"
                    />
                  ) : (
                    <MascotSvg id={mascot} mood={demoFlying ? 'cheer' : 'happy'} size={52} />
                  )}
                </div>
                <span className="font-black text-sm sm:text-lg text-sky-950">
                  {lang === 'yue' ? '你' : 'You'}
                </span>
                <div
                  className={`relative mt-0.5 flex items-center justify-center rounded-2xl bg-white/90 border-2 border-sky-300 px-2.5 py-1 min-w-[70px] min-h-[40px] transition-transform ${
                    demoFlying ? 'scale-110 border-amber-400 bg-yellow-50' : ''
                  }`}
                >
                  <span className="text-2xl sm:text-3xl">{round.container.emoji}</span>
                  {demoFlying && (
                    <span className="ml-1 text-2xl sm:text-3xl animate-pop-in">
                      {round.demo.object.emoji}
                    </span>
                  )}
                </div>
              </div>
            </div>

            <button
              type="button"
              onClick={handleSkipDemo}
              className="kid-btn inline-flex items-center gap-1.5 rounded-2xl bg-white hover:bg-amber-100 text-amber-900 font-black text-xs sm:text-sm px-4 py-1.5 border-2 border-amber-300 cursor-pointer"
            >
              <SkipForward className="w-4 h-4" />
              <span>{tUi('talkPlaceSkipDemoBtn', lang)}</span>
            </button>
          </div>
        ) : (
          /* ================= PART 2: INTERACTIVE TASK STAGE ================= */
          <div
            data-testid="interactive-stage"
            className="w-full flex flex-col items-center"
            style={{ gap: stageLayout.sectionGap }}
          >
            {/* Candidate Recipients + Containers */}
            <div
              className="grid w-full mx-auto"
              style={{
                maxWidth: stageLayout.maxStageWidth,
                gridTemplateColumns: `repeat(${stageLayout.recipientCols}, minmax(0, 1fr))`,
                gap: stageLayout.gap,
              }}
            >
              {round.task.candidateRecipients.map((rec) => {
                const isHovered = hoveredRecipientId === rec.id;
                const isPlacedHere = placedPair?.recipientId === rec.id;
                const isScaffold = showScaffoldGlow && rec.id === round.task.targetRecipient.id;
                const charName = lang === 'yue' ? rec.labelYue : rec.labelEn;
                const contName =
                  lang === 'yue' ? round.container.labelYue : round.container.labelEn;

                return (
                  <button
                    key={rec.id}
                    ref={(el) => {
                      recipientRefs.current[rec.id] = el;
                    }}
                    type="button"
                    data-testid={`recipient-${rec.id}`}
                    onClick={() => handleRecipientTap(rec.id)}
                    style={{ height: stageLayout.recipientCardHeight }}
                    className={`kid-btn relative flex ${
                      stageLayout.recipientHorizontal
                        ? 'flex-row items-center justify-between gap-2 px-2.5 py-1.5 rounded-2xl'
                        : 'flex-col items-center justify-between gap-1 p-2 sm:p-2.5 rounded-[1.5rem] sm:rounded-3xl'
                    } border-[3px] sm:border-4 bg-gradient-to-b ${rec.color} cursor-pointer transition-all ${
                      isPlacedHere
                        ? 'border-emerald-500 ring-4 ring-emerald-300 scale-105'
                        : isHovered
                          ? 'border-amber-400 ring-4 ring-amber-300 scale-105'
                          : isScaffold
                            ? 'border-amber-500 ring-4 ring-amber-300 animate-pulse'
                            : selectedObjectId
                              ? 'border-white hover:border-sky-400 ring-2 ring-sky-200'
                              : 'border-white'
                    }`}
                  >
                    <div
                      className={`flex flex-col items-center justify-center ${
                        stageLayout.recipientHorizontal ? 'shrink-0 min-w-[60px]' : ''
                      }`}
                    >
                      <span
                        style={{ fontSize: stageLayout.recipientEmojiPx }}
                        className={`leading-none drop-shadow ${isPlacedHere ? 'animate-cheer' : ''}`}
                      >
                        {rec.emoji}
                      </span>
                      <span
                        style={{ fontSize: stageLayout.recipientLabelPx }}
                        className="font-black text-slate-900 leading-tight mt-0.5 truncate max-w-full"
                      >
                        {charName}
                      </span>
                    </div>

                    {/* Container Drop Zone */}
                    <div
                      style={{ minHeight: stageLayout.containerMinHeight }}
                      className={`${
                        stageLayout.recipientHorizontal ? 'flex-1' : 'w-full'
                      } rounded-xl sm:rounded-2xl px-2 py-1 flex flex-col items-center justify-center bg-white/90 border-2 transition-colors ${
                        isHovered || isPlacedHere
                          ? 'border-emerald-400 bg-emerald-50'
                          : 'border-slate-200'
                      }`}
                    >
                      <div className="flex items-center justify-center gap-1">
                        <span
                          style={{ fontSize: stageLayout.containerEmojiPx }}
                          className="leading-none"
                        >
                          {round.container.emoji}
                        </span>
                        {isPlacedHere && (
                          <span
                            style={{ fontSize: Math.round(stageLayout.containerEmojiPx * 1.1) }}
                            className="leading-none animate-pop-in"
                          >
                            {round.task.targetObject.emoji}
                          </span>
                        )}
                      </div>
                      <span
                        style={{ fontSize: stageLayout.containerLabelPx }}
                        className="font-extrabold text-slate-500 leading-tight truncate max-w-full"
                      >
                        {lang === 'yue'
                          ? `${charName}${tUi('talkPlaceContainerOf', lang)}${contName}`
                          : `${charName}${tUi('talkPlaceContainerOf', lang)} ${contName}`}
                      </span>
                    </div>
                  </button>
                );
              })}
            </div>

            {/* Instruction helper line */}
            {stageLayout.showHelperLine && (
              <p className="text-xs sm:text-sm font-black text-sky-800 text-center leading-tight px-2">
                {selectedObjectId
                  ? tUi('talkPlaceSelectedHint', lang)
                  : tUi('talkPlaceTapPrompt', lang)}
              </p>
            )}

            {/* Candidate Draggable / Tappable Objects */}
            <div
              className="grid w-full mx-auto"
              style={{
                maxWidth: stageLayout.maxStageWidth,
                gridTemplateColumns: `repeat(${stageLayout.objectCols}, minmax(0, 1fr))`,
                gap: stageLayout.gap,
              }}
            >
              {round.task.candidateObjects.map((obj) => {
                const isSelected = selectedObjectId === obj.id;
                const isDraggingThis = dragState?.obj.id === obj.id;
                const isPlacedThis = placedPair?.objectId === obj.id;
                const isScaffold = showScaffoldGlow && obj.id === round.task.targetObject.id;

                return (
                  <button
                    key={obj.id}
                    type="button"
                    data-testid={`object-${obj.id}`}
                    onPointerDown={(e) => handleObjectPointerDown(e, obj)}
                    style={{ height: stageLayout.objectCardHeight }}
                    className={`kid-btn touch-none select-none flex flex-col items-center justify-center gap-1 bg-white rounded-[1.5rem] sm:rounded-[1.75rem] border-[3px] sm:border-4 px-2 py-1 cursor-grab active:cursor-grabbing transition-all ${
                      isDraggingThis || isPlacedThis
                        ? 'opacity-35 scale-95 border-slate-200'
                        : isSelected
                          ? 'border-pink-500 ring-4 ring-pink-300 bg-pink-50 -translate-y-1 scale-105'
                          : isScaffold
                            ? 'border-amber-500 ring-4 ring-amber-300 animate-pulse'
                            : 'border-sky-300 hover:border-sky-400'
                    }`}
                  >
                    <span
                      style={{ fontSize: stageLayout.objectEmojiPx }}
                      className="leading-none drop-shadow pointer-events-none"
                    >
                      {obj.emoji}
                    </span>
                    <span
                      style={{ fontSize: stageLayout.objectLabelPx }}
                      className="font-black leading-tight text-slate-800 pointer-events-none text-center truncate max-w-full"
                    >
                      {lang === 'yue' ? obj.labelYue : obj.labelEn}
                    </span>
                  </button>
                );
              })}
            </div>
          </div>
        )}
      </div>

      {/* Bottom Action Bar */}
      <div className="w-full flex flex-wrap items-center justify-center gap-2 pb-0.5 shrink-0">
        {!isDemoPhase && (
          <>
            <button
              type="button"
              onClick={handleReplayTask}
              className="kid-btn inline-flex items-center gap-1.5 rounded-xl sm:rounded-2xl bg-sky-500 hover:bg-sky-400 text-white font-black text-xs sm:text-sm px-3.5 sm:px-4 py-1.5 sm:py-2 [@media(max-height:500px)]:py-1 border-2 sm:border-[3px] border-sky-600 cursor-pointer"
            >
              <Volume2 className="w-4 h-4" />
              <span>{tUi('talkPlaceReplayBtn', lang)}</span>
            </button>

            <button
              type="button"
              onClick={handleWatchDemo}
              className="kid-btn inline-flex items-center gap-1.5 rounded-xl sm:rounded-2xl bg-amber-400 hover:bg-amber-300 text-amber-950 font-black text-xs sm:text-sm px-3.5 sm:px-4 py-1.5 sm:py-2 [@media(max-height:500px)]:py-1 border-2 sm:border-[3px] border-amber-500 cursor-pointer"
            >
              <Play className="w-4 h-4 fill-current" />
              <span>{tUi('talkPlaceWatchDemoBtn', lang)}</span>
            </button>
          </>
        )}
      </div>

      {/* Floating Drag Ghost */}
      {dragState && (
        <div
          style={{
            left: dragState.x,
            top: dragState.isTouch ? dragState.y - 36 : dragState.y,
            transform: 'translate(-50%, -50%) scale(1.12)',
          }}
          className="fixed pointer-events-none z-50 flex flex-col items-center justify-center rounded-3xl bg-white/95 border-4 border-pink-400 shadow-2xl px-4 py-2.5"
        >
          <span
            style={{ fontSize: stageLayout.dragGhostEmojiPx }}
            className="leading-none drop-shadow"
          >
            {dragState.obj.emoji}
          </span>
          <span className="font-black text-sm sm:text-base text-slate-800 mt-1">
            {lang === 'yue' ? dragState.obj.labelYue : dragState.obj.labelEn}
          </span>
        </div>
      )}

      {/* Custom Voice Recorder Studio */}
      <SpeechVoiceRecorderModal
        open={recorderOpen}
        onClose={() => setRecorderOpen(false)}
      />

      {/* Round Complete Celebration */}
      {phase === 'complete' && (
        <RoundCompleteOverlay
          mascot={mascot}
          starsEarned={1}
          title={tUi('talkPlaceCompleteTitle', lang)}
          onPlayAgain={() => startFreshRound(1, theme, choiceCount)}
          onOpenPhotoBooth={onOpenPhotoBooth}
          onGoHome={onGoHome}
        />
      )}
    </div>
  );
};
