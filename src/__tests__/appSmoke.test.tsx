import { beforeEach, describe, expect, it } from 'vitest';
import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { App } from '../App';
import { CATEGORY_TABS, HomeCategory, getEnabledCatalog } from '../data/gameCatalog';
import { DEFAULT_ENABLED_DECORATE_THEMES } from '../data/decorateThemes';

async function waitForTapCooldown() {
  await new Promise((r) => setTimeout(r, 500));
}

describe('App smoke & turn-taking integration tests', () => {
  beforeEach(() => {
    window.localStorage.clear();
    window.sessionStorage.clear();
  });

  it('renders homepage with accurate category counts and shows Christmas Tree decorate by default', () => {
    render(<App />);
    const defaultCatalog = getEnabledCatalog(DEFAULT_ENABLED_DECORATE_THEMES);
    for (const tab of CATEGORY_TABS) {
      const expectedCount =
        tab.id === 'all'
          ? defaultCatalog.length
          : defaultCatalog.filter((c) =>
              c.categories.includes(tab.id as Exclude<HomeCategory, 'all'>),
            ).length;
      const badge = screen.getByTestId(`category-count-${tab.id}`);
      expect(badge.textContent).toBe(String(expectedCount));
    }
    expect(screen.getByTestId('game-card-decorate').textContent).toContain('裝飾聖誕樹');
    expect(screen.getByTestId('sensor-legend')).toBeTruthy();
    expect(screen.getByTestId('quick-picks-shelf')).toBeTruthy();
    expect(screen.getByTestId('shared-goal-bar')).toBeTruthy();
  });

  it('gates Parent Settings behind ParentGateModal addition check', async () => {
    render(<App />);
    fireEvent.click(screen.getByTestId('topbar-settings-btn'));

    const gateModal = await screen.findByTestId('parent-gate-modal');
    expect(gateModal).toBeTruthy();
    expect(screen.queryByTestId('ar-opacity-setting')).toBeNull();

    const questionText = screen.getByTestId('parent-gate-question').textContent || '';
    const match = questionText.match(/(\d+)\s*\+\s*(\d+)/);
    expect(match).not.toBeNull();
    const sumStr = String(Number(match![1]) + Number(match![2]));
    for (const ch of sumStr) {
      fireEvent.click(screen.getByTestId(`parent-gate-digit-${ch}`));
    }

    const settingsSection = await screen.findByTestId('ar-opacity-setting');
    expect(settingsSection).toBeTruthy();
  });

  it('shows SensorPermissionModal for camera games and switches to touch tab', async () => {
    render(<App />);
    await waitForTapCooldown();

    fireEvent.click(screen.getByTestId('game-card-brushteeth'));
    const modal = await screen.findByTestId('sensor-permission-modal');
    expect(modal).toBeTruthy();

    fireEvent.click(screen.getByTestId('sensor-switch-touch-btn'));
    await waitFor(() => {
      expect(screen.queryByTestId('sensor-permission-modal')).toBeNull();
    });
    expect(screen.getByTestId('category-tab-touch').getAttribute('aria-selected')).toBe('true');
  });

  it('launches Queue & Slide from Take Turns tab and completes a turn step', async () => {
    render(<App />);
    fireEvent.click(screen.getByTestId('category-tab-turn'));

    expect(screen.getByTestId('game-card-queueslide')).toBeTruthy();
    expect(screen.getByTestId('game-card-sharepicnic')).toBeTruthy();
    expect(screen.getByTestId('game-card-twinstars')).toBeTruthy();
    expect(screen.getByTestId('game-card-numbers')).toBeTruthy();

    await waitForTapCooldown();
    fireEvent.click(screen.getByTestId('game-card-queueslide'));

    const pinkAction = await screen.findByTestId('queue-action-pink');
    expect(pinkAction).toBeTruthy();
    expect(screen.getByTestId('queue-spot-1').getAttribute('data-player')).toBe('pink');

    fireEvent.pointerDown(pinkAction);
    fireEvent.pointerDown(screen.getByTestId('queue-action-pink'));

    // Waiting sister cheer works smoothly
    const cheerYellow = screen.getByTestId('queue-cheer-yellow');
    expect(screen.getAllByText(/粉紅禧禧/).length).toBeGreaterThan(0);
    expect(screen.getAllByText(/黃色悅悅/).length).toBeGreaterThan(0);
    fireEvent.pointerDown(cheerYellow);

    // Queue rotates to yellow sister after celebration delay
    await waitFor(
      () => {
        expect(screen.getByTestId('queue-spot-1').getAttribute('data-player')).toBe('yellow');
      },
      { timeout: 2500 },
    );
  });

  it('launches Share Picnic and completes the 2-strawberry fair share round', async () => {
    render(<App />);
    await waitForTapCooldown();

    fireEvent.click(screen.getByTestId('game-card-sharepicnic'));
    const pinkPlate = await screen.findByTestId('picnic-plate-pink');
    const yellowPlate = screen.getByTestId('picnic-plate-yellow');
    expect(screen.getAllByText(/粉紅禧禧/).length).toBeGreaterThan(0);
    expect(screen.getAllByText(/黃色悅悅/).length).toBeGreaterThan(0);

    fireEvent.pointerDown(pinkPlate);
    fireEvent.pointerDown(yellowPlate);

    const cheersBtn = await screen.findByTestId('picnic-cheers-btn');
    fireEvent.pointerDown(cheersBtn);
    expect(cheersBtn).toBeTruthy();
  });

  it('launches Twin Star Quest and scores a shared star in Turn-Taking mode', async () => {
    render(<App />);
    await waitForTapCooldown();

    fireEvent.click(screen.getByTestId('game-card-twinstars'));
    const correctBtn = await screen.findByTestId('twinstars-turn-correct');
    fireEvent.pointerDown(correctBtn);

    await waitFor(() => {
      expect(screen.getByTestId('twinstars-shared-bar').textContent).toContain('1 / 10');
    });
  });

  it('shows Christmas Tree by default, enables Birthday Cake in Parent Settings, decorates in 8 turns, and opens Selfie Booth with the tree', async () => {
    render(<App />);
    const defaultCard = screen.getByTestId('game-card-decorate');
    expect(defaultCard.textContent).toContain('裝飾聖誕樹');

    // Unlock Parent Settings
    fireEvent.click(screen.getByTestId('topbar-settings-btn'));
    await screen.findByTestId('parent-gate-modal');
    const questionText = screen.getByTestId('parent-gate-question').textContent || '';
    const match = questionText.match(/(\d+)\s*\+\s*(\d+)/);
    expect(match).not.toBeNull();
    const sumStr = String(Number(match![1]) + Number(match![2]));
    for (const ch of sumStr) {
      fireEvent.click(screen.getByTestId(`parent-gate-digit-${ch}`));
    }

    // Christmas Tree is ON by default; extra themes are OFF by default
    const xmasToggle = await screen.findByTestId('toggle-decorate-theme-xmas_tree');
    const cakeToggle = screen.getByTestId('toggle-decorate-theme-birthday_cake');
    const lanternToggle = screen.getByTestId('toggle-decorate-theme-lantern');
    expect(xmasToggle.getAttribute('aria-checked')).toBe('true');
    expect(cakeToggle.getAttribute('aria-checked')).toBe('false');
    expect(lanternToggle.getAttribute('aria-checked')).toBe('false');

    // Enable Birthday Cake too
    fireEvent.click(cakeToggle);
    expect(cakeToggle.getAttribute('aria-checked')).toBe('true');

    // Close Parent Settings
    fireEvent.click(screen.getByRole('button', { name: '關閉' }));

    // Decorate card shows on Home & Take Turns tab
    const decorateCard = await screen.findByTestId('game-card-decorate');
    expect(decorateCard.textContent).toContain('輪流裝飾樂園');
    fireEvent.click(screen.getByTestId('category-tab-turn'));
    expect(screen.getByTestId('game-card-decorate')).toBeTruthy();

    await waitForTapCooldown();
    fireEvent.click(screen.getByTestId('game-card-decorate'));

    await screen.findByTestId('decorate-stage');
    expect(screen.getByLabelText('裝飾聖誕樹')).toBeTruthy();
    expect(screen.getByLabelText('裝飾生日蛋糕')).toBeTruthy();
    expect(screen.getAllByText(/粉紅禧禧/).length).toBeGreaterThan(0);
    expect(screen.getAllByText(/黃色悅悅/).length).toBeGreaterThan(0);

    // Topper spot starts locked until the 7 regular spots are placed
    expect(screen.getByTestId('decorate-spot-topper').getAttribute('data-locked')).toBe('true');

    // Place 7 regular ornaments alternating pink/yellow
    for (let i = 1; i <= 7; i++) {
      const expectedPlayer = i % 2 === 1 ? 'pink' : 'yellow';
      expect(screen.getByTestId(`turn-badge-${expectedPlayer}`).getAttribute('data-active')).toBe('true');
      fireEvent.pointerDown(screen.getByTestId(`decorate-spot-spot-${i}`));
    }

    // Final turn 8: topper unlocked for Yellow
    expect(screen.getByTestId('turn-badge-yellow').getAttribute('data-active')).toBe('true');
    const topperSpot = screen.getByTestId('decorate-spot-topper');
    expect(topperSpot.getAttribute('data-locked')).toBe('false');
    fireEvent.pointerDown(topperSpot);

    // Completion card shows Selfie button
    const selfieBtn = await screen.findByTestId('decorate-selfie-btn', {}, { timeout: 2500 });
    fireEvent.pointerDown(selfieBtn);

    // PhotoBooth opens with the live decorated Christmas tree overlay
    const overlay = await screen.findByTestId('photobooth-decoration-overlay');
    expect(overlay).toBeTruthy();
    fireEvent.pointerDown(screen.getByTestId('selfie-decor-pos-left'));
    expect(screen.getByTestId('photobooth-decoration-overlay')).toBeTruthy();
  });
});
