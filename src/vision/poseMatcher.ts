import { SimpleLandmark } from './mediapipeLoader';

export type PoseId =
  | 'hands_up'
  | 'airplane'
  | 'hands_on_head'
  | 'wave_one_hand'
  | 'strong_flex'
  | 'big_hug';

export interface PoseEvaluation {
  matched: boolean;
  bodyVisible: boolean;
  activeJoints: number[];
}

export const UPPER_BODY_CONNECTIONS: ReadonlyArray<[number, number]> = [
  [11, 12], // Shoulders
  [11, 13], // Left upper arm
  [13, 15], // Left forearm
  [12, 14], // Right upper arm
  [14, 16], // Right forearm
  [11, 23], // Left torso
  [12, 24], // Right torso
  [23, 24], // Hips
];

const CORE_VISIBILITY = 0.42;

function isVisible(lm: SimpleLandmark | undefined): lm is SimpleLandmark {
  return Boolean(lm && (lm.visibility ?? 1) >= CORE_VISIBILITY);
}

function dist2d(a: SimpleLandmark, b: SimpleLandmark, aspect: number): number {
  return Math.hypot((a.x - b.x) * aspect, a.y - b.y);
}

export function evaluatePose(
  landmarks: SimpleLandmark[] | undefined,
  target: PoseId,
  aspect: number,
): PoseEvaluation {
  if (!landmarks || landmarks.length < 17) {
    return { matched: false, bodyVisible: false, activeJoints: [] };
  }

  const safeAspect = Number.isFinite(aspect) && aspect > 0 ? aspect : 4 / 3;
  const nose = landmarks[0];
  const lShoulder = landmarks[11];
  const rShoulder = landmarks[12];
  const lElbow = landmarks[13];
  const rElbow = landmarks[14];
  const lWrist = landmarks[15];
  const rWrist = landmarks[16];

  if (!isVisible(nose) || !isVisible(lShoulder) || !isVisible(rShoulder)) {
    return { matched: false, bodyVisible: false, activeJoints: [] };
  }

  if (!isVisible(lElbow) || !isVisible(rElbow) || !isVisible(lWrist) || !isVisible(rWrist)) {
    return { matched: false, bodyVisible: true, activeJoints: [] };
  }

  const sw = Math.max(dist2d(lShoulder, rShoulder, safeAspect), 0.08);
  const shoulderMidX = (lShoulder.x + rShoulder.x) / 2;
  const shoulderMidY = (lShoulder.y + rShoulder.y) / 2;
  const headY = nose.y;
  const headHeight = Math.max(shoulderMidY - headY, sw * 0.45);
  const armSpan = (Math.abs(lWrist.x - rWrist.x) * safeAspect) / sw;
  const elbowSpan = (Math.abs(lElbow.x - rElbow.x) * safeAspect) / sw;

  if (target === 'hands_up') {
    const bothHigh =
      (lWrist.y < headY - headHeight * 0.05 && rWrist.y < headY - headHeight * 0.05) ||
      (lShoulder.y - lWrist.y > sw * 0.85 && rShoulder.y - rWrist.y > sw * 0.85);
    const elbowsRaised =
      lElbow.y < shoulderMidY + sw * 0.15 && rElbow.y < shoulderMidY + sw * 0.15;
    const matched = bothHigh && elbowsRaised;
    return {
      matched,
      bodyVisible: true,
      activeJoints: matched ? [11, 12, 13, 14, 15, 16] : [],
    };
  }

  if (target === 'airplane') {
    const matched =
      armSpan >= 2.15 &&
      Math.abs(lWrist.y - lShoulder.y) < sw * 0.6 &&
      Math.abs(rWrist.y - rShoulder.y) < sw * 0.6 &&
      elbowSpan >= 1.35;
    return {
      matched,
      bodyVisible: true,
      activeJoints: matched ? [11, 12, 13, 14, 15, 16] : [],
    };
  }

  if (target === 'hands_on_head') {
    const topHead: SimpleLandmark = { x: nose.x, y: headY - headHeight * 0.35, z: 0 };
    const closeToHead =
      dist2d(lWrist, topHead, safeAspect) < sw * 0.95 &&
      dist2d(rWrist, topHead, safeAspect) < sw * 0.95;
    const aboveShoulders =
      lWrist.y < lShoulder.y - sw * 0.15 && rWrist.y < rShoulder.y - sw * 0.15;
    const wristsInwardOfElbows =
      Math.abs(lWrist.x - rWrist.x) < Math.abs(lElbow.x - rElbow.x) * 0.95;
    const matched = closeToHead && aboveShoulders && wristsInwardOfElbows;
    return {
      matched,
      bodyVisible: true,
      activeJoints: matched ? [0, 13, 14, 15, 16] : [],
    };
  }

  if (target === 'wave_one_hand') {
    const leftHigh =
      lWrist.y < headY + headHeight * 0.25 && lShoulder.y - lWrist.y > sw * 0.45;
    const rightLow = rWrist.y > rShoulder.y + sw * 0.18;
    const rightHigh =
      rWrist.y < headY + headHeight * 0.25 && rShoulder.y - rWrist.y > sw * 0.45;
    const leftLow = lWrist.y > lShoulder.y + sw * 0.18;

    const leftOnly = leftHigh && rightLow;
    const rightOnly = rightHigh && leftLow;
    const matched = leftOnly !== rightOnly;

    return {
      matched,
      bodyVisible: true,
      activeJoints: matched ? (leftOnly ? [11, 13, 15] : [12, 14, 16]) : [],
    };
  }

  if (target === 'strong_flex') {
    const elbowsWideAtShoulder =
      elbowSpan >= 1.45 &&
      Math.abs(lElbow.y - lShoulder.y) < sw * 0.55 &&
      Math.abs(rElbow.y - rShoulder.y) < sw * 0.55;
    const forearmsUp =
      lWrist.y < lElbow.y - sw * 0.22 && rWrist.y < rElbow.y - sw * 0.22;
    const notFlatWide = armSpan < 2.35;
    const matched = elbowsWideAtShoulder && forearmsUp && notFlatWide;
    return {
      matched,
      bodyVisible: true,
      activeJoints: matched ? [11, 12, 13, 14, 15, 16] : [],
    };
  }

  // 'big_hug'
  const wristsInChestBand =
    lWrist.y > headY + headHeight * 0.25 &&
    rWrist.y > headY + headHeight * 0.25 &&
    lWrist.y < shoulderMidY + sw * 0.9 &&
    rWrist.y < shoulderMidY + sw * 0.9;
  const wristsCentered =
    Math.abs(lWrist.x - shoulderMidX) * safeAspect < sw * 0.6 &&
    Math.abs(rWrist.x - shoulderMidX) * safeAspect < sw * 0.6;
  const wristsClose = dist2d(lWrist, rWrist, safeAspect) < sw * 0.9;
  const matched = wristsInChestBand && wristsCentered && wristsClose;

  return {
    matched,
    bodyVisible: true,
    activeJoints: matched ? [11, 12, 13, 14, 15, 16] : [],
  };
}
