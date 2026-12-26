import React, { useCallback, useEffect, useRef, useState } from 'react';
import confetti from 'canvas-confetti';
import { Volume2 } from 'lucide-react';
import { useLanguage } from '../i18n/LanguageContext';
import { VoiceClipId, tUi, tVoice } from '../i18n/translations';
import { MascotId } from '../storage/progressStore';
import { MascotMood, MascotSvg } from '../components/Mascots';
import { RoundCompleteOverlay } from '../components/RoundCompleteOverlay';
import { TryAgainBanner } from '../components/TryAgainBanner';
import { TurnTakingBar, TwinPlayer, getTurnBgClass } from '../components/TurnTakingBar';
import { AnimalMotionInfo, AnimalMotionStage } from '../components/AnimalMotionStage';
import { playGentleTryAgain, playPop, playSuccessChime } from '../audio/sfx';
import { assetUrl } from '../utils/assetUrl';
import {
  playAudioFile,
  playRandomPraise,
  playVoice,
  playVoiceSequence,
  stopAnimalAudio,
  stopVoice,
} from '../audio/audioManager';

interface AnimalsGameProps {
  mascot: MascotId;
  turnMode?: boolean;
  onEarnStar: () => void;
  onOpenPhotoBooth: () => void;
  onGoHome: () => void;
}

export interface AnimalDef extends AnimalMotionInfo {
  bg: string;
  realSoundUrl: string;
  soundClip: VoiceClipId;
  thatClip: VoiceClipId;
}

export const ANIMALS: AnimalDef[] = [
  {
    id: 'cat',
    emoji: '🐱',
    bg: 'bg-amber-100 border-amber-300',
    realSoundUrl: assetUrl('audio/animals/cat.mp3'),
    soundClip: 'animal_cat',
    thatClip: 'that_animal_cat',
    name: { yue: '貓咪', en: 'Cat' },
    onomatopoeia: { yue: '喵喵！', en: 'Meow!' },
    skyGradient: 'from-amber-200 via-orange-100 to-yellow-100',
    groundColor: 'bg-emerald-300',
    props: ['🧶', '🌸', '🐾'],
  },
  {
    id: 'dog',
    emoji: '🐶',
    bg: 'bg-orange-100 border-orange-300',
    realSoundUrl: assetUrl('audio/animals/dog.mp3'),
    soundClip: 'animal_dog',
    thatClip: 'that_animal_dog',
    name: { yue: '狗狗', en: 'Dog' },
    onomatopoeia: { yue: '汪汪！', en: 'Woof!' },
    skyGradient: 'from-sky-200 via-sky-100 to-lime-100',
    groundColor: 'bg-green-400',
    props: ['🦴', '🌼', '🐾'],
  },
  {
    id: 'duck',
    emoji: '🦆',
    bg: 'bg-yellow-100 border-yellow-300',
    realSoundUrl: assetUrl('audio/animals/duck.mp3'),
    soundClip: 'animal_duck',
    thatClip: 'that_animal_duck',
    name: { yue: '小鴨', en: 'Duck' },
    onomatopoeia: { yue: '呱呱！', en: 'Quack!' },
    skyGradient: 'from-sky-300 via-cyan-100 to-blue-200',
    groundColor: 'bg-blue-400',
    props: ['🌊', '🪷', '🫧'],
  },
  {
    id: 'cow',
    emoji: '🐮',
    bg: 'bg-sky-100 border-sky-300',
    realSoundUrl: assetUrl('audio/animals/cow.mp3'),
    soundClip: 'animal_cow',
    thatClip: 'that_animal_cow',
    name: { yue: '牛牛', en: 'Cow' },
    onomatopoeia: { yue: '哞哞！', en: 'Moo!' },
    skyGradient: 'from-sky-200 via-emerald-100 to-lime-100',
    groundColor: 'bg-emerald-400',
    props: ['🌾', '🌼', '🥛'],
  },
  {
    id: 'lion',
    emoji: '🦁',
    bg: 'bg-rose-100 border-rose-300',
    realSoundUrl: assetUrl('audio/animals/lion.mp3'),
    soundClip: 'animal_lion',
    thatClip: 'that_animal_lion',
    name: { yue: '獅子', en: 'Lion' },
    onomatopoeia: { yue: '吼！', en: 'Roar!' },
    skyGradient: 'from-orange-300 via-amber-200 to-yellow-100',
    groundColor: 'bg-amber-400',
    props: ['🌴', '🌾', '🐾'],
  },
  {
    id: 'pig',
    emoji: '🐷',
    bg: 'bg-pink-100 border-pink-300',
    realSoundUrl: assetUrl('audio/animals/pig.mp3'),
    soundClip: 'animal_pig',
    thatClip: 'that_animal_pig',
    name: { yue: '豬豬', en: 'Pig' },
    onomatopoeia: { yue: '呠呠！', en: 'Oink!' },
    skyGradient: 'from-pink-200 via-rose-100 to-amber-100',
    groundColor: 'bg-emerald-400',
    props: ['🍎', '🌻', '🐾'],
  },
  {
    id: 'sheep',
    emoji: '🐑',
    bg: 'bg-emerald-100 border-emerald-300',
    realSoundUrl: assetUrl('audio/animals/sheep.mp3'),
    soundClip: 'animal_sheep',
    thatClip: 'that_animal_sheep',
    name: { yue: '綿羊', en: 'Sheep' },
    onomatopoeia: { yue: '咩咩！', en: 'Baa!' },
    skyGradient: 'from-sky-200 via-teal-100 to-emerald-100',
    groundColor: 'bg-green-400',
    props: ['☁️', '🌼', '🌿'],
  },
  {
    id: 'chick',
    emoji: '🐥',
    bg: 'bg-lime-100 border-lime-300',
    realSoundUrl: assetUrl('audio/animals/chick.mp3'),
    soundClip: 'animal_chick',
    thatClip: 'that_animal_chick',
    name: { yue: '小雞', en: 'Chick' },
    onomatopoeia: { yue: '吱吱！', en: 'Cheep!' },
    skyGradient: 'from-yellow-200 via-amber-100 to-lime-100',
    groundColor: 'bg-green-400',
    props: ['🌻', '🌾', '🐛'],
  },
];

function makeQuizRound(prevId?: string) {
  const pool = ANIMALS.filter((a) => a.id !== prevId);
  const target = pool[Math.floor(Math.random() * pool.length)];
  const distractors = ANIMALS.filter((a) => a.id !== target.id)
    .sort(() => Math.random() - 0.5)
    .slice(0, 3);
  const options = [target, ...distractors].sort(() => Math.random() - 0.5);
  return { target, options };
}

export const AnimalsGame: React.FC<AnimalsGameProps> = ({
  mascot,
  turnMode = false,
  onEarnStar,
  onOpenPhotoBooth,
  onGoHome,
}) => {
  const totalRounds = turnMode ? 6 : 5;
  const { lang, muted, setCurrentPrompt } = useLanguage();
  const [mode, setMode] = useState<'quiz' | 'explore'>('quiz');
  const [bouncingId, setBouncingId] = useState<string | null>(null);
  const [roundIdx, setRoundIdx] = useState(0);
  const [quiz, setQuiz] = useState(() => makeQuizRound());
  const [mood, setMood] = useState<MascotMood>('idle');
  const [wrongId, setWrongId] = useState<string | null>(null);
  const [missCount, setMissCount] = useState(0);
  const [locked, setLocked] = useState(false);
  const [isPlayingSound, setIsPlayingSound] = useState(false);
  const [showcaseAnimal, setShowcaseAnimal] = useState<AnimalDef | null>(null);
  const [completed, setCompleted] = useState(false);

  const [activePlayer, setActivePlayer] = useState<TwinPlayer>('pink');
  const [pinkStars, setPinkStars] = useState(0);
  const [yellowStars, setYellowStars] = useState(0);
  const [cheerCount, setCheerCount] = useState(0);

  const mountedRef = useRef(true);
  const langRef = useRef(lang);
  const feedbackTokenRef = useRef(0);
  const soundTokenRef = useRef(0);
  const roundTokenRef = useRef(0);
  const wrongTimerRef = useRef<number | null>(null);

  useEffect(() => {
    langRef.current = lang;
  }, [lang]);

  useEffect(() => {
    mountedRef.current = true;
    return () => {
      mountedRef.current = false;
      feedbackTokenRef.current++;
      soundTokenRef.current++;
      roundTokenRef.current++;
      if (wrongTimerRef.current !== null) {
        window.clearTimeout(wrongTimerRef.current);
      }
      stopVoice();
      stopAnimalAudio();
    };
  }, []);

  const playTargetAnimalSound = useCallback(
    async (animal: AnimalDef, withPrompt: boolean, turnCue?: TwinPlayer) => {
      const mySoundToken = ++soundTokenRef.current;
      setIsPlayingSound(true);
      try {
        if (turnCue) {
          await playVoice(turnCue === 'pink' ? 'turn_pink' : 'turn_yellow', langRef.current);
          if (!mountedRef.current || soundTokenRef.current !== mySoundToken) return;
        }
        if (withPrompt) {
          await playVoice('q_animal_sound', langRef.current);
          if (!mountedRef.current || soundTokenRef.current !== mySoundToken) return;
        }
        await playAudioFile(animal.realSoundUrl, 2800);
      } finally {
        if (mountedRef.current && soundTokenRef.current === mySoundToken) {
          setIsPlayingSound(false);
        }
      }
    },
    [],
  );

  const startQuizRound = useCallback(
    (nextPlayer: TwinPlayer, isTurnMode: boolean, prevId?: string) => {
      feedbackTokenRef.current++;
      soundTokenRef.current++;
      roundTokenRef.current++;
      if (wrongTimerRef.current !== null) {
        window.clearTimeout(wrongTimerRef.current);
        wrongTimerRef.current = null;
      }
      stopVoice();
      stopAnimalAudio();
      const next = makeQuizRound(prevId);
      setQuiz(next);
      setMood('idle');
      setWrongId(null);
      setMissCount(0);
      setLocked(false);
      setShowcaseAnimal(null);
      setCurrentPrompt('q_animal_sound');
      playTargetAnimalSound(next.target, true, isTurnMode ? nextPlayer : undefined);
    },
    [playTargetAnimalSound, setCurrentPrompt],
  );

  useEffect(() => {
    feedbackTokenRef.current++;
    soundTokenRef.current++;
    roundTokenRef.current++;
    if (wrongTimerRef.current !== null) {
      window.clearTimeout(wrongTimerRef.current);
      wrongTimerRef.current = null;
    }
    setWrongId(null);
    setMissCount(0);
    setRoundIdx(0);
    setLocked(false);
    setShowcaseAnimal(null);
    setIsPlayingSound(false);
    setCompleted(false);
    setActivePlayer('pink');
    setPinkStars(0);
    setYellowStars(0);
    setCheerCount(0);
    if (mode === 'quiz') {
      startQuizRound('pink', turnMode);
    } else {
      stopVoice();
      stopAnimalAudio();
      setCurrentPrompt(null);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [mode, turnMode]);

  const handleExploreTap = async (animal: AnimalDef) => {
    const mySoundToken = ++soundTokenRef.current;
    playPop(2);
    setBouncingId(animal.id);
    await playAudioFile(animal.realSoundUrl, 2500);
    if (!mountedRef.current || soundTokenRef.current !== mySoundToken) return;
    playVoice(animal.soundClip, langRef.current);
    window.setTimeout(() => setBouncingId((curr) => (curr === animal.id ? null : curr)), 800);
  };

  const handleQuizTap = async (animal: AnimalDef) => {
    if (locked) return;
    if (wrongTimerRef.current !== null) {
      window.clearTimeout(wrongTimerRef.current);
      wrongTimerRef.current = null;
    }
    if (animal.id === quiz.target.id) {
      feedbackTokenRef.current++;
      soundTokenRef.current++; // Immediately cancel any in-flight intro prompt/sound
      const myRoundToken = roundTokenRef.current;
      stopVoice();
      stopAnimalAudio();
      setIsPlayingSound(false);
      setLocked(true);
      setWrongId(null);
      setMood('cheer');
      playSuccessChime();
      onEarnStar();
      if (turnMode) {
        if (activePlayer === 'pink') setPinkStars((s) => s + 1);
        else setYellowStars((s) => s + 1);
      }
      confetti({ particleCount: 55, spread: 70, origin: { y: 0.65 } });

      setShowcaseAnimal(animal);
      try {
        await playRandomPraise(langRef.current);
        if (!mountedRef.current || roundTokenRef.current !== myRoundToken) return;
        await playAudioFile(animal.realSoundUrl, 2400);
        if (!mountedRef.current || roundTokenRef.current !== myRoundToken) return;
        await playVoice(animal.soundClip, langRef.current);
        if (!mountedRef.current || roundTokenRef.current !== myRoundToken) return;
        await new Promise((r) => window.setTimeout(r, 450));
      } finally {
        if (mountedRef.current && roundTokenRef.current === myRoundToken) {
          setShowcaseAnimal(null);
          if (roundIdx + 1 >= totalRounds) {
            setCompleted(true);
          } else {
            const nextPlayer: TwinPlayer = turnMode
              ? activePlayer === 'pink'
                ? 'yellow'
                : 'pink'
              : 'pink';
            setRoundIdx((r) => r + 1);
            setActivePlayer(nextPlayer);
            startQuizRound(nextPlayer, turnMode, animal.id);
          }
        }
      }
    } else {
      const myToken = ++feedbackTokenRef.current;
      soundTokenRef.current++; // Cancel any in-flight intro sound before wrong-answer cue
      stopAnimalAudio();
      setIsPlayingSound(false);
      setMissCount((c) => c + 1);
      setWrongId(animal.id);
      setMood('encourage');
      playGentleTryAgain();
      wrongTimerRef.current = window.setTimeout(() => {
        wrongTimerRef.current = null;
        if (!mountedRef.current || feedbackTokenRef.current !== myToken) return;
        setWrongId(null);
        setMood('idle');
      }, 1600);
      await playVoiceSequence([animal.thatClip, 'listen_again_prompt'], langRef.current);
      if (!mountedRef.current || feedbackTokenRef.current !== myToken) return;
      playTargetAnimalSound(quiz.target, false);
    }
  };

  const handlePlayAgain = () => {
    setCompleted(false);
    setRoundIdx(0);
    setActivePlayer('pink');
    setPinkStars(0);
    setYellowStars(0);
    setCheerCount(0);
    startQuizRound('pink', turnMode);
  };

  const wrongAnimal = wrongId ? ANIMALS.find((a) => a.id === wrongId) : null;
  const wrongDetail = wrongAnimal ? tVoice(wrongAnimal.thatClip, lang) : null;
  const showVisualClue = muted || missCount >= 1;

  return (
    <div
      className={`flex flex-col items-center justify-between h-full w-full px-3 sm:px-4 py-2 sm:py-3.5 transition-colors ${
        turnMode && mode === 'quiz' ? getTurnBgClass(activePlayer) : ''
      }`}
    >
      <div className="flex flex-col items-center justify-between h-full w-full max-w-4xl mx-auto gap-1.5 portrait:gap-2.5">
        {/* Mode Switcher: Listen & Find (Default) vs Explore */}
        <div className="flex items-center gap-2 bg-white/90 p-1.5 rounded-3xl border-4 border-orange-200 shadow-sm shrink-0">
          <button
            type="button"
            onClick={() => {
              playPop(2);
              setRoundIdx(0);
              setCompleted(false);
              setMode('quiz');
            }}
            className={`inline-flex items-center gap-1.5 px-4 py-1.5 sm:px-5 sm:py-2 rounded-2xl font-black text-sm sm:text-lg transition-all cursor-pointer ${
              mode === 'quiz' ? 'bg-pink-500 text-white shadow' : 'text-pink-800'
            }`}
          >
            <span className="text-xl sm:text-2xl">🔊</span>
            <span>{tUi('quizMode', lang)}</span>
          </button>
          <button
            type="button"
            onClick={() => {
              playPop(1);
              setMode('explore');
            }}
            className={`inline-flex items-center gap-1.5 px-4 py-1.5 sm:px-5 sm:py-2 rounded-2xl font-black text-sm sm:text-lg transition-all cursor-pointer ${
              mode === 'explore' ? 'bg-orange-400 text-white shadow' : 'text-orange-800'
            }`}
          >
            <span className="text-xl sm:text-2xl">🐾</span>
            <span>{tUi('exploreMode', lang)}</span>
          </button>
        </div>

        {mode === 'explore' ? (
          <div className="flex-1 min-h-0 grid grid-cols-2 grid-rows-4 sm:grid-cols-4 sm:grid-rows-2 gap-2.5 sm:gap-4 w-full my-1">
            {ANIMALS.map((animal) => (
              <button
                key={animal.id}
                type="button"
                data-testid={`animal-explore-${animal.id}`}
                onClick={() => handleExploreTap(animal)}
                className={`kid-btn flex flex-col items-center justify-center w-full h-full max-h-56 portrait:max-h-64 min-h-0 rounded-[1.75rem] sm:rounded-[2rem] border-4 ${animal.bg} cursor-pointer ${
                  bouncingId === animal.id ? 'animate-cheer ring-4 ring-amber-400' : ''
                }`}
              >
                <span className="text-5xl portrait:text-6xl sm:text-7xl leading-none">{animal.emoji}</span>
              </button>
            ))}
          </div>
        ) : (
          <>
            {/* Progress dots */}
            <div data-testid="animals-round-progress" data-round={roundIdx} className="flex items-center gap-2 shrink-0">
              {Array.from({ length: totalRounds }).map((_, i) => (
                <div
                  key={i}
                  className={`h-3 sm:h-3.5 rounded-full transition-all ${
                    i < roundIdx
                      ? 'w-7 sm:w-8 bg-amber-400'
                      : i === roundIdx
                        ? 'w-9 sm:w-10 bg-orange-500'
                        : 'w-3 sm:w-3.5 bg-orange-200'
                  }`}
                />
              ))}
            </div>

            {turnMode && (
              <TurnTakingBar
                activePlayer={activePlayer}
                pinkStars={pinkStars}
                yellowStars={yellowStars}
                cheerCount={cheerCount}
                canSwap={roundIdx === 0 && !locked}
                onCheer={() => setCheerCount((c) => c + 1)}
                onSwapStarter={() => {
                  const swapped: TwinPlayer = activePlayer === 'pink' ? 'yellow' : 'pink';
                  setActivePlayer(swapped);
                  playTargetAnimalSound(quiz.target, true, swapped);
                }}
              />
            )}

            {/* Big Listen-to-Animal-Sound Card + Visual Onomatopoeia / Habitat Clue */}
            <div className="flex items-center gap-3 sm:gap-5 bg-white/95 rounded-3xl px-4 py-2 sm:py-2.5 shadow-md border-4 border-orange-200 shrink-0">
              <MascotSvg id={mascot} mood={mood} size={64} className="w-14 h-14 sm:w-[70px] sm:h-[70px]" />
              <div className="flex flex-col items-start gap-1">
                <span className="text-sm sm:text-xl font-black text-orange-950">
                  {tVoice('q_animal_sound', lang)}
                </span>
                <div className="flex flex-wrap items-center gap-2">
                  <button
                    type="button"
                    onClick={() => playTargetAnimalSound(quiz.target, false)}
                    className={`kid-btn flex items-center gap-1.5 rounded-2xl px-3 py-1 sm:px-4 sm:py-1.5 font-black text-xs sm:text-base border-2 cursor-pointer ${
                      isPlayingSound
                        ? 'bg-amber-400 border-amber-500 text-amber-950 animate-pulse'
                        : 'bg-sky-500 border-sky-600 text-white'
                    }`}
                  >
                    <Volume2 className="w-4 h-4 sm:w-5 sm:h-5" />
                    <span>{tUi('listenAgain', lang)}</span>
                  </button>

                  {showVisualClue && (
                    <span
                      data-testid="animal-visual-clue"
                      className="inline-flex items-center gap-1 rounded-2xl bg-amber-100 border-2 border-amber-300 px-2.5 py-1 text-xs sm:text-base font-black text-amber-900"
                    >
                      <span>💬 {quiz.target.onomatopoeia[lang]}</span>
                      {missCount >= 1 && <span>{quiz.target.props.join(' ')}</span>}
                    </span>
                  )}
                </div>
              </div>
            </div>

            <TryAgainBanner visible={wrongId !== null} detailText={wrongDetail} />

            {/* 4 Big Animal Choice Cards */}
            <div className="flex-1 min-h-0 grid grid-cols-2 grid-rows-2 gap-3 sm:gap-5 w-full max-w-2xl my-1">
              {quiz.options.map((animal) => {
                const isWrong = wrongId === animal.id;
                const showHint = !locked && missCount >= 2 && animal.id === quiz.target.id;
                return (
                  <button
                    key={animal.id}
                    type="button"
                    data-testid={`animal-choice-${animal.id}`}
                    data-target={animal.id === quiz.target.id ? 'true' : 'false'}
                    onClick={() => handleQuizTap(animal)}
                    className={`kid-btn flex flex-col items-center justify-center w-full h-full max-h-64 portrait:max-h-80 min-h-0 rounded-[2rem] border-4 ${animal.bg} cursor-pointer ${
                      isWrong
                        ? 'animate-wiggle ring-4 ring-amber-400'
                        : showHint
                          ? 'ring-4 ring-emerald-400 animate-pulse'
                          : ''
                    }`}
                  >
                    <span className="text-7xl portrait:text-8xl sm:text-8xl leading-none">{animal.emoji}</span>
                  </button>
                );
              })}
            </div>
          </>
        )}

        {/* End-of-Round Short Animated Motion Showcase */}
        {showcaseAnimal && <AnimalMotionStage animal={showcaseAnimal} lang={lang} />}

        {completed && (
          <RoundCompleteOverlay
            mascot={mascot}
            starsEarned={totalRounds}
            subtitle={
              turnMode
                ? `🩷 ${pinkStars} ⭐ · 💛 ${yellowStars} ⭐`
                : undefined
            }
            onPlayAgain={handlePlayAgain}
            onOpenPhotoBooth={onOpenPhotoBooth}
            onGoHome={onGoHome}
          />
        )}
      </div>
    </div>
  );
};
