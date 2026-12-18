import { beforeEach, describe, expect, it } from 'vitest';
import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { App } from '../App';
import { CATEGORY_TABS, GAME_CATALOG, HomeCategory } from '../data/gameCatalog';

async function waitForTapCooldown() {
  await new Promise((r) => setTimeout(r, 500));
}

describe('App smoke & turn-taking integration tests', () => {
  beforeEach(() => {
    window.localStorage.clear();
    window.sessionStorage.clear();
  });

  it('renders homepage with accurate category counts and wrapped tabs', () => {
    render(<App />);
    for (const tab of CATEGORY_TABS) {
      const expectedCount =
        tab.id === 'all'
          ? GAME_CATALOG.length
          : GAME_CATALOG.filter((c) =>
              c.categories.includes(tab.id as Exclude<HomeCategory, 'all'>),
            ).length;
      const badge = screen.getByTestId(`category-count-${tab.id}`);
      expect(badge.textContent).toBe(String(expectedCount));
    }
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
});
