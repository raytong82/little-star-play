import React, { useEffect, useRef, useState } from 'react';
import confetti from 'canvas-confetti';
import { useLanguage } from '../i18n/LanguageContext';
import { UiTextKey, tUi } from '../i18n/translations';
import { MascotId } from '../storage/progressStore';
import { RoundCompleteOverlay } from '../components/RoundCompleteOverlay';
import { TurnTakingBar, TwinPlayer, getTurnBgClass } from '../components/TurnTakingBar';
import { playGentleTryAgain, playPop, playSuccessChime } from '../audio/sfx';

export type TidyBinId = 'toys' | 'books' | 'clothes' | 'fruit';

export interface TidyBinDef {
  id: TidyBinId;
  emoji: string;
  labelKey: UiTextKey;
  bgClass: string;
  borderClass: string;
  glowClass: string;
}

export const TIDY_BINS: TidyBinDef[] = [
  {
    id: 'toys',
    emoji: '📦',
    labelKey: 'tidyBinToys',
    bgClass: 'bg-amber-100',
    borderClass: 'border-amber-400',
    glowClass: 'ring-4 ring-amber-400 scale-105 animate-pulse',
  },
  {
    id: 'books',
    emoji: '📚',
    labelKey: 'tidyBinBooks',
    bgClass: 'bg-sky-100',
    borderClass: 'border-sky-400',
    glowClass: 'ring-4 ring-sky-400 scale-105 animate-pulse',
  },
  {
    id: 'clothes',
    emoji: '🧺',
    labelKey: 'tidyBinClothes',
    bgClass: 'bg-pink-100',
    borderClass: 'border-pink-400',
    glowClass: 'ring-4 ring-pink-400 scale-105 animate-pulse',
  },
  {
    id: 'fruit',
    emoji: '🥣',
    labelKey: 'tidyBinFruit',
    bgClass: 'bg-emerald-100',
    borderClass: 'border-emerald-400',
    glowClass: 'ring-4 ring-emerald-400 scale-105 animate-pulse',
  },
];

export interface TidyItemDef {
  id: string;
  emoji: string;
  bin: TidyBinId;
  label: { yue: string; en: string };
}

export const TIDY_ITEMS: TidyItemDef[] = [
  { id: 'teddy', emoji: '🧸', bin: 'toys', label: { yue: '啤啤熊', en: 'Teddy' } },
  { id: 'car', emoji: '🚗', bin: 'toys', label: { yue: '車仔', en: 'Car' } },
  { id: 'blocks', emoji: '🧱', bin: 'toys', label: { yue: '積木', en: 'Blocks' } },
  { id: 'duck', emoji: '🦆', bin: 'toys', label: { yue: '鴨仔', en: 'Duck' } },
  { id: 'book_red', emoji: '📕', bin: 'books', label: { yue: '紅書仔', en: 'Red Book' } },
  { id: 'book_blue', emoji: '📘', bin: 'books', label: { yue: '藍書仔', en: 'Blue Book' } },
  { id: 'book_green', emoji: '📗', bin: 'books', label: { yue: '綠書仔', en: 'Green Book' } },
  { id: 'crayon', emoji: '🖍️', bin: 'books', label: { yue: '畫筆', en: 'Crayon' } },
  { id: 'shirt', emoji: '👕', bin: 'clothes', label: { yue: '衫仔', en: 'Shirt' } },
  { id: 'socks', emoji: '🧦', bin: 'clothes', label: { yue: '襪仔', en: 'Socks' } },
  { id: 'cap', emoji: '🧢', bin: 'clothes', label: { yue: '帽仔', en: 'Cap' } },
  { id: 'dress', emoji: '👗', bin: 'clothes', label: { yue: '裙仔', en: 'Dress' } },
  { id: 'apple', emoji: '🍎', bin: 'fruit', label: { yue: '蘋果', en: 'Apple' } },
  { id: 'banana', emoji: '🍌', bin: 'fruit', label: { yue: '香蕉', en: 'Banana' } },
  { id: 'orange', emoji: '🍊', bin: 'fruit', label: { yue: '橙', en: 'Orange' } },
  { id: 'grape', emoji: '🍇', bin: 'fruit', label: { yue: '提子', en: 'Grapes' } },
];

export interface TidyItemInstance extends TidyItemDef {
  uid: string;
  placed: boolean;
}

function shuffle<T>(arr: T[]): T[] {
  const copy = [...arr];
  for (let i = copy.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [copy[i], copy[j]] = [copy[j], copy[i]];
  }
  return copy;
}

export function makeTidyRound(count = 8): TidyItemInstance[] {
  const bins: TidyBinId[] = ['toys', 'books', 'clothes', 'fruit'];
  const picked: TidyItemDef[] = [];
  const perBin = Math.max(1, Math.floor(count / bins.length));

  for (const b of bins) {
    const pool = shuffle(TIDY_ITEMS.filter((it) => it.bin === b));
    picked.push(...pool.slice(0, perBin));
  }

  const remaining = shuffle(TIDY_ITEMS.filter((it) => !picked.some((p) => p.id === it.id)));
  while (picked.length < count && remaining.length > 0) {
    picked.push(remaining.pop()!);
  }

  return shuffle(picked.slice(0, count)).map((item, idx) => ({
    ...item,
    uid: `${item.id}-${idx}`,
    placed: false,
  }));
}

interface Props {
  mascot: MascotId;
  turnMode?: boolean;
  onEarnStar: () => void;
  onOpenPhotoBooth: () => void;
  onGoHome: () => void;
}

export const TidyUpGame: React.FC<Props> = ({
  mascot,
  turnMode = false,
  onEarnStar,
  onOpenPhotoBooth,
  onGoHome,
}) => {
  const { lang, speak } = useLanguage();
  const [items, setItems] = useState<TidyItemInstance[]>(() => makeTidyRound(8));
  const [selectedUid, setSelectedUid] = useState<string | null>(null);
  const [hintBin, setHintBin] = useState<TidyBinId | null>(null);
  const [draggingUid, setDraggingUid] = useState<string | null>(null);
  const [dragPos, setDragPos] = useState<{ x: number; y: number } | null>(null);
  const [activePlayer, setActivePlayer] = useState<TwinPlayer>('pink');
  const [pinkStars, setPinkStars] = useState(0);
  const [yellowStars, setYellowStars] = useState(0);
  const [cheerCount, setCheerCount] = useState(0);
  const [complete, setComplete] = useState(false);

  const dragMovedRef = useRef(false);
  const startPosRef = useRef<{ x: number; y: number } | null>(null);
  const hintTimerRef = useRef<number | null>(null);
  const earnedRef = useRef(false);
  const itemsRef = useRef(items);
  itemsRef.current = items;
  const tryPlaceItemRef = useRef<(item: TidyItemInstance, targetBin: TidyBinId) => void>(() => {});

  const remainingItems = items.filter((it) => !it.placed);
  const doneCount = items.length - remainingItems.length;
  const selectedItem = items.find((it) => it.uid === selectedUid && !it.placed) ?? null;
  const draggingItem = items.find((it) => it.uid === draggingUid && !it.placed) ?? null;

  useEffect(() => {
    speak('tidyup_intro', true);
    return () => {
      if (hintTimerRef.current !== null) window.clearTimeout(hintTimerRef.current);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const showHintFor = (bin: TidyBinId) => {
    setHintBin(bin);
    if (hintTimerRef.current !== null) window.clearTimeout(hintTimerRef.current);
    hintTimerRef.current = window.setTimeout(() => setHintBin(null), 1600);
  };

  const tryPlaceItem = (item: TidyItemInstance, targetBin: TidyBinId) => {
    if (item.placed || complete) return;
    if (item.bin === targetBin) {
      playSuccessChime();
      setHintBin(null);
      setSelectedUid(null);
      confetti({ particleCount: 28, spread: 55, origin: { y: 0.65 } });

      const nextItems = items.map((it) => (it.uid === item.uid ? { ...it, placed: true } : it));
      setItems(nextItems);

      if (turnMode) {
        if (activePlayer === 'pink') setPinkStars((s) => s + 1);
        else setYellowStars((s) => s + 1);
        setActivePlayer((p) => (p === 'pink' ? 'yellow' : 'pink'));
      }

      if (nextItems.every((it) => it.placed) && !earnedRef.current) {
        earnedRef.current = true;
        speak('tidyup_done', false);
        setComplete(true);
        onEarnStar();
      }
    } else {
      playGentleTryAgain();
      showHintFor(item.bin);
    }
  };
  tryPlaceItemRef.current = tryPlaceItem;

  const handleItemPointerDown = (item: TidyItemInstance, e: React.PointerEvent<HTMLButtonElement>) => {
    if (item.placed || complete) return;
    e.stopPropagation();
    playPop(1);
    setSelectedUid(item.uid);
    setHintBin(null);
    dragMovedRef.current = false;
    startPosRef.current = { x: e.clientX, y: e.clientY };
    setDraggingUid(item.uid);
    setDragPos({ x: e.clientX, y: e.clientY });
  };

  useEffect(() => {
    if (!draggingUid) return;

    const handleMove = (e: PointerEvent) => {
      const start = startPosRef.current;
      if (start && Math.hypot(e.clientX - start.x, e.clientY - start.y) > 12) {
        dragMovedRef.current = true;
      }
      setDragPos({ x: e.clientX, y: e.clientY });
    };

    const handleUp = (e: PointerEvent) => {
      const item = itemsRef.current.find((it) => it.uid === draggingUid);
      const moved = dragMovedRef.current;
      setDraggingUid(null);
      setDragPos(null);
      startPosRef.current = null;

      if (moved && item && typeof document.elementFromPoint === 'function') {
        const el = document.elementFromPoint(e.clientX, e.clientY);
        const binEl = el?.closest('[data-tidy-bin]') as HTMLElement | null;
        const binId = binEl?.dataset.tidyBin as TidyBinId | undefined;
        if (binId) {
          tryPlaceItemRef.current(item, binId);
        }
      }
    };

    window.addEventListener('pointermove', handleMove);
    window.addEventListener('pointerup', handleUp);
    window.addEventListener('pointercancel', handleUp);
    return () => {
      window.removeEventListener('pointermove', handleMove);
      window.removeEventListener('pointerup', handleUp);
      window.removeEventListener('pointercancel', handleUp);
    };
  }, [draggingUid]);

  const handleRestart = () => {
    playPop(2);
    earnedRef.current = false;
    setItems(makeTidyRound(8));
    setSelectedUid(null);
    setHintBin(null);
    setDraggingUid(null);
    setDragPos(null);
    setComplete(false);
    speak('tidyup_intro', true);
  };

  return (
    <div
      className={`relative h-full w-full flex flex-col items-center justify-between gap-2 px-3 py-2 sm:px-6 sm:py-3 overflow-y-auto ${
        turnMode ? getTurnBgClass(activePlayer) : 'bg-gradient-to-b from-amber-50 via-emerald-50 to-sky-50'
      }`}
    >
      {turnMode ? (
        <TurnTakingBar
          activePlayer={activePlayer}
          pinkStars={pinkStars}
          yellowStars={yellowStars}
          cheerCount={cheerCount}
          onCheer={() => setCheerCount((c) => c + 1)}
          canSwap={doneCount === 0}
          onSwapStarter={() => setActivePlayer((p) => (p === 'pink' ? 'yellow' : 'pink'))}
        />
      ) : (
        <div className="w-full max-w-3xl flex items-center justify-between shrink-0">
          <div className="inline-flex items-center gap-2 rounded-full bg-white/90 border-2 border-emerald-200 px-3.5 py-1 shadow-sm font-black text-emerald-900">
            <span>🧹</span>
            <span>
              {doneCount} / {items.length}
            </span>
          </div>
          <span className="text-xs sm:text-sm font-black text-slate-600">{tUi('tidyHint', lang)}</span>
        </div>
      )}

      {/* Messy Room Floor Tray */}
      <div className="flex-1 min-h-0 w-full max-w-4xl flex flex-col items-center justify-center rounded-3xl bg-white/75 border-4 border-dashed border-amber-300 p-3 sm:p-4">
        <div className="flex flex-wrap items-center justify-center gap-2.5 sm:gap-4">
          {remainingItems.map((item) => {
            const isSelected = selectedUid === item.uid;
            const isBeingDragged = draggingUid === item.uid && dragMovedRef.current;
            return (
              <button
                key={item.uid}
                type="button"
                data-testid={`tidy-item-${item.uid}`}
                aria-pressed={isSelected}
                onPointerDown={(e) => handleItemPointerDown(item, e)}
                onClick={() => {
                  if (item.placed) return;
                  setSelectedUid(item.uid);
                  setHintBin(null);
                }}
                className={`kid-btn flex flex-col items-center justify-center w-20 h-20 sm:w-24 sm:h-24 rounded-3xl border-4 shadow-md select-none touch-none cursor-pointer transition-all ${
                  isSelected
                    ? 'bg-yellow-200 border-amber-500 scale-110 ring-4 ring-amber-300'
                    : 'bg-white hover:bg-amber-50 border-slate-200'
                } ${isBeingDragged ? 'opacity-35' : ''}`}
              >
                <span className="text-4xl sm:text-5xl leading-none">{item.emoji}</span>
                <span className="text-[11px] sm:text-xs font-black text-slate-700 mt-1 leading-tight">
                  {item.label[lang]}
                </span>
              </button>
            );
          })}
          {remainingItems.length === 0 && (
            <div className="text-2xl sm:text-3xl font-black text-emerald-700 animate-bounce">
              ✨ {tUi('tidyDoneTitle', lang)} ✨
            </div>
          )}
        </div>
      </div>

      {/* 4 Sorting Bins */}
      <div className="w-full max-w-4xl grid grid-cols-2 sm:grid-cols-4 gap-2.5 sm:gap-3 shrink-0">
        {TIDY_BINS.map((bin) => {
          const isHint = hintBin === bin.id;
          const placedHere = items.filter((it) => it.placed && it.bin === bin.id);
          return (
            <button
              key={bin.id}
              type="button"
              data-testid={`tidy-bin-${bin.id}`}
              data-tidy-bin={bin.id}
              onClick={() => {
                if (selectedItem) {
                  tryPlaceItem(selectedItem, bin.id);
                } else {
                  playPop(0);
                }
              }}
              className={`kid-btn relative flex flex-col items-center justify-center rounded-3xl border-4 py-3 px-2 min-h-[104px] sm:min-h-[120px] shadow-lg cursor-pointer transition-all ${bin.bgClass} ${bin.borderClass} ${
                isHint ? bin.glowClass : ''
              } ${selectedItem && !isHint ? 'hover:scale-[1.03]' : ''}`}
            >
              <span className="text-3xl sm:text-4xl leading-none">{bin.emoji}</span>
              <span className="font-black text-sm sm:text-base text-slate-900 mt-1">
                {tUi(bin.labelKey, lang)}
              </span>
              {placedHere.length > 0 && (
                <div className="flex items-center gap-0.5 mt-1 text-base sm:text-lg leading-none">
                  {placedHere.map((p) => (
                    <span key={p.uid}>{p.emoji}</span>
                  ))}
                </div>
              )}
            </button>
          );
        })}
      </div>

      {/* Floating dragged item preview */}
      {draggingItem && dragPos && dragMovedRef.current && (
        <div
          className="pointer-events-none fixed z-50 -translate-x-1/2 -translate-y-1/2 text-6xl drop-shadow-xl"
          style={{ left: dragPos.x, top: dragPos.y }}
          aria-hidden="true"
        >
          {draggingItem.emoji}
        </div>
      )}

      {complete && (
        <RoundCompleteOverlay
          mascot={mascot}
          starsEarned={2}
          title={tUi('tidyDoneTitle', lang)}
          autoReplaySeconds={7}
          onPlayAgain={handleRestart}
          onOpenPhotoBooth={onOpenPhotoBooth}
          onGoHome={onGoHome}
        />
      )}
    </div>
  );
};
