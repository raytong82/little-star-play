import { beforeEach, describe, expect, it, vi } from 'vitest';
import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { LanguageProvider } from '../i18n/LanguageContext';
import { computeBubbleRevealOpacity } from '../games/twin/BubbleWashGame';
import {
  SOUND_CARD_BUNDLE_FORMAT,
  SessionSoundCard,
  exportSoundCardsBundle,
  importSoundCardsBundle,
  parseSoundCardsBundle,
} from '../storage/sessionSoundCards';
import { SoundCardManagerPanel } from '../components/SoundCardStudioModal';
import { playVoice, stopVoice } from '../audio/audioManager';

const playMergedPhraseGuideMock = vi.fn().mockImplementation(() => ({
  promise: Promise.resolve(true),
  stop: vi.fn(),
}));

vi.mock('../audio/melodyPlayer', () => ({
  playMergedPhraseGuide: (...args: unknown[]) => playMergedPhraseGuideMock(...args),
  stopAllMelody: vi.fn(),
  unlockMelodyAudio: vi.fn(),
}));

const playVoiceMock = vi.fn().mockResolvedValue(undefined);
vi.mock('../audio/audioManager', async () => {
  const actual = await vi.importActual<typeof import('../audio/audioManager')>(
    '../audio/audioManager',
  );
  return {
    ...actual,
    playVoice: (...args: unknown[]) => playVoiceMock(...args),
  };
});

describe('BubbleWash progressive reveal opacity', () => {
  it('starts at 0, increases monotonically while washing, and clamps at 1', () => {
    expect(computeBubbleRevealOpacity(0, 200, 0.85)).toBe(0);
    expect(computeBubbleRevealOpacity(-5, 200, 0.85)).toBe(0);

    const a20 = computeBubbleRevealOpacity(20, 200, 0.85);
    const a85 = computeBubbleRevealOpacity(85, 200, 0.85);
    const a150 = computeBubbleRevealOpacity(150, 200, 0.85);
    expect(a20).toBeGreaterThan(0);
    expect(a85).toBeGreaterThan(a20);
    expect(a150).toBeGreaterThan(a85);
    expect(a150).toBeLessThan(1);

    expect(computeBubbleRevealOpacity(170, 200, 0.85)).toBe(1);
    expect(computeBubbleRevealOpacity(200, 200, 0.85)).toBe(1);
    expect(computeBubbleRevealOpacity(10, 0, 0.85)).toBe(0);
  });
});

describe('Sound Card single-file JSON export/import', () => {
  beforeEach(() => {
    if (!URL.createObjectURL) {
      URL.createObjectURL = vi.fn().mockReturnValue('blob:mock-url');
    } else {
      vi.spyOn(URL, 'createObjectURL').mockReturnValue('blob:mock-url');
    }
    if (!URL.revokeObjectURL) {
      URL.revokeObjectURL = vi.fn();
    } else {
      vi.spyOn(URL, 'revokeObjectURL').mockImplementation(() => {});
    }
  });

  it('exports fallback cards into a valid bundle and imports with duplicate skipping', async () => {
    const sampleCard: SessionSoundCard = {
      id: 'sc_test_1',
      label: '貓咪',
      imageUrl: 'data:image/png;base64,aW1hZ2U=',
      audioUrl: 'data:audio/mp4;base64,YXVkaW8=',
      audioFileName: 'cat.m4a',
      createdAt: 1000,
    };

    const bundle = await exportSoundCardsBundle([sampleCard]);
    expect(bundle.format).toBe(SOUND_CARD_BUNDLE_FORMAT);
    expect(bundle.cards).toHaveLength(1);
    expect(bundle.cards[0].id).toBe('sc_test_1');
    expect(bundle.cards[0].label).toBe('貓咪');

    const rawJson = JSON.stringify(bundle);
    expect(parseSoundCardsBundle(rawJson)).toHaveLength(1);

    // First import into empty set adds 1 card
    const res1 = await importSoundCardsBundle(rawJson, new Set());
    expect(res1.added).toHaveLength(1);
    expect(res1.skipped).toBe(0);
    expect(res1.added[0].id).toBe('sc_test_1');

    // Second import with existing ID skips duplicate
    const res2 = await importSoundCardsBundle(rawJson, new Set(['sc_test_1']));
    expect(res2.added).toHaveLength(0);
    expect(res2.skipped).toBe(1);
  });

  it('rejects malformed or wrong-format bundle JSON', () => {
    expect(() => parseSoundCardsBundle('not-json')).toThrow();
    expect(() => parseSoundCardsBundle(JSON.stringify({ format: 'wrong', cards: [] }))).toThrow();
    expect(() =>
      parseSoundCardsBundle(JSON.stringify({ format: SOUND_CARD_BUNDLE_FORMAT, cards: [] })),
    ).toThrow();
  });

  it('disables export when empty and triggers import handler with status feedback', async () => {
    const onImport = vi.fn().mockResolvedValue({ addedCount: 2, skippedCount: 1 });
    const sampleCard: SessionSoundCard = {
      id: 'sc_ui_1',
      label: '狗仔',
      imageUrl: 'data:image/png;base64,aW1hZ2U=',
      audioUrl: 'data:audio/mp4;base64,YXVkaW8=',
      audioFileName: 'dog.m4a',
      createdAt: 1000,
    };

    const { rerender } = render(
      <LanguageProvider>
        <SoundCardManagerPanel
          active={true}
          soundCards={[]}
          onAddSoundCard={vi.fn().mockResolvedValue(undefined)}
          onImportSoundCards={onImport}
          onDeleteSoundCard={vi.fn()}
        />
      </LanguageProvider>,
    );

    expect((screen.getByTestId('soundcard-export-btn') as HTMLButtonElement).disabled).toBe(true);

    rerender(
      <LanguageProvider>
        <SoundCardManagerPanel
          active={true}
          soundCards={[sampleCard]}
          onAddSoundCard={vi.fn().mockResolvedValue(undefined)}
          onImportSoundCards={onImport}
          onDeleteSoundCard={vi.fn()}
        />
      </LanguageProvider>,
    );

    expect((screen.getByTestId('soundcard-export-btn') as HTMLButtonElement).disabled).toBe(false);

    const file = new File(['{}'], 'cards.json', { type: 'application/json' });
    fireEvent.change(screen.getByTestId('soundcard-import-input'), {
      target: { files: [file] },
    });

    await waitFor(() => {
      expect(onImport).toHaveBeenCalledTimes(1);
    });
    expect(await screen.findByTestId('soundcard-transfer-status')).toBeTruthy();
    expect(screen.getByTestId('soundcard-transfer-status').textContent).toContain('+2');
  });
});

describe('SingAlong spoken cue & audioManager cancellation', () => {
  beforeEach(() => {
    playVoiceMock.mockReset().mockResolvedValue(undefined);
    playMergedPhraseGuideMock.mockReset().mockImplementation(() => ({
      promise: Promise.resolve(true),
      stop: vi.fn(),
    }));
  });

  it('plays sing_your_turn after the phrase demo finishes in SingAlongGame', async () => {
    const { SingAlongGame } = await import('../games/SingAlongGame');
    const origMediaDevices = navigator.mediaDevices;
    Object.defineProperty(navigator, 'mediaDevices', {
      configurable: true,
      writable: true,
      value: undefined,
    });

    try {
      render(
        <LanguageProvider>
          <SingAlongGame
            mascot="finny"
            paused={false}
            onEarnStar={vi.fn()}
            onOpenPhotoBooth={vi.fn()}
            onGoHome={vi.fn()}
          />
        </LanguageProvider>,
      );

      // Select the first song card button
      const { KIDS_SONGS } = await import('../data/songs');
      const songBtn = (await screen.findByText(KIDS_SONGS[0].titleYue)).closest('button');
      expect(songBtn).toBeTruthy();
      fireEvent.click(songBtn!);

      await waitFor(() => {
        expect(playMergedPhraseGuideMock).toHaveBeenCalledTimes(1);
        expect(playVoiceMock).toHaveBeenCalledWith('sing_your_turn', 'yue');
      });
    } finally {
      Object.defineProperty(navigator, 'mediaDevices', {
        configurable: true,
        writable: true,
        value: origMediaDevices,
      });
    }
  });

  it('resolves a pending real playVoice() promise immediately when stopVoice() is called', async () => {
    const actual = await vi.importActual<typeof import('../audio/audioManager')>(
      '../audio/audioManager',
    );
    const origAudio = window.Audio;
    // Fake Audio that never fires onended until cancelled
    class HangingAudio {
      playbackRate = 1;
      currentTime = 0;
      onended: (() => void) | null = null;
      onerror: (() => void) | null = null;
      play = vi.fn().mockResolvedValue(undefined);
      pause = vi.fn();
    }
    window.Audio = HangingAudio as unknown as typeof Audio;
    try {
      const p = actual.playVoice('sing_your_turn', 'yue');
      actual.stopVoice();
      await expect(p).resolves.toBeUndefined();
      // Ensure mocked refs remain unused cleanly
      expect(typeof playVoice).toBe('function');
      expect(typeof stopVoice).toBe('function');
    } finally {
      window.Audio = origAudio;
    }
  });
});
