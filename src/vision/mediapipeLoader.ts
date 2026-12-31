import type { FaceLandmarker, HandLandmarker, PoseLandmarker } from '@mediapipe/tasks-vision';
import { assetUrl } from '../utils/assetUrl';

export const WASM_BASE_URL = assetUrl('mediapipe/wasm');
export const WASM_CDN_FALLBACK_URL =
  'https://cdn.jsdelivr.net/npm/@mediapipe/tasks-vision@1.3.0/wasm';

export const HAND_MODEL_URL = assetUrl('mediapipe/models/hand_landmarker.task');
export const HAND_MODEL_CDN_FALLBACK_URL =
  'https://storage.googleapis.com/mediapipe-models/hand_landmarker/hand_landmarker/float16/1/hand_landmarker.task';

export const POSE_MODEL_URL = assetUrl('mediapipe/models/pose_landmarker_lite.task');
export const POSE_MODEL_CDN_FALLBACK_URL =
  'https://storage.googleapis.com/mediapipe-models/pose_landmarker/pose_landmarker_lite/float16/1/pose_landmarker_lite.task';

export const FACE_MODEL_URL = assetUrl('mediapipe/models/face_landmarker.task');
export const FACE_MODEL_CDN_FALLBACK_URL =
  'https://storage.googleapis.com/mediapipe-models/face_landmarker/face_landmarker/float16/1/face_landmarker.task';

export interface SimpleLandmark {
  x: number;
  y: number;
  z: number;
  visibility?: number;
}

type VisionTasksModule = typeof import('@mediapipe/tasks-vision');
type WasmFileset = Awaited<ReturnType<VisionTasksModule['FilesetResolver']['forVisionTasks']>>;

let visionFilesetPromise: Promise<WasmFileset> | null = null;

async function getVisionFileset(mod: VisionTasksModule): Promise<WasmFileset> {
  if (!visionFilesetPromise) {
    visionFilesetPromise = mod.FilesetResolver.forVisionTasks(WASM_BASE_URL).catch(async () => {
      try {
        return await mod.FilesetResolver.forVisionTasks(WASM_CDN_FALLBACK_URL);
      } catch (err) {
        visionFilesetPromise = null;
        throw err;
      }
    });
  }
  return visionFilesetPromise;
}

async function createWithFallback<T>(
  createFn: (modelUrl: string, delegate: 'GPU' | 'CPU') => Promise<T>,
  primaryUrl: string,
  fallbackUrl: string,
): Promise<T> {
  for (const url of [primaryUrl, fallbackUrl]) {
    try {
      return await createFn(url, 'GPU');
    } catch {
      try {
        return await createFn(url, 'CPU');
      } catch {
        // try fallback URL next
      }
    }
  }
  return createFn(primaryUrl, 'CPU');
}

export async function createHandLandmarker(numHands = 2): Promise<HandLandmarker> {
  const mod = await import('@mediapipe/tasks-vision');
  const vision = await getVisionFileset(mod);
  const confidence = numHands > 2 ? 0.4 : 0.45;

  return createWithFallback(
    (modelAssetPath, delegate) =>
      mod.HandLandmarker.createFromOptions(vision, {
        baseOptions: { modelAssetPath, delegate },
        runningMode: 'VIDEO',
        numHands,
        minHandDetectionConfidence: confidence,
        minHandPresenceConfidence: confidence,
        minTrackingConfidence: confidence,
      }),
    HAND_MODEL_URL,
    HAND_MODEL_CDN_FALLBACK_URL,
  );
}

export async function createPoseLandmarker(): Promise<PoseLandmarker> {
  const mod = await import('@mediapipe/tasks-vision');
  const vision = await getVisionFileset(mod);

  return createWithFallback(
    (modelAssetPath, delegate) =>
      mod.PoseLandmarker.createFromOptions(vision, {
        baseOptions: { modelAssetPath, delegate },
        runningMode: 'VIDEO',
        numPoses: 1,
        minPoseDetectionConfidence: 0.45,
        minPosePresenceConfidence: 0.45,
        minTrackingConfidence: 0.45,
      }),
    POSE_MODEL_URL,
    POSE_MODEL_CDN_FALLBACK_URL,
  );
}

export async function createFaceLandmarker(numFaces = 1): Promise<FaceLandmarker> {
  const mod = await import('@mediapipe/tasks-vision');
  const vision = await getVisionFileset(mod);
  const confidence = numFaces > 2 ? 0.4 : 0.45;

  return createWithFallback(
    (modelAssetPath, delegate) =>
      mod.FaceLandmarker.createFromOptions(vision, {
        baseOptions: { modelAssetPath, delegate },
        runningMode: 'VIDEO',
        numFaces,
        outputFaceBlendshapes: true,
        minFaceDetectionConfidence: confidence,
        minFacePresenceConfidence: confidence,
        minTrackingConfidence: confidence,
      }),
    FACE_MODEL_URL,
    FACE_MODEL_CDN_FALLBACK_URL,
  );
}
