import { beforeEach, describe, expect, it, vi } from 'vitest';
import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { LanguageProvider } from '../i18n/LanguageContext';
import { ANIMALS, AnimalsGame } from '../games/AnimalsGame';
import {
  playAudioFile,
  playVoiceSequence,
  stopAnimalAudio,
  stopVoice,
} from '../audio/audioManager';

class ControllableAudio {
  static instances: ControllableAudio[] = [];
  src: string;
  playbackRate = 1;
  currentTime = 0;
  onended: (() => void) | null = null;
  onerror: (() => void) | null = null;
  play = vi.fn().mockResolvedValue(undefined);
  pause = vi.fn();

  constructor(src = '') {
    this.src = src;
    ControllableAudio.instances.push(this);
  }

  finish() {
    this.onended?.();
  }
}

describe('audioManager non-hanging promise resolution', () => {
  const origAudio = window.Audio;

  beforeEach(() => {
    ControllableAudio.instances = [];
    window.Audio = ControllableAudio as unknown as typeof Audio;
    stopVoice();
    stopAnimalAudio();
  });

  it('resolves a pending playAudioFile() promise immediately when stopAnimalAudio() or another playAudioFile() interrupts it', async () => {
    try {
      const p1 = playAudioFile('/audio/animals/pig.mp3', 5000);
      stopAnimalAudio();
      await expect(p1).resolves.toBeUndefined();

      const p2 = playAudioFile('/audio/animals/sheep.mp3', 5000);
      const p3 = playAudioFile('/audio/animals/cat.mp3', 5000);
      await expect(p2).resolves.toBeUndefined();
      stopAnimalAudio();
      await expect(p3).resolves.toBeUndefined();
    } finally {
      window.Audio = origAudio;
    }
  });

  it('resolves a pending playVoiceSequence() promise immediately when stopVoice() interrupts it', async () => {
    try {
      const seq = playVoiceSequence(['that_animal_pig', 'listen_again_prompt'], 'yue');
      stopVoice();
      await expect(seq).resolves.toBeUndefined();
    } finally {
      window.Audio = origAudio;
    }
  });
});

describe('AnimalsGame roster & early-tap next-round transition', () => {
  const origAudio = window.Audio;

  beforeEach(() => {
    ControllableAudio.instances = [];
    stopVoice();
    stopAnimalAudio();
  });

  it('has 8 distinct animals with Pig & Sheep replacing Elephant & Frog and unique Cantonese onomatopoeia', () => {
    expect(ANIMALS).toHaveLength(8);
    const ids = ANIMALS.map((a) => a.id);
    expect(ids).toContain('pig');
    expect(ids).toContain('sheep');
    expect(ids).not.toContain('elephant');
    expect(ids).not.toContain('frog');

    // Every animal has a unique Cantonese onomatopoeia (no duck/frog 呱呱 overlap)
    const yueSounds = ANIMALS.map((a) => a.onomatopoeia.yue);
    expect(new Set(yueSounds).size).toBe(ANIMALS.length);
  });

  it('transitions cleanly to round 2 without hanging when the child taps the correct animal before the intro prompt finishes', async () => {
    // Audio mock that resolves onended quickly after play() for celebration clips,
    // while keeping the very first intro prompt open until interrupted!
    let createdCount = 0;
    class IntroBlockingAudio extends ControllableAudio {
      constructor(src = '') {
        super(src);
        createdCount++;
        const idx = createdCount;
        this.play = vi.fn().mockImplementation(() => {
          // Keep the first intro voice clip hanging until stopVoice() interrupts it;
          // let subsequent celebration clips finish promptly.
          if (idx > 1) {
            window.setTimeout(() => this.onended?.(), 5);
          }
          return Promise.resolve();
        });
      }
    }
    window.Audio = IntroBlockingAudio as unknown as typeof Audio;

    try {
      const onEarnStar = vi.fn();
      render(
        <LanguageProvider>
          <AnimalsGame
            mascot="finny"
            onEarnStar={onEarnStar}
            onOpenPhotoBooth={vi.fn()}
            onGoHome={vi.fn()}
          />
        </LanguageProvider>,
      );

      expect(screen.getByTestId('animals-round-progress').getAttribute('data-round')).toBe('0');

      // Tap the target animal immediately while the round-1 intro prompt is still playing!
      const targetBtn = document.querySelector('[data-target="true"]') as HTMLButtonElement;
      expect(targetBtn).toBeTruthy();
      fireEvent.click(targetBtn);

      expect(onEarnStar).toHaveBeenCalledTimes(1);

      // Must advance cleanly to round 1 (index 1) without hanging
      await waitFor(
        () => {
          expect(screen.getByTestId('animals-round-progress').getAttribute('data-round')).toBe('1');
        },
        { timeout: 3000 },
      );
    } finally {
      stopVoice();
      stopAnimalAudio();
      window.Audio = origAudio;
    }
  });
});
