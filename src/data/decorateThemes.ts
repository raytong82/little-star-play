import { UiTextKey, VoiceClipId } from '../i18n/translations';

export type DecorateThemeId = 'xmas_tree' | 'birthday_cake' | 'lantern';

export const DECORATE_THEME_IDS: DecorateThemeId[] = [
  'xmas_tree',
  'birthday_cake',
  'lantern',
];

export const DEFAULT_ENABLED_DECORATE_THEMES: DecorateThemeId[] = ['xmas_tree'];

const VALID_DECORATE_THEME_SET = new Set<string>(DECORATE_THEME_IDS);

export function isValidDecorateThemeId(val: unknown): val is DecorateThemeId {
  return typeof val === 'string' && VALID_DECORATE_THEME_SET.has(val);
}

export interface DecorateSpot {
  id: string;
  xPct: number;
  yPct: number;
  isTopper?: boolean;
  scale?: number;
}

export interface DecorateItemOption {
  id: string;
  emoji: string;
  label: { yue: string; en: string };
  badgeBg: string;
  badgeBorder: string;
}

export interface DecoratePlacement {
  spotId: string;
  itemId: string;
  emoji: string;
  placedBy: 'pink' | 'yellow';
  badgeBg: string;
  badgeBorder: string;
}

export interface DecorateThemeConfig {
  id: DecorateThemeId;
  emoji: string;
  titleKey: UiTextKey;
  doneTitleKey: UiTextKey;
  selfieBtnKey: UiTextKey;
  introClip: VoiceClipId;
  doneClip: VoiceClipId;
  cardGradient: string;
  cardBorder: string;
  stageBg: string;
  selfieFrameBorder: string;
  selfieRibbon: { yue: string; en: string };
  selfieStickers: string[];
  spots: DecorateSpot[];
  ornaments: DecorateItemOption[];
  toppers: DecorateItemOption[];
}

export const DECORATE_THEMES: DecorateThemeConfig[] = [
  {
    id: 'xmas_tree',
    emoji: '🎄',
    titleKey: 'decorateThemeXmasTree',
    doneTitleKey: 'decorateDoneXmasTree',
    selfieBtnKey: 'decorateSelfieBtnXmasTree',
    introClip: 'decorate_intro_xmas_tree',
    doneClip: 'decorate_done_xmas_tree',
    cardGradient: 'from-emerald-500 via-teal-500 to-rose-500',
    cardBorder: 'border-emerald-600',
    stageBg: 'from-indigo-950 via-slate-900 to-emerald-950',
    selfieFrameBorder: '#dc2626',
    selfieRibbon: { yue: '🎄 禧禧同悅悅嘅聖誕樹', en: "🎄 Our Twins' Christmas Tree" },
    selfieStickers: ['🎄', '⭐', '❄️', '🎁', '🎅', '🎀', '💖', '✨'],
    spots: [
      { id: 'spot-1', xPct: 43, yPct: 31 },
      { id: 'spot-2', xPct: 58, yPct: 34 },
      { id: 'spot-3', xPct: 35, yPct: 49 },
      { id: 'spot-4', xPct: 51, yPct: 52 },
      { id: 'spot-5', xPct: 66, yPct: 50 },
      { id: 'spot-6', xPct: 31, yPct: 69 },
      { id: 'spot-7', xPct: 69, yPct: 69 },
      { id: 'topper', xPct: 50, yPct: 12, isTopper: true, scale: 1.28 },
    ],
    ornaments: [
      {
        id: 'red_bauble',
        emoji: '🔴',
        label: { yue: '紅波波', en: 'Red Ball' },
        badgeBg: '#fee2e2',
        badgeBorder: '#dc2626',
      },
      {
        id: 'pink_bauble',
        emoji: '🩷',
        label: { yue: '粉紅心', en: 'Pink Heart' },
        badgeBg: '#fce7f3',
        badgeBorder: '#ec4899',
      },
      {
        id: 'gold_bell',
        emoji: '🔔',
        label: { yue: '金鈴鐺', en: 'Gold Bell' },
        badgeBg: '#fef9c3',
        badgeBorder: '#eab308',
      },
      {
        id: 'candy',
        emoji: '🍬',
        label: { yue: '糖果', en: 'Candy' },
        badgeBg: '#ffedd5',
        badgeBorder: '#f97316',
      },
      {
        id: 'gift',
        emoji: '🎁',
        label: { yue: '禮物仔', en: 'Gift' },
        badgeBg: '#dcfce7',
        badgeBorder: '#16a34a',
      },
      {
        id: 'snowflake',
        emoji: '❄️',
        label: { yue: '雪花', en: 'Snowflake' },
        badgeBg: '#e0f2fe',
        badgeBorder: '#0284c7',
      },
      {
        id: 'bow',
        emoji: '🎀',
        label: { yue: '蝴蝶結', en: 'Bow' },
        badgeBg: '#fae8ff',
        badgeBorder: '#d946ef',
      },
      {
        id: 'gingerbread',
        emoji: '🍪',
        label: { yue: '曲奇', en: 'Cookie' },
        badgeBg: '#fef3c7',
        badgeBorder: '#b45309',
      },
    ],
    toppers: [
      {
        id: 'top_star',
        emoji: '🌟',
        label: { yue: '閃閃星', en: 'Star' },
        badgeBg: '#fef08a',
        badgeBorder: '#ca8a04',
      },
      {
        id: 'top_crown',
        emoji: '👑',
        label: { yue: '小皇冠', en: 'Crown' },
        badgeBg: '#fde68a',
        badgeBorder: '#d97706',
      },
      {
        id: 'top_bow',
        emoji: '🎀',
        label: { yue: '大蝴蝶', en: 'Big Bow' },
        badgeBg: '#fbcfe8',
        badgeBorder: '#db2777',
      },
      {
        id: 'top_heart',
        emoji: '💖',
        label: { yue: '愛心', en: 'Heart' },
        badgeBg: '#fecdd3',
        badgeBorder: '#e11d48',
      },
    ],
  },
  {
    id: 'birthday_cake',
    emoji: '🎂',
    titleKey: 'decorateThemeBirthdayCake',
    doneTitleKey: 'decorateDoneBirthdayCake',
    selfieBtnKey: 'decorateSelfieBtnBirthdayCake',
    introClip: 'decorate_intro_birthday_cake',
    doneClip: 'decorate_done_birthday_cake',
    cardGradient: 'from-pink-400 via-rose-400 to-amber-300',
    cardBorder: 'border-pink-500',
    stageBg: 'from-pink-100 via-rose-50 to-amber-100',
    selfieFrameBorder: '#ec4899',
    selfieRibbon: { yue: '🎂 禧禧同悅悅嘅生日蛋糕', en: "🎂 Our Twins' Birthday Cake" },
    selfieStickers: ['🎂', '🕯️', '🎈', '🎉', '🍓', '👑', '💖', '✨'],
    spots: [
      { id: 'spot-1', xPct: 37, yPct: 40 },
      { id: 'spot-2', xPct: 50, yPct: 42 },
      { id: 'spot-3', xPct: 63, yPct: 40 },
      { id: 'spot-4', xPct: 26, yPct: 62 },
      { id: 'spot-5', xPct: 42, yPct: 65 },
      { id: 'spot-6', xPct: 58, yPct: 65 },
      { id: 'spot-7', xPct: 74, yPct: 62 },
      { id: 'topper', xPct: 50, yPct: 22, isTopper: true, scale: 1.26 },
    ],
    ornaments: [
      {
        id: 'strawberry',
        emoji: '🍓',
        label: { yue: '士多啤梨', en: 'Berry' },
        badgeBg: '#ffe4e6',
        badgeBorder: '#e11d48',
      },
      {
        id: 'cherry',
        emoji: '🍒',
        label: { yue: '車厘子', en: 'Cherry' },
        badgeBg: '#fee2e2',
        badgeBorder: '#b91c1c',
      },
      {
        id: 'star_sprinkle',
        emoji: '⭐',
        label: { yue: '星星糖', en: 'Star' },
        badgeBg: '#fef9c3',
        badgeBorder: '#ca8a04',
      },
      {
        id: 'cookie',
        emoji: '🍪',
        label: { yue: '曲奇餅', en: 'Cookie' },
        badgeBg: '#fef3c7',
        badgeBorder: '#b45309',
      },
      {
        id: 'macaron',
        emoji: '🧁',
        label: { yue: '杯子蛋糕', en: 'Cupcake' },
        badgeBg: '#fce7f3',
        badgeBorder: '#ec4899',
      },
      {
        id: 'chocolate',
        emoji: '🍫',
        label: { yue: '朱古力', en: 'Choco' },
        badgeBg: '#e7e5e4',
        badgeBorder: '#78350f',
      },
      {
        id: 'peach',
        emoji: '🍑',
        label: { yue: '蜜桃', en: 'Peach' },
        badgeBg: '#ffedd5',
        badgeBorder: '#ea580c',
      },
      {
        id: 'ribbon',
        emoji: '🎀',
        label: { yue: '蝴蝶結', en: 'Bow' },
        badgeBg: '#fae8ff',
        badgeBorder: '#c026d3',
      },
    ],
    toppers: [
      {
        id: 'top_candle',
        emoji: '🕯️',
        label: { yue: '蠟燭', en: 'Candle' },
        badgeBg: '#fef08a',
        badgeBorder: '#ca8a04',
      },
      {
        id: 'top_crown',
        emoji: '👑',
        label: { yue: '小皇冠', en: 'Crown' },
        badgeBg: '#fde68a',
        badgeBorder: '#d97706',
      },
      {
        id: 'top_star',
        emoji: '🌟',
        label: { yue: '閃閃星', en: 'Star' },
        badgeBg: '#fef9c3',
        badgeBorder: '#eab308',
      },
      {
        id: 'top_heart',
        emoji: '💖',
        label: { yue: '愛心', en: 'Heart' },
        badgeBg: '#fecdd3',
        badgeBorder: '#e11d48',
      },
    ],
  },
  {
    id: 'lantern',
    emoji: '🏮',
    titleKey: 'decorateThemeLantern',
    doneTitleKey: 'decorateDoneLantern',
    selfieBtnKey: 'decorateSelfieBtnLantern',
    introClip: 'decorate_intro_lantern',
    doneClip: 'decorate_done_lantern',
    cardGradient: 'from-amber-400 via-orange-500 to-rose-500',
    cardBorder: 'border-amber-500',
    stageBg: 'from-indigo-950 via-purple-950 to-slate-900',
    selfieFrameBorder: '#f59e0b',
    selfieRibbon: { yue: '🏮 禧禧同悅悅嘅燈籠', en: "🏮 Our Twins' Lantern" },
    selfieStickers: ['🏮', '🌕', '🐰', '⭐', '✨', '🌸', '💖', '🎉'],
    spots: [
      { id: 'spot-1', xPct: 33, yPct: 39 },
      { id: 'spot-2', xPct: 50, yPct: 36 },
      { id: 'spot-3', xPct: 67, yPct: 39 },
      { id: 'spot-4', xPct: 29, yPct: 54 },
      { id: 'spot-5', xPct: 50, yPct: 53 },
      { id: 'spot-6', xPct: 71, yPct: 54 },
      { id: 'spot-7', xPct: 50, yPct: 68 },
      { id: 'topper', xPct: 50, yPct: 16, isTopper: true, scale: 1.24 },
    ],
    ornaments: [
      {
        id: 'moon',
        emoji: '🌙',
        label: { yue: '彎月亮', en: 'Moon' },
        badgeBg: '#fef9c3',
        badgeBorder: '#ca8a04',
      },
      {
        id: 'bunny',
        emoji: '🐰',
        label: { yue: '玉兔仔', en: 'Bunny' },
        badgeBg: '#fce7f3',
        badgeBorder: '#ec4899',
      },
      {
        id: 'star',
        emoji: '⭐',
        label: { yue: '星星', en: 'Star' },
        badgeBg: '#fef08a',
        badgeBorder: '#eab308',
      },
      {
        id: 'blossom',
        emoji: '🌸',
        label: { yue: '花花', en: 'Blossom' },
        badgeBg: '#ffe4e6',
        badgeBorder: '#f43f5e',
      },
      {
        id: 'coin',
        emoji: '🪙',
        label: { yue: '金幣', en: 'Gold' },
        badgeBg: '#fde68a',
        badgeBorder: '#b45309',
      },
      {
        id: 'heart',
        emoji: '💖',
        label: { yue: '愛心', en: 'Heart' },
        badgeBg: '#fbcfe8',
        badgeBorder: '#db2777',
      },
      {
        id: 'cloud',
        emoji: '☁️',
        label: { yue: '祥雲', en: 'Cloud' },
        badgeBg: '#e0f2fe',
        badgeBorder: '#0284c7',
      },
      {
        id: 'sparkle',
        emoji: '✨',
        label: { yue: '閃閃', en: 'Sparkle' },
        badgeBg: '#fef3c7',
        badgeBorder: '#d97706',
      },
    ],
    toppers: [
      {
        id: 'top_star',
        emoji: '🌟',
        label: { yue: '閃閃星', en: 'Star' },
        badgeBg: '#fef08a',
        badgeBorder: '#ca8a04',
      },
      {
        id: 'top_crown',
        emoji: '👑',
        label: { yue: '小皇冠', en: 'Crown' },
        badgeBg: '#fde68a',
        badgeBorder: '#d97706',
      },
      {
        id: 'top_bow',
        emoji: '🎀',
        label: { yue: '蝴蝶結', en: 'Bow' },
        badgeBg: '#fbcfe8',
        badgeBorder: '#db2777',
      },
      {
        id: 'top_fullmoon',
        emoji: '🌕',
        label: { yue: '滿月', en: 'Full Moon' },
        badgeBg: '#fef9c3',
        badgeBorder: '#eab308',
      },
    ],
  },
];

export const DECORATE_THEME_BY_ID: Record<DecorateThemeId, DecorateThemeConfig> =
  DECORATE_THEMES.reduce(
    (acc, theme) => {
      acc[theme.id] = theme;
      return acc;
    },
    {} as Record<DecorateThemeId, DecorateThemeConfig>,
  );
