import React, { useEffect, useRef, useState } from 'react';
import confetti from 'canvas-confetti';
import { useLanguage } from '../i18n/LanguageContext';
import { UiTextKey, VoiceClipId, tUi } from '../i18n/translations';
import { MascotId } from '../storage/progressStore';
import { RoundCompleteOverlay } from '../components/RoundCompleteOverlay';
import { TurnTakingBar, TwinPlayer, getTurnBgClass } from '../components/TurnTakingBar';
import { playGentleTryAgain, playPop, playSuccessChime } from '../audio/sfx';

export type TidyBinId = 'toys' | 'books' | 'clothes' | 'fruit';

export interface TidyBinDef {
  id: TidyBinId;
  emoji: string;
  labelKey: UiTextKey;
  cheerClip: VoiceClipId;
  accentColor: string;
}

export const TIDY_BINS: TidyBinDef[] = [
  { id: 'books', emoji: '📚', labelKey: 'tidyBinBooks', cheerClip: 'tidyup_books', accentColor: '#0ea5e9' },
  { id: 'toys', emoji: '📦', labelKey: 'tidyBinToys', cheerClip: 'tidyup_toys', accentColor: '#f59e0b' },
  { id: 'fruit', emoji: '🥣', labelKey: 'tidyBinFruit', cheerClip: 'tidyup_fruit', accentColor: '#10b981' },
  { id: 'clothes', emoji: '🧺', labelKey: 'tidyBinClothes', cheerClip: 'tidyup_clothes', accentColor: '#ec4899' },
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

// Non-overlapping floor & rug coordinates (%) inside the living room picture
const FLOOR_SPOTS: { leftPct: number; topPct: number; rot: number }[] = [
  { leftPct: 24, topPct: 78, rot: -10 },
  { leftPct: 33, topPct: 86, rot: 8 },
  { leftPct: 43, topPct: 76, rot: -6 },
  { leftPct: 52, topPct: 88, rot: 12 },
  { leftPct: 61, topPct: 79, rot: -8 },
  { leftPct: 70, topPct: 87, rot: 6 },
  { leftPct: 39, topPct: 66, rot: -5 },
  { leftPct: 59, topPct: 67, rot: 9 },
];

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
  const [hintBin, setHintBin] = useState<TidyBinId | null>(null);
  const [hoveredBin, setHoveredBin] = useState<TidyBinId | null>(null);
  const [draggingUid, setDraggingUid] = useState<string | null>(null);
  const [dragPos, setDragPos] = useState<{ x: number; y: number } | null>(null);
  const [wiggleUid, setWiggleUid] = useState<string | null>(null);
  const [hintText, setHintText] = useState<string | null>(null);
  const [activePlayer, setActivePlayer] = useState<TwinPlayer>('pink');
  const [pinkStars, setPinkStars] = useState(0);
  const [yellowStars, setYellowStars] = useState(0);
  const [cheerCount, setCheerCount] = useState(0);
  const [complete, setComplete] = useState(false);

  const binRefs = useRef<Partial<Record<TidyBinId, HTMLDivElement | null>>>({});
  const dragMovedRef = useRef(false);
  const startPosRef = useRef<{ x: number; y: number } | null>(null);
  const hintTimerRef = useRef<number | null>(null);
  const wiggleTimerRef = useRef<number | null>(null);
  const earnedRef = useRef(false);
  const itemsRef = useRef(items);
  itemsRef.current = items;
  const tryPlaceItemRef = useRef<(item: TidyItemInstance, targetBin: TidyBinId) => void>(() => {});

  const remainingItems = items.filter((it) => !it.placed);
  const doneCount = items.length - remainingItems.length;
  const draggingItem = items.find((it) => it.uid === draggingUid && !it.placed) ?? null;

  useEffect(() => {
    speak('tidyup_intro', true);
    return () => {
      if (hintTimerRef.current !== null) window.clearTimeout(hintTimerRef.current);
      if (wiggleTimerRef.current !== null) window.clearTimeout(wiggleTimerRef.current);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const showHintFor = (bin: TidyBinId, message?: string) => {
    setHintBin(bin);
    if (message) setHintText(message);
    if (hintTimerRef.current !== null) window.clearTimeout(hintTimerRef.current);
    hintTimerRef.current = window.setTimeout(() => {
      setHintBin(null);
      setHintText(null);
    }, 1800);
  };

  const findBinUnderPoint = (x: number, y: number): TidyBinId | null => {
    const pad = 28;
    let bestId: TidyBinId | null = null;
    let bestDistSq = Infinity;

    for (const bin of TIDY_BINS) {
      const el = binRefs.current[bin.id];
      if (!el) continue;
      const rect = el.getBoundingClientRect();
      if (rect.width === 0 && rect.height === 0) continue;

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
          bestId = bin.id;
        }
      }
    }
    return bestId;
  };

  const tryPlaceItem = (item: TidyItemInstance, targetBin: TidyBinId) => {
    if (item.placed || complete) return;
    if (item.bin === targetBin) {
      const binDef = TIDY_BINS.find((b) => b.id === targetBin);
      playSuccessChime();
      setHintBin(null);
      setHintText(null);

      const el = binRefs.current[targetBin];
      const rect = el?.getBoundingClientRect();
      const ox = rect && window.innerWidth ? (rect.left + rect.width / 2) / window.innerWidth : 0.5;
      const oy = rect && window.innerHeight ? (rect.top + rect.height / 2) / window.innerHeight : 0.45;
      confetti({ particleCount: 32, spread: 58, origin: { x: Math.max(0.15, Math.min(0.85, ox)), y: Math.max(0.2, Math.min(0.8, oy)) } });

      const nextItems = itemsRef.current.map((it) =>
        it.uid === item.uid ? { ...it, placed: true } : it,
      );
      itemsRef.current = nextItems;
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
      } else if (binDef) {
        speak(binDef.cheerClip, false);
      }
    } else {
      playGentleTryAgain();
      showHintFor(item.bin, tUi('tidyDragHint', lang));
    }
  };
  tryPlaceItemRef.current = tryPlaceItem;

  const handleItemPointerDown = (
    item: TidyItemInstance,
    e: React.PointerEvent<HTMLButtonElement>,
  ) => {
    if (item.placed || complete) return;
    e.stopPropagation();
    playPop(1);
    setHintBin(null);
    setHoveredBin(null);
    dragMovedRef.current = false;
    startPosRef.current = { x: e.clientX, y: e.clientY };
    setDraggingUid(item.uid);
    setDragPos({ x: e.clientX, y: e.clientY });
  };

  useEffect(() => {
    if (!draggingUid) return;

    const handleMove = (e: PointerEvent) => {
      const start = startPosRef.current;
      if (start && Math.hypot(e.clientX - start.x, e.clientY - start.y) > 8) {
        dragMovedRef.current = true;
      }
      setDragPos({ x: e.clientX, y: e.clientY });
      if (dragMovedRef.current) {
        setHoveredBin(findBinUnderPoint(e.clientX, e.clientY));
      }
    };

    const handleUp = (e: PointerEvent) => {
      const item = itemsRef.current.find((it) => it.uid === draggingUid);
      const moved = dragMovedRef.current;
      setDraggingUid(null);
      setDragPos(null);
      setHoveredBin(null);
      startPosRef.current = null;

      if (!item || item.placed) return;

      if (moved) {
        const target = findBinUnderPoint(e.clientX, e.clientY);
        if (target) {
          tryPlaceItemRef.current(item, target);
        }
      } else {
        // Strict drag-and-drop: tapping without dragging wiggles item & glows correct furniture!
        setWiggleUid(item.uid);
        showHintFor(item.bin, tUi('tidyDragHint', lang));
        if (wiggleTimerRef.current !== null) window.clearTimeout(wiggleTimerRef.current);
        wiggleTimerRef.current = window.setTimeout(() => setWiggleUid(null), 650);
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
  }, [draggingUid, lang]);

  const handleRestart = () => {
    playPop(2);
    earnedRef.current = false;
    setItems(makeTidyRound(8));
    setHintBin(null);
    setHoveredBin(null);
    setHintText(null);
    setDraggingUid(null);
    setDragPos(null);
    setWiggleUid(null);
    setComplete(false);
    speak('tidyup_intro', true);
  };

  const placedByBin = (binId: TidyBinId) => items.filter((it) => it.placed && it.bin === binId);

  return (
    <div
      className={`relative h-full w-full flex flex-col items-center justify-between gap-2 px-2 py-2 sm:px-5 sm:py-3 overflow-hidden select-none touch-none ${
        turnMode ? getTurnBgClass(activePlayer) : 'bg-gradient-to-b from-amber-50 via-orange-50 to-amber-100'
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
        <div className="w-full max-w-5xl flex items-center justify-between gap-2 shrink-0 px-1">
          <div className="inline-flex items-center gap-2 rounded-full bg-white/95 border-2 border-emerald-300 px-3.5 py-1 shadow-sm font-black text-sm sm:text-base text-emerald-900">
            <span>🧹</span>
            <span>
              {doneCount} / {items.length}
            </span>
          </div>
          <span className="text-xs sm:text-sm font-black text-amber-900">
            {hintText ?? tUi('tidyHint', lang)}
          </span>
        </div>
      )}

      {/* Illustrated Living Room Scene */}
      <div
        data-testid="tidy-livingroom-scene"
        className="relative flex-1 min-h-0 w-full max-w-5xl rounded-3xl overflow-hidden border-4 border-amber-300 shadow-xl bg-[#fef7e6] touch-none select-none"
      >
        {/* Background Living Room Illustration SVG */}
        <svg
          viewBox="0 0 1000 560"
          preserveAspectRatio="none"
          className="absolute inset-0 w-full h-full pointer-events-none"
          aria-hidden="true"
        >
          {/* Warm cream wall */}
          <rect x="0" y="0" width="1000" height="340" fill="#fef3c7" />
          {/* Subtle vertical wallpaper stripes */}
          <g fill="#fde68a" opacity="0.28">
            <rect x="120" y="0" width="35" height="340" />
            <rect x="260" y="0" width="35" height="340" />
            <rect x="400" y="0" width="35" height="340" />
            <rect x="540" y="0" width="35" height="340" />
            <rect x="680" y="0" width="35" height="340" />
            <rect x="820" y="0" width="35" height="340" />
          </g>
          {/* Baseboard */}
          <rect x="0" y="330" width="1000" height="14" fill="#d97706" opacity="0.35" />
          {/* Warm wooden floor */}
          <rect x="0" y="340" width="1000" height="220" fill="#f3d29b" />
          <g stroke="#d4a359" strokeWidth="2" opacity="0.45">
            <line x1="0" y1="382" x2="1000" y2="382" />
            <line x1="0" y1="428" x2="1000" y2="428" />
            <line x1="0" y1="478" x2="1000" y2="478" />
            <line x1="0" y1="528" x2="1000" y2="528" />
          </g>
          {/* Sunny window with curtains */}
          <rect x="330" y="34" width="240" height="142" rx="12" fill="#bae6fd" stroke="#ffffff" strokeWidth="10" />
          <line x1="450" y1="34" x2="450" y2="176" stroke="#ffffff" strokeWidth="7" />
          <line x1="330" y1="105" x2="570" y2="105" stroke="#ffffff" strokeWidth="7" />
          <circle cx="520" cy="68" r="18" fill="#fde047" opacity="0.9" />
          <path d="M318 28 Q350 90 330 182 L308 182 L308 28 Z" fill="#fda4af" />
          <path d="M582 28 Q550 90 570 182 L592 182 L592 28 Z" fill="#fda4af" />
          {/* Potted plant */}
          <rect x="650" y="256" width="44" height="44" rx="8" fill="#ea580c" stroke="#9a3412" strokeWidth="3" />
          <ellipse cx="672" cy="236" rx="22" ry="30" fill="#4ade80" stroke="#15803d" strokeWidth="3" />
          <ellipse cx="652" cy="244" rx="14" ry="20" fill="#22c55e" stroke="#15803d" strokeWidth="2.5" transform="rotate(-25 652 244)" />
          <ellipse cx="692" cy="244" rx="14" ry="20" fill="#22c55e" stroke="#15803d" strokeWidth="2.5" transform="rotate(25 692 244)" />
          {/* Cozy family sofa */}
          <rect x="275" y="206" width="350" height="106" rx="26" fill="#60a5fa" stroke="#1d4ed8" strokeWidth="4" />
          <rect x="292" y="264" width="316" height="58" rx="18" fill="#93c5fd" stroke="#1d4ed8" strokeWidth="4" />
          <rect x="256" y="236" width="38" height="92" rx="16" fill="#3b82f6" stroke="#1d4ed8" strokeWidth="4" />
          <rect x="606" y="236" width="38" height="92" rx="16" fill="#3b82f6" stroke="#1d4ed8" strokeWidth="4" />
          {/* Throw pillows */}
          <rect x="304" y="222" width="48" height="44" rx="12" fill="#fde047" stroke="#ca8a04" strokeWidth="2.5" transform="rotate(-6 328 244)" />
          <rect x="548" y="222" width="48" height="44" rx="12" fill="#f9a8d4" stroke="#be185d" strokeWidth="2.5" transform="rotate(6 572 244)" />
          {/* Soft oval play rug */}
          <ellipse cx="485" cy="466" rx="310" ry="74" fill="#fef08a" stroke="#f59e0b" strokeWidth="6" />
          <ellipse cx="485" cy="466" rx="270" ry="56" fill="#fef9c3" stroke="#fbbf24" strokeWidth="3" strokeDasharray="10 8" />
        </svg>

        {/* Drop Zone 1: Tall Wooden Bookshelf (Left Wall) */}
        <div
          ref={(el) => {
            binRefs.current.books = el;
          }}
          data-testid="tidy-bin-books"
          data-tidy-bin="books"
          data-hovered={hoveredBin === 'books' ? 'true' : 'false'}
          data-hint={hintBin === 'books' ? 'true' : 'false'}
          className={`absolute left-[2.5%] top-[9%] w-[18.5%] h-[50%] rounded-2xl bg-[#b45309] border-4 p-1.5 flex flex-col justify-between transition-all shadow-lg ${
            hoveredBin === 'books'
              ? 'border-sky-300 ring-4 ring-sky-400 scale-[1.04]'
              : hintBin === 'books'
                ? 'border-sky-300 ring-4 ring-sky-400 animate-pulse'
                : 'border-[#78350f]'
          }`}
        >
          <div className="text-center rounded-lg bg-sky-100/95 text-sky-950 font-black text-[10px] sm:text-xs py-0.5 leading-tight shadow-sm">
            📚 {tUi('tidyBinBooks', lang)}
          </div>
          <div className="flex-1 my-1 rounded-lg bg-[#fef3c7]/90 border-2 border-[#78350f] flex flex-wrap items-end justify-center gap-0.5 p-1 overflow-hidden">
            {placedByBin('books').map((it) => (
              <span key={it.uid} className="text-xl sm:text-3xl leading-none animate-pop-in">
                {it.emoji}
              </span>
            ))}
          </div>
          <div className="h-2 rounded bg-[#78350f]" />
        </div>

        {/* Drop Zone 2: Colorful Toy Box (Lower Left) */}
        <div
          ref={(el) => {
            binRefs.current.toys = el;
          }}
          data-testid="tidy-bin-toys"
          data-tidy-bin="toys"
          data-hovered={hoveredBin === 'toys' ? 'true' : 'false'}
          data-hint={hintBin === 'toys' ? 'true' : 'false'}
          className={`absolute left-[3%] bottom-[8%] w-[19%] h-[27%] rounded-2xl bg-amber-400 border-4 p-1.5 flex flex-col items-center justify-between transition-all shadow-lg ${
            hoveredBin === 'toys'
              ? 'border-amber-200 ring-4 ring-amber-300 scale-[1.05]'
              : hintBin === 'toys'
                ? 'border-yellow-200 ring-4 ring-amber-300 animate-pulse'
                : 'border-amber-700'
          }`}
        >
          <div className="w-full text-center rounded-lg bg-white/95 text-amber-950 font-black text-[10px] sm:text-xs py-0.5 leading-tight shadow-sm">
            📦 {tUi('tidyBinToys', lang)}
          </div>
          <div className="flex-1 w-full flex flex-wrap items-center justify-center gap-0.5 overflow-hidden">
            {placedByBin('toys').map((it) => (
              <span key={it.uid} className="text-xl sm:text-3xl leading-none animate-pop-in">
                {it.emoji}
              </span>
            ))}
          </div>
        </div>

        {/* Drop Zone 3: Coffee Table Fruit Bowl (Center-Right in front of Sofa) */}
        <div
          ref={(el) => {
            binRefs.current.fruit = el;
          }}
          data-testid="tidy-bin-fruit"
          data-tidy-bin="fruit"
          data-hovered={hoveredBin === 'fruit' ? 'true' : 'false'}
          data-hint={hintBin === 'fruit' ? 'true' : 'false'}
          className={`absolute left-[39%] top-[44%] w-[22%] h-[20%] rounded-3xl bg-[#fef3c7] border-4 p-1.5 flex flex-col items-center justify-between transition-all shadow-lg ${
            hoveredBin === 'fruit'
              ? 'border-emerald-400 ring-4 ring-emerald-400 scale-[1.05]'
              : hintBin === 'fruit'
                ? 'border-emerald-400 ring-4 ring-emerald-400 animate-pulse'
                : 'border-[#b45309]'
          }`}
        >
          <div className="text-center rounded-full bg-emerald-100 px-2 py-0.5 text-emerald-950 font-black text-[10px] sm:text-xs leading-tight whitespace-nowrap">
            🥣 {tUi('tidyBinFruit', lang)}
          </div>
          <div className="flex-1 flex flex-wrap items-center justify-center gap-0.5 overflow-hidden">
            {placedByBin('fruit').map((it) => (
              <span key={it.uid} className="text-xl sm:text-2xl leading-none animate-pop-in">
                {it.emoji}
              </span>
            ))}
          </div>
        </div>

        {/* Drop Zone 4: Woven Laundry Basket (Far Right beside Sofa) */}
        <div
          ref={(el) => {
            binRefs.current.clothes = el;
          }}
          data-testid="tidy-bin-clothes"
          data-tidy-bin="clothes"
          data-hovered={hoveredBin === 'clothes' ? 'true' : 'false'}
          data-hint={hintBin === 'clothes' ? 'true' : 'false'}
          className={`absolute right-[3%] bottom-[12%] w-[18.5%] h-[34%] rounded-b-3xl rounded-t-xl bg-pink-200 border-4 p-1.5 flex flex-col items-center justify-between transition-all shadow-lg ${
            hoveredBin === 'clothes'
              ? 'border-pink-400 ring-4 ring-pink-400 scale-[1.05]'
              : hintBin === 'clothes'
                ? 'border-pink-400 ring-4 ring-pink-400 animate-pulse'
                : 'border-pink-500'
          }`}
        >
          <div className="w-full text-center rounded-lg bg-white/95 text-pink-950 font-black text-[10px] sm:text-xs py-0.5 leading-tight shadow-sm">
            🧺 {tUi('tidyBinClothes', lang)}
          </div>
          <div className="flex-1 w-full flex flex-wrap items-center justify-center gap-0.5 overflow-hidden">
            {placedByBin('clothes').map((it) => (
              <span key={it.uid} className="text-xl sm:text-3xl leading-none animate-pop-in">
                {it.emoji}
              </span>
            ))}
          </div>
        </div>

        {/* Scattered Draggable Floor Items */}
        {remainingItems.map((item) => {
          const originalIdx = items.findIndex((x) => x.uid === item.uid);
          const spot = FLOOR_SPOTS[originalIdx % FLOOR_SPOTS.length];
          const isBeingDragged = draggingUid === item.uid && dragMovedRef.current;
          const isWiggling = wiggleUid === item.uid;
          return (
            <button
              key={item.uid}
              type="button"
              data-testid={`tidy-item-${item.uid}`}
              onPointerDown={(e) => handleItemPointerDown(item, e)}
              style={{
                left: `${spot.leftPct}%`,
                top: `${spot.topPct}%`,
                transform: `translate(-50%, -50%) rotate(${spot.rot}deg)`,
              }}
              className={`kid-btn absolute z-10 flex items-center justify-center w-12 h-12 sm:w-16 sm:h-16 rounded-2xl bg-white/95 border-2 sm:border-4 border-white shadow-lg select-none touch-none cursor-grab active:cursor-grabbing ${
                isBeingDragged ? 'opacity-25' : 'hover:scale-110'
              } ${isWiggling ? 'animate-wiggle ring-4 ring-amber-400' : ''}`}
              aria-label={item.label[lang]}
            >
              <span className="text-3xl sm:text-4xl leading-none pointer-events-none">
                {item.emoji}
              </span>
            </button>
          );
        })}

        {remainingItems.length === 0 && (
          <div className="absolute inset-0 flex items-center justify-center pointer-events-none">
            <div className="rounded-3xl bg-white/95 border-4 border-emerald-400 px-6 py-3 text-xl sm:text-3xl font-black text-emerald-700 shadow-2xl animate-bounce">
              ✨ {tUi('tidyDoneTitle', lang)} ✨
            </div>
          </div>
        )}
      </div>

      {/* Floating dragged item preview */}
      {draggingItem && dragPos && dragMovedRef.current && (
        <div
          data-testid="tidy-drag-ghost"
          className="pointer-events-none fixed z-50 -translate-x-1/2 -translate-y-1/2 text-6xl drop-shadow-2xl scale-110"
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
