import React, { useCallback, useEffect, useState } from 'react';
import confetti from 'canvas-confetti';
import { Volume2 } from 'lucide-react';
import { useLanguage } from '../i18n/LanguageContext';
import { VoiceClipId, tUi, tVoice } from '../i18n/translations';
import { MascotId } from '../storage/progressStore';
import { MascotMood, MascotSvg } from '../components/Mascots';
import { RoundCompleteOverlay } from '../components/RoundCompleteOverlay';
import { playGentleTryAgain, playPop, playSuccessChime } from '../audio/sfx';
import { playRandomPraise, playVoiceSequence } from '../audio/audioManager';

interface AnimalsGameProps {
  mascot: MascotId;
  onEarnStar: () => void;
  onOpenPhotoBooth: () => void;
}

interface AnimalDef {
  id: string;
  emoji: string;
  bg: string;
  soundClip: VoiceClipId;
  questionClip: VoiceClipId;
}

const ANIMALS: AnimalDef[] = [
  { id: 'cat', emoji: '🐱', bg: 'bg-amber-100 border-amber-300', soundClip: 'animal_cat', questionClip: 'q_animal_cat' },
  { id: 'dog', emoji: '🐶', bg: 'bg-orange-100 border-orange-300', soundClip: 'animal_dog', questionClip: 'q_animal_dog' },
  { id: 'duck', emoji: '🦆', bg: 'bg-yellow-100 border-yellow-300', soundClip: 'animal_duck', questionClip: 'q_animal_duck' },
  { id: 'cow', emoji: '🐮', bg: 'bg-sky-100 border-sky-300', soundClip: 'animal_cow', questionClip: 'q_animal_cow' },
  { id: 'lion', emoji: '🦁', bg: 'bg-rose-100 border-rose-300', soundClip: 'animal_lion', questionClip: 'q_animal_lion' },
  { id: 'elephant', emoji: '🐘', bg: 'bg-indigo-100 border-indigo-300', soundClip: 'animal_elephant', questionClip: 'q_animal_elephant' },
  { id: 'frog', emoji: '🐸', bg: 'bg-emerald-100 border-emerald-300', soundClip: 'animal_frog', questionClip: 'q_animal_frog' },
  { id: 'chick', emoji: '🐥', bg: 'bg-lime-100 border-lime-300', soundClip: 'animal_chick', questionClip: 'q_animal_chick' },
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
}) => {
  const { lang, speak, setCurrentPrompt } = useLanguage();
  const [mode, setMode] = useState<'explore' | 'quiz'>('explore');
  const [bouncingId, setBouncingId] = useState<string | null>(null);
  const [roundIdx, setRoundIdx] = useState(0);
  const [quiz, setQuiz] = useState(() => makeQuizRound());
  const [mood, setMood] = useState<MascotMood>('idle');
  const [wrongId, setWrongId] = useState<string | null>(null);
  const [locked, setLocked] = useState(false);
  const [completed, setCompleted] = useState(false);

  const startQuizRound = useCallback(
    (prevId?: string) => {
      const next = makeQuizRound(prevId);
      setQuiz(next);
      setMood('idle');
      setWrongId(null);
      setLocked(false);
      speak(next.target.questionClip, true);
    },
    [speak],
  );

  useEffect(() => {
    if (mode === 'quiz') {
      speak(quiz.target.questionClip, true);
    } else {
      setCurrentPrompt(null);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [mode]);

  const handleExploreTap = (animal: AnimalDef) => {
    playPop(2);
    setBouncingId(animal.id);
    speak(animal.soundClip, true);
    window.setTimeout(() => setBouncingId((curr) => (curr === animal.id ? null : curr)), 600);
  };

  const handleQuizTap = (animal: AnimalDef) => {
    if (locked) return;
    if (animal.id === quiz.target.id) {
      setLocked(true);
      setMood('cheer');
      playSuccessChime();
      onEarnStar();
      confetti({ particleCount: 45, spread: 60, origin: { y: 0.65 } });
      playRandomPraise(lang);

      window.setTimeout(() => {
        if (roundIdx + 1 >= TOTAL_ROUNDS) {
          setCompleted(true);
        } else {
          setRoundIdx((r) => r + 1);
          startQuizRound(animal.id);
        }
      }, 1350);
    } else {
      setWrongId(animal.id);
      setMood('encourage');
      playGentleTryAgain();
      playVoiceSequence([`wrong_animal_${animal.id}` as VoiceClipId, 'try_again'], lang);
      window.setTimeout(() => {
        setWrongId(null);
        setMood('idle');
      }, 600);
    }
  };

  const handlePlayAgain = () => {
    setCompleted(false);
    setRoundIdx(0);
    startQuizRound();
  };

  return (
    <div className="flex flex-col items-center justify-between h-full w-full max-w-3xl mx-auto px-4 py-3 sm:py-4">
      {/* Mode Switcher: Explore vs Quiz */}
      <div className="flex items-center gap-2 bg-white/90 p-1.5 rounded-3xl border-4 border-orange-200 shadow-sm">
        <button
          type="button"
          onPointerDown={(e) => {
            e.stopPropagation();
            playPop(1);
            setMode('explore');
          }}
          className={`px-5 py-2 rounded-2xl font-black text-lg transition-all cursor-pointer ${
            mode === 'explore' ? 'bg-orange-400 text-white shadow' : 'text-orange-800'
          }`}
        >
          🐾 {tUi('exploreMode', lang)}
        </button>
        <button
          type="button"
          onPointerDown={(e) => {
            e.stopPropagation();
            playPop(2);
            setRoundIdx(0);
            setCompleted(false);
            setMode('quiz');
          }}
          className={`px-5 py-2 rounded-2xl font-black text-lg transition-all cursor-pointer ${
            mode === 'quiz' ? 'bg-pink-500 text-white shadow' : 'text-pink-800'
          }`}
        >
          ⭐ {tUi('quizMode', lang)}
        </button>
      </div>

      {mode === 'explore' ? (
        <div className="flex-1 grid grid-cols-2 sm:grid-cols-4 gap-3 sm:gap-5 w-full place-items-center my-4">
          {ANIMALS.map((animal) => (
            <button
              key={animal.id}
              type="button"
              onPointerDown={(e) => {
                e.stopPropagation();
                handleExploreTap(animal);
              }}
              className={`kid-btn flex flex-col items-center justify-center w-full h-32 sm:h-40 rounded-[2rem] border-4 ${animal.bg} cursor-pointer ${
                bouncingId === animal.id ? 'animate-cheer ring-4 ring-amber-400' : ''
              }`}
            >
              <span className="text-6xl sm:text-7xl leading-none">{animal.emoji}</span>
            </button>
          ))}
        </div>
      ) : (
        <>
          <div className="flex items-center gap-3 sm:gap-5 bg-white/90 rounded-3xl px-5 py-3 shadow-md border-4 border-orange-200 mt-2">
            <MascotSvg id={mascot} mood={mood} size={80} />
            <button
              type="button"
              onPointerDown={(e) => {
                e.stopPropagation();
                speak(quiz.target.questionClip, true);
              }}
              className="flex items-center gap-2 text-left cursor-pointer"
            >
              <span className="text-xl sm:text-3xl font-black text-orange-950">
                {tVoice(quiz.target.questionClip, lang)}
              </span>
              <Volume2 className="w-7 h-7 text-orange-500 shrink-0" />
            </button>
          </div>

          <div className="flex-1 grid grid-cols-2 gap-4 sm:gap-6 w-full max-w-xl place-items-center my-4">
            {quiz.options.map((animal) => (
              <button
                key={animal.id}
                type="button"
                onPointerDown={(e) => {
                  e.stopPropagation();
                  handleQuizTap(animal);
                }}
                className={`kid-btn flex items-center justify-center w-full h-36 sm:h-44 rounded-[2.2rem] border-4 ${animal.bg} cursor-pointer ${
                  wrongId === animal.id ? 'animate-wiggle ring-4 ring-rose-400' : ''
                }`}
              >
                <span className="text-7xl sm:text-8xl leading-none">{animal.emoji}</span>
              </button>
            ))}
          </div>
        </>
      )}

      {completed && (
        <RoundCompleteOverlay
          mascot={mascot}
          starsEarned={TOTAL_ROUNDS}
          onPlayAgain={handlePlayAgain}
          onOpenPhotoBooth={onOpenPhotoBooth}
        />
      )}
    </div>
  );
};
