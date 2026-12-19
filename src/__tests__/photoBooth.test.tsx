import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { LanguageProvider } from '../i18n/LanguageContext';
import { PhotoBoothModal, PhotoBoothDecorationOverlay } from '../components/PhotoBoothModal';
import { AvatarCameraModal } from '../components/AvatarCameraModal';
import { CameraMatchStage } from '../components/CameraMatchStage';
import { FullCameraCanvasStage } from '../components/FullCameraCanvasStage';

const savePhotoMock = vi.fn().mockResolvedValue(undefined);
vi.mock('../storage/photoDb', () => ({
  savePhoto: (...args: unknown[]) => savePhotoMock(...args),
}));

interface FakeTrack {
  readyState: 'live' | 'ended';
  stop: ReturnType<typeof vi.fn>;
}

interface FakeStream {
  getTracks: () => FakeTrack[];
  getVideoTracks: () => FakeTrack[];
}

function createFakeStream(): { stream: MediaStream; track: FakeTrack } {
  const track: FakeTrack = {
    readyState: 'live',
    stop: vi.fn(() => {
      track.readyState = 'ended';
    }),
  };
  const fake: FakeStream = {
    getTracks: () => [track],
    getVideoTracks: () => [track],
  };
  return { stream: fake as unknown as MediaStream, track };
}

function makeCanvasCtxMock() {
  const gradient = { addColorStop: vi.fn() };
  return {
    clearRect: vi.fn(),
    fillRect: vi.fn(),
    strokeRect: vi.fn(),
    setLineDash: vi.fn(),
    createLinearGradient: vi.fn().mockReturnValue(gradient),
    createRadialGradient: vi.fn().mockReturnValue(gradient),
    beginPath: vi.fn(),
    closePath: vi.fn(),
    moveTo: vi.fn(),
    lineTo: vi.fn(),
    arc: vi.fn(),
    arcTo: vi.fn(),
    quadraticCurveTo: vi.fn(),
    ellipse: vi.fn(),
    rect: vi.fn(),
    fill: vi.fn(),
    stroke: vi.fn(),
    save: vi.fn(),
    restore: vi.fn(),
    translate: vi.fn(),
    rotate: vi.fn(),
    scale: vi.fn(),
    setTransform: vi.fn(),
    drawImage: vi.fn(),
    fillText: vi.fn(),
    measureText: vi.fn().mockReturnValue({ width: 0 }),
  };
}

const sampleDecorationOverlay: PhotoBoothDecorationOverlay = {
  themeId: 'xmas_tree',
  placements: [
    {
      spotId: 'spot-1',
      itemId: 'red_bauble',
      emoji: '🔴',
      placedBy: 'pink',
      badgeBg: '#fee2e2',
      badgeBorder: '#dc2626',
    },
  ],
  label: { yue: '🎄 禧禧同悅悅嘅聖誕樹', en: "🎄 Our Twins' Christmas Tree" },
  frameBorderColor: '#dc2626',
  badge: '🎄',
  pinkCount: 1,
  yellowCount: 0,
};

function setVideoDimensions(video: HTMLVideoElement, width = 640, height = 480) {
  Object.defineProperty(video, 'videoWidth', { configurable: true, value: width });
  Object.defineProperty(video, 'videoHeight', { configurable: true, value: height });
}

describe('PhotoBoothModal, AvatarCameraModal, and camera stage lifecycle', () => {
  let getUserMediaMock: ReturnType<typeof vi.fn>;
  let playSpy: ReturnType<typeof vi.fn>;
  let ctxMock: ReturnType<typeof makeCanvasCtxMock>;
  let origMediaDevices: MediaDevices | undefined;
  let origToDataUrl: typeof HTMLCanvasElement.prototype.toDataURL;

  beforeEach(() => {
    savePhotoMock.mockReset().mockResolvedValue(undefined);
    getUserMediaMock = vi.fn();
    origMediaDevices = navigator.mediaDevices;
    Object.defineProperty(navigator, 'mediaDevices', {
      configurable: true,
      writable: true,
      value: { getUserMedia: getUserMediaMock },
    });

    playSpy = vi.fn().mockResolvedValue(undefined);
    Object.defineProperty(HTMLMediaElement.prototype, 'play', {
      configurable: true,
      writable: true,
      value: playSpy,
    });

    ctxMock = makeCanvasCtxMock();
    Object.defineProperty(HTMLCanvasElement.prototype, 'getContext', {
      configurable: true,
      writable: true,
      value: vi.fn().mockReturnValue(ctxMock),
    });

    origToDataUrl = HTMLCanvasElement.prototype.toDataURL;
    HTMLCanvasElement.prototype.toDataURL = vi
      .fn()
      .mockReturnValue('data:image/jpeg;base64,fake');
  });

  afterEach(() => {
    Object.defineProperty(navigator, 'mediaDevices', {
      configurable: true,
      writable: true,
      value: origMediaDevices,
    });
    HTMLCanvasElement.prototype.toDataURL = origToDataUrl;
  });

  it('keeps live video stream attached and playing when retaking a selfie in PhotoBoothModal', async () => {
    const { stream } = createFakeStream();
    getUserMediaMock.mockResolvedValue(stream);

    const onPhotoSaved = vi.fn();
    render(
      <LanguageProvider>
        <PhotoBoothModal
          open={true}
          defaultMascot="finny"
          onClose={vi.fn()}
          onPhotoSaved={onPhotoSaved}
        />
      </LanguageProvider>,
    );

    await waitFor(() => {
      expect(getUserMediaMock).toHaveBeenCalledTimes(1);
    });

    const video = screen.getByTestId('photobooth-video') as HTMLVideoElement;
    await waitFor(() => {
      expect(video.srcObject).toBe(stream);
    });
    setVideoDimensions(video);

    const playCallsBeforeSnap = playSpy.mock.calls.length;

    // First capture
    fireEvent.pointerDown(screen.getByTestId('photobooth-snap-btn'));
    expect(await screen.findByTestId('photobooth-captured-img')).toBeTruthy();
    expect(ctxMock.drawImage).toHaveBeenCalledTimes(1);
    expect(screen.getByTestId('photobooth-video')).toBe(video);

    // Retake keeps the same video element & live stream attached and calls play() again
    fireEvent.pointerDown(screen.getByTestId('photobooth-retake-btn'));
    await waitFor(() => {
      expect(screen.queryByTestId('photobooth-captured-img')).toBeNull();
    });
    expect(video.srcObject).toBe(stream);
    expect(playSpy.mock.calls.length).toBeGreaterThan(playCallsBeforeSnap);
    expect(getUserMediaMock).toHaveBeenCalledTimes(1);

    // Second capture draws directly from the live video again
    fireEvent.pointerDown(screen.getByTestId('photobooth-snap-btn'));
    expect(await screen.findByTestId('photobooth-captured-img')).toBeTruthy();
    expect(ctxMock.drawImage).toHaveBeenCalledTimes(2);
    await waitFor(() => {
      expect(onPhotoSaved).toHaveBeenCalledTimes(2);
    });
  });

  it('restarts camera stream on retake if the previous video track ended', async () => {
    const first = createFakeStream();
    const second = createFakeStream();
    getUserMediaMock.mockResolvedValueOnce(first.stream).mockResolvedValueOnce(second.stream);

    render(
      <LanguageProvider>
        <PhotoBoothModal
          open={true}
          defaultMascot="mimi"
          onClose={vi.fn()}
          onPhotoSaved={vi.fn()}
        />
      </LanguageProvider>,
    );

    const video = screen.getByTestId('photobooth-video') as HTMLVideoElement;
    await waitFor(() => {
      expect(video.srcObject).toBe(first.stream);
    });
    setVideoDimensions(video);

    fireEvent.pointerDown(screen.getByTestId('photobooth-snap-btn'));
    expect(await screen.findByTestId('photobooth-captured-img')).toBeTruthy();

    // Simulate mobile browser ending the track while viewing the captured preview
    first.track.readyState = 'ended';

    fireEvent.pointerDown(screen.getByTestId('photobooth-retake-btn'));
    await waitFor(() => {
      expect(getUserMediaMock).toHaveBeenCalledTimes(2);
    });
    await waitFor(() => {
      expect(video.srcObject).toBe(second.stream);
    });
  });

  it('adds stickers and removes them when tapped (pointerDown & click), updating hint and canvas output', async () => {
    const { stream } = createFakeStream();
    getUserMediaMock.mockResolvedValue(stream);

    render(
      <LanguageProvider>
        <PhotoBoothModal
          open={true}
          defaultMascot="finny"
          decorationOverlay={sampleDecorationOverlay}
          onClose={vi.fn()}
          onPhotoSaved={vi.fn()}
        />
      </LanguageProvider>,
    );

    await waitFor(() => {
      expect(getUserMediaMock).toHaveBeenCalledTimes(1);
    });
    const video = screen.getByTestId('photobooth-video') as HTMLVideoElement;
    await waitFor(() => {
      expect(video.srcObject).toBe(stream);
    });
    setVideoDimensions(video);

    // Initial decoration stickers are interactive buttons and hint is shown
    const getStickerButtons = () =>
      screen.queryAllByRole('button', { name: /拎走貼紙|Remove sticker/ });
    expect(getStickerButtons()).toHaveLength(2);
    expect(screen.getByTestId('photobooth-sticker-remove-hint')).toBeTruthy();

    // Add a Christmas tree sticker from the palette
    fireEvent.pointerDown(screen.getByTestId('photobooth-add-sticker-🎄'));
    const afterAdd = getStickerButtons();
    expect(afterAdd).toHaveLength(3);
    const addedTreeBtn = afterAdd.find((btn) => btn.getAttribute('data-sticker-emoji') === '🎄');
    expect(addedTreeBtn).toBeTruthy();

    // Tap the newly added sticker via pointerDown to remove it
    fireEvent.pointerDown(addedTreeBtn!);
    expect(getStickerButtons()).toHaveLength(2);
    expect(
      getStickerButtons().some((btn) => btn.getAttribute('data-sticker-emoji') === '🎄'),
    ).toBe(false);

    // Remove remaining stickers via click (and pointerDown) until none remain
    const remaining = getStickerButtons();
    fireEvent.click(remaining[0]);
    expect(getStickerButtons()).toHaveLength(1);
    fireEvent.pointerDown(remaining[1]);
    expect(getStickerButtons()).toHaveLength(0);
    expect(screen.queryByTestId('photobooth-sticker-remove-hint')).toBeNull();

    // Snap photo and verify none of the removed stickers are drawn on canvas
    ctxMock.fillText.mockClear();
    fireEvent.pointerDown(screen.getByTestId('photobooth-snap-btn'));
    expect(await screen.findByTestId('photobooth-captured-img')).toBeTruthy();
    const drawnTexts = ctxMock.fillText.mock.calls.map((call) => call[0]);
    expect(drawnTexts).not.toContain('🎄');
    expect(drawnTexts).not.toContain('✨');
    expect(drawnTexts).not.toContain('💖');
  });

  it('keeps AvatarCameraModal video mounted and playing when retaking', async () => {
    const { stream } = createFakeStream();
    getUserMediaMock.mockResolvedValue(stream);

    render(
      <LanguageProvider>
        <AvatarCameraModal
          open={true}
          currentAvatar={null}
          onSaveAvatar={vi.fn()}
          onClose={vi.fn()}
        />
      </LanguageProvider>,
    );

    const video = screen.getByTestId('avatar-camera-video') as HTMLVideoElement;
    await waitFor(() => {
      expect(video.srcObject).toBe(stream);
    });
    setVideoDimensions(video);

    const playCallsBeforeSnap = playSpy.mock.calls.length;

    fireEvent.pointerDown(screen.getByTestId('avatar-snap-btn'));
    expect(await screen.findByTestId('avatar-preview-img')).toBeTruthy();
    expect(screen.getByTestId('avatar-camera-video')).toBe(video);

    fireEvent.pointerDown(screen.getByTestId('avatar-retake-btn'));
    await waitFor(() => {
      expect(screen.queryByTestId('avatar-preview-img')).toBeNull();
    });
    expect(video.srcObject).toBe(stream);
    expect(playSpy.mock.calls.length).toBeGreaterThan(playCallsBeforeSnap);
    expect(getUserMediaMock).toHaveBeenCalledTimes(1);
  });

  it('releases CameraMatchStage stream when paused and re-acquires on resume', async () => {
    const first = createFakeStream();
    const second = createFakeStream();
    getUserMediaMock.mockResolvedValueOnce(first.stream).mockResolvedValueOnce(second.stream);

    const stageProps = {
      totalRounds: 3,
      roundIdx: 0,
      accentBorderClass: 'border-sky-300',
      progressDotActiveClass: 'bg-sky-500',
      progressDotPendingClass: 'bg-slate-200',
      promptText: 'Match!',
      onReplayPrompt: vi.fn(),
      characterVisual: <div>pose</div>,
      modelStatus: 'ready' as const,
      isMatched: false,
      matchProgress: 0,
      detectedBadge: null,
      onSkipRound: vi.fn(),
      onFrame: vi.fn(),
    };

    const { rerender } = render(
      <LanguageProvider>
        <CameraMatchStage {...stageProps} paused={false} />
      </LanguageProvider>,
    );

    await waitFor(() => {
      expect(getUserMediaMock).toHaveBeenCalledTimes(1);
    });
    expect(first.track.stop).not.toHaveBeenCalled();

    rerender(
      <LanguageProvider>
        <CameraMatchStage {...stageProps} paused={true} />
      </LanguageProvider>,
    );

    await waitFor(() => {
      expect(first.track.stop).toHaveBeenCalledTimes(1);
    });

    rerender(
      <LanguageProvider>
        <CameraMatchStage {...stageProps} paused={false} />
      </LanguageProvider>,
    );

    await waitFor(() => {
      expect(getUserMediaMock).toHaveBeenCalledTimes(2);
    });
    expect(second.track.stop).not.toHaveBeenCalled();
  });

  it('releases FullCameraCanvasStage stream when paused and re-acquires on resume', async () => {
    const first = createFakeStream();
    const second = createFakeStream();
    getUserMediaMock.mockResolvedValueOnce(first.stream).mockResolvedValueOnce(second.stream);

    const stageProps = {
      headerLeft: <div>left</div>,
      modelStatus: 'ready' as const,
      onRenderFrame: vi.fn(),
    };

    const { rerender } = render(
      <LanguageProvider>
        <FullCameraCanvasStage {...stageProps} paused={false} />
      </LanguageProvider>,
    );

    await waitFor(() => {
      expect(getUserMediaMock).toHaveBeenCalledTimes(1);
    });
    expect(first.track.stop).not.toHaveBeenCalled();

    rerender(
      <LanguageProvider>
        <FullCameraCanvasStage {...stageProps} paused={true} />
      </LanguageProvider>,
    );

    await waitFor(() => {
      expect(first.track.stop).toHaveBeenCalledTimes(1);
    });

    rerender(
      <LanguageProvider>
        <FullCameraCanvasStage {...stageProps} paused={false} />
      </LanguageProvider>,
    );

    await waitFor(() => {
      expect(getUserMediaMock).toHaveBeenCalledTimes(2);
    });
    expect(second.track.stop).not.toHaveBeenCalled();
  });
});
