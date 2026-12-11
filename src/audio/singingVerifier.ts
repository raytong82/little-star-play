import { SongPhrase, getPhraseDurationMs, noteNameToMidi } from '../data/songs';

export type SingDifficulty = 'easy' | 'normal' | 'practice';

export interface SingingAttemptInput {
  phrase: SongPhrase;
  bpm: number;
  tempoScale: number;
  difficulty: SingDifficulty;
  voicedTimeMs: number;
  detectedSyllables: number;
  pitchSamplesHz: number[];
  transcript: string;
  peakLevel: number;
}

export interface SingingScoreResult {
  passed: boolean;
  totalScore: number;
  voicedRatio: number;
  syllableScore: number;
  contourScore: number;
  lyricScore: number;
  feedbackHint: 'louder' | 'longer' | 'pitch' | null;
}

/**
 * Normalized autocorrelation (NSDF / McLeod Pitch Method) across kid & adult vocal range (140–950 Hz).
 */
export function detectPitchHz(
  buffer: Float32Array,
  sampleRate: number,
): { hz: number | null; clarity: number } {
  const n = buffer.length;
  if (n < 64 || !Number.isFinite(sampleRate) || sampleRate <= 0) {
    return { hz: null, clarity: 0 };
  }

  let mean = 0;
  for (let i = 0; i < n; i++) {
    mean += buffer[i];
  }
  mean /= n;

  let energy = 0;
  const centered = new Float32Array(n);
  for (let i = 0; i < n; i++) {
    const v = buffer[i] - mean;
    centered[i] = v;
    energy += v * v;
  }

  const rms = Math.sqrt(energy / n);
  if (rms < 0.008) {
    return { hz: null, clarity: 0 };
  }

  const minLag = Math.max(2, Math.floor(sampleRate / 950));
  const maxLag = Math.min(Math.floor(n / 2), Math.floor(sampleRate / 140));
  if (maxLag <= minLag + 2) {
    return { hz: null, clarity: 0 };
  }

  const nsdf = new Float32Array(maxLag + 1);
  let maxPeak = -1;

  // Compute NSDF(lag) = 2 * r(lag) / (m1 + m2)
  for (let lag = minLag; lag <= maxLag; lag++) {
    let acf = 0;
    let m1 = 0;
    let m2 = 0;
    const limit = n - lag;
    for (let i = 0; i < limit; i++) {
      const a = centered[i];
      const b = centered[i + lag];
      acf += a * b;
      m1 += a * a;
      m2 += b * b;
    }
    const denom = m1 + m2;
    const val = denom > 1e-12 ? (2 * acf) / denom : 0;
    nsdf[lag] = val;
    if (val > maxPeak) {
      maxPeak = val;
    }
  }

  if (maxPeak < 0.55) {
    return { hz: null, clarity: Math.max(0, maxPeak) };
  }

  // Pick the first strong local peak after a valley so we don't lock onto subharmonics (2x period)
  const peakThreshold = Math.max(0.55, maxPeak * 0.88);
  let sawNegative = false;
  let chosenLag = -1;

  for (let lag = minLag + 1; lag < maxLag; lag++) {
    const v = nsdf[lag];
    if (v < 0.1) {
      sawNegative = true;
    }
    if (
      (sawNegative || lag > minLag + 3) &&
      v >= peakThreshold &&
      v >= nsdf[lag - 1] &&
      v >= nsdf[lag + 1]
    ) {
      // Walk to the exact local maximum inside the current positive lobe
      let bestLag = lag;
      let bestVal = v;
      let j = lag + 1;
      while (j < maxLag && nsdf[j] > 0) {
        if (nsdf[j] > bestVal) {
          bestVal = nsdf[j];
          bestLag = j;
        }
        j++;
      }
      chosenLag = bestLag;
      break;
    }
  }

  if (chosenLag === -1) {
    // Fallback to global max lag
    let bestVal = -1;
    for (let lag = minLag; lag <= maxLag; lag++) {
      if (nsdf[lag] > bestVal) {
        bestVal = nsdf[lag];
        chosenLag = lag;
      }
    }
  }

  if (chosenLag <= 0) {
    return { hz: null, clarity: 0 };
  }

  // Parabolic interpolation for sub-sample frequency precision
  let refinedLag = chosenLag;
  if (chosenLag > minLag && chosenLag < maxLag) {
    const left = nsdf[chosenLag - 1];
    const center = nsdf[chosenLag];
    const right = nsdf[chosenLag + 1];
    const denom = 2 * (left - 2 * center + right);
    if (Math.abs(denom) > 1e-9) {
      const delta = (left - right) / denom;
      if (Math.abs(delta) < 1) {
        refinedLag = chosenLag + delta;
      }
    }
  }

  const hz = sampleRate / refinedLag;
  if (!Number.isFinite(hz) || hz < 130 || hz > 1000) {
    return { hz: null, clarity: 0 };
  }

  return { hz, clarity: Math.min(1, Math.max(0, nsdf[chosenLag])) };
}

/**
 * Extracts consecutive pitch step directions (-1 down, 0 steady, +1 up) from phrase notes.
 */
export function computeExpectedContour(phrase: SongPhrase): number[] {
  const midis: number[] = [];
  for (const syl of phrase.syllables) {
    const midi = noteNameToMidi(syl.note);
    if (midi !== null) {
      midis.push(midi);
    }
  }
  const steps: number[] = [];
  for (let i = 1; i < midis.length; i++) {
    const diff = midis[i] - midis[i - 1];
    if (diff > 0.5) steps.push(1);
    else if (diff < -0.5) steps.push(-1);
    else steps.push(0);
  }
  return steps;
}

function median(values: number[]): number {
  const sorted = [...values].sort((a, b) => a - b);
  const mid = Math.floor(sorted.length / 2);
  if (sorted.length % 2 === 0) {
    return (sorted[mid - 1] + sorted[mid]) / 2;
  }
  return sorted[mid];
}

/**
 * Converts detected Hz samples into relative pitch contour directions (octave-independent).
 */
export function computeActualContour(
  pitchSamplesHz: number[],
  targetSteps: number,
): number[] {
  if (targetSteps <= 0) return [];
  const semitones = pitchSamplesHz
    .filter((hz) => Number.isFinite(hz) && hz > 50 && hz < 2000)
    .map((hz) => 69 + 12 * Math.log2(hz / 440));

  if (semitones.length < 2) return [];

  const numBuckets = targetSteps + 1;
  const bucketMedians: number[] = [];

  for (let b = 0; b < numBuckets; b++) {
    if (semitones.length >= numBuckets) {
      const start = Math.floor((b * semitones.length) / numBuckets);
      const end = Math.max(start + 1, Math.floor(((b + 1) * semitones.length) / numBuckets));
      bucketMedians.push(median(semitones.slice(start, end)));
    } else {
      const idx = Math.min(
        semitones.length - 1,
        Math.floor((b * semitones.length) / numBuckets),
      );
      bucketMedians.push(semitones[idx]);
    }
  }

  const steps: number[] = [];
  for (let i = 1; i < bucketMedians.length; i++) {
    const diff = bucketMedians[i] - bucketMedians[i - 1];
    if (diff > 0.8) steps.push(1);
    else if (diff < -0.8) steps.push(-1);
    else steps.push(0);
  }
  return steps;
}

/**
 * Scores relative pitch contour similarity (0.0 to 1.0).
 */
export function scorePitchContour(expected: number[], actual: number[]): number {
  if (expected.length === 0) return 1;
  if (actual.length === 0) return 0;

  const len = Math.min(expected.length, actual.length);
  let scoreSum = 0;
  for (let i = 0; i < len; i++) {
    const e = expected[i];
    const a = actual[i];
    if (e === a) scoreSum += 1;
    else if (e === 0 || a === 0) scoreSum += 0.5;
  }
  return scoreSum / len;
}

const CANTONESE_HOMOPHONE_GROUPS = [
  '氹凼團糰譚談潭',
  '轉专專磚',
  '雀爵捉桌著',
  '蚊聞文民敏',
  '帳賬張章丈',
  '攞拎羅囉裸',
  '蟲虫重崇松',
  '刷擦察',
  '羊陽洋楊樣',
  '象像相祥',
  '騮留樓流劉',
  '瞓訓分份',
  '蝦哈下夏',
  '荔麗例禮',
  '星聲升醒',
  '閃點閃',
  '小少笑消',
  '水睡誰瑞',
  '跌鐵貼',
  '落樂洛絡',
  '花化華',
  '園圓元原源',
  '果個過',
  '坐座做左',
  '月越粵',
  '光廣鋼',
  '仔子紙梓',
  '飛非肥妃',
  '基機雞幾記',
  '熟叔縮屬',
  '屋喔沃',
  '王黃旺往',
  '老勞佬路',
  '狗九久夠',
  '汪旺王',
  '拍百白柏',
  '手守首收',
  '頭投偷',
  '刷沙差',
  '牙呀芽啞',
  '笑消少',
  '哈蝦',
  '開海孩',
  '心深新申',
  '看睇體',
  '媽嘛馬瑪',
  '雞佳計',
  '地第弟低',
  '塊快壞',
  '伊依衣醫',
  '呀啊吖',
  '唷喲哦喔',
  '被避備',
  '沖衝充',
  '去許趣',
  '撥拔八',
  '走酒奏',
  '佢巨拒',
  '豬朱珠諸',
  '拉啦喇',
  '柴才財材',
  '燒消少',
  '火伙貨',
  '貓毛帽',
  '兒而二',
  '擔單丹',
  '凳燈登等',
  '姑古估',
  '婆破坡',
  '聽廳亭',
  '朝早招',
  '起喜氣',
  '身新伸',
  '玩環還',
  '耍沙灑',
  '乖怪',
  '覺教叫',
  '發法髮',
  '夢蒙',
  '馬嗎媽',
  '似此字',
  '你理李',
  '咁感敢',
  '天田填',
  '都刀到',
  '係系',
  '亮兩良涼',
  '晶精青',
  '眼顏',
  '睛精青正',
  '明名鳴',
  '掛瓜跨',
  '空紅',
  '放方房',
];

const CHAR_EQUIV_MAP = (() => {
  const map = new Map<string, Set<string>>();
  for (const group of CANTONESE_HOMOPHONE_GROUPS) {
    const chars = Array.from(group);
    for (const ch of chars) {
      let set = map.get(ch);
      if (!set) {
        set = new Set<string>();
        map.set(ch, set);
      }
      for (const peer of chars) {
        set.add(peer);
      }
    }
  }
  return map;
})();

function normalizeTextForMatch(text: string): string {
  return text
    .toLowerCase()
    .replace(/[\s，。！？、,.!?;:'"「」『』（）()\-~～…]+/g, '');
}

/**
 * Computes fuzzy character / Cantonese near-homophone match ratio (0.0 to 1.0).
 */
export function computeFuzzyCantoneseMatch(
  expectedLyrics: string,
  transcript: string,
  acceptableChars: string[] = [],
): number {
  const cleanExpected = normalizeTextForMatch(expectedLyrics);
  const cleanTranscript = normalizeTextForMatch(transcript);
  if (!cleanExpected || !cleanTranscript) return 0;

  const isEnglish = /^[a-z0-9]+$/.test(cleanExpected);
  if (isEnglish) {
    const expWords = expectedLyrics
      .toLowerCase()
      .replace(/[^a-z0-9\s']/g, '')
      .split(/\s+/)
      .filter(Boolean);
    const transWords = transcript
      .toLowerCase()
      .replace(/[^a-z0-9\s']/g, '')
      .split(/\s+/)
      .filter(Boolean);
    if (expWords.length === 0 || transWords.length === 0) return 0;
    const pool = [...transWords];
    let hits = 0;
    for (const w of expWords) {
      const idx = pool.findIndex((pw) => pw === w || (w.length >= 3 && (pw.includes(w) || w.includes(pw))));
      if (idx !== -1) {
        hits++;
        pool.splice(idx, 1);
      }
    }
    return hits / expWords.length;
  }

  const expectedChars = Array.from(cleanExpected);
  const transcriptChars = Array.from(cleanTranscript);
  const extraSet = new Set(acceptableChars);

  let matched = 0;
  const used = new Array<boolean>(transcriptChars.length).fill(false);

  for (const expChar of expectedChars) {
    const equivs = CHAR_EQUIV_MAP.get(expChar);
    let foundIdx = -1;
    for (let i = 0; i < transcriptChars.length; i++) {
      if (used[i]) continue;
      const tChar = transcriptChars[i];
      if (
        tChar === expChar ||
        (equivs && equivs.has(tChar)) ||
        extraSet.has(tChar)
      ) {
        foundIdx = i;
        break;
      }
    }
    if (foundIdx !== -1) {
      used[foundIdx] = true;
      matched++;
    }
  }

  return matched / expectedChars.length;
}

const DIFFICULTY_CFG: Record<
  SingDifficulty,
  {
    wVoiced: number;
    wSyllable: number;
    wContour: number;
    minVoicedFloorMs: number;
    minVoicedFraction: number;
    passScore: number;
    lyricOnlyThreshold: number;
    lyricMinVoicedMs: number;
  }
> = {
  easy: {
    wVoiced: 0.65,
    wSyllable: 0.25,
    wContour: 0.1,
    minVoicedFloorMs: 450,
    minVoicedFraction: 0.22,
    passScore: 42,
    lyricOnlyThreshold: 0.25,
    lyricMinVoicedMs: 380,
  },
  normal: {
    wVoiced: 0.4,
    wSyllable: 0.3,
    wContour: 0.3,
    minVoicedFloorMs: 650,
    minVoicedFraction: 0.32,
    passScore: 52,
    lyricOnlyThreshold: 0.35,
    lyricMinVoicedMs: 450,
  },
  practice: {
    wVoiced: 0.3,
    wSyllable: 0.3,
    wContour: 0.4,
    minVoicedFloorMs: 800,
    minVoicedFraction: 0.4,
    passScore: 64,
    lyricOnlyThreshold: 0.5,
    lyricMinVoicedMs: 500,
  },
};

/**
 * Evaluates whether a child's singing attempt almost matched the target phrase.
 */
export function evaluateSingingAttempt(input: SingingAttemptInput): SingingScoreResult {
  const {
    phrase,
    bpm,
    tempoScale,
    difficulty,
    voicedTimeMs,
    detectedSyllables,
    pitchSamplesHz,
    transcript,
    peakLevel,
  } = input;

  const expectedMs = getPhraseDurationMs(phrase, bpm, tempoScale);
  const cfg = DIFFICULTY_CFG[difficulty];
  const minVoicedMs = Math.max(cfg.minVoicedFloorMs, expectedMs * cfg.minVoicedFraction);

  const lyricScore = Math.max(
    computeFuzzyCantoneseMatch(phrase.lyricsYue, transcript, phrase.acceptableChars),
    computeFuzzyCantoneseMatch(phrase.lyricsEn, transcript, phrase.acceptableChars),
  );

  // Hard guard against silence or tiny accidental taps/claps
  if (voicedTimeMs < 350) {
    return {
      passed: false,
      totalScore: 0,
      voicedRatio: 0,
      syllableScore: 0,
      contourScore: 0,
      lyricScore,
      feedbackHint: peakLevel < 0.08 ? 'louder' : 'longer',
    };
  }

  const rawVoicedRatio = Math.min(1, voicedTimeMs / Math.max(500, expectedMs * 0.65));
  const voicedScore =
    voicedTimeMs >= minVoicedMs
      ? rawVoicedRatio
      : (voicedTimeMs / Math.max(1, minVoicedMs)) * 0.45;

  const expectedSyllables = Math.max(1, phrase.syllables.length);
  let syllableScore = 0;
  if (detectedSyllables > 0) {
    const diff = Math.abs(detectedSyllables - expectedSyllables);
    if (diff <= expectedSyllables * 0.4) {
      syllableScore = 1;
    } else {
      syllableScore = Math.max(0, 1 - diff / Math.max(2, expectedSyllables));
    }
  }

  const expectedContour = computeExpectedContour(phrase);
  const actualContour = computeActualContour(pitchSamplesHz, expectedContour.length);
  const contourScore =
    pitchSamplesHz.length >= 2
      ? scorePitchContour(expectedContour, actualContour)
      : 0.35;

  const acousticWeighted =
    cfg.wVoiced * voicedScore +
    cfg.wSyllable * syllableScore +
    cfg.wContour * contourScore;

  const totalScore = Math.min(100, Math.round(acousticWeighted * 100 + lyricScore * 18));

  const acousticPass = voicedTimeMs >= minVoicedMs && totalScore >= cfg.passScore;
  const lyricPass =
    difficulty === 'practice'
      ? lyricScore >= cfg.lyricOnlyThreshold &&
        totalScore >= 48 &&
        voicedTimeMs >= cfg.lyricMinVoicedMs
      : lyricScore >= cfg.lyricOnlyThreshold && voicedTimeMs >= cfg.lyricMinVoicedMs;

  const passed = acousticPass || lyricPass;

  let feedbackHint: SingingScoreResult['feedbackHint'] = null;
  if (!passed) {
    if (peakLevel < 0.06) {
      feedbackHint = 'louder';
    } else if (voicedTimeMs < minVoicedMs) {
      feedbackHint = 'longer';
    } else {
      feedbackHint = 'pitch';
    }
  }

  return {
    passed,
    totalScore,
    voicedRatio: rawVoicedRatio,
    syllableScore,
    contourScore,
    lyricScore,
    feedbackHint,
  };
}

interface SpeechRecognitionAlternativeLike {
  transcript: string;
}

interface SpeechRecognitionResultLike {
  length: number;
  [index: number]: SpeechRecognitionAlternativeLike;
}

interface SpeechRecognitionEventLike {
  results: {
    length: number;
    [index: number]: SpeechRecognitionResultLike;
  };
}

interface SpeechRecognitionInstanceLike {
  lang: string;
  continuous: boolean;
  interimResults: boolean;
  maxAlternatives: number;
  onresult: ((ev: SpeechRecognitionEventLike) => void) | null;
  onerror: (() => void) | null;
  onend: (() => void) | null;
  start: () => void;
  stop: () => void;
  abort: () => void;
}

type SpeechRecognitionCtor = new () => SpeechRecognitionInstanceLike;

function getSpeechRecognitionCtor(): SpeechRecognitionCtor | null {
  if (typeof window === 'undefined') return null;
  const w = window as unknown as {
    SpeechRecognition?: SpeechRecognitionCtor;
    webkitSpeechRecognition?: SpeechRecognitionCtor;
  };
  return w.SpeechRecognition || w.webkitSpeechRecognition || null;
}

export function isSpeechRecognitionSupported(): boolean {
  return getSpeechRecognitionCtor() !== null;
}

/**
 * Starts optional browser speech recognition for lyric boost.
 * Fails silently and returns a stop function so unsupported browsers never break.
 */
export function startCantoneseSpeechCapture(
  lang: 'zh-HK' | 'en-US',
  onTranscript: (text: string) => void,
): () => void {
  const Ctor = getSpeechRecognitionCtor();
  if (!Ctor) return () => {};

  let stopped = false;
  let rec: SpeechRecognitionInstanceLike | null = null;

  try {
    rec = new Ctor();
    rec.lang = lang;
    rec.continuous = true;
    rec.interimResults = true;
    rec.maxAlternatives = 2;

    rec.onresult = (ev) => {
      if (stopped) return;
      let combined = '';
      for (let i = 0; i < ev.results.length; i++) {
        const res = ev.results[i];
        if (res && res[0]?.transcript) {
          combined += res[0].transcript + ' ';
        }
      }
      if (combined.trim()) {
        onTranscript(combined.trim());
      }
    };

    rec.onerror = () => {
      // Optional enhancement only — ignore browser ASR errors
    };

    rec.start();
  } catch {
    rec = null;
  }

  return () => {
    stopped = true;
    if (rec) {
      try {
        rec.onresult = null;
        rec.onerror = null;
        rec.onend = null;
        rec.stop();
      } catch {
        try {
          rec.abort();
        } catch {
          // ignore
        }
      }
      rec = null;
    }
  };
}
