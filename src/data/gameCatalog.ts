import { UiTextKey } from '../i18n/translations';
import { GameId } from '../storage/progressStore';
import { DEFAULT_ENABLED_DECORATE_THEMES, DecorateThemeId } from './decorateThemes';

export type HomeCategory = 'all' | 'turn' | 'touch' | '2p' | '1p' | 'speech';
export type SensorKind = 'camera' | 'mic';

export interface GameCardDef {
  id: GameId;
  titleKey: UiTextKey;
  emoji: string;
  gradient: string;
  border: string;
  sensors: SensorKind[];
  players: '1p' | '2p' | '1p2p';
  categories: Exclude<HomeCategory, 'all'>[];
  dual1p2p?: boolean;
  supportsTurnMode?: boolean;
  dedicatedTurnGame?: boolean;
  requiresSetting?: boolean;
}

export const GAME_CATALOG: GameCardDef[] = [
  // Flagship 2-Girl Turn-Taking, Sharing & Queue Pure-Touch Games
  {
    id: 'queueslide',
    titleKey: 'queueslide',
    emoji: '🛝',
    gradient: 'from-pink-400 via-rose-300 to-amber-300',
    border: 'border-pink-500',
    sensors: [],
    players: '2p',
    categories: ['turn', '2p', 'touch'],
    dedicatedTurnGame: true,
  },
  {
    id: 'sharepicnic',
    titleKey: 'sharepicnic',
    emoji: '🧺',
    gradient: 'from-amber-300 via-yellow-300 to-pink-400',
    border: 'border-amber-500',
    sensors: [],
    players: '2p',
    categories: ['turn', '2p', 'touch'],
    dedicatedTurnGame: true,
  },
  {
    id: 'twinstars',
    titleKey: 'twinstars',
    emoji: '🌟',
    gradient: 'from-pink-400 via-amber-300 to-yellow-400',
    border: 'border-amber-500',
    sensors: [],
    players: '2p',
    categories: ['turn', '2p', 'touch'],
    dedicatedTurnGame: true,
  },
  {
    id: 'decorate',
    titleKey: 'decorate',
    emoji: '🎄',
    gradient: 'from-emerald-500 via-teal-500 to-rose-500',
    border: 'border-emerald-600',
    sensors: [],
    players: '2p',
    categories: ['turn', '2p', 'touch'],
    dedicatedTurnGame: true,
    requiresSetting: true,
  },

  // Classic Quiz Games (Pure Touch + Optional Turn-Taking Mode)
  {
    id: 'numbers',
    titleKey: 'numbers',
    emoji: '🔢',
    gradient: 'from-amber-300 to-orange-400',
    border: 'border-orange-500',
    sensors: [],
    players: '1p2p',
    categories: ['touch', 'turn'],
    supportsTurnMode: true,
  },
  {
    id: 'colors',
    titleKey: 'colors',
    emoji: '🎨',
    gradient: 'from-pink-300 to-rose-400',
    border: 'border-rose-500',
    sensors: [],
    players: '1p2p',
    categories: ['touch', 'turn'],
    supportsTurnMode: true,
  },
  {
    id: 'shapes',
    titleKey: 'shapes',
    emoji: '🔷',
    gradient: 'from-emerald-300 to-teal-400',
    border: 'border-teal-500',
    sensors: [],
    players: '1p2p',
    categories: ['touch', 'turn'],
    supportsTurnMode: true,
  },
  {
    id: 'comparison',
    titleKey: 'comparison',
    emoji: '🐘',
    gradient: 'from-violet-300 to-purple-400',
    border: 'border-purple-500',
    sensors: [],
    players: '1p2p',
    categories: ['touch', 'turn'],
    supportsTurnMode: true,
  },
  {
    id: 'animals',
    titleKey: 'animals',
    emoji: '🐶',
    gradient: 'from-sky-300 to-blue-400',
    border: 'border-blue-500',
    sensors: [],
    players: '1p2p',
    categories: ['touch', 'turn'],
    supportsTurnMode: true,
  },

  // Pure Touch Play & Creative Games
  {
    id: 'butterfly',
    titleKey: 'butterfly',
    emoji: '🖍️',
    gradient: 'from-cyan-300 via-sky-300 to-indigo-400',
    border: 'border-indigo-500',
    sensors: [],
    players: '1p',
    categories: ['touch'],
  },
  {
    id: 'party',
    titleKey: 'party',
    emoji: '🌈',
    gradient: 'from-fuchsia-300 via-pink-300 to-amber-300',
    border: 'border-fuchsia-500',
    sensors: [],
    players: '1p',
    categories: ['touch'],
  },
  {
    id: 'memory',
    titleKey: 'memory',
    emoji: '🃏',
    gradient: 'from-indigo-400 via-violet-400 to-purple-500',
    border: 'border-indigo-600',
    sensors: [],
    players: '1p2p',
    categories: ['turn', 'touch'],
    supportsTurnMode: true,
  },
  {
    id: 'whack',
    titleKey: 'whack',
    emoji: '🐹',
    gradient: 'from-lime-400 via-emerald-400 to-green-500',
    border: 'border-emerald-600',
    sensors: [],
    players: '1p2p',
    categories: ['touch', '2p'],
    dual1p2p: true,
  },
  {
    id: 'spotdiff',
    titleKey: 'spotdiff',
    emoji: '🔍',
    gradient: 'from-amber-400 via-yellow-400 to-sky-400',
    border: 'border-amber-500',
    sensors: [],
    players: '1p2p',
    categories: ['turn', 'touch'],
    supportsTurnMode: true,
  },

  // Speech, Language & Song Games
  {
    id: 'talkplace',
    titleKey: 'talkplace',
    emoji: '🗣️',
    gradient: 'from-emerald-400 via-teal-400 to-cyan-500',
    border: 'border-teal-600',
    sensors: [],
    players: '1p',
    categories: ['speech', 'touch'],
  },
  {
    id: 'soundcards',
    titleKey: 'soundcards',
    emoji: '🔊',
    gradient: 'from-orange-300 via-rose-400 to-pink-500',
    border: 'border-rose-600',
    sensors: [],
    players: '1p',
    categories: ['speech', 'touch'],
  },
  {
    id: 'singalong',
    titleKey: 'singalong',
    emoji: '🎤',
    gradient: 'from-pink-400 via-fuchsia-400 to-purple-500',
    border: 'border-fuchsia-600',
    sensors: ['mic'],
    players: '1p',
    categories: ['speech'],
  },
  {
    id: 'magicblow',
    titleKey: 'magicblow',
    emoji: '🌬️',
    gradient: 'from-sky-300 via-cyan-400 to-teal-400',
    border: 'border-teal-500',
    sensors: ['mic'],
    players: '1p2p',
    categories: ['speech', '2p'],
    dual1p2p: true,
  },

  // 1P Camera Games
  {
    id: 'brushteeth',
    titleKey: 'brushteeth',
    emoji: '🪥',
    gradient: 'from-teal-300 via-cyan-400 to-sky-500',
    border: 'border-cyan-600',
    sensors: ['camera'],
    players: '1p',
    categories: ['1p'],
  },
  {
    id: 'fingermatch',
    titleKey: 'fingermatch',
    emoji: '✌️',
    gradient: 'from-amber-300 via-orange-400 to-rose-400',
    border: 'border-orange-500',
    sensors: ['camera'],
    players: '1p',
    categories: ['1p'],
  },
  {
    id: 'posematch',
    titleKey: 'posematch',
    emoji: '🤸',
    gradient: 'from-cyan-400 via-sky-500 to-indigo-500',
    border: 'border-indigo-600',
    sensors: ['camera'],
    players: '1p',
    categories: ['1p'],
  },
  {
    id: 'airbubbles',
    titleKey: 'airbubbles',
    emoji: '🫧',
    gradient: 'from-fuchsia-400 via-pink-400 to-purple-500',
    border: 'border-purple-600',
    sensors: ['camera'],
    players: '1p',
    categories: ['1p'],
  },
  {
    id: 'colorhunt',
    titleKey: 'colorhunt',
    emoji: '📸',
    gradient: 'from-emerald-400 via-teal-400 to-sky-500',
    border: 'border-teal-600',
    sensors: ['camera'],
    players: '1p',
    categories: ['1p'],
  },

  // Dual 1P/2P Camera Games
  {
    id: 'facematch',
    titleKey: 'facematch',
    emoji: '😄',
    gradient: 'from-rose-400 via-pink-500 to-fuchsia-500',
    border: 'border-pink-600',
    sensors: ['camera'],
    players: '1p2p',
    categories: ['1p', '2p'],
    dual1p2p: true,
  },
  {
    id: 'freezedance',
    titleKey: 'freezedance',
    emoji: '🚦',
    gradient: 'from-lime-400 via-emerald-400 to-cyan-500',
    border: 'border-emerald-600',
    sensors: ['camera'],
    players: '1p2p',
    categories: ['1p', '2p'],
    dual1p2p: true,
  },
  {
    id: 'airxylophone',
    titleKey: 'airxylophone',
    emoji: '🎹',
    gradient: 'from-violet-400 via-purple-500 to-fuchsia-500',
    border: 'border-violet-600',
    sensors: ['camera'],
    players: '1p2p',
    categories: ['1p', '2p'],
    dual1p2p: true,
  },
  {
    id: 'feedmascot',
    titleKey: 'feedmascot',
    emoji: '🍎',
    gradient: 'from-orange-400 via-rose-400 to-red-500',
    border: 'border-rose-600',
    sensors: ['camera'],
    players: '1p2p',
    categories: ['1p', '2p'],
    dual1p2p: true,
  },

  // 2P Camera High-Chair Games
  {
    id: 'balloonpong',
    titleKey: 'balloonpong',
    emoji: '🎈',
    gradient: 'from-sky-400 via-indigo-400 to-pink-400',
    border: 'border-indigo-500',
    sensors: ['camera'],
    players: '2p',
    categories: ['2p'],
  },
  {
    id: 'highfive',
    titleKey: 'highfive',
    emoji: '🙌',
    gradient: 'from-yellow-300 via-amber-400 to-pink-400',
    border: 'border-amber-500',
    sensors: ['camera'],
    players: '2p',
    categories: ['2p'],
  },
  {
    id: 'bubblewash',
    titleKey: 'bubblewash',
    emoji: '🛁',
    gradient: 'from-cyan-300 via-sky-400 to-emerald-400',
    border: 'border-cyan-500',
    sensors: ['camera'],
    players: '2p',
    categories: ['2p'],
  },
  {
    id: 'twinpeekaboo',
    titleKey: 'twinpeekaboo',
    emoji: '🙈',
    gradient: 'from-rose-400 via-red-400 to-amber-300',
    border: 'border-rose-500',
    sensors: ['camera'],
    players: '2p',
    categories: ['2p'],
  },
  {
    id: 'rowboat',
    titleKey: 'rowboat',
    emoji: '🚣',
    gradient: 'from-cyan-400 via-sky-400 to-blue-500',
    border: 'border-sky-500',
    sensors: ['camera'],
    players: '2p',
    categories: ['2p'],
  },
  {
    id: 'hatstack',
    titleKey: 'hatstack',
    emoji: '🍦',
    gradient: 'from-pink-300 via-amber-200 to-sky-300',
    border: 'border-pink-400',
    sensors: ['camera'],
    players: '2p',
    categories: ['2p'],
  },
  {
    id: 'butterflyland',
    titleKey: 'butterflyland',
    emoji: '🦋',
    gradient: 'from-teal-300 via-emerald-300 to-lime-300',
    border: 'border-teal-500',
    sensors: ['camera'],
    players: '2p',
    categories: ['2p'],
  },
  {
    id: 'reachfireworks',
    titleKey: 'reachfireworks',
    emoji: '🎆',
    gradient: 'from-indigo-500 via-purple-500 to-pink-500',
    border: 'border-indigo-500',
    sensors: ['camera'],
    players: '2p',
    categories: ['2p'],
  },
  {
    id: 'catchstars',
    titleKey: 'catchstars',
    emoji: '🌠',
    gradient: 'from-amber-300 via-yellow-300 to-sky-400',
    border: 'border-amber-500',
    sensors: ['camera'],
    players: '2p',
    categories: ['2p'],
  },

  // New Touch, Finger & Turn-Taking Games
  {
    id: 'fingertrace',
    titleKey: 'fingertrace',
    emoji: '✏️',
    gradient: 'from-amber-300 via-pink-300 to-violet-400',
    border: 'border-violet-500',
    sensors: [],
    players: '1p2p',
    categories: ['touch', 'turn'],
    supportsTurnMode: true,
  },
  {
    id: 'twinpuzzle',
    titleKey: 'twinpuzzle',
    emoji: '🧩',
    gradient: 'from-sky-300 via-emerald-300 to-amber-300',
    border: 'border-emerald-500',
    sensors: [],
    players: '1p2p',
    categories: ['touch', 'turn'],
    supportsTurnMode: true,
  },
  {
    id: 'pizzachef',
    titleKey: 'pizzachef',
    emoji: '🍕',
    gradient: 'from-orange-400 via-amber-300 to-rose-400',
    border: 'border-orange-500',
    sensors: [],
    players: '2p',
    categories: ['turn', '2p', 'touch'],
    dedicatedTurnGame: true,
  },
  {
    id: 'sorttrain',
    titleKey: 'sorttrain',
    emoji: '🚂',
    gradient: 'from-cyan-400 via-sky-400 to-indigo-400',
    border: 'border-sky-600',
    sensors: [],
    players: '1p2p',
    categories: ['touch', 'turn'],
    supportsTurnMode: true,
  },

  // New Camera & 2P Co-op Games
  {
    id: 'flashlight',
    titleKey: 'flashlight',
    emoji: '🔦',
    gradient: 'from-indigo-700 via-purple-700 to-amber-400',
    border: 'border-amber-500',
    sensors: ['camera'],
    players: '1p2p',
    categories: ['1p', '2p'],
    dual1p2p: true,
  },
  {
    id: 'airpinch',
    titleKey: 'airpinch',
    emoji: '🦀',
    gradient: 'from-rose-400 via-orange-400 to-amber-300',
    border: 'border-rose-500',
    sensors: ['camera'],
    players: '1p2p',
    categories: ['1p', '2p'],
    dual1p2p: true,
  },
  {
    id: 'rainbowbridge',
    titleKey: 'rainbowbridge',
    emoji: '🌉',
    gradient: 'from-sky-400 via-pink-400 to-amber-300',
    border: 'border-pink-500',
    sensors: ['camera'],
    players: '2p',
    categories: ['2p'],
  },
  {
    id: 'umbrella',
    titleKey: 'umbrella',
    emoji: '☂️',
    gradient: 'from-violet-400 via-sky-400 to-cyan-300',
    border: 'border-violet-500',
    sensors: ['camera'],
    players: '2p',
    categories: ['2p'],
  },
  {
    id: 'bugswat',
    titleKey: 'bugswat',
    emoji: '🦟',
    gradient: 'from-lime-300 via-amber-300 to-orange-400',
    border: 'border-lime-600',
    sensors: [],
    players: '1p2p',
    categories: ['touch'],
  },
  {
    id: 'nightflyers',
    titleKey: 'nightflyers',
    emoji: '🦇',
    gradient: 'from-indigo-800 via-violet-700 to-amber-400',
    border: 'border-violet-500',
    sensors: ['camera'],
    players: '1p2p',
    categories: ['1p', '2p'],
    dual1p2p: true,
  },
  {
    id: 'armasks',
    titleKey: 'armasks',
    emoji: '🎭',
    gradient: 'from-fuchsia-500 via-purple-500 to-amber-400',
    border: 'border-fuchsia-600',
    sensors: ['camera'],
    players: '1p2p',
    categories: ['1p', '2p'],
    dual1p2p: true,
  },
  {
    id: 'frogtongue',
    titleKey: 'frogtongue',
    emoji: '🐸',
    gradient: 'from-emerald-400 via-lime-400 to-cyan-400',
    border: 'border-emerald-600',
    sensors: [],
    players: '1p2p',
    categories: ['touch', '2p'],
    dual1p2p: true,
  },
  {
    id: 'peeklens',
    titleKey: 'peeklens',
    emoji: '🪄',
    gradient: 'from-violet-500 via-sky-500 to-amber-300',
    border: 'border-violet-600',
    sensors: ['camera'],
    players: '1p2p',
    categories: ['1p', '2p'],
    dual1p2p: true,
  },
  {
    id: 'careerplay',
    titleKey: 'careerplay',
    emoji: '🩺',
    gradient: 'from-sky-500 via-rose-400 to-amber-400',
    border: 'border-sky-600',
    sensors: ['camera'],
    players: '1p2p',
    categories: ['1p', '2p'],
    dual1p2p: true,
  },
  {
    id: 'voiceecho',
    titleKey: 'voiceecho',
    emoji: '🦜',
    gradient: 'from-emerald-400 via-teal-400 to-sky-500',
    border: 'border-emerald-600',
    sensors: ['mic'],
    players: '1p',
    categories: ['speech'],
  },
  {
    id: 'icecream',
    titleKey: 'icecream',
    emoji: '🍨',
    gradient: 'from-pink-300 via-amber-200 to-sky-300',
    border: 'border-pink-500',
    sensors: [],
    players: '1p2p',
    categories: ['turn', 'touch'],
    supportsTurnMode: true,
  },
  {
    id: 'rhythmband',
    titleKey: 'rhythmband',
    emoji: '🥁',
    gradient: 'from-amber-300 via-rose-400 to-purple-500',
    border: 'border-rose-500',
    sensors: [],
    players: '1p2p',
    categories: ['touch', '2p'],
    dual1p2p: true,
  },
  {
    id: 'tidyup',
    titleKey: 'tidyup',
    emoji: '🧸',
    gradient: 'from-amber-300 via-emerald-300 to-teal-400',
    border: 'border-amber-500',
    sensors: [],
    players: '1p2p',
    categories: ['turn', 'touch'],
    supportsTurnMode: true,
  },
  {
    id: 'headboop',
    titleKey: 'headboop',
    emoji: '🎉',
    gradient: 'from-indigo-400 via-fuchsia-400 to-amber-300',
    border: 'border-fuchsia-500',
    sensors: ['camera'],
    players: '1p2p',
    categories: ['1p', '2p'],
    dual1p2p: true,
  },
  {
    id: 'weatherdress',
    titleKey: 'weatherdress',
    emoji: '🌦️',
    gradient: 'from-amber-200 via-sky-300 to-indigo-300',
    border: 'border-sky-500',
    sensors: [],
    players: '1p2p',
    categories: ['turn', 'touch'],
    supportsTurnMode: true,
  },
];

export const GAME_BY_ID: Record<GameId, GameCardDef> = GAME_CATALOG.reduce(
  (acc, item) => {
    acc[item.id] = item;
    return acc;
  },
  {} as Record<GameId, GameCardDef>,
);

export const CATEGORY_TABS: { id: HomeCategory; emoji: string; labelKey: UiTextKey }[] = [
  { id: 'all', emoji: '⭐', labelKey: 'tabAll' },
  { id: 'turn', emoji: '👭', labelKey: 'tabTurn' },
  { id: 'touch', emoji: '👆', labelKey: 'tabTouch' },
  { id: '2p', emoji: '👥', labelKey: 'tab2P' },
  { id: '1p', emoji: '📷', labelKey: 'tab1P' },
  { id: 'speech', emoji: '🗣️', labelKey: 'tabSpeech' },
];

export function isValidHomeCategory(v: string | null): v is HomeCategory {
  return (
    v === 'all' ||
    v === 'turn' ||
    v === 'touch' ||
    v === '2p' ||
    v === '1p' ||
    v === 'speech'
  );
}

export function getRequiredSensors(gameId: GameId, mode?: string): SensorKind[] {
  if (gameId === 'magicblow' && mode === '2p') {
    return ['camera', 'mic'];
  }
  return GAME_BY_ID[gameId]?.sensors ?? [];
}

export function getSensorBadgeText(card: GameCardDef): string {
  const hasCam = card.sensors.includes('camera');
  const hasMic = card.sensors.includes('mic');
  if (hasCam && hasMic) {
    return card.players === '1p' ? '📷 🎤' : '📷 🎤 👥';
  }
  if (hasCam) {
    return card.players === '1p' ? '📷' : '📷 👥';
  }
  if (hasMic) {
    return card.players === '1p' ? '🎤' : '🎤 👥';
  }
  if (card.dedicatedTurnGame) {
    return '👭 👆';
  }
  if (card.supportsTurnMode) {
    return '👆 👭';
  }
  return '👆';
}

export function getOrderedCatalog(gameOrder: readonly GameId[] = []): GameCardDef[] {
  if (!gameOrder || gameOrder.length === 0) return GAME_CATALOG;
  const seen = new Set<GameId>();
  const ordered: GameCardDef[] = [];
  for (const id of gameOrder) {
    const card = GAME_BY_ID[id];
    if (card && !seen.has(id)) {
      seen.add(id);
      ordered.push(card);
    }
  }
  for (const card of GAME_CATALOG) {
    if (!seen.has(card.id)) {
      seen.add(card.id);
      ordered.push(card);
    }
  }
  return ordered;
}

export function isGameEnabled(
  gameId: GameId,
  enabledDecorateThemes: DecorateThemeId[],
  disabledGames: readonly GameId[] = [],
): boolean {
  if (disabledGames.includes(gameId)) {
    return false;
  }
  if (gameId === 'decorate') {
    return enabledDecorateThemes.length > 0;
  }
  return true;
}

export function getEnabledCatalog(
  enabledDecorateThemes: DecorateThemeId[],
  disabledGames: readonly GameId[] = [],
  gameOrder: readonly GameId[] = [],
): GameCardDef[] {
  return getOrderedCatalog(gameOrder).filter((card) =>
    isGameEnabled(card.id, enabledDecorateThemes, disabledGames),
  );
}

const TURN_PICK_IDS: GameId[] = ['decorate', 'queueslide', 'sharepicnic', 'twinstars', 'pizzachef', 'icecream'];
const TOUCH_PICK_IDS: GameId[] = [
  'numbers',
  'colors',
  'shapes',
  'comparison',
  'animals',
  'butterfly',
  'memory',
  'whack',
  'spotdiff',
  'talkplace',
  'fingertrace',
  'twinpuzzle',
  'sorttrain',
  'bugswat',
  'frogtongue',
  'icecream',
  'rhythmband',
  'tidyup',
  'weatherdress',
];

function hashDayString(dayKey: string): number {
  let hash = 0;
  for (let i = 0; i < dayKey.length; i++) {
    hash = (hash * 31 + dayKey.charCodeAt(i)) >>> 0;
  }
  return hash;
}

export function getTodaysPicks(
  date: Date = new Date(),
  catalog: GameCardDef[] = getEnabledCatalog(DEFAULT_ENABLED_DECORATE_THEMES),
): GameCardDef[] {
  const yyyy = date.getFullYear();
  const mm = String(date.getMonth() + 1).padStart(2, '0');
  const dd = String(date.getDate()).padStart(2, '0');
  const seed = hashDayString(`${yyyy}-${mm}-${dd}`);

  const availableIds = new Set(catalog.map((c) => c.id));
  const turnPool = TURN_PICK_IDS.filter((id) => availableIds.has(id));
  const touchPool = TOUCH_PICK_IDS.filter((id) => availableIds.has(id));

  const picked: GameCardDef[] = [];
  const used = new Set<GameId>();

  if (turnPool.length > 0) {
    const turnId = turnPool[seed % turnPool.length];
    picked.push(GAME_BY_ID[turnId]);
    used.add(turnId);
  }
  if (touchPool.length > 0) {
    const touchId = touchPool[(seed >> 2) % touchPool.length];
    if (!used.has(touchId)) {
      picked.push(GAME_BY_ID[touchId]);
      used.add(touchId);
    }
  }

  const remaining = catalog.filter((c) => !used.has(c.id));
  if (remaining.length > 0 && picked.length < 3) {
    const thirdCard = remaining[(seed >> 4) % remaining.length];
    picked.push(thirdCard);
  }

  return picked.filter(Boolean);
}
