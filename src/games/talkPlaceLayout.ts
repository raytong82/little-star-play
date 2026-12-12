export interface TalkPlaceStageLayout {
  recipientCols: number;
  recipientRows: number;
  objectCols: number;
  objectRows: number;
  maxStageWidth: number;
  gap: number;
  sectionGap: number;
  showHelperLine: boolean;
  recipientCardHeight: number;
  objectCardHeight: number;
  recipientHorizontal: boolean;
  recipientEmojiPx: number;
  recipientLabelPx: number;
  containerEmojiPx: number;
  containerLabelPx: number;
  containerMinHeight: number;
  objectEmojiPx: number;
  objectLabelPx: number;
  dragGhostEmojiPx: number;
}

function clamp(value: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, value));
}

export function computeTalkPlaceStageLayout(
  rawWidth: number,
  rawHeight: number,
  choiceCount: 2 | 3 | 4,
): TalkPlaceStageLayout {
  const W = Math.max(280, rawWidth);
  const H = Math.max(200, rawHeight);

  let recipientCols: number;
  let recipientRows: number;
  let objectCols: number;
  let objectRows: number;
  let maxStageWidth: number;

  if (choiceCount === 2) {
    recipientCols = 2;
    recipientRows = 1;
    objectCols = 2;
    objectRows = 1;
    maxStageWidth = Math.min(W, 840);
  } else if (choiceCount === 3) {
    recipientCols = 3;
    recipientRows = 1;
    objectCols = 3;
    objectRows = 1;
    maxStageWidth = Math.min(W, 1100);
  } else {
    const useTwoByTwo = (W < 640 && H >= 330) || (W < H && H >= 440);
    if (useTwoByTwo) {
      recipientCols = 2;
      recipientRows = 2;
      objectCols = 2;
      objectRows = 2;
      maxStageWidth = Math.min(W, 860);
    } else {
      recipientCols = 4;
      recipientRows = 1;
      objectCols = 4;
      objectRows = 1;
      maxStageWidth = Math.min(W, 1320);
    }
  }

  const showHelperLine = H >= 270;
  const helperReserve = showHelperLine ? 24 : 0;
  const gap = clamp(Math.round(Math.min(W, H) * 0.024), 6, 18);
  const sectionGap = clamp(Math.round(H * 0.028), 6, 18);
  const verticalOverhead =
    helperReserve +
    sectionGap * 2 +
    (recipientRows - 1) * gap +
    (objectRows - 1) * gap +
    8;
  const availCardsH = Math.max(130, H - verticalOverhead);

  const totalWeight = recipientRows * 1.32 + objectRows * 1.0;
  const recipientCardHeight = Math.floor(
    Math.min((availCardsH * 1.32) / totalWeight, recipientRows === 2 ? 215 : 280),
  );
  const objectCardHeight = Math.floor(
    Math.min((availCardsH * 1.0) / totalWeight, objectRows === 2 ? 170 : 220),
  );

  const recCardW = (maxStageWidth - gap * (recipientCols - 1)) / recipientCols;
  const objCardW = (maxStageWidth - gap * (objectCols - 1)) / objectCols;

  const recipientHorizontal = recipientCardHeight < 138 && recCardW >= 150;

  let recipientEmojiPx: number;
  let containerEmojiPx: number;
  let containerMinHeight: number;

  if (recipientHorizontal) {
    recipientEmojiPx = clamp(
      Math.round(Math.min(recipientCardHeight * 0.48, recCardW * 0.25)),
      28,
      60,
    );
    containerEmojiPx = clamp(
      Math.round(Math.min(recipientCardHeight * 0.42, recCardW * 0.22)),
      24,
      52,
    );
    containerMinHeight = clamp(Math.round(recipientCardHeight - 24), 44, 108);
  } else {
    recipientEmojiPx = clamp(
      Math.round(Math.min(recipientCardHeight * 0.31, recCardW * 0.34)),
      30,
      78,
    );
    containerEmojiPx = clamp(
      Math.round(Math.min(recipientCardHeight * 0.23, recCardW * 0.25)),
      24,
      56,
    );
    containerMinHeight = clamp(Math.round(recipientCardHeight * 0.39), 46, 118);
  }

  const recipientLabelPx = clamp(
    Math.round(Math.min(recipientCardHeight * 0.11, recCardW * 0.11)),
    12,
    22,
  );
  const containerLabelPx = clamp(
    Math.round(Math.min(recipientCardHeight * 0.082, recCardW * 0.088)),
    10,
    15,
  );
  const objectEmojiPx = clamp(
    Math.round(Math.min(objectCardHeight * 0.54, objCardW * 0.44)),
    34,
    92,
  );
  const objectLabelPx = clamp(
    Math.round(Math.min(objectCardHeight * 0.16, objCardW * 0.12)),
    12,
    24,
  );
  const dragGhostEmojiPx = clamp(Math.round(objectEmojiPx * 1.15), 48, 96);

  return {
    recipientCols,
    recipientRows,
    objectCols,
    objectRows,
    maxStageWidth,
    gap,
    sectionGap,
    showHelperLine,
    recipientCardHeight,
    objectCardHeight,
    recipientHorizontal,
    recipientEmojiPx,
    recipientLabelPx,
    containerEmojiPx,
    containerLabelPx,
    containerMinHeight,
    objectEmojiPx,
    objectLabelPx,
    dragGhostEmojiPx,
  };
}
