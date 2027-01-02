import { describe, expect, it, vi } from 'vitest';
import { fireEvent, render, screen, within } from '@testing-library/react';
import { LanguageProvider } from '../i18n/LanguageContext';
import { ParentSettingsModal } from '../components/ParentSettingsModal';
import { ParentGamesStatsPanel } from '../components/ParentGamesStatsPanel';
import { GameThumbnail } from '../components/GameThumbnail';
import { DEFAULT_PROGRESS, GameId, VALID_GAME_IDS } from '../storage/progressStore';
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
    gameOrder: [] as GameId[],
    disabledGames: [] as GameId[],
    gameStats: {},
    starsByGame: { ...DEFAULT_PROGRESS.starsByGame },
    favoriteGames: [] as GameId[],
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
    onToggleGameEnabled: vi.fn(),
    onChangeGameOrder: vi.fn(),
    onResetGameOrder: vi.fn(),
    onEnableAllGames: vi.fn(),
    onResetGameStats: vi.fn(),
    onAddSoundCard: vi.fn().mockResolvedValue(undefined),
    onDeleteSoundCard: vi.fn(),
    onOpenVoiceStudio: vi.fn(),
    onOpenSingVoiceStudio: vi.fn(),
    onResetProgress: vi.fn(),
    onClose: vi.fn(),
  };
}

describe('ParentSettingsModal 5-tab navigation', () => {
  it('switches cleanly across general, games, gameplay, audio, and system tabs and resets on close', () => {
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
    expect(screen.queryByTestId('parent-stats-summary')).toBeNull();
    expect(screen.queryByTestId('bubble-timer-setting')).toBeNull();
    expect(screen.queryByTestId('voice-studio-settings-card')).toBeNull();
    expect(screen.queryByTestId('build-deploy-time')).toBeNull();

    // Switch to Games & Stats tab
    fireEvent.click(screen.getByTestId('parent-settings-tab-games'));
    expect(screen.getByTestId('parent-settings-panel-games')).toBeTruthy();
    expect(screen.getByTestId('parent-stats-summary')).toBeTruthy();
    expect(screen.getByTestId('parent-games-list')).toBeTruthy();
    expect(screen.queryByTestId('decorate-themes-setting')).toBeNull();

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

describe('ParentGamesStatsPanel', () => {
  it('displays summary totals, reorders games, sorts & applies order, searches bilingually, and clears stats with confirmation', () => {
    const now = Date.now();
    const onToggleGameEnabled = vi.fn();
    const onChangeGameOrder = vi.fn();
    const onResetGameOrder = vi.fn();
    const onEnableAllGames = vi.fn();
    const onResetGameStats = vi.fn();

    render(
      <LanguageProvider>
        <ParentGamesStatsPanel
          gameOrder={['colors', 'numbers']}
          disabledGames={['whack']}
          gameStats={{
            numbers: { playCount: 4, totalPlaySeconds: 3720, lastPlayedAt: now - 120_000 },
            colors: { playCount: 2, totalPlaySeconds: 180, lastPlayedAt: now - 5_000 },
          }}
          starsByGame={{ ...DEFAULT_PROGRESS.starsByGame, numbers: 5 }}
          favoriteGames={['colors']}
          enabledDecorateThemes={['xmas_tree']}
          onToggleGameEnabled={onToggleGameEnabled}
          onChangeGameOrder={onChangeGameOrder}
          onResetGameOrder={onResetGameOrder}
          onEnableAllGames={onEnableAllGames}
          onResetGameStats={onResetGameStats}
        />
      </LanguageProvider>,
    );

    // Summary totals
    expect(screen.getByTestId('stats-total-time').textContent).toBe('1 小時 5 分鐘');
    expect(screen.getByTestId('stats-total-plays').textContent).toBe('6');
    expect(screen.getByTestId('stats-games-played').textContent).toBe(`2 / ${VALID_GAME_IDS.length}`);
    expect(screen.getByTestId('stats-enabled-count').textContent).toBe(
      `${VALID_GAME_IDS.length - 1} / ${VALID_GAME_IDS.length}`,
    );
    expect(screen.getByTestId('stats-most-recent').textContent).toContain('彩虹認顏色');

    // Reorder: move numbers up (swaps with colors at index 0)
    fireEvent.click(screen.getByTestId('game-move-up-numbers'));
    expect(onChangeGameOrder).toHaveBeenCalledTimes(1);
    const swappedOrder = onChangeGameOrder.mock.calls[0][0] as GameId[];
    expect(swappedOrder[0]).toBe('numbers');
    expect(swappedOrder[1]).toBe('colors');

    // Move a lower game straight to top
    fireEvent.click(screen.getByTestId('game-move-top-animals'));
    expect((onChangeGameOrder.mock.calls[1][0] as GameId[])[0]).toBe('animals');

    // Enable/disable toggle
    fireEvent.click(screen.getByTestId('game-toggle-numbers'));
    expect(onToggleGameEnabled).toHaveBeenCalledWith('numbers');

    // Sort by Most Time and apply to menu
    fireEvent.click(screen.getByTestId('games-sort-time'));
    const listRowsAfterTimeSort = within(screen.getByTestId('parent-games-list')).getAllByTestId(
      /^parent-game-row-/,
    );
    expect(listRowsAfterTimeSort[0].getAttribute('data-testid')).toBe('parent-game-row-numbers');
    expect(listRowsAfterTimeSort[1].getAttribute('data-testid')).toBe('parent-game-row-colors');

    fireEvent.click(screen.getByTestId('games-apply-sort-btn'));
    const appliedOrder = onChangeGameOrder.mock.calls[2][0] as GameId[];
    expect(appliedOrder[0]).toBe('numbers');
    expect(appliedOrder[1]).toBe('colors');

    // Bilingual search (English query matches Cantonese-labeled item)
    fireEvent.change(screen.getByTestId('games-search-input'), { target: { value: 'weather' } });
    const filteredRows = within(screen.getByTestId('parent-games-list')).getAllByTestId(
      /^parent-game-row-/,
    );
    expect(filteredRows).toHaveLength(1);
    expect(filteredRows[0].getAttribute('data-testid')).toBe('parent-game-row-weatherdress');
    fireEvent.click(screen.getByRole('button', { name: 'Clear search' }));

    // Enable All & Reset Order actions
    fireEvent.click(screen.getByTestId('games-enable-all-btn'));
    expect(onEnableAllGames).toHaveBeenCalledTimes(1);
    fireEvent.click(screen.getByTestId('games-reset-order-btn'));
    expect(onResetGameOrder).toHaveBeenCalledTimes(1);

    // Clear Stats requires confirmation dialog
    fireEvent.click(screen.getByTestId('games-reset-stats-btn'));
    const dialog = screen.getByRole('alertdialog');
    fireEvent.click(within(dialog).getByRole('button', { name: '確定清除' }));
    expect(onResetGameStats).toHaveBeenCalledTimes(1);
  });

  it('locks the enable/disable switch when only 1 game remains effectively enabled', () => {
    const allButOne = VALID_GAME_IDS.filter((id) => id !== 'numbers');
    render(
      <LanguageProvider>
        <ParentGamesStatsPanel
          gameOrder={[]}
          disabledGames={allButOne}
          gameStats={{}}
          starsByGame={{ ...DEFAULT_PROGRESS.starsByGame }}
          favoriteGames={[]}
          enabledDecorateThemes={['xmas_tree']}
          onToggleGameEnabled={vi.fn()}
          onChangeGameOrder={vi.fn()}
          onResetGameOrder={vi.fn()}
          onEnableAllGames={vi.fn()}
          onResetGameStats={vi.fn()}
        />
      </LanguageProvider>,
    );

    const lastToggle = screen.getByTestId('game-toggle-numbers') as HTMLButtonElement;
    expect(lastToggle.disabled).toBe(true);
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
