export interface SongSyllable {
  text: string;
  enText?: string;
  note: string;
  beats: number;
}

export interface SongPhrase {
  id: string;
  emoji: string;
  lyricsYue: string;
  lyricsEn: string;
  acceptableChars?: string[];
  syllables: SongSyllable[];
  vocalUrl?: string;
}

export interface KidsSong {
  id: string;
  titleYue: string;
  titleEn: string;
  emoji: string;
  gradient: string;
  border: string;
  bpm: number;
  bilingualSingable?: boolean;
  phrases: SongPhrase[];
}

const NOTE_SEMITONES: Record<string, number> = {
  C: 0,
  D: 2,
  E: 4,
  F: 5,
  G: 7,
  A: 9,
  B: 11,
};

/**
 * Converts a pitch string like 'C4', 'Bb4', 'F#5' to Hz, or returns null for 'REST'.
 */
export function noteNameToHz(note: string): number | null {
  const trimmed = note.trim();
  if (!trimmed || trimmed.toUpperCase() === 'REST') return null;

  const match = /^([A-Ga-g])([#b]?)(-?\d)$/.exec(trimmed);
  if (!match) return null;

  const letter = match[1].toUpperCase();
  const accidental = match[2];
  const octave = Number(match[3]);
  const baseSemitone = NOTE_SEMITONES[letter];
  if (baseSemitone === undefined || !Number.isFinite(octave)) return null;

  let midi = (octave + 1) * 12 + baseSemitone;
  if (accidental === '#') midi += 1;
  else if (accidental === 'b') midi -= 1;

  return 440 * 2 ** ((midi - 69) / 12);
}

/**
 * Converts a pitch string like 'C4', 'Bb4' to a numeric MIDI note value, or null for 'REST'.
 */
export function noteNameToMidi(note: string): number | null {
  const hz = noteNameToHz(note);
  if (hz === null) return null;
  return Math.round(69 + 12 * Math.log2(hz / 440));
}

export function getPhraseDurationMs(
  phrase: SongPhrase,
  bpm: number,
  tempoScale = 1,
): number {
  const safeBpm = Math.max(40, bpm * Math.max(0.4, tempoScale));
  const msPerBeat = 60000 / safeBpm;
  return phrase.syllables.reduce((total, s) => total + s.beats * msPerBeat, 0);
}

/**
 * 11 short, kid-friendly songs using only public-domain melodies / traditional folk rhymes
 * or original toddler-friendly melodies & lyrics (zero copyrighted songs).
 */
export const KIDS_SONGS: KidsSong[] = [
  {
    id: 'twinkle',
    titleYue: '一閃一閃小星星',
    titleEn: 'Twinkle Little Star',
    emoji: '⭐',
    gradient: 'from-amber-300 via-yellow-300 to-orange-400',
    border: 'border-amber-500',
    bpm: 96,
    bilingualSingable: true,
    phrases: [
      {
        id: 'twinkle_1',
        emoji: '⭐✨',
        lyricsYue: '一閃一閃小星星',
        lyricsEn: 'Twinkle twinkle little star',
        syllables: [
          { text: '一', enText: 'Twink-', note: 'C4', beats: 1 },
          { text: '閃', enText: 'le', note: 'C4', beats: 1 },
          { text: '一', enText: 'twink-', note: 'G4', beats: 1 },
          { text: '閃', enText: 'le', note: 'G4', beats: 1 },
          { text: '小', enText: 'lit-', note: 'A4', beats: 1 },
          { text: '星', enText: 'tle', note: 'A4', beats: 1 },
          { text: '星', enText: 'star', note: 'G4', beats: 2 },
        ],
      },
      {
        id: 'twinkle_2',
        emoji: '🌟💎',
        lyricsYue: '滿天都係小星星',
        lyricsEn: 'How I wonder what you are',
        syllables: [
          { text: '滿', enText: 'How', note: 'F4', beats: 1 },
          { text: '天', enText: 'I', note: 'F4', beats: 1 },
          { text: '都', enText: 'won-', note: 'E4', beats: 1 },
          { text: '係', enText: 'der', note: 'E4', beats: 1 },
          { text: '小', enText: 'what', note: 'D4', beats: 1 },
          { text: '星', enText: 'you', note: 'D4', beats: 1 },
          { text: '星', enText: 'are', note: 'C4', beats: 2 },
        ],
      },
      {
        id: 'twinkle_3',
        emoji: '☁️🌙',
        lyricsYue: '掛喺天空放光明',
        lyricsEn: 'Up above the world so high',
        syllables: [
          { text: '掛', enText: 'Up', note: 'G4', beats: 1 },
          { text: '喺', enText: 'a-', note: 'G4', beats: 1 },
          { text: '天', enText: 'bove', note: 'F4', beats: 1 },
          { text: '空', enText: 'the', note: 'F4', beats: 1 },
          { text: '放', enText: 'world', note: 'E4', beats: 1 },
          { text: '光', enText: 'so', note: 'E4', beats: 1 },
          { text: '明', enText: 'high', note: 'D4', beats: 2 },
        ],
      },
      {
        id: 'twinkle_4',
        emoji: '👀✨',
        lyricsYue: '好似好多小眼睛',
        lyricsEn: 'Like a diamond in the sky',
        syllables: [
          { text: '好', enText: 'Like', note: 'G4', beats: 1 },
          { text: '似', enText: 'a', note: 'G4', beats: 1 },
          { text: '好', enText: 'dia-', note: 'F4', beats: 1 },
          { text: '多', enText: 'mond', note: 'F4', beats: 1 },
          { text: '小', enText: 'in', note: 'E4', beats: 1 },
          { text: '眼', enText: 'the', note: 'E4', beats: 1 },
          { text: '睛', enText: 'sky', note: 'D4', beats: 2 },
        ],
      },
      {
        id: 'twinkle_5',
        emoji: '⭐✨',
        lyricsYue: '一閃一閃小星星',
        lyricsEn: 'Twinkle twinkle little star',
        syllables: [
          { text: '一', enText: 'Twink-', note: 'C4', beats: 1 },
          { text: '閃', enText: 'le', note: 'C4', beats: 1 },
          { text: '一', enText: 'twink-', note: 'G4', beats: 1 },
          { text: '閃', enText: 'le', note: 'G4', beats: 1 },
          { text: '小', enText: 'lit-', note: 'A4', beats: 1 },
          { text: '星', enText: 'tle', note: 'A4', beats: 1 },
          { text: '星', enText: 'star', note: 'G4', beats: 2 },
        ],
      },
      {
        id: 'twinkle_6',
        emoji: '🌟🎉',
        lyricsYue: '滿天都係亮晶晶',
        lyricsEn: 'Shining brightly from afar',
        syllables: [
          { text: '滿', enText: 'Shi-', note: 'F4', beats: 1 },
          { text: '天', enText: 'ning', note: 'F4', beats: 1 },
          { text: '都', enText: 'bright-', note: 'E4', beats: 1 },
          { text: '係', enText: 'ly', note: 'E4', beats: 1 },
          { text: '亮', enText: 'from', note: 'D4', beats: 1 },
          { text: '晶', enText: 'a-', note: 'D4', beats: 1 },
          { text: '晶', enText: 'far', note: 'C4', beats: 2 },
        ],
      },
    ],
  },
  {
    id: 'little_bird',
    titleYue: '有隻雀仔跌落水',
    titleEn: 'Little Bird in Water',
    emoji: '🐦',
    gradient: 'from-sky-300 via-cyan-300 to-blue-400',
    border: 'border-sky-500',
    bpm: 104,
    phrases: [
      {
        id: 'bird_1',
        emoji: '🐦💧',
        lyricsYue: '有隻雀仔跌落水',
        lyricsEn: 'A little bird fell in water',
        syllables: [
          { text: '有', note: 'G4', beats: 1.5 },
          { text: '隻', note: 'A4', beats: 0.5 },
          { text: '雀', note: 'G4', beats: 1 },
          { text: '仔', note: 'F4', beats: 1 },
          { text: '跌', note: 'E4', beats: 1 },
          { text: '落', note: 'F4', beats: 1 },
          { text: '水', note: 'G4', beats: 2 },
        ],
      },
      {
        id: 'bird_2',
        emoji: '💦🐦',
        lyricsYue: '跌落水，跌落水',
        lyricsEn: 'Splashy splash, splashy splash',
        syllables: [
          { text: '跌', note: 'D4', beats: 1 },
          { text: '落', note: 'E4', beats: 1 },
          { text: '水，', note: 'F4', beats: 2 },
          { text: '跌', note: 'E4', beats: 1 },
          { text: '落', note: 'F4', beats: 1 },
          { text: '水', note: 'G4', beats: 2 },
        ],
      },
      {
        id: 'bird_3',
        emoji: '🐦🌊',
        lyricsYue: '有隻雀仔跌落水',
        lyricsEn: 'A little bird fell in water',
        syllables: [
          { text: '有', note: 'G4', beats: 1.5 },
          { text: '隻', note: 'A4', beats: 0.5 },
          { text: '雀', note: 'G4', beats: 1 },
          { text: '仔', note: 'F4', beats: 1 },
          { text: '跌', note: 'E4', beats: 1 },
          { text: '落', note: 'F4', beats: 1 },
          { text: '水', note: 'G4', beats: 2 },
        ],
      },
      {
        id: 'bird_4',
        emoji: '🌊👋',
        lyricsYue: '被水沖去',
        lyricsEn: 'Washed away!',
        syllables: [
          { text: '被', note: 'D4', beats: 2 },
          { text: '水', note: 'G4', beats: 2 },
          { text: '沖', note: 'E4', beats: 1 },
          { text: '去', note: 'C4', beats: 3 },
        ],
      },
    ],
  },
  {
    id: 'mosquito_net',
    titleYue: '打開蚊帳',
    titleEn: 'Open Mosquito Net',
    emoji: '🦟',
    gradient: 'from-emerald-300 via-teal-300 to-cyan-400',
    border: 'border-teal-500',
    bpm: 102,
    phrases: [
      {
        id: 'net_1',
        emoji: '🛏️👐',
        lyricsYue: '打開蚊帳，打開蚊帳',
        lyricsEn: 'Open the net, open the net',
        syllables: [
          { text: '打', note: 'F4', beats: 1 },
          { text: '開', note: 'G4', beats: 1 },
          { text: '蚊', note: 'A4', beats: 1 },
          { text: '帳，', note: 'F4', beats: 1 },
          { text: '打', note: 'F4', beats: 1 },
          { text: '開', note: 'G4', beats: 1 },
          { text: '蚊', note: 'A4', beats: 1 },
          { text: '帳', note: 'F4', beats: 1 },
        ],
      },
      {
        id: 'net_2',
        emoji: '🦟👀',
        lyricsYue: '有隻蚊，有隻蚊',
        lyricsEn: 'There is a mosquito!',
        syllables: [
          { text: '有', note: 'A4', beats: 1 },
          { text: '隻', note: 'Bb4', beats: 1 },
          { text: '蚊，', note: 'C5', beats: 2 },
          { text: '有', note: 'A4', beats: 1 },
          { text: '隻', note: 'Bb4', beats: 1 },
          { text: '蚊', note: 'C5', beats: 2 },
        ],
      },
      {
        id: 'net_3',
        emoji: '🪭💨',
        lyricsYue: '快啲攞把扇嚟',
        lyricsEn: 'Quickly grab a fan!',
        syllables: [
          { text: '快', note: 'C5', beats: 0.5 },
          { text: '啲', note: 'D5', beats: 0.5 },
          { text: '攞', note: 'C5', beats: 0.5 },
          { text: '把', note: 'Bb4', beats: 0.5 },
          { text: '扇', note: 'A4', beats: 1 },
          { text: '嚟', note: 'F4', beats: 1 },
        ],
      },
      {
        id: 'net_4',
        emoji: '🪭✨',
        lyricsYue: '快啲攞把扇嚟',
        lyricsEn: 'Quickly grab a fan!',
        syllables: [
          { text: '快', note: 'C5', beats: 0.5 },
          { text: '啲', note: 'D5', beats: 0.5 },
          { text: '攞', note: 'C5', beats: 0.5 },
          { text: '把', note: 'Bb4', beats: 0.5 },
          { text: '扇', note: 'A4', beats: 1 },
          { text: '嚟', note: 'F4', beats: 1 },
        ],
      },
      {
        id: 'net_5',
        emoji: '👋🦟',
        lyricsYue: '撥走佢，撥走佢',
        lyricsEn: 'Fan it away, fan it away!',
        syllables: [
          { text: '撥', note: 'F4', beats: 1 },
          { text: '走', note: 'C4', beats: 1 },
          { text: '佢，', note: 'F4', beats: 2 },
          { text: '撥', note: 'F4', beats: 1 },
          { text: '走', note: 'C4', beats: 1 },
          { text: '佢', note: 'F4', beats: 2 },
        ],
      },
    ],
  },
  {
    id: 'tam_tam_zyun',
    titleYue: '氹氹轉，菊花園',
    titleEn: 'Spin Around the Garden',
    emoji: '🌸',
    gradient: 'from-pink-300 via-rose-300 to-fuchsia-400',
    border: 'border-pink-500',
    bpm: 96,
    phrases: [
      {
        id: 'tam_1',
        emoji: '🌸🔄',
        lyricsYue: '氹氹轉，菊花園',
        lyricsEn: 'Spin around the daisy garden',
        syllables: [
          { text: '氹', note: 'D4', beats: 0.75 },
          { text: '氹', note: 'D4', beats: 0.75 },
          { text: '轉，', note: 'E4', beats: 1.5 },
          { text: '菊', note: 'G4', beats: 0.75 },
          { text: '花', note: 'A4', beats: 0.75 },
          { text: '園', note: 'G4', beats: 1.5 },
        ],
      },
      {
        id: 'tam_2',
        emoji: '🍘🍡',
        lyricsYue: '炒米餅，糯米糰',
        lyricsEn: 'Crispy rice cakes & sweet rice balls',
        syllables: [
          { text: '炒', note: 'A4', beats: 0.75 },
          { text: '米', note: 'G4', beats: 0.75 },
          { text: '餅，', note: 'A4', beats: 1.5 },
          { text: '糯', note: 'E4', beats: 0.75 },
          { text: '米', note: 'G4', beats: 0.75 },
          { text: '糰', note: 'D4', beats: 1.5 },
        ],
      },
      {
        id: 'tam_3',
        emoji: '🚣🐉',
        lyricsYue: '阿媽叫我睇龍船',
        lyricsEn: 'Mommy calls to watch dragon boats',
        syllables: [
          { text: '阿', note: 'E4', beats: 0.75 },
          { text: '媽', note: 'G4', beats: 0.75 },
          { text: '叫', note: 'E4', beats: 0.75 },
          { text: '我', note: 'D4', beats: 0.75 },
          { text: '睇', note: 'E4', beats: 0.75 },
          { text: '龍', note: 'D4', beats: 0.75 },
          { text: '船', note: 'C4', beats: 1.5 },
        ],
      },
      {
        id: 'tam_4',
        emoji: '🐥💛',
        lyricsYue: '我唔睇，睇雞仔',
        lyricsEn: "I'd rather watch the cute chicks!",
        syllables: [
          { text: '我', note: 'D4', beats: 0.75 },
          { text: '唔', note: 'C4', beats: 0.75 },
          { text: '睇，', note: 'E4', beats: 1.5 },
          { text: '睇', note: 'G4', beats: 0.75 },
          { text: '雞', note: 'E4', beats: 0.75 },
          { text: '仔', note: 'C4', beats: 1.5 },
        ],
      },
    ],
  },
  {
    id: 'paai_paai_co',
    titleYue: '排排坐，食果果',
    titleEn: 'Sit & Eat Fruit',
    emoji: '🍊',
    gradient: 'from-orange-300 via-amber-300 to-yellow-400',
    border: 'border-orange-500',
    bpm: 96,
    phrases: [
      {
        id: 'paai_1',
        emoji: '🪑🍊',
        lyricsYue: '排排坐，食果果',
        lyricsEn: 'Sit in a row and eat sweet fruit',
        syllables: [
          { text: '排', note: 'C4', beats: 0.75 },
          { text: '排', note: 'D4', beats: 0.75 },
          { text: '坐，', note: 'E4', beats: 1.5 },
          { text: '食', note: 'E4', beats: 0.75 },
          { text: '果', note: 'G4', beats: 0.75 },
          { text: '果', note: 'G4', beats: 1.5 },
        ],
      },
      {
        id: 'paai_2',
        emoji: '🐷🐶',
        lyricsYue: '豬拉柴，狗燒火',
        lyricsEn: 'Piggy brings wood, puppy lights the fire',
        syllables: [
          { text: '豬', note: 'A4', beats: 0.75 },
          { text: '拉', note: 'G4', beats: 0.75 },
          { text: '柴，', note: 'E4', beats: 1.5 },
          { text: '狗', note: 'G4', beats: 0.75 },
          { text: '燒', note: 'E4', beats: 0.75 },
          { text: '火', note: 'D4', beats: 1.5 },
        ],
      },
      {
        id: 'paai_3',
        emoji: '🐱🪑',
        lyricsYue: '貓兒擔凳姑婆坐',
        lyricsEn: 'Kitty brings a stool for Auntie',
        syllables: [
          { text: '貓', note: 'E4', beats: 0.75 },
          { text: '兒', note: 'D4', beats: 0.75 },
          { text: '擔', note: 'E4', beats: 0.75 },
          { text: '凳', note: 'G4', beats: 0.75 },
          { text: '姑', note: 'A4', beats: 0.75 },
          { text: '婆', note: 'G4', beats: 0.75 },
          { text: '坐', note: 'E4', beats: 1.5 },
        ],
      },
      {
        id: 'paai_4',
        emoji: '🍎😄',
        lyricsYue: '大家開心食果果',
        lyricsEn: 'Everyone happily shares yummy fruit!',
        syllables: [
          { text: '大', note: 'G4', beats: 0.75 },
          { text: '家', note: 'A4', beats: 0.75 },
          { text: '開', note: 'G4', beats: 0.75 },
          { text: '心', note: 'E4', beats: 0.75 },
          { text: '食', note: 'D4', beats: 0.75 },
          { text: '果', note: 'E4', beats: 0.75 },
          { text: '果', note: 'C4', beats: 1.5 },
        ],
      },
    ],
  },
  {
    id: 'dim_cung_cung',
    titleYue: '點蟲蟲',
    titleEn: 'Point Little Bug',
    emoji: '🐛',
    gradient: 'from-lime-300 via-emerald-300 to-green-400',
    border: 'border-emerald-500',
    bpm: 100,
    phrases: [
      {
        id: 'bug_1',
        emoji: '👆🐛',
        lyricsYue: '點蟲蟲，蟲蟲飛',
        lyricsEn: 'Boop the little bug, watch it fly',
        syllables: [
          { text: '點', note: 'G4', beats: 0.75 },
          { text: '蟲', note: 'E4', beats: 0.75 },
          { text: '蟲，', note: 'E4', beats: 1.5 },
          { text: '蟲', note: 'D4', beats: 0.75 },
          { text: '蟲', note: 'E4', beats: 0.75 },
          { text: '飛', note: 'G4', beats: 1.5 },
        ],
      },
      {
        id: 'bug_2',
        emoji: '🌿🦋',
        lyricsYue: '飛到荔枝基',
        lyricsEn: 'Flying to the lychee trees',
        syllables: [
          { text: '飛', note: 'A4', beats: 1 },
          { text: '到', note: 'G4', beats: 1 },
          { text: '荔', note: 'E4', beats: 1 },
          { text: '枝', note: 'G4', beats: 1 },
          { text: '基', note: 'A4', beats: 2 },
        ],
      },
      {
        id: 'bug_3',
        emoji: '🍒🌳',
        lyricsYue: '荔枝熟，摘滿屋',
        lyricsEn: 'Ripe lychees fill the house',
        syllables: [
          { text: '荔', note: 'G4', beats: 0.75 },
          { text: '枝', note: 'A4', beats: 0.75 },
          { text: '熟，', note: 'E4', beats: 1.5 },
          { text: '摘', note: 'E4', beats: 0.75 },
          { text: '滿', note: 'G4', beats: 0.75 },
          { text: '屋', note: 'D4', beats: 1.5 },
        ],
      },
      {
        id: 'bug_4',
        emoji: '🪷😊',
        lyricsYue: '屋邊荷花香郁郁',
        lyricsEn: 'Sweet lotus blooms right outside',
        syllables: [
          { text: '屋', note: 'E4', beats: 0.75 },
          { text: '邊', note: 'G4', beats: 0.75 },
          { text: '荷', note: 'E4', beats: 0.75 },
          { text: '花', note: 'D4', beats: 0.75 },
          { text: '香', note: 'G4', beats: 0.75 },
          { text: '郁', note: 'E4', beats: 0.75 },
          { text: '郁', note: 'C4', beats: 1.5 },
        ],
      },
    ],
  },
  {
    id: 'jyut_gwong_gwong',
    titleYue: '月光光，照地堂',
    titleEn: 'Bright Moonlight',
    emoji: '🌙',
    gradient: 'from-indigo-400 via-violet-400 to-purple-500',
    border: 'border-indigo-600',
    bpm: 82,
    phrases: [
      {
        id: 'moon_1',
        emoji: '🌙✨',
        lyricsYue: '月光光，照地堂',
        lyricsEn: 'Bright moonlight shines on the yard',
        syllables: [
          { text: '月', note: 'E4', beats: 1 },
          { text: '光', note: 'G4', beats: 1 },
          { text: '光，', note: 'G4', beats: 2 },
          { text: '照', note: 'A4', beats: 1 },
          { text: '地', note: 'G4', beats: 1 },
          { text: '堂', note: 'E4', beats: 2 },
        ],
      },
      {
        id: 'moon_2',
        emoji: '👶🛏️',
        lyricsYue: '蝦仔你乖乖瞓落床',
        lyricsEn: 'Little baby climbs into cozy bed',
        syllables: [
          { text: '蝦', note: 'G4', beats: 0.75 },
          { text: '仔', note: 'A4', beats: 0.75 },
          { text: '你', note: 'E4', beats: 0.75 },
          { text: '乖', note: 'G4', beats: 0.75 },
          { text: '乖', note: 'G4', beats: 0.75 },
          { text: '瞓', note: 'E4', beats: 0.75 },
          { text: '落', note: 'D4', beats: 0.75 },
          { text: '床', note: 'C4', beats: 1.5 },
        ],
      },
      {
        id: 'moon_3',
        emoji: '☀️🎈',
        lyricsYue: '聽朝起身去玩耍',
        lyricsEn: 'Wake up tomorrow to play and laugh',
        syllables: [
          { text: '聽', note: 'D4', beats: 1 },
          { text: '朝', note: 'E4', beats: 1 },
          { text: '起', note: 'G4', beats: 1 },
          { text: '身', note: 'A4', beats: 1 },
          { text: '去', note: 'G4', beats: 1 },
          { text: '玩', note: 'E4', beats: 1 },
          { text: '耍', note: 'D4', beats: 2 },
        ],
      },
      {
        id: 'moon_4',
        emoji: '🌟💤',
        lyricsYue: '乖乖瞓覺發好夢',
        lyricsEn: 'Sleep tight and have sweet dreams',
        syllables: [
          { text: '乖', note: 'E4', beats: 1 },
          { text: '乖', note: 'G4', beats: 1 },
          { text: '瞓', note: 'A4', beats: 1 },
          { text: '覺', note: 'G4', beats: 1 },
          { text: '發', note: 'E4', beats: 1 },
          { text: '好', note: 'D4', beats: 1 },
          { text: '夢', note: 'C4', beats: 2 },
        ],
      },
    ],
  },
  {
    id: 'river_sheep',
    titleYue: '河邊有隻羊',
    titleEn: 'Sheep by the River',
    emoji: '🐑',
    gradient: 'from-cyan-300 via-sky-300 to-emerald-400',
    border: 'border-cyan-500',
    bpm: 110,
    phrases: [
      {
        id: 'sheep_1',
        emoji: '🐑🌊',
        lyricsYue: '河邊有隻羊',
        lyricsEn: 'A fluffy sheep by the river',
        syllables: [
          { text: '河', note: 'E4', beats: 1 },
          { text: '邊', note: 'E4', beats: 1 },
          { text: '有', note: 'E4', beats: 0.5 },
          { text: '隻', note: 'E4', beats: 0.5 },
          { text: '羊', note: 'E4', beats: 2 },
        ],
      },
      {
        id: 'sheep_2',
        emoji: '🐘🌊',
        lyricsYue: '羊邊有隻象',
        lyricsEn: 'An elephant next to the sheep',
        syllables: [
          { text: '羊', note: 'E4', beats: 1 },
          { text: '邊', note: 'E4', beats: 1 },
          { text: '有', note: 'E4', beats: 0.5 },
          { text: '隻', note: 'E4', beats: 0.5 },
          { text: '象', note: 'E4', beats: 2 },
        ],
      },
      {
        id: 'sheep_3',
        emoji: '🐒😜',
        lyricsYue: '象邊有隻馬騮仔',
        lyricsEn: 'A cheeky monkey next to the elephant',
        syllables: [
          { text: '象', note: 'E4', beats: 0.5 },
          { text: '邊', note: 'E4', beats: 0.5 },
          { text: '有', note: 'G4', beats: 1 },
          { text: '隻', note: 'C4', beats: 1 },
          { text: '馬', note: 'D4', beats: 0.5 },
          { text: '騮', note: 'D4', beats: 0.5 },
          { text: '仔', note: 'E4', beats: 2 },
        ],
      },
      {
        id: 'sheep_4',
        emoji: '😄🎉',
        lyricsYue: '好似你咁樣',
        lyricsEn: 'Just silly like you!',
        syllables: [
          { text: '好', note: 'G4', beats: 1 },
          { text: '似', note: 'G4', beats: 1 },
          { text: '你', note: 'F4', beats: 1 },
          { text: '咁', note: 'D4', beats: 1 },
          { text: '樣', note: 'C4', beats: 2 },
        ],
      },
    ],
  },
  {
    id: 'brush_teeth',
    titleYue: '快樂刷牙歌',
    titleEn: 'Happy Brushing Song',
    emoji: '🪥',
    gradient: 'from-teal-300 via-sky-400 to-blue-500',
    border: 'border-teal-600',
    bpm: 100,
    bilingualSingable: true,
    phrases: [
      {
        id: 'brush_1',
        emoji: '🪥✨',
        lyricsYue: '刷刷刷牙仔',
        lyricsEn: 'Brush brush brush your teeth',
        syllables: [
          { text: '刷', enText: 'Brush', note: 'C4', beats: 1.5 },
          { text: '刷', enText: 'brush', note: 'C4', beats: 1.5 },
          { text: '刷', enText: 'brush', note: 'C4', beats: 1 },
          { text: '牙', enText: 'your', note: 'D4', beats: 0.5 },
          { text: '仔', enText: 'teeth', note: 'E4', beats: 1.5 },
        ],
      },
      {
        id: 'brush_2',
        emoji: '⬆️⬇️',
        lyricsYue: '上下刷乾淨',
        lyricsEn: 'Up and down so clean',
        syllables: [
          { text: '上', enText: 'Up', note: 'E4', beats: 1 },
          { text: '下', enText: 'and', note: 'D4', beats: 0.5 },
          { text: '刷', enText: 'down', note: 'E4', beats: 1 },
          { text: '乾', enText: 'so', note: 'F4', beats: 0.5 },
          { text: '淨', enText: 'clean', note: 'G4', beats: 3 },
        ],
      },
      {
        id: 'brush_3',
        emoji: '🫧😁',
        lyricsYue: '左刷刷，右刷刷',
        lyricsEn: 'Left and right, nice and bright',
        syllables: [
          { text: '左', enText: 'Left', note: 'C5', beats: 0.5 },
          { text: '刷', enText: 'and', note: 'C5', beats: 0.5 },
          { text: '刷，', enText: 'right,', note: 'C5', beats: 1 },
          { text: '右', enText: 'nice', note: 'G4', beats: 0.5 },
          { text: '刷', enText: 'and', note: 'G4', beats: 0.5 },
          { text: '刷', enText: 'bright', note: 'G4', beats: 1 },
        ],
      },
      {
        id: 'brush_4',
        emoji: '😁🌟',
        lyricsYue: '牙齒閃令令',
        lyricsEn: 'Sparkling white and bright',
        syllables: [
          { text: '牙', enText: 'Spark-', note: 'G4', beats: 1 },
          { text: '齒', enText: 'ling', note: 'F4', beats: 0.5 },
          { text: '閃', enText: 'white', note: 'E4', beats: 1 },
          { text: '令', enText: 'and', note: 'D4', beats: 0.5 },
          { text: '令', enText: 'bright', note: 'C4', beats: 3 },
        ],
      },
    ],
  },
  {
    id: 'happy_clap',
    titleYue: '如果開心拍拍手',
    titleEn: 'If You Are Happy',
    emoji: '👏',
    gradient: 'from-rose-300 via-pink-400 to-amber-400',
    border: 'border-rose-500',
    bpm: 106,
    bilingualSingable: true,
    phrases: [
      {
        id: 'clap_1',
        emoji: '😊👏',
        lyricsYue: '如果你開心就拍拍手',
        lyricsEn: "If you're happy and you know it clap",
        syllables: [
          { text: '如', enText: 'If', note: 'G4', beats: 0.5 },
          { text: '果', enText: "you're", note: 'G4', beats: 0.5 },
          { text: '你', enText: 'hap-', note: 'C5', beats: 1 },
          { text: '開', enText: 'py', note: 'C5', beats: 1 },
          { text: '心', enText: 'and', note: 'C5', beats: 1 },
          { text: '就', enText: 'you', note: 'C5', beats: 1 },
          { text: '拍', enText: 'know', note: 'B4', beats: 0.5 },
          { text: '拍', enText: 'it', note: 'C5', beats: 0.5 },
          { text: '手', enText: 'clap', note: 'D5', beats: 2 },
        ],
      },
      {
        id: 'clap_2',
        emoji: '😊🙆',
        lyricsYue: '如果你開心就點點頭',
        lyricsEn: "If you're happy and you know it nod",
        syllables: [
          { text: '如', enText: 'If', note: 'G4', beats: 0.5 },
          { text: '果', enText: "you're", note: 'G4', beats: 0.5 },
          { text: '你', enText: 'hap-', note: 'D5', beats: 1 },
          { text: '開', enText: 'py', note: 'D5', beats: 1 },
          { text: '心', enText: 'and', note: 'D5', beats: 1 },
          { text: '就', enText: 'you', note: 'D5', beats: 1 },
          { text: '點', enText: 'know', note: 'C5', beats: 0.5 },
          { text: '點', enText: 'it', note: 'D5', beats: 0.5 },
          { text: '頭', enText: 'nod', note: 'E5', beats: 2 },
        ],
      },
      {
        id: 'clap_3',
        emoji: '😆🎶',
        lyricsYue: '大家一齊大聲笑哈哈',
        lyricsEn: 'Let us all laugh out loud ha ha ha',
        syllables: [
          { text: '大', enText: 'Let', note: 'E5', beats: 0.5 },
          { text: '家', enText: 'us', note: 'E5', beats: 0.5 },
          { text: '一', enText: 'all', note: 'F5', beats: 1 },
          { text: '齊', enText: 'laugh', note: 'F5', beats: 1 },
          { text: '大', enText: 'out', note: 'A4', beats: 1 },
          { text: '聲', enText: 'loud', note: 'A4', beats: 1 },
          { text: '笑', enText: 'ha', note: 'F5', beats: 0.5 },
          { text: '哈', enText: 'ha', note: 'E5', beats: 0.5 },
          { text: '哈', enText: 'ha', note: 'D5', beats: 2 },
        ],
      },
      {
        id: 'clap_4',
        emoji: '🎉👏',
        lyricsYue: '如果你開心就拍拍手',
        lyricsEn: "If you're happy clap your hands hooray",
        syllables: [
          { text: '如', enText: 'If', note: 'D5', beats: 0.5 },
          { text: '果', enText: "you're", note: 'D5', beats: 0.5 },
          { text: '你', enText: 'hap-', note: 'C5', beats: 1 },
          { text: '開', enText: 'py', note: 'C5', beats: 1 },
          { text: '心', enText: 'clap', note: 'B4', beats: 1 },
          { text: '就', enText: 'your', note: 'A4', beats: 1 },
          { text: '拍', enText: 'hands', note: 'G4', beats: 0.5 },
          { text: '拍', enText: 'hoo-', note: 'B4', beats: 0.5 },
          { text: '手', enText: 'ray', note: 'C5', beats: 2 },
        ],
      },
    ],
  },
  {
    id: 'old_macdonald',
    titleYue: '王老先生有塊地',
    titleEn: 'Old MacDonald',
    emoji: '🚜',
    gradient: 'from-amber-400 via-orange-400 to-lime-500',
    border: 'border-orange-600',
    bpm: 106,
    bilingualSingable: true,
    phrases: [
      {
        id: 'farm_1',
        emoji: '🚜🌾',
        lyricsYue: '王老先生有塊地',
        lyricsEn: 'Old MacDonald had a farm',
        syllables: [
          { text: '王', enText: 'Old', note: 'G4', beats: 1 },
          { text: '老', enText: 'Mac-', note: 'G4', beats: 1 },
          { text: '先', enText: 'Don-', note: 'G4', beats: 1 },
          { text: '生', enText: 'ald', note: 'D4', beats: 1 },
          { text: '有', enText: 'had', note: 'E4', beats: 1 },
          { text: '塊', enText: 'a', note: 'E4', beats: 1 },
          { text: '地', enText: 'farm', note: 'D4', beats: 2 },
        ],
      },
      {
        id: 'farm_2',
        emoji: '🎶😄',
        lyricsYue: '伊呀伊呀唷',
        lyricsEn: 'E I E I O',
        syllables: [
          { text: '伊', enText: 'E', note: 'B4', beats: 1 },
          { text: '呀', enText: 'I', note: 'B4', beats: 1 },
          { text: '伊', enText: 'E', note: 'A4', beats: 1 },
          { text: '呀', enText: 'I', note: 'A4', beats: 1 },
          { text: '唷', enText: 'O', note: 'G4', beats: 3 },
        ],
      },
      {
        id: 'farm_3',
        emoji: '🐶🌾',
        lyricsYue: '田度養咗隻小狗',
        lyricsEn: 'On his farm he had a dog',
        syllables: [
          { text: '田', enText: 'On', note: 'G4', beats: 1 },
          { text: '度', enText: 'his', note: 'G4', beats: 1 },
          { text: '養', enText: 'farm', note: 'G4', beats: 1 },
          { text: '咗', enText: 'he', note: 'D4', beats: 1 },
          { text: '隻', enText: 'had', note: 'E4', beats: 1 },
          { text: '小', enText: 'a', note: 'E4', beats: 1 },
          { text: '狗', enText: 'dog', note: 'D4', beats: 2 },
        ],
      },
      {
        id: 'farm_4',
        emoji: '🐶🎵',
        lyricsYue: '汪汪汪汪叫',
        lyricsEn: 'Woof woof all day long',
        syllables: [
          { text: '汪', enText: 'Woof', note: 'B4', beats: 1 },
          { text: '汪', enText: 'woof', note: 'B4', beats: 1 },
          { text: '汪', enText: 'all', note: 'A4', beats: 1 },
          { text: '汪', enText: 'day', note: 'A4', beats: 1 },
          { text: '叫', enText: 'long', note: 'G4', beats: 3 },
        ],
      },
    ],
  },
];
