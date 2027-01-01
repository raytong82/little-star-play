import { describe, expect, it, vi } from 'vitest';
import { fireEvent, render, screen } from '@testing-library/react';
import { LanguageProvider } from '../i18n/LanguageContext';
import { ParentSettingsModal } from '../components/ParentSettingsModal';
import { GameThumbnail } from '../components/GameThumbnail';
import { VALID_GAME_IDS } from '../storage/progressStore';
import { DECORATE_THEME_IDS } from '../data/decorateThemes';

function makeBaseSettingsProps() {
  return {
    open: true,
    arOpacityPct: 80,
    bubbleDurationSeconds: 20,
    memoryPairs: 3,
    memoryPreviewSeconds: 5,
    whackShowSeconds: 3,
    spotDiffSeconds: 45,
    puzzleDifficulty: 'easy' as const,
    talkPlaceSkipDemo: false,
    enabledDecorateThemes: ['xmas_tree'] as const as ['xmas_tree'],
    decorateOrnamentCount: 4,
    soundCards: [],
    onChangeArOpacityPct: vi.fn(),
    onChangeBubbleDuration: vi.fn(),
    onChangeMemoryPairs: vi.fn(),
    onChangeMemoryPreviewSeconds: vi.fn(),
    onChangeWhackShowSeconds: vi.fn(),
    onChangeSpotDiffSeconds: vi.fn(),
    onChangePuzzleDifficulty: vi.fn(),
    onChangeTalkPlaceSkipDemo: vi.fn(),
    onToggleDecorateTheme: vi.fn(),
    onChangeDecorateOrnamentCount: vi.fn(),
    onAddSoundCard: vi.fn().mockResolvedValue(undefined),
    onDeleteSoundCard: vi.fn(),
    onOpenVoiceStudio: vi.fn(),
    onOpenSingVoiceStudio: vi.fn(),
    onResetProgress: vi.fn(),
    onClose: vi.fn(),
  };
}

describe('ParentSettingsModal 4-tab navigation', () => {
  it('switches cleanly across general, gameplay, audio, and system tabs and resets on close', () => {
    const props = makeBaseSettingsProps();
    const { rerender } = render(
      <LanguageProvider>
        <ParentSettingsModal {...props} />
      </LanguageProvider>,
    );

    // Opens on General tab by default
    expect(screen.getByTestId('parent-settings-panel-general')).toBeTruthy();
    expect(screen.getByTestId('decorate-themes-setting')).toBeTruthy();
    expect(screen.getByTestId('ar-opacity-setting')).toBeTruthy();
    expect(screen.queryByTestId('bubble-timer-setting')).toBeNull();
    expect(screen.queryByTestId('voice-studio-settings-card')).toBeNull();
    expect(screen.queryByTestId('build-deploy-time')).toBeNull();

    // Switch to Gameplay tab
    fireEvent.click(screen.getByTestId('parent-settings-tab-gameplay'));
    expect(screen.getByTestId('parent-settings-panel-gameplay')).toBeTruthy();
    expect(screen.getByTestId('bubble-timer-setting')).toBeTruthy();
    expect(screen.getByTestId('memory-setting')).toBeTruthy();
    expect(screen.getByTestId('whack-setting')).toBeTruthy();
    expect(screen.getByTestId('spotdiff-setting')).toBeTruthy();
    expect(screen.getByTestId('puzzle-difficulty-setting')).toBeTruthy();
    fireEvent.click(screen.getByTestId('puzzle-diff-hard'));
    expect(props.onChangePuzzleDifficulty).toHaveBeenCalledWith('hard');
    expect(screen.queryByTestId('decorate-themes-setting')).toBeNull();

    // Switch to Audio & Cards tab
    fireEvent.click(screen.getByTestId('parent-settings-tab-audio'));
    expect(screen.getByTestId('parent-settings-panel-audio')).toBeTruthy();
    expect(screen.getByTestId('voice-studio-settings-card')).toBeTruthy();
    expect(screen.getByTestId('sing-voice-studio-settings-card')).toBeTruthy();

    // Switch to System / Data & Info tab
    fireEvent.click(screen.getByTestId('parent-settings-tab-system'));
    expect(screen.getByTestId('parent-settings-panel-system')).toBeTruthy();
    expect(screen.getByTestId('build-deploy-time')).toBeTruthy();
    expect(screen.getByTestId('reset-progress-btn')).toBeTruthy();

    // Only one Close button with accessible name '關閉'
    expect(screen.getAllByRole('button', { name: '關閉' })).toHaveLength(1);

    // Close and reopen resets active tab back to General
    rerender(
      <LanguageProvider>
        <ParentSettingsModal {...props} open={false} />
      </LanguageProvider>,
    );
    rerender(
      <LanguageProvider>
        <ParentSettingsModal {...props} open={true} />
      </LanguageProvider>,
    );
    expect(screen.getByTestId('parent-settings-panel-general')).toBeTruthy();
    expect(screen.getByTestId('decorate-themes-setting')).toBeTruthy();
  });
});

describe('GameThumbnail SVG coverage', () => {
  it('renders an SVG thumbnail for all 56 games and 3 decorate themes with zero duplicate SVG IDs', () => {
    const { container } = render(
      <div>
        {VALID_GAME_IDS.map((gameId) => (
          <GameThumbnail key={gameId} gameId={gameId} />
        ))}
        {DECORATE_THEME_IDS.map((themeId) => (
          <GameThumbnail key={`decor-${themeId}`} gameId="decorate" decorateThemeId={themeId} />
        ))}
      </div>,
    );

    const svgs = container.querySelectorAll('svg');
    expect(svgs.length).toBe(VALID_GAME_IDS.length + DECORATE_THEME_IDS.length);

    for (const gameId of VALID_GAME_IDS) {
      expect(screen.getAllByTestId(`game-thumb-${gameId}`).length).toBeGreaterThanOrEqual(1);
    }

    // Check zero duplicate IDs across all rendered SVG defs elements
    const svgIdEls = container.querySelectorAll('svg [id]');
    const ids = Array.from(svgIdEls).map((el) => el.getAttribute('id'));
    expect(new Set(ids).size).toBe(ids.length);
  });
});
