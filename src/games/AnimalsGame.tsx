import React, { useCallback, useEffect, useRef, useState } from 'react';
import confetti from 'canvas-confetti';
import { Volume2 } from 'lucide-react';
import { useLanguage } from '../i18n/LanguageContext';
import { VoiceClipId, tUi, tVoice } from '../i18n/translations';
import { MascotId } from '../storage/progressStore';
import { MascotMood, MascotSvg } from '../components/Mascots';
import { RoundCompleteOverlay } from '../components/RoundCompleteOverlay';
import { AnimalMotionInfo, AnimalMotionStage } from '../components/AnimalMotionStage';
import { playGentleTryAgain, playPop, playSuccessChime } from '../audio/sfx';
import {
  playAudioFile,
  playRandomPraise,
  playVoice,
  playVoiceSequence,
  stopAnimalAudio,
} from '../audio/audioManager';

interface AnimalsGameProps {
  mascot: MascotId;
  onEarnStar: () => void;
  onOpenPhotoBooth: () => void;
  onGoHome: () => void;
}

interface AnimalDef extends AnimalMotionInfo {
  bg: string;
  realSoundUrl: string;
  soundClip: VoiceClipId;
  thatClip: VoiceClipId;
}

const ANIMALS: AnimalDef[] = [
  {
    id: 'cat',
    emoji: '🐱',
    bg: 'bg-amber-100 border-amber-300',
    realSoundUrl: '/audio/animals/cat.mp3',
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
    realSoundUrl: '/audio/animals/dog.mp3',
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
    realSoundUrl: '/audio/animals/duck.mp3',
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
    realSoundUrl: '/audio/animals/cow.mp3',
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
    realSoundUrl: '/audio/animals/lion.mp3',
    soundClip: 'animal_lion',
    thatClip: 'that_animal_lion',
    name: { yue: '獅子', en: 'Lion' },
    onomatopoeia: { yue: '吼！', en: 'Roar!' },
    skyGradient: 'from-orange-300 via-amber-200 to-yellow-100',
    groundColor: 'bg-amber-400',
    props: ['🌴', '🌾', '🐾'],
  },
  {
    id: 'elephant',
    emoji: '🐘',
    bg: 'bg-indigo-100 border-indigo-300',
    realSoundUrl: '/audio/animals/elephant.mp3',
    soundClip: 'animal_elephant',
    thatClip: 'that_animal_elephant',
    name: { yue: '大象', en: 'Elephant' },
    onomatopoeia: { yue: '噗噗！', en: 'Toot!' },
    skyGradient: 'from-sky-300 via-amber-100 to-yellow-100',
    groundColor: 'bg-lime-400',
    props: ['💦', '🌿', '🌴'],
  },
  {
    id: 'frog',
    emoji: '🐸',
    bg: 'bg-emerald-100 border-emerald-300',
    realSoundUrl: '/audio/animals/frog.mp3',
    soundClip: 'animal_frog',
    thatClip: 'that_animal_frog',
    name: { yue: '青蛙', en: 'Frog' },
    onomatopoeia: { yue: '呱呱！', en: 'Ribbit!' },
    skyGradient: 'from-cyan-200 via-teal-100 to-emerald-100',
    groundColor: 'bg-teal-400',
    props: ['🪷', '💧', '🌿'],
  },
  {
    id: 'chick',
    emoji: '🐥',
    bg: 'bg-lime-100 border-lime-300',
    realSoundUrl: '/audio/animals/chick.mp3',
    soundClip: 'animal_chick',
    thatClip: 'that_animal_chick',
    name: { yue: '小雞', en: 'Chick' },
    onomatopoeia: { yue: '吱吱！', en: 'Cheep!' },
    skyGradient: 'from-yellow-200 via-amber-100 to-lime-100',
    groundColor: 'bg-green-400',
    props: ['🌻', '🌾', '🐛'],
  },
];

const TOTAL_ROUNDS = 5;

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
  onEarnStar,
  onOpenPhotoBooth,
  onGoHome,
}) => {
  const { lang, setCurrentPrompt } = useLanguage();
  // Default directly to Listen & Find mode!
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

  const mountedRef = useRef(true);
  const langRef = useRef(lang);
  const feedbackTokenRef = useRef(0);

  useEffect(() => {
    langRef.current = lang;
  }, [lang]);

  useEffect(() => {
    mountedRef.current = true;
    return () => {
      mountedRef.current = false;
      feedbackTokenRef.current++;
      stopAnimalAudio();
    };
  }, []);

  const playTargetAnimalSound = useCallback(async (animal: AnimalDef, withPrompt: boolean) => {
    setIsPlayingSound(true);
    if (withPrompt) {
      await playVoice('q_animal_sound', langRef.current);
      if (!mountedRef.current) return;
    }
    await playAudioFile(animal.realSoundUrl, 2800);
    if (mountedRef.current) {
      setIsPlayingSound(false);
    }
  }, []);

  const startQuizRound = useCallback(
    (prevId?: string) => {
      feedbackTokenRef.current++;
      const next = makeQuizRound(prevId);
      setQuiz(next);
      setMood('idle');
      setWrongId(null);
      setMissCount(0);
      setLocked(false);
      setShowcaseAnimal(null);
      setCurrentPrompt('q_animal_sound');
      playTargetAnimalSound(next.target, true);
    },
    [playTargetAnimalSound, setCurrentPrompt],
  );

  useEffect(() => {
    feedbackTokenRef.current++;
    setWrongId(null);
    setMissCount(0);
    if (mode === 'quiz') {
      setCurrentPrompt('q_animal_sound');
      playTargetAnimalSound(quiz.target, true);
    } else {
      stopAnimalAudio();
      setCurrentPrompt(null);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [mode]);

  const handleExploreTap = async (animal: AnimalDef) => {
    playPop(2);
    setBouncingId(animal.id);
    await playAudioFile(animal.realSoundUrl, 2500);
    if (!mountedRef.current) return;
    playVoice(animal.soundClip, langRef.current);
    window.setTimeout(() => setBouncingId((curr) => (curr === animal.id ? null : curr)), 800);
  };

  const handleQuizTap = async (animal: AnimalDef) => {
    if (locked) return;
    if (animal.id === quiz.target.id) {
      feedbackTokenRef.current++;
      setLocked(true);
      setWrongId(null);
      setMood('cheer');
      playSuccessChime();
      onEarnStar();
      confetti({ particleCount: 55, spread: 70, origin: { y: 0.65 } });

      // Launch the short animated motion showcase with real animal sound + voice!
      setShowcaseAnimal(animal);
      await playRandomPraise(langRef.current);
      if (!mountedRef.current) return;
      await playAudioFile(animal.realSoundUrl, 2400);
      if (!mountedRef.current) return;
      await playVoice(animal.soundClip, langRef.current);
      if (!mountedRef.current) return;

      await new Promise((r) => window.setTimeout(r, 450));
      if (!mountedRef.current) return;

      setShowcaseAnimal(null);
      if (roundIdx + 1 >= TOTAL_ROUNDS) {
        setCompleted(true);
      } else {
        setRoundIdx((r) => r + 1);
        startQuizRound(animal.id);
      }
    } else {
      const myToken = ++feedbackTokenRef.current;
      setMissCount((c) => c + 1);
      setWrongId(animal.id);
      setMood('encourage');
      playGentleTryAgain();
      await playVoiceSequence([animal.thatClip, 'listen_again_prompt'], langRef.current);
      if (!mountedRef.current || feedbackTokenRef.current !== myToken) return;
      setWrongId(null);
      setMood('idle');
      // Replay the real target animal sound so the child can listen again!
      playTargetAnimalSound(quiz.target, false);
    }
  };

  const handlePlayAgain = () => {
    setCompleted(false);
    setRoundIdx(0);
    startQuizRound();
  };

  return (
    <div className="flex flex-col items-center justify-between h-full w-full max-w-3xl mx-auto px-4 py-3 sm:py-4">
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
          className={`px-4 py-1.5 sm:px-5 sm:py-2 rounded-2xl font-black text-base sm:text-lg transition-all cursor-pointer ${
            mode === 'quiz' ? 'bg-pink-500 text-white shadow' : 'text-pink-800'
          }`}
        >
          🔊 {tUi('quizMode', lang)}
        </button>
        <button
          type="button"
          onClick={() => {
            playPop(1);
            setMode('explore');
          }}
          className={`px-4 py-1.5 sm:px-5 sm:py-2 rounded-2xl font-black text-base sm:text-lg transition-all cursor-pointer ${
            mode === 'explore' ? 'bg-orange-400 text-white shadow' : 'text-orange-800'
          }`}
        >
          🐾 {tUi('exploreMode', lang)}
        </button>
      </div>

      {mode === 'explore' ? (
        <div className="flex-1 min-h-0 grid grid-cols-2 grid-rows-4 sm:grid-cols-4 sm:grid-rows-2 gap-2 sm:gap-4 w-full my-1.5">
          {ANIMALS.map((animal) => (
            <button
              key={animal.id}
              type="button"
              onClick={() => handleExploreTap(animal)}
              className={`kid-btn flex flex-col items-center justify-center w-full h-full max-h-40 min-h-0 rounded-[1.75rem] sm:rounded-[2rem] border-4 ${animal.bg} cursor-pointer ${
                bouncingId === animal.id ? 'animate-cheer ring-4 ring-amber-400' : ''
              }`}
            >
              <span className="text-4xl sm:text-6xl leading-none">{animal.emoji}</span>
            </button>
          ))}
        </div>
      ) : (
        <>
          {/* Progress dots */}
          <div className="flex items-center gap-2 mt-1 shrink-0">
            {Array.from({ length: TOTAL_ROUNDS }).map((_, i) => (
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

          {/* Big Listen-to-Animal-Sound Card */}
          <div className="flex items-center gap-3 sm:gap-5 bg-white/95 rounded-3xl px-4 py-2 sm:py-3 shadow-md border-4 border-orange-200 mt-1 shrink-0">
            <MascotSvg id={mascot} mood={mood} size={66} className="w-14 h-14 sm:w-[74px] sm:h-[74px]" />
            <div className="flex flex-col items-start gap-1.5">
              <span className="text-sm sm:text-xl font-black text-orange-950">
                {tVoice('q_animal_sound', lang)}
              </span>
              <button
                type="button"
                onClick={() => playTargetAnimalSound(quiz.target, false)}
                className={`kid-btn flex items-center gap-2 rounded-2xl px-3.5 py-1.5 sm:px-4 sm:py-2 font-black text-sm sm:text-lg border-2 cursor-pointer ${
                  isPlayingSound
                    ? 'bg-amber-400 border-amber-500 text-amber-950 animate-pulse'
                    : 'bg-sky-500 border-sky-600 text-white'
                }`}
              >
                <Volume2 className="w-5 h-5 sm:w-6 sm:h-6" />
                <span>{tUi('listenAgain', lang)}</span>
              </button>
            </div>
          </div>

          {/* 4 Big Animal Choice Cards */}
          <div className="flex-1 min-h-0 grid grid-cols-2 grid-rows-2 gap-3 sm:gap-5 w-full max-w-xl my-1.5">
            {quiz.options.map((animal) => {
              const isWrong = wrongId === animal.id;
              const showHint = !locked && missCount >= 2 && animal.id === quiz.target.id;
              return (
                <button
                  key={animal.id}
                  type="button"
                  onClick={() => handleQuizTap(animal)}
                  className={`kid-btn flex flex-col items-center justify-center w-full h-full max-h-44 min-h-0 rounded-[2rem] border-4 ${animal.bg} cursor-pointer ${
                    isWrong
                      ? 'animate-wiggle ring-4 ring-amber-400'
                      : showHint
                        ? 'ring-4 ring-emerald-400 animate-pulse'
                        : ''
                  }`}
                >
                  <span className="text-5xl sm:text-7xl leading-none">{animal.emoji}</span>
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
          starsEarned={TOTAL_ROUNDS}
          onPlayAgain={handlePlayAgain}
          onOpenPhotoBooth={onOpenPhotoBooth}
          onGoHome={onGoHome}
        />
      )}
    </div>
  );
};
