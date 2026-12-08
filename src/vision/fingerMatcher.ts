import { SimpleLandmark } from './mediapipeLoader';

export interface SingleHandResult {
  extendedCount: number;
  extendedTipIndices: number[];
  landmarks: SimpleLandmark[];
}

export interface FingerDetectionSummary {
  totalCount: number;
  handsDetected: number;
  hands: SingleHandResult[];
}

export const HAND_CONNECTIONS: ReadonlyArray<[number, number]> = [
  [0, 1],
  [1, 2],
  [2, 3],
  [3, 4],
  [0, 5],
  [5, 6],
  [6, 7],
  [7, 8],
  [5, 9],
  [9, 10],
  [10, 11],
  [11, 12],
  [9, 13],
  [13, 14],
  [14, 15],
  [15, 16],
  [13, 17],
  [0, 17],
  [17, 18],
  [18, 19],
  [19, 20],
];

const NON_THUMB_FINGERS: ReadonlyArray<{ mcp: number; pip: number; tip: number }> = [
  { mcp: 5, pip: 6, tip: 8 },   // Index
  { mcp: 9, pip: 10, tip: 12 }, // Middle
  { mcp: 13, pip: 14, tip: 16 }, // Ring
  { mcp: 17, pip: 18, tip: 20 }, // Pinky
];

function dist2d(a: SimpleLandmark, b: SimpleLandmark, aspect: number): number {
  return Math.hypot((a.x - b.x) * aspect, a.y - b.y);
}

function cosAngle(
  a: SimpleLandmark,
  vertex: SimpleLandmark,
  b: SimpleLandmark,
  aspect: number,
): number {
  const v1x = (a.x - vertex.x) * aspect;
  const v1y = a.y - vertex.y;
  const v2x = (b.x - vertex.x) * aspect;
  const v2y = b.y - vertex.y;
  const denom = Math.hypot(v1x, v1y) * Math.hypot(v2x, v2y);
  if (denom < 1e-6) return 1;
  return (v1x * v2x + v1y * v2y) / denom;
}

function analyzeSingleHand(landmarks: SimpleLandmark[], aspect: number): SingleHandResult {
  if (landmarks.length < 21) {
    return { extendedCount: 0, extendedTipIndices: [], landmarks };
  }

  const wrist = landmarks[0];
  const cmc = landmarks[1];
  const thumbMcp = landmarks[2];
  const thumbIp = landmarks[3];
  const thumbTip = landmarks[4];
  const indexMcp = landmarks[5];
  const middleMcp = landmarks[9];
  const pinkyMcp = landmarks[17];

  const extendedTipIndices: number[] = [];

  // Check thumb extension
  const palmSize = Math.max(dist2d(wrist, middleMcp, aspect), 1e-4);
  const thumbExtended =
    dist2d(thumbTip, pinkyMcp, aspect) > dist2d(thumbIp, pinkyMcp, aspect) * 1.06 &&
    dist2d(thumbTip, indexMcp, aspect) > palmSize * 0.42 &&
    cosAngle(cmc, thumbMcp, thumbTip, aspect) < -0.25;

  if (thumbExtended) {
    extendedTipIndices.push(4);
  }

  // Check index, middle, ring, pinky extension (rotation-invariant)
  for (const finger of NON_THUMB_FINGERS) {
    const mcp = landmarks[finger.mcp];
    const pip = landmarks[finger.pip];
    const tip = landmarks[finger.tip];

    const furtherFromWrist = dist2d(tip, wrist, aspect) > dist2d(pip, wrist, aspect) * 1.12;
    const straightAtPip = cosAngle(mcp, pip, tip, aspect) < -0.35;

    if (furtherFromWrist && straightAtPip) {
      extendedTipIndices.push(finger.tip);
    }
  }

  return {
    extendedCount: extendedTipIndices.length,
    extendedTipIndices,
    landmarks,
  };
}

export function analyzeHands(
  hands: SimpleLandmark[][],
  aspect: number,
): FingerDetectionSummary {
  const safeAspect = Number.isFinite(aspect) && aspect > 0 ? aspect : 4 / 3;
  const handResults = hands.map((lm) => analyzeSingleHand(lm, safeAspect));
  const rawTotal = handResults.reduce((sum, h) => sum + h.extendedCount, 0);

  return {
    totalCount: Math.min(rawTotal, 10),
    handsDetected: handResults.length,
    hands: handResults,
  };
}
