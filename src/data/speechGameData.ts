import { Language } from '../i18n/translations';

export type SpeechTokenGroup = 'actor' | 'object' | 'container' | 'grammar';
export type ObjectThemeId = 'fruits' | 'snacks' | 'toys' | 'everyday';
export type ContainerPreposition = 'on' | 'in';

export interface SpeechToken {
  id: string;
  group: SpeechTokenGroup;
  labelYue: string;
  labelEn: string;
  ttsYue: string;
  ttsEn: string;
  emoji?: string;
  theme?: ObjectThemeId;
  languages?: Language[];
}

export interface SpeechCharacter {
  id: string;
  labelYue: string;
  labelEn: string;
  emoji: string;
  color: string;
  isPlayer?: boolean;
}

export interface SpeechObject {
  id: string;
  theme: ObjectThemeId;
  labelYue: string;
  labelEn: string;
  emoji: string;
}

export interface SpeechContainer {
  id: string;
  labelYue: string;
  labelEn: string;
  emoji: string;
  preposition: ContainerPreposition;
}

export interface SpeechSentenceTemplate {
  id: string;
  actionTokenId: string;
  positionTokenId: string;
  buildTokens: (
    params: {
      actorId: string;
      objectId: string;
      recipientId: string;
      containerId: string;
    },
    lang: Language,
  ) => string[];
}

export interface SpeechRound {
  theme: ObjectThemeId | 'mixed';
  container: SpeechContainer;
  demo: {
    actor: SpeechCharacter;
    recipient: SpeechCharacter;
    object: SpeechObject;
  };
  task: {
    actor: SpeechCharacter;
    targetObject: SpeechObject;
    targetRecipient: SpeechCharacter;
    candidateObjects: SpeechObject[];
    candidateRecipients: SpeechCharacter[];
  };
}

export const OBJECT_THEMES: {
  id: ObjectThemeId | 'mixed';
  emoji: string;
  labelYue: string;
  labelEn: string;
}[] = [
  { id: 'fruits', emoji: '🍎', labelYue: '生果', labelEn: 'Fruits' },
  { id: 'snacks', emoji: '🧁', labelYue: '茶點', labelEn: 'Snacks' },
  { id: 'toys', emoji: '🧸', labelYue: '玩具', labelEn: 'Toys' },
  { id: 'everyday', emoji: '✏️', labelYue: '日常', labelEn: 'Everyday' },
  { id: 'mixed', emoji: '🌈', labelYue: '全部混合', labelEn: 'Mixed' },
];

export const PLAYER_CHARACTER: SpeechCharacter = {
  id: 'you',
  labelYue: '你',
  labelEn: 'You',
  emoji: '🧒',
  color: 'from-sky-300 to-blue-400',
  isPlayer: true,
};

export const SPEECH_CHARACTERS: SpeechCharacter[] = [
  { id: 'chick', labelYue: '小雞', labelEn: 'Chick', emoji: '🐥', color: 'from-amber-200 to-yellow-300' },
  { id: 'dog', labelYue: '小狗', labelEn: 'Dog', emoji: '🐶', color: 'from-orange-200 to-amber-300' },
  { id: 'cat', labelYue: '小貓', labelEn: 'Cat', emoji: '🐱', color: 'from-pink-200 to-rose-300' },
  { id: 'bunny', labelYue: '兔仔', labelEn: 'Bunny', emoji: '🐰', color: 'from-purple-200 to-fuchsia-300' },
  { id: 'bear', labelYue: '熊仔', labelEn: 'Bear', emoji: '🐻', color: 'from-amber-300 to-orange-300' },
  { id: 'panda', labelYue: '熊貓', labelEn: 'Panda', emoji: '🐼', color: 'from-slate-200 to-emerald-200' },
  { id: 'duck', labelYue: '小鴨', labelEn: 'Duck', emoji: '🦆', color: 'from-cyan-200 to-sky-300' },
  { id: 'monkey', labelYue: '馬騮仔', labelEn: 'Monkey', emoji: '🐒', color: 'from-yellow-200 to-orange-300' },
  { id: 'frog', labelYue: '青蛙', labelEn: 'Frog', emoji: '🐸', color: 'from-lime-200 to-emerald-300' },
  { id: 'elephant', labelYue: '大象', labelEn: 'Elephant', emoji: '🐘', color: 'from-sky-200 to-indigo-300' },
  { id: 'dino', labelYue: '恐龍', labelEn: 'Dino', emoji: '🦕', color: 'from-emerald-200 to-teal-300' },
  { id: 'robot', labelYue: '機械人', labelEn: 'Robot', emoji: '🤖', color: 'from-indigo-200 to-violet-300' },
];

export const SPEECH_OBJECTS: SpeechObject[] = [
  // Fruits (6)
  { id: 'apple', theme: 'fruits', labelYue: '蘋果', labelEn: 'apple', emoji: '🍎' },
  { id: 'orange', theme: 'fruits', labelYue: '橙', labelEn: 'orange', emoji: '🍊' },
  { id: 'strawberry', theme: 'fruits', labelYue: '士多啤梨', labelEn: 'strawberry', emoji: '🍓' },
  { id: 'banana', theme: 'fruits', labelYue: '香蕉', labelEn: 'banana', emoji: '🍌' },
  { id: 'watermelon', theme: 'fruits', labelYue: '西瓜', labelEn: 'watermelon', emoji: '🍉' },
  { id: 'grape', theme: 'fruits', labelYue: '提子', labelEn: 'grapes', emoji: '🍇' },

  // Snacks (6)
  { id: 'cake', theme: 'snacks', labelYue: '蛋糕', labelEn: 'cake', emoji: '🍰' },
  { id: 'cookie', theme: 'snacks', labelYue: '曲奇', labelEn: 'cookie', emoji: '🍪' },
  { id: 'bread', theme: 'snacks', labelYue: '麵包', labelEn: 'bread', emoji: '🍞' },
  { id: 'icecream', theme: 'snacks', labelYue: '雪糕', labelEn: 'ice cream', emoji: '🍦' },
  { id: 'milk', theme: 'snacks', labelYue: '牛奶', labelEn: 'milk', emoji: '🥛' },
  { id: 'candy', theme: 'snacks', labelYue: '糖果', labelEn: 'candy', emoji: '🍬' },

  // Toys (6)
  { id: 'ball', theme: 'toys', labelYue: '波波', labelEn: 'ball', emoji: '⚽' },
  { id: 'car', theme: 'toys', labelYue: '車仔', labelEn: 'toy car', emoji: '🚗' },
  { id: 'teddy', theme: 'toys', labelYue: '熊啤啤', labelEn: 'teddy bear', emoji: '🧸' },
  { id: 'blocks', theme: 'toys', labelYue: '積木', labelEn: 'blocks', emoji: '🧱' },
  { id: 'balloon', theme: 'toys', labelYue: '氣球', labelEn: 'balloon', emoji: '🎈' },
  { id: 'star', theme: 'toys', labelYue: '星星', labelEn: 'star', emoji: '⭐' },

  // Everyday (6)
  { id: 'cup', theme: 'everyday', labelYue: '水杯', labelEn: 'cup', emoji: '🥤' },
  { id: 'spoon', theme: 'everyday', labelYue: '匙羹', labelEn: 'spoon', emoji: '🥄' },
  { id: 'book', theme: 'everyday', labelYue: '圖書', labelEn: 'book', emoji: '📖' },
  { id: 'crayon', theme: 'everyday', labelYue: '蠟筆', labelEn: 'crayon', emoji: '🖍️' },
  { id: 'toothbrush', theme: 'everyday', labelYue: '牙刷', labelEn: 'toothbrush', emoji: '🪥' },
  { id: 'hat', theme: 'everyday', labelYue: '帽仔', labelEn: 'hat', emoji: '🧢' },
];

export const SPEECH_CONTAINERS: SpeechContainer[] = [
  { id: 'plate', labelYue: '碟', labelEn: 'plate', emoji: '🍽️', preposition: 'on' },
  { id: 'bowl', labelYue: '碗', labelEn: 'bowl', emoji: '🥣', preposition: 'in' },
  { id: 'basket', labelYue: '籃', labelEn: 'basket', emoji: '🧺', preposition: 'in' },
  { id: 'box', labelYue: '盒', labelEn: 'box', emoji: '📦', preposition: 'on' },
];

export const GRAMMAR_TOKENS: SpeechToken[] = [
  {
    id: 'put',
    group: 'grammar',
    labelYue: '擺',
    labelEn: 'put',
    ttsYue: '擺',
    ttsEn: 'put',
    emoji: '✋',
  },
  {
    id: 'to',
    group: 'grammar',
    labelYue: '去',
    labelEn: 'to',
    ttsYue: '去',
    ttsEn: 'to',
    emoji: '➡️',
    languages: ['yue'],
  },
  {
    id: 'on_top',
    group: 'grammar',
    labelYue: '上面',
    labelEn: 'on',
    ttsYue: '上面',
    ttsEn: 'on',
    emoji: '⬆️',
  },
  {
    id: 'inside',
    group: 'grammar',
    labelYue: '入面',
    labelEn: 'in',
    ttsYue: '入面',
    ttsEn: 'in',
    emoji: '📥',
  },
];

export const ALL_SPEECH_TOKENS: SpeechToken[] = [
  // 14 Actors (you + your + 12 characters)
  {
    id: PLAYER_CHARACTER.id,
    group: 'actor',
    labelYue: PLAYER_CHARACTER.labelYue,
    labelEn: PLAYER_CHARACTER.labelEn,
    ttsYue: '你',
    ttsEn: 'you',
    emoji: PLAYER_CHARACTER.emoji,
  },
  {
    id: 'your',
    group: 'actor',
    labelYue: '你的',
    labelEn: 'your',
    ttsYue: '你的',
    ttsEn: 'your',
    emoji: '🫵',
    languages: ['en'],
  },
  ...SPEECH_CHARACTERS.map((ch) => ({
    id: ch.id,
    group: 'actor' as const,
    labelYue: ch.labelYue,
    labelEn: ch.labelEn,
    ttsYue: ch.labelYue,
    ttsEn: ch.labelEn,
    emoji: ch.emoji,
  })),
  // 24 Objects
  ...SPEECH_OBJECTS.map((obj) => ({
    id: obj.id,
    group: 'object' as const,
    labelYue: obj.labelYue,
    labelEn: obj.labelEn,
    ttsYue: obj.labelYue,
    ttsEn: obj.labelEn,
    emoji: obj.emoji,
    theme: obj.theme,
  })),
  // 4 Containers
  ...SPEECH_CONTAINERS.map((c) => ({
    id: c.id,
    group: 'container' as const,
    labelYue: c.labelYue,
    labelEn: c.labelEn,
    ttsYue: c.labelYue,
    ttsEn: c.labelEn,
    emoji: c.emoji,
  })),
  // 4 Grammar tokens
  ...GRAMMAR_TOKENS,
];

export function getSpeechTokensForLanguage(lang: Language): SpeechToken[] {
  return ALL_SPEECH_TOKENS.filter((t) => !t.languages || t.languages.includes(lang));
}

export const SPEECH_TOKEN_MAP: Record<string, SpeechToken> = Object.fromEntries(
  ALL_SPEECH_TOKENS.map((t) => [t.id, t]),
);

export function getSpeechToken(id: string): SpeechToken {
  const tok = SPEECH_TOKEN_MAP[id];
  if (!tok) {
    throw new Error(`Unknown speech token id: ${id}`);
  }
  return tok;
}

export const DEFAULT_PUT_TEMPLATE: SpeechSentenceTemplate = {
  id: 'put_on_container',
  actionTokenId: 'put',
  positionTokenId: 'on_top',
  buildTokens: ({ actorId, objectId, recipientId, containerId }, lang) => {
    const container = SPEECH_CONTAINERS.find((c) => c.id === containerId);
    const prepTokenId = container?.preposition === 'in' ? 'inside' : 'on_top';
    if (lang === 'en') {
      const enRecipientId = recipientId === 'you' ? 'your' : recipientId;
      return [actorId, 'put', objectId, prepTokenId, enRecipientId, containerId];
    }
    return [actorId, 'put', objectId, 'to', recipientId, containerId, prepTokenId];
  },
};

export function buildDemoTokens(round: SpeechRound, lang: Language): string[] {
  return DEFAULT_PUT_TEMPLATE.buildTokens(
    {
      actorId: round.demo.actor.id,
      objectId: round.demo.object.id,
      recipientId: round.demo.recipient.id,
      containerId: round.container.id,
    },
    lang,
  );
}

export function buildTaskTokens(round: SpeechRound, lang: Language): string[] {
  return DEFAULT_PUT_TEMPLATE.buildTokens(
    {
      actorId: round.task.actor.id,
      objectId: round.task.targetObject.id,
      recipientId: round.task.targetRecipient.id,
      containerId: round.container.id,
    },
    lang,
  );
}

function shuffle<T>(items: T[]): T[] {
  const arr = [...items];
  for (let i = arr.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [arr[i], arr[j]] = [arr[j], arr[i]];
  }
  return arr;
}

export function generateSpeechRound(options: {
  theme: ObjectThemeId | 'mixed';
  choiceCount: number;
  containerId?: string;
  previousTargetKey?: string;
}): SpeechRound {
  const safeChoiceCount = Math.min(4, Math.max(2, Math.round(options.choiceCount || 3)));
  const objectPool =
    options.theme === 'mixed'
      ? SPEECH_OBJECTS
      : SPEECH_OBJECTS.filter((o) => o.theme === options.theme);
  const safePool = objectPool.length >= safeChoiceCount ? objectPool : SPEECH_OBJECTS;

  const container =
    (options.containerId && SPEECH_CONTAINERS.find((c) => c.id === options.containerId)) ||
    SPEECH_CONTAINERS[Math.floor(Math.random() * SPEECH_CONTAINERS.length)];

  const demoActor =
    SPEECH_CHARACTERS[Math.floor(Math.random() * SPEECH_CHARACTERS.length)];
  const demoObject = safePool[Math.floor(Math.random() * safePool.length)];

  const targetObjectPool = safePool.filter((o) => o.id !== demoObject.id);
  const targetRecipientPool = SPEECH_CHARACTERS.filter((c) => c.id !== demoActor.id);

  let targetObject =
    targetObjectPool[Math.floor(Math.random() * targetObjectPool.length)] ?? safePool[0];
  let targetRecipient =
    targetRecipientPool[Math.floor(Math.random() * targetRecipientPool.length)] ??
    SPEECH_CHARACTERS[0];

  if (options.previousTargetKey) {
    for (let attempt = 0; attempt < 8; attempt++) {
      const candidateObj =
        targetObjectPool[Math.floor(Math.random() * targetObjectPool.length)] ?? safePool[0];
      const candidateRec =
        targetRecipientPool[Math.floor(Math.random() * targetRecipientPool.length)] ??
        SPEECH_CHARACTERS[0];
      if (`${candidateObj.id}:${candidateRec.id}` !== options.previousTargetKey) {
        targetObject = candidateObj;
        targetRecipient = candidateRec;
        break;
      }
    }
  }

  const objectDistractors = shuffle(safePool.filter((o) => o.id !== targetObject.id)).slice(
    0,
    safeChoiceCount - 1,
  );
  const candidateObjects = shuffle([targetObject, ...objectDistractors]);

  // Include demoActor often in distractors so the child pays attention to the 2nd instruction
  const otherRecipients = shuffle(
    SPEECH_CHARACTERS.filter((c) => c.id !== targetRecipient.id && c.id !== demoActor.id),
  );
  const recDistractors =
    Math.random() < 0.65 && safeChoiceCount >= 2
      ? [demoActor, ...otherRecipients].slice(0, safeChoiceCount - 1)
      : shuffle([demoActor, ...otherRecipients]).slice(0, safeChoiceCount - 1);

  const candidateRecipients = shuffle([targetRecipient, ...recDistractors]);

  return {
    theme: options.theme,
    container,
    demo: {
      actor: demoActor,
      recipient: PLAYER_CHARACTER,
      object: demoObject,
    },
    task: {
      actor: PLAYER_CHARACTER,
      targetObject,
      targetRecipient,
      candidateObjects,
      candidateRecipients,
    },
  };
}
