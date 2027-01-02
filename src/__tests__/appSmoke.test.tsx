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
    expect(screen.queryByTestId('sensor-legend')).toBeNull();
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

  it('launches camera games directly without a SensorPermissionModal prompt', async () => {
    render(<App />);
    await waitForTapCooldown();

    fireEvent.click(screen.getByTestId('game-card-brushteeth'));
    await waitFor(() => {
      expect(screen.queryByTestId('sensor-permission-modal')).toBeNull();
      expect(screen.queryByTestId('game-card-brushteeth')).toBeNull();
    });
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

    // Ornament count defaults to 4; verify preset 6 then back to 4
    expect(screen.getByTestId('decorate-ornament-value').textContent).toBe('4');
    fireEvent.click(screen.getByTestId('decorate-ornament-preset-6'));
    expect(screen.getByTestId('decorate-ornament-value').textContent).toBe('6');
    fireEvent.click(screen.getByTestId('decorate-ornament-preset-4'));
    expect(screen.getByTestId('decorate-ornament-value').textContent).toBe('4');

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

    // Default palette displays exactly 4 ornaments
    const palette = screen.getByTestId('decorate-palette');
    expect(palette.querySelectorAll('button').length).toBe(4);
    expect(screen.getByTestId('decorate-item-red_bauble')).toBeTruthy();
    expect(screen.getByTestId('decorate-item-pink_bauble')).toBeTruthy();
    expect(screen.getByTestId('decorate-item-gold_bell')).toBeTruthy();
    expect(screen.getByTestId('decorate-item-gift')).toBeTruthy();

    // Topper spot starts locked until the 7 regular spots are placed
    expect(screen.getByTestId('decorate-spot-topper').getAttribute('data-locked')).toBe('true');

    // Mock non-zero bounding rects for SVG spot hit-testing in jsdom
    const spotRects = new Map<string, DOMRect>();
    const spotIds = ['spot-1', 'spot-2', 'spot-3', 'spot-4', 'spot-5', 'spot-6', 'spot-7', 'topper'];
    spotIds.forEach((id, idx) => {
      const el = screen.getByTestId(`decorate-spot-${id}`);
      const left = 100 + (idx % 4) * 80;
      const top = 120 + Math.floor(idx / 4) * 100;
      const rect = {
        x: left,
        y: top,
        left,
        top,
        right: left + 50,
        bottom: top + 50,
        width: 50,
        height: 50,
        toJSON: () => ({}),
      } as DOMRect;
      spotRects.set(id, rect);
      el.getBoundingClientRect = () => rect;
    });

    // Direct tap on an empty spot must NOT place an ornament (drag & drop required)
    fireEvent.pointerDown(screen.getByTestId('decorate-spot-spot-1'));
    expect(screen.getByTestId('decorate-spot-spot-1').getAttribute('data-placed')).toBe('false');

    const dragItemToSpot = (itemTestId: string, spotId: string) => {
      const itemBtn = screen.getByTestId(itemTestId);
      const rect = spotRects.get(spotId)!;
      const cx = rect.left + rect.width / 2;
      const cy = rect.top + rect.height / 2;
      fireEvent.pointerDown(itemBtn, { pointerId: 1, clientX: 50, clientY: 700, pointerType: 'mouse' });
      expect(screen.getByTestId('decorate-drag-ghost')).toBeTruthy();
      fireEvent.pointerMove(window, { pointerId: 1, clientX: cx, clientY: cy, pointerType: 'mouse' });
      expect(screen.getByTestId(`decorate-spot-${spotId}`).getAttribute('data-hovered')).toBe('true');
      fireEvent.pointerUp(window, { pointerId: 1, clientX: cx, clientY: cy, pointerType: 'mouse' });
    };

    const ornamentCycle = ['decorate-item-red_bauble', 'decorate-item-pink_bauble', 'decorate-item-gold_bell', 'decorate-item-gift'];

    // Drag 7 regular ornaments alternating pink/yellow
    for (let i = 1; i <= 7; i++) {
      const expectedPlayer = i % 2 === 1 ? 'pink' : 'yellow';
      expect(screen.getByTestId(`turn-badge-${expectedPlayer}`).getAttribute('data-active')).toBe('true');
      dragItemToSpot(ornamentCycle[(i - 1) % ornamentCycle.length], `spot-${i}`);
      expect(screen.getByTestId(`decorate-spot-spot-${i}`).getAttribute('data-placed')).toBe('true');
    }

    // Final turn 8: topper unlocked for Yellow
    expect(screen.getByTestId('turn-badge-yellow').getAttribute('data-active')).toBe('true');
    const topperSpot = screen.getByTestId('decorate-spot-topper');
    expect(topperSpot.getAttribute('data-locked')).toBe('false');
    dragItemToSpot('decorate-item-top_star', 'topper');

    // Completion card shows Selfie button
    const selfieBtn = await screen.findByTestId('decorate-selfie-btn', {}, { timeout: 2500 });
    fireEvent.pointerDown(selfieBtn);

    // PhotoBooth opens with the live decorated Christmas tree overlay
    const overlay = await screen.findByTestId('photobooth-decoration-overlay');
    expect(overlay).toBeTruthy();
    fireEvent.pointerDown(screen.getByTestId('selfie-decor-pos-left'));
    expect(screen.getByTestId('photobooth-decoration-overlay')).toBeTruthy();
  });

  it('keeps fullscreen toggle visible outside and inside lazy-loaded Finger Trace and Pizza Chef games', async () => {
    render(<App />);
    expect(screen.getByTestId('topbar-fullscreen-btn')).toBeTruthy();
    expect(screen.getByTestId('category-count-all').textContent).toBe('56');
    expect(screen.getByTestId('game-card-nightflyers')).toBeTruthy();
    expect(screen.getByTestId('game-card-armasks')).toBeTruthy();
    expect(screen.getByTestId('game-card-frogtongue')).toBeTruthy();
    expect(screen.getByTestId('game-card-peeklens')).toBeTruthy();
    expect(screen.getByTestId('game-card-careerplay')).toBeTruthy();
    expect(screen.getByTestId('game-card-voiceecho')).toBeTruthy();
    expect(screen.getByTestId('game-card-icecream')).toBeTruthy();
    expect(screen.getByTestId('game-card-rhythmband')).toBeTruthy();
    expect(screen.getByTestId('game-card-tidyup')).toBeTruthy();
    expect(screen.getByTestId('game-card-headboop')).toBeTruthy();
    expect(screen.getByTestId('game-card-weatherdress')).toBeTruthy();

    // Launch Finger Trace via lazy import
    await waitForTapCooldown();
    fireEvent.click(screen.getByTestId('game-card-fingertrace'));
    expect(await screen.findByTestId('fingertrace-canvas')).toBeTruthy();
    expect(screen.getByTestId('topbar-fullscreen-btn')).toBeTruthy();

    const dot0 = screen.getByTestId('trace-dot-0');
    expect(dot0.getAttribute('data-done')).toBe('false');
    fireEvent.click(dot0);
    expect(screen.getByTestId('trace-dot-0').getAttribute('data-done')).toBe('true');

    // Return home via TopBar Back button + ExitConfirmModal
    fireEvent.click(screen.getByRole('button', { name: '返主頁' }));
    const leaveBtns = screen.getAllByRole('button', { name: '返主頁' });
    fireEvent.click(leaveBtns[leaveBtns.length - 1]);
    expect(await screen.findByTestId('game-card-pizzachef')).toBeTruthy();

    // Launch Pizza Chef via lazy import
    await waitForTapCooldown();
    fireEvent.click(screen.getByTestId('game-card-pizzachef'));
    expect(await screen.findByTestId('pizza-board')).toBeTruthy();
    expect(screen.getByTestId('topbar-fullscreen-btn')).toBeTruthy();
    expect(screen.getByTestId('turn-badge-pink').getAttribute('data-active')).toBe('true');
    fireEvent.click(screen.getByTestId('pizza-sauce-spot-0'));
    expect(screen.getByTestId('pizza-board')).toBeTruthy();

    // Return home and launch Swat & Buzz via lazy import
    fireEvent.click(screen.getByRole('button', { name: '返主頁' }));
    const leaveBtns2 = screen.getAllByRole('button', { name: '返主頁' });
    fireEvent.click(leaveBtns2[leaveBtns2.length - 1]);
    expect(await screen.findByTestId('game-card-bugswat')).toBeTruthy();

    await waitForTapCooldown();
    fireEvent.click(screen.getByTestId('game-card-bugswat'));
    expect(await screen.findByTestId('bugswat-arena')).toBeTruthy();
    expect(screen.getByTestId('topbar-fullscreen-btn')).toBeTruthy();

    // Return home and launch Night Flyer Hunt directly without sensor permission modal
    fireEvent.click(screen.getByRole('button', { name: '返主頁' }));
    const leaveBtns3 = screen.getAllByRole('button', { name: '返主頁' });
    fireEvent.click(leaveBtns3[leaveBtns3.length - 1]);
    expect(await screen.findByTestId('game-card-nightflyers')).toBeTruthy();

    await waitForTapCooldown();
    fireEvent.click(screen.getByTestId('game-card-nightflyers'));
    await waitFor(() => {
      expect(screen.queryByTestId('sensor-permission-modal')).toBeNull();
      expect(screen.queryByTestId('game-card-nightflyers')).toBeNull();
    });
    expect(await screen.findByTestId('emoji-pick-mix')).toBeTruthy();
  }, 15_000);

  it('launches Frog Tongue Snap, Silly AR Masks, and Magic Peek Lens directly from homepage', async () => {
    render(<App />);
    expect(screen.getByTestId('game-card-frogtongue')).toBeTruthy();
    expect(screen.getByTestId('game-card-armasks')).toBeTruthy();
    expect(screen.getByTestId('game-card-peeklens')).toBeTruthy();

    // Launch Frog Tongue Snap & catch a critter
    await waitForTapCooldown();
    fireEvent.click(screen.getByTestId('game-card-frogtongue'));
    expect(await screen.findByTestId('frogtongue-arena')).toBeTruthy();
    fireEvent.pointerDown(screen.getByTestId('frogtongue-critter-0'));
    expect(screen.getByTestId('frogtongue-progress').textContent).toContain('1 / 10');

    // Return home and launch Silly AR Masks directly
    fireEvent.click(screen.getByRole('button', { name: '返主頁' }));
    const leaveBtns1 = screen.getAllByRole('button', { name: '返主頁' });
    fireEvent.click(leaveBtns1[leaveBtns1.length - 1]);
    expect(await screen.findByTestId('game-card-armasks')).toBeTruthy();

    await waitForTapCooldown();
    fireEvent.click(screen.getByTestId('game-card-armasks'));
    await waitFor(() => {
      expect(screen.queryByTestId('sensor-permission-modal')).toBeNull();
      expect(screen.queryByTestId('game-card-armasks')).toBeNull();
    });
    expect(await screen.findByTestId('emoji-pick-dragon')).toBeTruthy();

    // Return home and launch Magic Peek Lens directly
    fireEvent.click(screen.getByRole('button', { name: '返主頁' }));
    const leaveBtns2 = screen.getAllByRole('button', { name: '返主頁' });
    fireEvent.click(leaveBtns2[leaveBtns2.length - 1]);
    expect(await screen.findByTestId('game-card-peeklens')).toBeTruthy();

    await waitForTapCooldown();
    fireEvent.click(screen.getByTestId('game-card-peeklens'));
    await waitFor(() => {
      expect(screen.queryByTestId('sensor-permission-modal')).toBeNull();
      expect(screen.queryByTestId('game-card-peeklens')).toBeNull();
    });
    expect(await screen.findByTestId('emoji-pick-gifts')).toBeTruthy();
  });

  it('launches Little Career Heroes directly without sensor permission modal', async () => {
    render(<App />);
    expect(screen.getByTestId('game-card-careerplay')).toBeTruthy();

    await waitForTapCooldown();
    fireEvent.click(screen.getByTestId('game-card-careerplay'));
    await waitFor(() => {
      expect(screen.queryByTestId('sensor-permission-modal')).toBeNull();
      expect(screen.queryByTestId('game-card-careerplay')).toBeNull();
    });
    expect(await screen.findByTestId('emoji-pick-doctor')).toBeTruthy();
  });

  it('supports HomeScreen quick sub-filters and pins favorites to the front on All tab', () => {
    window.localStorage.setItem(
      'little_star_play_progress_v1',
      JSON.stringify({ favoriteGames: ['weatherdress'] }),
    );
    render(<App />);

    expect(screen.getByTestId('home-subfilter-row')).toBeTruthy();
    const allCards = Array.from(document.querySelectorAll('[data-testid^="game-card-"]'));
    expect(allCards[0].getAttribute('data-testid')).toBe('game-card-weatherdress');

    fireEvent.click(screen.getByTestId('subfilter-ar_dressup'));
    expect(screen.getByTestId('game-card-headboop')).toBeTruthy();
    expect(screen.queryByTestId('game-card-tidyup')).toBeNull();

    fireEvent.click(screen.getByTestId('subfilter-hunt_peek'));
    expect(screen.getByTestId('game-card-nightflyers')).toBeTruthy();
    expect(screen.queryByTestId('game-card-headboop')).toBeNull();

    fireEvent.click(screen.getByTestId('subfilter-creative_music'));
    expect(screen.getByTestId('game-card-rhythmband')).toBeTruthy();
    expect(screen.getByTestId('game-card-icecream')).toBeTruthy();
    expect(screen.getByTestId('game-card-voiceecho')).toBeTruthy();

    fireEvent.click(screen.getByTestId('subfilter-all'));
    expect(screen.getByTestId('game-card-tidyup')).toBeTruthy();
  });

  it('launches Silly Voice Echo and Twin Ice Cream Shop directly from homepage', async () => {
    render(<App />);
    await waitForTapCooldown();
    fireEvent.click(screen.getByTestId('game-card-voiceecho'));
    await waitFor(() => {
      expect(screen.queryByTestId('sensor-permission-modal')).toBeNull();
      expect(screen.queryByTestId('game-card-voiceecho')).toBeNull();
    });
    expect(await screen.findByTestId('voiceecho-buddy-btn')).toBeTruthy();
    expect(screen.queryByTestId('voiceecho-demo-btn')).toBeNull();
    expect(screen.queryByTestId('voiceecho-record-btn')).toBeNull();

    fireEvent.click(screen.getByRole('button', { name: '返主頁' }));
    const leaveBtns = screen.getAllByRole('button', { name: '返主頁' });
    fireEvent.click(leaveBtns[leaveBtns.length - 1]);
    expect(await screen.findByTestId('game-card-icecream')).toBeTruthy();

    await waitForTapCooldown();
    fireEvent.click(screen.getByTestId('game-card-icecream'));
    expect(await screen.findByTestId('icecream-stage')).toBeTruthy();
  });

  it('launches Animal Rhythm Band and Tidy-Up Helper directly from homepage', async () => {
    render(<App />);
    await waitForTapCooldown();
    fireEvent.click(screen.getByTestId('game-card-rhythmband'));
    expect(await screen.findByTestId('band-pad-drum')).toBeTruthy();

    fireEvent.click(screen.getByRole('button', { name: '返主頁' }));
    const leaveBtns = screen.getAllByRole('button', { name: '返主頁' });
    fireEvent.click(leaveBtns[leaveBtns.length - 1]);
    expect(await screen.findByTestId('game-card-tidyup')).toBeTruthy();

    await waitForTapCooldown();
    fireEvent.click(screen.getByTestId('game-card-tidyup'));
    expect(await screen.findByTestId('tidy-bin-toys')).toBeTruthy();
  });

  it('launches Head-Boop Party and Weather Wardrobe directly from homepage', async () => {
    render(<App />);
    await waitForTapCooldown();
    fireEvent.click(screen.getByTestId('game-card-headboop'));
    await waitFor(() => {
      expect(screen.queryByTestId('sensor-permission-modal')).toBeNull();
      expect(screen.queryByTestId('game-card-headboop')).toBeNull();
    });
    expect(await screen.findByTestId('headboop-playmode-endless')).toBeTruthy();

    fireEvent.click(screen.getByRole('button', { name: '返主頁' }));
    const leaveBtns = screen.getAllByRole('button', { name: '返主頁' });
    fireEvent.click(leaveBtns[leaveBtns.length - 1]);
    expect(await screen.findByTestId('game-card-weatherdress')).toBeTruthy();

    await waitForTapCooldown();
    fireEvent.click(screen.getByTestId('game-card-weatherdress'));
    expect(await screen.findByTestId('weather-spin-btn')).toBeTruthy();
  });

  it('orders and hides games via Parent Settings while keeping Favorites pinned and excluding hidden games from Quick Picks', async () => {
    window.localStorage.setItem(
      'little_star_play_progress_v1',
      JSON.stringify({
        favoriteGames: ['weatherdress', 'tidyup'],
        recentGames: ['tidyup', 'numbers'],
      }),
    );

    render(<App />);

    // Open Parent Settings via gate
    fireEvent.click(screen.getByTestId('topbar-settings-btn'));
    await screen.findByTestId('parent-gate-modal');
    const questionText = screen.getByTestId('parent-gate-question').textContent || '';
    const match = questionText.match(/(\d+)\s*\+\s*(\d+)/);
    expect(match).not.toBeNull();
    const sumStr = String(Number(match![1]) + Number(match![2]));
    for (const ch of sumStr) {
      fireEvent.click(screen.getByTestId(`parent-gate-digit-${ch}`));
    }

    // Switch to Games & Stats tab
    fireEvent.click(await screen.findByTestId('parent-settings-tab-games'));
    expect(screen.getByTestId('parent-stats-summary')).toBeTruthy();

    // Move numbers to top, and disable tidyup (which is also in favorites and recent)
    fireEvent.click(screen.getByTestId('game-move-top-numbers'));
    fireEvent.click(screen.getByTestId('game-toggle-tidyup'));

    // Close Parent Settings
    fireEvent.click(screen.getByRole('button', { name: '關閉' }));

    // Favorites stay pinned first on All tab (weatherdress only since tidyup is hidden), followed by custom top game (numbers)
    const allCards = Array.from(document.querySelectorAll('[data-testid^="game-card-"]'));
    expect(allCards[0].getAttribute('data-testid')).toBe('game-card-weatherdress');
    expect(allCards[1].getAttribute('data-testid')).toBe('game-card-numbers');
    expect(screen.queryByTestId('game-card-tidyup')).toBeNull();

    // Hidden game is excluded from category counts (All drops by 1) and from Quick Picks (Favorites/Recent)
    const defaultTotal = getEnabledCatalog(DEFAULT_ENABLED_DECORATE_THEMES).length;
    expect(screen.getByTestId('category-count-all').textContent).toBe(String(defaultTotal - 1));
    expect(screen.queryByTestId('quick-card-tidyup')).toBeNull();
  });
});

describe('Active play-time tracking', () => {
  beforeEach(() => {
    window.localStorage.clear();
    window.sessionStorage.clear();
  });

  it('accumulates play time during active gameplay, pauses on overlays/hidden tab, and flushes on exit', async () => {
    const { vi } = await import('vitest');
    vi.useFakeTimers();
    const origVis = Object.getOwnPropertyDescriptor(document, 'visibilityState');
    let visState: DocumentVisibilityState = 'visible';
    Object.defineProperty(document, 'visibilityState', {
      configurable: true,
      get: () => visState,
    });

    try {
      render(<App />);
      // Pass tap cooldown
      await vi.advanceTimersByTimeAsync(500);

      fireEvent.click(screen.getByTestId('game-card-numbers'));
      await vi.advanceTimersByTimeAsync(50);

      // Advance 12s while actively playing -> 10s interval flushes 10s, 2s stays in carry
      await vi.advanceTimersByTimeAsync(12_000);
      let stored = JSON.parse(window.localStorage.getItem('little_star_play_progress_v1') || '{}');
      expect(stored.gameStats?.numbers?.playCount).toBe(1);
      expect(stored.gameStats?.numbers?.totalPlaySeconds).toBe(10);

      // Hide tab after another 3s -> flushes remaining 5s (total 15s) and pauses
      await vi.advanceTimersByTimeAsync(3_000);
      visState = 'hidden';
      document.dispatchEvent(new Event('visibilitychange'));
      stored = JSON.parse(window.localStorage.getItem('little_star_play_progress_v1') || '{}');
      expect(stored.gameStats?.numbers?.totalPlaySeconds).toBe(15);

      // Wait 20s while tab is hidden -> must NOT accumulate
      await vi.advanceTimersByTimeAsync(20_000);
      stored = JSON.parse(window.localStorage.getItem('little_star_play_progress_v1') || '{}');
      expect(stored.gameStats?.numbers?.totalPlaySeconds).toBe(15);

      // Return visible and open ExitConfirmModal overlay after 4s -> flushes 4s (total 19s) and pauses
      visState = 'visible';
      document.dispatchEvent(new Event('visibilitychange'));
      await vi.advanceTimersByTimeAsync(4_000);
      fireEvent.click(screen.getByRole('button', { name: '返主頁' }));
      await vi.advanceTimersByTimeAsync(20_000);
      stored = JSON.parse(window.localStorage.getItem('little_star_play_progress_v1') || '{}');
      expect(stored.gameStats?.numbers?.totalPlaySeconds).toBe(19);

      // Confirm leaving back to Home -> must not accumulate further time
      const leaveBtns = screen.getAllByRole('button', { name: '返主頁' });
      fireEvent.click(leaveBtns[leaveBtns.length - 1]);
      await vi.advanceTimersByTimeAsync(15_000);
      stored = JSON.parse(window.localStorage.getItem('little_star_play_progress_v1') || '{}');
      expect(stored.gameStats?.numbers?.totalPlaySeconds).toBe(19);
    } finally {
      if (origVis) {
        Object.defineProperty(document, 'visibilityState', origVis);
      } else {
        delete (document as { visibilityState?: DocumentVisibilityState }).visibilityState;
      }
      vi.useRealTimers();
    }
  });
});
