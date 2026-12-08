export type HuntColorId = 'red' | 'blue' | 'yellow' | 'green' | 'orange' | 'purple';

export interface CenterColorSample {
  matched: boolean;
  detectedColor: HuntColorId | null;
  avgCssColor: string;
  targetRatio: number;
}

const SAMPLE_SIZE = 24;

function rgbToHsv(r: number, g: number, b: number): { h: number; s: number; v: number } {
  const rn = r / 255;
  const gn = g / 255;
  const bn = b / 255;
  const max = Math.max(rn, gn, bn);
  const min = Math.min(rn, gn, bn);
  const d = max - min;

  let h = 0;
  if (d !== 0) {
    if (max === rn) {
      h = ((gn - bn) / d) % 6;
    } else if (max === gn) {
      h = (bn - rn) / d + 2;
    } else {
      h = (rn - gn) / d + 4;
    }
    h *= 60;
    if (h < 0) h += 360;
  }

  const s = max === 0 ? 0 : d / max;
  const v = max;
  return { h, s, v };
}

function classifyHue(h: number): HuntColorId {
  if (h >= 342 || h < 14) return 'red';
  if (h < 40) return 'orange';
  if (h < 72) return 'yellow';
  if (h < 165) return 'green';
  if (h < 258) return 'blue';
  return 'purple';
}

export function sampleCenterColor(
  video: HTMLVideoElement,
  scratchCanvas: HTMLCanvasElement,
  target: HuntColorId,
): CenterColorSample {
  if (video.videoWidth === 0 || video.videoHeight === 0) {
    return {
      matched: false,
      detectedColor: null,
      avgCssColor: 'rgb(148, 163, 184)',
      targetRatio: 0,
    };
  }

  if (scratchCanvas.width !== SAMPLE_SIZE || scratchCanvas.height !== SAMPLE_SIZE) {
    scratchCanvas.width = SAMPLE_SIZE;
    scratchCanvas.height = SAMPLE_SIZE;
  }

  const ctx = scratchCanvas.getContext('2d', { willReadFrequently: true });
  if (!ctx) {
    return {
      matched: false,
      detectedColor: null,
      avgCssColor: 'rgb(148, 163, 184)',
      targetRatio: 0,
    };
  }

  const vw = video.videoWidth;
  const vh = video.videoHeight;
  const cropSize = Math.max(16, Math.round(Math.min(vw, vh) * 0.22));
  const sx = Math.floor((vw - cropSize) / 2);
  const sy = Math.floor((vh - cropSize) / 2);

  ctx.drawImage(video, sx, sy, cropSize, cropSize, 0, 0, SAMPLE_SIZE, SAMPLE_SIZE);
  const data = ctx.getImageData(0, 0, SAMPLE_SIZE, SAMPLE_SIZE).data;

  const counts: Record<HuntColorId, number> = {
    red: 0,
    blue: 0,
    yellow: 0,
    green: 0,
    orange: 0,
    purple: 0,
  };

  let sumR = 0;
  let sumG = 0;
  let sumB = 0;
  const totalPixels = SAMPLE_SIZE * SAMPLE_SIZE;

  for (let i = 0; i < data.length; i += 4) {
    const r = data[i];
    const g = data[i + 1];
    const b = data[i + 2];
    sumR += r;
    sumG += g;
    sumB += b;

    const { h, s, v } = rgbToHsv(r, g, b);
    if (s < 0.22 || v < 0.16) continue;
    const bucket = classifyHue(h);
    counts[bucket]++;
  }

  let bestColor: HuntColorId | null = null;
  let bestCount = 0;
  for (const key of Object.keys(counts) as HuntColorId[]) {
    if (counts[key] > bestCount) {
      bestCount = counts[key];
      bestColor = key;
    }
  }

  // Require enough colorful pixels for dominant detection
  if (bestCount < totalPixels * 0.14) {
    bestColor = null;
  }

  const targetRatio = counts[target] / totalPixels;
  const avgR = Math.round(sumR / totalPixels);
  const avgG = Math.round(sumG / totalPixels);
  const avgB = Math.round(sumB / totalPixels);

  return {
    matched: targetRatio >= 0.32,
    detectedColor: bestColor,
    avgCssColor: `rgb(${avgR}, ${avgG}, ${avgB})`,
    targetRatio,
  };
}
