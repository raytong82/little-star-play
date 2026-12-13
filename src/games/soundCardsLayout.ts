export interface SoundCardsGridLayout {
  cols: number;
  rows: number;
  cardWidth: number;
  cardHeight: number;
  photoSide: number;
  labelHeight: number;
  gap: number;
  gridWidth: number;
  gridHeight: number;
  borderWidth: number;
  borderRadius: number;
  badgeSize: number;
  badgeIconSize: number;
  badgeOffset: number;
  labelFontPx: number;
  labelPaddingX: number;
}

const MAX_PHOTO_SIDE = 420;

function clamp(value: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, value));
}

/**
 * Computes a grid layout that fits all `cardCount` sound cards inside
 * `(stageWidth, stageHeight)` with zero scrolling while maximizing square photo size.
 */
export function computeSoundCardsLayout(
  stageWidth: number,
  stageHeight: number,
  cardCount: number,
  hasLabels: boolean,
): SoundCardsGridLayout {
  const count = Math.max(1, Math.floor(cardCount));
  const W = Math.max(160, Math.floor(stageWidth));
  const H = Math.max(120, Math.floor(stageHeight));

  // Leave breathing room for 3D button shadows (`0 6px 0`), active scale (`1.03`), and focus rings
  const padX = clamp(Math.round(W * 0.015), 6, 12);
  const padY = clamp(Math.round(H * 0.025), 10, 16);
  const availW = Math.max(120, W - padX * 2);
  const availH = Math.max(96, H - padY * 2);
  const stageAspect = availW / availH;

  let best: {
    cols: number;
    rows: number;
    cardWidth: number;
    cardHeight: number;
    photoSide: number;
    labelHeight: number;
    gap: number;
    aspectDiff: number;
    emptySlots: number;
  } | null = null;

  for (let cols = 1; cols <= count; cols++) {
    const rows = Math.ceil(count / cols);

    let gap = 0;
    if (cols > 1 || rows > 1) {
      const rawGap = clamp(Math.round(Math.min(availW, availH) * 0.03), 6, 18);
      const maxGapW = cols > 1 ? Math.floor((availW * 0.25) / (cols - 1)) : rawGap;
      const maxGapH = rows > 1 ? Math.floor((availH * 0.25) / (rows - 1)) : rawGap;
      gap = Math.max(4, Math.min(rawGap, maxGapW, maxGapH));
    }

    const cellW = Math.floor((availW - gap * (cols - 1)) / cols);
    const cellH = Math.floor((availH - gap * (rows - 1)) / rows);
    if (cellW <= 0 || cellH <= 0) continue;

    const labelHeight = hasLabels
      ? Math.min(Math.floor(cellH * 0.34), clamp(Math.round(cellH * 0.22), 18, 42))
      : 0;

    const photoSide = Math.max(1, Math.min(MAX_PHOTO_SIDE, cellW, Math.max(1, cellH - labelHeight)));
    const cardWidth = photoSide;
    const cardHeight = photoSide + labelHeight;

    const gridAspect = cols / rows;
    const aspectDiff = Math.abs(Math.log(gridAspect / stageAspect));
    const emptySlots = cols * rows - count;

    const isBetter =
      !best ||
      photoSide > best.photoSide ||
      (photoSide === best.photoSide &&
        (emptySlots < best.emptySlots ||
          (emptySlots === best.emptySlots &&
            (aspectDiff < best.aspectDiff - 1e-6 ||
              (Math.abs(aspectDiff - best.aspectDiff) <= 1e-6 && gap > best.gap)))));

    if (isBetter) {
      best = {
        cols,
        rows,
        cardWidth,
        cardHeight,
        photoSide,
        labelHeight,
        gap,
        aspectDiff,
        emptySlots,
      };
    }
  }

  const chosen = best ?? {
    cols: 1,
    rows: count,
    cardWidth: Math.min(availW, MAX_PHOTO_SIDE),
    cardHeight: Math.max(24, Math.floor(availH / count)),
    photoSide: Math.max(16, Math.floor(availH / count)),
    labelHeight: 0,
    gap: 4,
  };

  const gridWidth = chosen.cols * chosen.cardWidth + Math.max(0, chosen.cols - 1) * chosen.gap;
  const gridHeight = chosen.rows * chosen.cardHeight + Math.max(0, chosen.rows - 1) * chosen.gap;
  const borderWidth = chosen.photoSide < 110 ? 2 : chosen.photoSide < 180 ? 3 : 4;
  const borderRadius = clamp(Math.round(chosen.photoSide * 0.14), 12, 32);
  const badgeSize = clamp(Math.round(chosen.photoSide * 0.23), 24, 48);
  const badgeIconSize = clamp(Math.round(badgeSize * 0.52), 13, 24);
  const badgeOffset = clamp(Math.round(chosen.photoSide * 0.055), 5, 12);
  const labelFontPx =
    chosen.labelHeight > 0 ? clamp(Math.round(chosen.labelHeight * 0.48), 11, 20) : 14;
  const labelPaddingX = clamp(Math.round(chosen.cardWidth * 0.06), 4, 12);

  return {
    cols: chosen.cols,
    rows: chosen.rows,
    cardWidth: chosen.cardWidth,
    cardHeight: chosen.cardHeight,
    photoSide: chosen.photoSide,
    labelHeight: chosen.labelHeight,
    gap: chosen.gap,
    gridWidth,
    gridHeight,
    borderWidth,
    borderRadius,
    badgeSize,
    badgeIconSize,
    badgeOffset,
    labelFontPx,
    labelPaddingX,
  };
}
