import { SimpleLandmark } from './mediapipeLoader';

export type FaceExpressionId =
  | 'smile'
  | 'surprise'
  | 'pucker'
  | 'eyebrows_up'
  | 'head_tilt'
  | 'peekaboo_blink';

export interface BlendshapeCategory {
  categoryName: string;
  score: number;
}

export interface MouthMetrics {
  faceVisible: boolean;
  isOpen: boolean;
  mouthCenter: { x: number; y: number };
  foreheadCenter: { x: number; y: number };
  faceWidth: number;
  faceHeight: number;
}

function getScore(categories: BlendshapeCategory[] | undefined, name: string): number {
  if (!categories) return 0;
  const found = categories.find((c) => c.categoryName === name);
  return found ? found.score : 0;
}

export function evaluateFaceExpression(
  landmarks: SimpleLandmark[] | undefined,
  categories: BlendshapeCategory[] | undefined,
  target: FaceExpressionId,
  aspect: number,
): { matched: boolean; faceVisible: boolean } {
  if (!landmarks || landmarks.length < 300) {
    return { matched: false, faceVisible: false };
  }

  const safeAspect = Number.isFinite(aspect) && aspect > 0 ? aspect : 4 / 3;

  if (target === 'smile') {
    const smileAvg =
      (getScore(categories, 'mouthSmileLeft') + getScore(categories, 'mouthSmileRight')) / 2;
    return { matched: smileAvg >= 0.42, faceVisible: true };
  }

  if (target === 'surprise') {
    const jawOpen = getScore(categories, 'jawOpen');
    return { matched: jawOpen >= 0.42, faceVisible: true };
  }

  if (target === 'pucker') {
    const score = Math.max(
      getScore(categories, 'mouthPucker'),
      getScore(categories, 'cheekPuff'),
      getScore(categories, 'mouthFunnel'),
    );
    return { matched: score >= 0.42, faceVisible: true };
  }

  if (target === 'eyebrows_up') {
    const score = Math.max(
      (getScore(categories, 'browOuterUpLeft') + getScore(categories, 'browOuterUpRight')) / 2,
      getScore(categories, 'browInnerUp'),
    );
    return { matched: score >= 0.42, faceVisible: true };
  }

  if (target === 'peekaboo_blink') {
    const blinkAvg =
      (getScore(categories, 'eyeBlinkLeft') + getScore(categories, 'eyeBlinkRight')) / 2;
    return { matched: blinkAvg >= 0.42, faceVisible: true };
  }

  // 'head_tilt' via outer eye landmarks (33 = left eye outer, 263 = right eye outer)
  const leftEye = landmarks[33];
  const rightEye = landmarks[263];
  if (!leftEye || !rightEye) {
    return { matched: false, faceVisible: true };
  }
  const dx = Math.abs(rightEye.x - leftEye.x) * safeAspect;
  const dy = Math.abs(rightEye.y - leftEye.y);
  const angleDeg = (Math.atan2(dy, Math.max(dx, 1e-4)) * 180) / Math.PI;
  return { matched: angleDeg >= 15, faceVisible: true };
}

export function getMouthMetrics(
  landmarks: SimpleLandmark[] | undefined,
  categories: BlendshapeCategory[] | undefined,
  aspect: number,
): MouthMetrics {
  if (!landmarks || landmarks.length < 455) {
    return {
      faceVisible: false,
      isOpen: false,
      mouthCenter: { x: 0.5, y: 0.5 },
      foreheadCenter: { x: 0.5, y: 0.25 },
      faceWidth: 0.25,
      faceHeight: 0.35,
    };
  }

  const safeAspect = Number.isFinite(aspect) && aspect > 0 ? aspect : 4 / 3;
  const forehead = landmarks[10];
  const upperLip = landmarks[13];
  const lowerLip = landmarks[14];
  const chin = landmarks[152];
  const leftCheek = landmarks[234];
  const rightCheek = landmarks[454];

  const faceWidth = Math.hypot((rightCheek.x - leftCheek.x) * safeAspect, rightCheek.y - leftCheek.y);
  const faceHeight = Math.max(
    Math.hypot((chin.x - forehead.x) * safeAspect, chin.y - forehead.y),
    faceWidth,
  );

  const lipGap = Math.hypot((upperLip.x - lowerLip.x) * safeAspect, upperLip.y - lowerLip.y);
  const jawOpen = getScore(categories, 'jawOpen');
  const isOpen = jawOpen >= 0.36 || (faceHeight > 0.05 && lipGap / faceHeight > 0.095);

  return {
    faceVisible: true,
    isOpen,
    mouthCenter: {
      x: (upperLip.x + lowerLip.x) / 2,
      y: (upperLip.y + lowerLip.y) / 2,
    },
    foreheadCenter: {
      x: forehead.x,
      y: forehead.y,
    },
    faceWidth,
    faceHeight,
  };
}
